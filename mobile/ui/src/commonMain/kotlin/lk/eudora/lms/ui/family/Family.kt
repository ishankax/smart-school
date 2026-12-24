package lk.eudora.lms.ui.family

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import lk.eudora.lms.ui.res.app_cancel
import lk.eudora.lms.core.auth.Accounts
import androidx.compose.material3.AlertDialog
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import io.ktor.http.HttpMethod
import kotlinx.coroutines.launch
import lk.eudora.lms.core.learn.Learn
import lk.eudora.lms.core.model.Attendance
import lk.eudora.lms.core.model.Board
import lk.eudora.lms.core.model.ChildMade
import lk.eudora.lms.core.model.Children
import lk.eudora.lms.core.model.LinkChild
import lk.eudora.lms.core.model.Measure
import lk.eudora.lms.core.model.NewChild
import lk.eudora.lms.core.model.NewSecret
import lk.eudora.lms.core.model.PayOverview
import lk.eudora.lms.core.model.ChildProfile
import lk.eudora.lms.core.model.Progress
import lk.eudora.lms.core.model.Redeem
import lk.eudora.lms.core.model.ReportBox
import lk.eudora.lms.core.model.Send
import lk.eudora.lms.core.model.Thread
import lk.eudora.lms.core.model.User
import lk.eudora.lms.core.net.ApiJson
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.sync.Outbox
import lk.eudora.lms.ui.components.EmptyState
import lk.eudora.lms.ui.components.errorText
import lk.eudora.lms.ui.components.Field
import lk.eudora.lms.ui.components.LoadView
import lk.eudora.lms.ui.components.PrimaryButton
import lk.eudora.lms.ui.components.Load
import lk.eudora.lms.ui.learn.MoreButton
import lk.eudora.lms.ui.learn.rememberPager
import lk.eudora.lms.ui.learn.Dest
import lk.eudora.lms.ui.learn.Page
import lk.eudora.lms.ui.learn.RowCard
import lk.eudora.lms.ui.learn.SectionTitle
import lk.eudora.lms.ui.learn.Who
import lk.eudora.lms.ui.learn.keyed
import lk.eudora.lms.ui.learn.keyedF
import lk.eudora.lms.ui.learn.rememberCached
import lk.eudora.lms.ui.theme.Space
import org.koin.compose.koinInject
import org.jetbrains.compose.resources.stringResource
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.app_reviewOnWeb
import lk.eudora.lms.ui.res.app_children
import lk.eudora.lms.ui.res.app_openChild

// Parent screens (app-plan §3.2 "Parent"). Every path and field is the Worker's (family, board, classes, assess,
// profile, money .rs). Strings are the website's own keys, so the three languages match the web.

/** The child the parent is looking at, shared by the parent tabs. shortcut: not saved across process death; fine for a picker. */
private object Picked { var id by mutableStateOf<Long?>(null) }

@Composable
private fun ChildPicker(children: List<User>, content: @Composable (User) -> Unit) {
    if (children.isEmpty()) return EmptyState(keyed("parent.noChildren", "No children yet."))
    val cur = children.firstOrNull { it.id == Picked.id } ?: children.first()
    Column(Modifier.verticalScroll(rememberScrollState())) {
        if (children.size > 1) Row(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
            children.forEach { c -> FilterChip(selected = c.id == cur.id, onClick = { Picked.id = c.id }, label = { Text(c.name) }) }
        }
        content(cur)
    }
}

@Composable
private fun Line(text: String, sub: String? = null) =
    ListItem(supportingContent = sub?.let { { Text(it) } }) { Text(text) }

@Composable
fun ParentHome(who: Who, children: List<User>, go: (Dest) -> Unit) = ChildPicker(children) { c ->
    SectionTitle(c.name)
    val p = rememberCached(who.accountId, "users/${c.id}/progress", Progress.serializer())
    LoadView(p.state, p.retry) { pr ->
        Line(keyed("progress.next", "Next lesson"), pr.next?.title ?: keyed("progress.allDone", "All lessons finished"))
        Line(keyedF("progress.week", "This week: ${pr.doneThisWeek} finished", pr.doneThisWeek, pr.pagesThisWeek))
    }
    val a = rememberCached(who.accountId, "users/${c.id}/attendance", Attendance.serializer())
    LoadView(a.state, a.retry, empty = {}) { at ->
        val n = at.marks.groupingBy { it.status }.eachCount()
        Line(keyedF("progress.attendance", "Last 60 days", n["present"] ?: 0, n["late"] ?: 0, n["absent"] ?: 0))
    }
    val b = rememberCached(who.accountId, "users/${c.id}/board", Board.serializer())
    LoadView(b.state, b.retry, empty = {}) { bd ->
        bd.classes.forEach { k ->
            SectionTitle(k.name)
            if (k.unread > 0) RowCard(keyedF("msg.unread", "${k.unread} new", k.unread), k.teacher) { go(Dest.Thread(c.id, k.id, k.name)) }
            if (k.notices.isEmpty()) Line(keyed("notice.none", "No notices yet."))
            k.notices.take(3).forEach { Line(it.title, it.body) }
        }
    }
}

@Composable
fun ParentMessages(who: Who, children: List<User>, go: (Dest) -> Unit) = ChildPicker(children) { c ->
    val b = rememberCached(who.accountId, "users/${c.id}/board", Board.serializer(), isEmpty = { it.classes.isEmpty() })
    LoadView(b.state, b.retry, empty = { EmptyState(keyed("report.none", "The child is not in a class yet.")) }) { bd ->
        bd.classes.forEach { k ->
            RowCard(k.name, listOfNotNull(k.teacher, if (k.unread > 0) keyedF("msg.unread", "${k.unread} new", k.unread) else null).joinToString(" · ")) {
                go(Dest.Thread(c.id, k.id, k.name))
            }
        }
    }
}

@Composable
fun ThreadScreen(d: Dest.Thread, who: Who, back: () -> Unit) = Page(d.title, back) {
    val path = "users/${d.child}/messages?class=${d.classId}&limit=50"
    val t = rememberCached(who.accountId, path, Thread.serializer(), isEmpty = { it.messages.isEmpty() })
    // Each older page comes oldest-first; put it above what is already shown.
    val older = rememberPager(who.accountId, path, (t.state as? Load.Ready)?.value?.nextCursor, Thread.serializer(), { it.messages.reversed() }, { it.nextCursor })
    val outbox = koinInject<Outbox>()
    val scope = rememberCoroutineScope()
    var text by remember { mutableStateOf("") }
    Column(Modifier.verticalScroll(rememberScrollState())) {
        LoadView(t.state, t.retry, empty = { EmptyState(keyed("msg.none", "No messages yet.")) }) { th ->
            MoreButton(older, keyed("msg.older", "Older messages"))
            (older.rows.reversed() + th.messages).distinctBy { it.id }.forEach { m -> Line(m.body, if (m.kind == "meeting") keyed("msg.meeting", "Meeting note") else m.fromName) }
        }
        OutlinedTextField(text, { text = it }, label = { Text(keyed("msg.write", "Your message")) }, modifier = Modifier.fillMaxWidth().padding(Space.l))
        PrimaryButton(keyed("msg.send", "Send"), enabled = text.isNotBlank(), modifier = Modifier.padding(horizontal = Space.l), onClick = {
            val body = text.trim(); text = ""
            // Offline-safe: queued in the outbox, sent now if online, and the thread is re-read after.
            scope.launch {
                outbox.enqueue(who.accountId, "message", HttpMethod.Post, "users/${d.child}/messages", ApiJson.encodeToString(Send.serializer(), Send(body, d.classId)))
                outbox.drain(who.accountId); t.retry()
            }
        })
    }
}

@Composable
fun ParentReports(who: Who, children: List<User>) = ChildPicker(children) { c ->
    val r = rememberCached(who.accountId, "users/${c.id}/report", ReportBox.serializer(), isEmpty = { it.report == null })
    SectionTitle(keyed("report.title", "Report card"))
    LoadView(r.state, r.retry, empty = { EmptyState(keyed("report.none", "No report card yet.")) }) { box ->
        val rp = box.report!!
        Line("${rp.`class`.name} · ${rp.term}", rp.info?.teacher)
        rp.attendance?.let { Line(keyedF("report.attendance", "Attendance", it.present ?: 0, it.late ?: 0, it.absent ?: 0)) }
        if (rp.marks.none { it.mark != null }) Line(keyed("report.noMarks", "No marks entered for this term."))
        rp.marks.filter { it.mark != null }.forEach { Line(keyed("subject.${it.subject}", it.subject), it.mark.toString()) }
        rp.comment?.takeIf { it.isNotBlank() }?.let { Line(keyed("marks.comment", "Comment"), it) }
        if (rp.competencies.isNotEmpty()) {
            SectionTitle(keyed("comp.title", "Essential Learning Competencies"))
            rp.competencies.forEach { k ->
                Line(if (who.lang == "si") k.textSi else k.textEn, k.level?.let { keyed("comp.$it", it) })
            }
        }
    }
    HealthPane(who, c.id)
}

@Composable
private fun HealthPane(who: Who, child: Long) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    val p = rememberCached(who.accountId, "users/$child/profile", ChildProfile.serializer())
    SectionTitle(keyed("prof.growth", "Height and weight"))
    LoadView(p.state, p.retry) { pf ->
        pf.profile?.healthNotes?.takeIf { it.isNotBlank() }?.let { Line(keyed("prof.health", "Health notes"), it) }
        pf.profile?.notes?.takeIf { it.isNotBlank() }?.let { Line(keyed("prof.notes", "Teacher notes"), it) }
        if (pf.measures.isEmpty()) Line(keyed("prof.noGrowth", "No measurements yet."))
        pf.measures.forEach { m -> Line(m.day, listOfNotNull(m.heightCm?.let { "$it cm" }, m.weightKg?.let { "$it kg" }).joinToString(" · ")) }
        if (pf.canEdit) {
            var day by remember { mutableStateOf("") }; var h by remember { mutableStateOf("") }; var w by remember { mutableStateOf("") }
            var err by remember { mutableStateOf<Throwable?>(null) }
            Column(Modifier.padding(horizontal = Space.l)) {
                Field(day, { day = it }, keyed("prof.date", "Date"), hint = "2026-12-31")
                Field(h, { h = it }, keyed("prof.height", "Height (cm)"), keyboardType = KeyboardType.Decimal)
                Field(w, { w = it }, keyed("prof.weight", "Weight (kg)"), keyboardType = KeyboardType.Decimal, error = err?.let { errorText(it) })
                PrimaryButton(keyed("act.save", "Save"), enabled = day.isNotBlank(), onClick = {
                    scope.launch {
                        err = try {
                            learn.send(who.accountId, HttpMethod.Post, "users/$child/measures",
                                ApiJson.encodeToString(Measure.serializer(), Measure(day.trim(), h.toDoubleOrNull(), w.toDoubleOrNull())))
                            day = ""; h = ""; w = ""; p.retry(); null
                        } catch (e: AppException) { e }
                    }
                })
            }
        }
    }
}

@Composable
fun ParentPlans(who: Who, children: List<User>) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    val o = rememberCached(who.accountId, "pay", PayOverview.serializer())
    Column(Modifier.verticalScroll(rememberScrollState())) {
        LoadView(o.state, o.retry) { pay ->
            Text(keyed(if (pay.locked.isEmpty()) "pay.leadFree" else "pay.leadLocked", ""), Modifier.padding(Space.l))
            SectionTitle(keyed("pay.who", "Who has a plan"))
            pay.access.forEach { a ->
                Line(a.name, when {
                    a.government -> keyed("pay.free", "Free (government school)")
                    a.until != null -> keyedF("pay.until", "Open", formatDay(a.until!!))
                    else -> keyed("pay.none", "No plan")
                })
            }
            SectionTitle(keyed("pay.plan", "Plan"))
            pay.products.filter { it.active == 1L }.forEach { p ->
                Line(when (who.lang) { "si" -> p.nameSi; "ta" -> p.nameTa; else -> p.nameEn }, "Rs ${p.priceLkr} · " + keyedF("pay.days", "${p.days} days", p.days))
            }
            // Bank slips are for the direct build only (Play billing rules).
            val platform = koinInject<lk.eudora.lms.ui.AppPlatform>()
            val picker = platform.slipPicker
            if (platform.directPayments && picker != null) SlipForm(who, pay, children, picker) { o.retry() }
            SectionTitle(keyed("pay.key", "Have an access key?"))
            var code by remember { mutableStateOf("") }
            var forChild by remember { mutableStateOf<Long?>(null) }
            var msg by remember { mutableStateOf<Throwable?>(null) }; var used by remember { mutableStateOf(false) }
            Column(Modifier.padding(horizontal = Space.l)) {
                if (children.isNotEmpty()) Row(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                    children.forEach { c -> FilterChip(forChild == c.id, { forChild = c.id }, { Text(c.name) }) }
                }
                Field(code, { code = it.uppercase() }, keyed("pay.key", "Access key"), error = msg?.let { errorText(it) })
                PrimaryButton(keyed("pay.useKey", "Use key"), enabled = code.isNotBlank(), onClick = {
                    scope.launch {
                        msg = try {
                            learn.send(who.accountId, HttpMethod.Post, "pay/redeem", ApiJson.encodeToString(Redeem.serializer(), Redeem(code.trim(), forChild)))
                            code = ""; used = true; o.retry(); null
                        } catch (e: AppException) { used = false; e }
                    }
                })
                if (used) Text(keyed("pay.keyOk", "Key used. The plan is open now."), color = MaterialTheme.colorScheme.primary)
            }
            if (pay.orders.isNotEmpty()) {
                SectionTitle(keyed("pay.history", "Your payments"))
                pay.orders.forEach { r -> Line("${r.product} · Rs ${r.amountLkr}", keyed("pay.method.${r.method}", r.method) + " · " + keyed("pay.status.${r.status}", r.status)) }
            }
        }
    }
}

/** Unix seconds to yyyy-mm-dd (UTC; the Worker stores day ends in UTC too). */
fun formatDay(sec: Long): String {
    val days = sec / 86400
    // Civil-from-days (H. Hinnant), no date library needed for one label.
    val z = days + 719468; val era = (if (z >= 0) z else z - 146096) / 146097; val doe = z - era * 146097
    val yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365; val doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
    val mp = (5 * doy + 2) / 153; val d = doy - (153 * mp + 2) / 5 + 1; val m = if (mp < 10) mp + 3 else mp - 9
    val y = yoe + era * 400 + if (m <= 2) 1 else 0
    return "$y-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}"
}

/** The parent's More tab: children with their link codes, add or link a child, new PIN, open the child's account. */
@Composable
fun ChildrenPane(who: Who, go: (Dest) -> Unit, onOpenChild: ((Long) -> Unit)?) {
    val learn = koinInject<Learn>()
    val accounts = koinInject<Accounts>()
    val scope = rememberCoroutineScope()
    val list = rememberCached(who.accountId, "children", Children.serializer())
    SectionTitle(stringResource(Res.string.app_children))
    LoadView(list.state, list.retry, empty = {}) { cs ->
        cs.children.forEach { c ->
            var pin by remember(c.id) { mutableStateOf("") }
            var note by remember(c.id) { mutableStateOf<Throwable?>(null) }; var changed by remember(c.id) { mutableStateOf(false) }
            Card(Modifier.fillMaxWidth().padding(horizontal = Space.l, vertical = Space.xs)) {
                Column(Modifier.padding(Space.m)) {
                    Text(c.name, style = MaterialTheme.typography.titleMedium)
                    Text(listOfNotNull(c.username, c.linkCode?.let { keyed("child.linkCode", "Link code") + ": " + it }).joinToString(" · "))
                    Row(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                        onOpenChild?.let { open -> OutlinedButton({ open(c.id) }) { Text(stringResource(Res.string.app_openChild)) } }
                        TextButton({
                            scope.launch {
                                try { learn.send(who.accountId, HttpMethod.Post, "children/${c.id}/link-code/rotate"); list.retry() } catch (_: AppException) {}
                            }
                        }) { Text(keyed("parent.newCode", "New code")) }
                        var asking by remember(c.id) { mutableStateOf(false) }
                        TextButton({ asking = true }) { Text(keyed("del.child", "Delete this child's account"), color = MaterialTheme.colorScheme.error) }
                        if (asking) AlertDialog(onDismissRequest = { asking = false },
                            text = { Text(keyedF("del.childConfirm", "Delete {name}'s account?", c.name)) },
                            confirmButton = { TextButton({
                                asking = false
                                scope.launch { try { accounts.deleteChild(who.accountId, c.id); list.retry() } catch (e: AppException) { note = e } }
                            }) { Text(keyed("del.go", "Delete")) } },
                            dismissButton = { TextButton({ asking = false }) { Text(stringResource(Res.string.app_cancel)) } })
                    }
                    HorizontalDivider()
                    Field(pin, { pin = it.filter(Char::isDigit).take(6) }, keyed("child.newPin", "New PIN"), keyboardType = KeyboardType.NumberPassword,
                        secret = true, hint = if (changed) keyed("parent.pinChanged", "PIN changed.") else keyed("child.pinHint", ""), error = note?.let { errorText(it) })
                    PrimaryButton(keyed("parent.resetPin", "New PIN"), enabled = pin.length >= 4, onClick = {
                        scope.launch {
                            note = try {
                                learn.send(who.accountId, HttpMethod.Post, "users/${c.id}/reset-secret", ApiJson.encodeToString(NewSecret.serializer(), NewSecret(pin)))
                                pin = ""; changed = true; null
                            } catch (e: AppException) { changed = false; e }
                        }
                    })
                }
            }
        }
    }
    Row(Modifier.padding(Space.l), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
        PrimaryButton(keyed("parent.addChild", "Add a child"), onClick = { go(Dest.Form("addChild")) })
        OutlinedButton({ go(Dest.Form("linkChild")) }) { Text(keyed("parent.linkChild", "Link a child")) }
    }
}

@Composable
fun FormScreen(d: Dest.Form, who: Who, back: () -> Unit) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<Throwable?>(null) }
    var done by remember { mutableStateOf<String?>(null) }
    val add = d.kind == "addChild"
    Page(keyed(if (add) "parent.addChild" else "parent.linkChild", ""), back, busy) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(Space.l), verticalArrangement = Arrangement.spacedBy(Space.s)) {
            done?.let { Text(it, style = MaterialTheme.typography.titleMedium); PrimaryButton(keyed("act.done", "Done"), onClick = back); return@Column }
            if (add) {
                var name by remember { mutableStateOf("") }; var grade by remember { mutableStateOf(1) }
                var lang by remember { mutableStateOf(who.lang) }; var pin by remember { mutableStateOf("") }
                Field(name, { name = it }, keyed("child.name", "Child's name"))
                Text(keyed("child.grade", "Grade"))
                Row(horizontalArrangement = Arrangement.spacedBy(Space.xs)) { (1..5).forEach { g -> FilterChip(grade == g, { grade = g }, { Text("$g") }) } }
                Text(keyed("child.lang", "Learning language"))
                Row(horizontalArrangement = Arrangement.spacedBy(Space.xs)) { listOf("si", "en", "ta").forEach { l -> FilterChip(lang == l, { lang = l }, { Text(keyed("lang.$l", l)) }) } }
                Field(pin, { pin = it.filter(Char::isDigit).take(6) }, keyed("child.pin", "PIN"), keyboardType = KeyboardType.NumberPassword,
                    secret = true, hint = keyed("child.pinHint", ""), error = err?.let { errorText(it) })
                val lUser = keyed("child.username", "Username"); val lCode = keyed("child.linkCode", "Link code"); val lOnce = keyed("child.onceNote", "")
                PrimaryButton(keyed("parent.addChild", "Add"), busy = busy, enabled = name.isNotBlank() && pin.length >= 4, onClick = {
                    scope.launch {
                        busy = true
                        try {
                            val r = ApiJson.decodeFromString(ChildMade.serializer(), learn.send(who.accountId, HttpMethod.Post, "children",
                                ApiJson.encodeToString(NewChild.serializer(), NewChild(name.trim(), grade, lang, pin))))
                            done = listOfNotNull(r.child.name, r.username?.let { "$lUser: $it" },
                                r.linkCode?.let { "$lCode: $it" }, lOnce).joinToString("\n")
                        } catch (e: AppException) { err = e }
                        busy = false
                    }
                })
            } else {
                var code by remember { mutableStateOf("") }
                Text(keyed("parent.linkLead", ""))
                Field(code, { code = it.uppercase() }, keyed("parent.linkCode", "Link code"), error = err?.let { errorText(it) })
                PrimaryButton(keyed("parent.linkChild", "Link"), busy = busy, enabled = code.isNotBlank(), onClick = {
                    scope.launch {
                        busy = true
                        try {
                            val r = ApiJson.decodeFromString(ChildMade.serializer(), learn.send(who.accountId, HttpMethod.Post, "children/link",
                                ApiJson.encodeToString(LinkChild.serializer(), LinkChild(code.trim()))))
                            done = r.child.name
                        } catch (e: AppException) { err = e }
                        busy = false
                    }
                })
            }
        }
    }
}


/** Pay by bank: bank details, plan, child, the slip photo or PDF, then send (POST pay/slip, multipart). */
@Composable
private fun SlipForm(who: Who, pay: PayOverview, children: List<User>,
                     picker: @Composable ((lk.eudora.lms.ui.PickedFile?) -> Unit) -> () -> Unit, sent: () -> Unit) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    SectionTitle(keyed("pay.bank", "Pay by bank"))
    if (pay.bankDetails.isBlank()) { Text(keyed("pay.bankSoon", ""), Modifier.padding(horizontal = Space.l)); return }
    val plans = pay.products.filter { it.active == 1L }
    var product by remember { mutableStateOf(plans.firstOrNull()?.id) }
    var forChild by remember { mutableStateOf(children.firstOrNull()?.id) }
    var file by remember { mutableStateOf<lk.eudora.lms.ui.PickedFile?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var done by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var fail by remember { mutableStateOf<Throwable?>(null) }
    val tooBig = keyed("err.too_big", "That file is too big.")
    val open = picker { f -> file = f; done = false; fail = null; err = if (f != null && f.bytes.size > lk.eudora.lms.ui.SLIP_MAX) tooBig else null }
    Column(Modifier.padding(horizontal = Space.l), verticalArrangement = Arrangement.spacedBy(Space.s)) {
        Text(pay.bankDetails)
        Text(keyed("pay.plan", "Plan"))
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
            plans.forEach { p -> FilterChip(product == p.id, { product = p.id }, { Text(when (who.lang) { "si" -> p.nameSi; "ta" -> p.nameTa; else -> p.nameEn } + " · Rs ${p.priceLkr}") }) }
        }
        if (children.isNotEmpty()) {
            Text(keyed("pay.for", "For"))
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                children.forEach { c -> FilterChip(forChild == c.id, { forChild = c.id }, { Text(c.name) }) }
            }
        }
        OutlinedButton(onClick = open) { Text(file?.name ?: keyed("pay.slipFile", "Photo or PDF of the bank slip (up to 5 MB)")) }
        (err ?: fail?.let { errorText(it) })?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        PrimaryButton(keyed("pay.sendSlip", "Send slip"), enabled = !busy && product != null && file != null && err == null, onClick = {
            val f = file ?: return@PrimaryButton
            busy = true
            scope.launch {
                fail = try {
                    val fields = buildMap { put("productId", "${product}"); forChild?.let { put("childId", "$it") } }
                    learn.send(who.accountId, HttpMethod.Post, "pay/slip", upload = lk.eudora.lms.core.net.Upload(fields, f.name, f.mime, f.bytes))
                    file = null; done = true; sent(); null
                } catch (e: AppException) { e } finally { busy = false }
            }
        })
        if (done) Text(keyed("pay.slipSent", "Slip sent. We will check it soon."), color = MaterialTheme.colorScheme.primary)
    }
}
