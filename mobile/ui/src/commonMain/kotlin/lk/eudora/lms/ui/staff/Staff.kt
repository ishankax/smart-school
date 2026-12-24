package lk.eudora.lms.ui.staff

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.ListItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import io.ktor.http.HttpMethod
import kotlinx.coroutines.launch
import lk.eudora.lms.core.domain.Home
import lk.eudora.lms.core.learn.Learn
import lk.eudora.lms.core.model.ClassDetail
import lk.eudora.lms.core.model.Classes
import lk.eudora.lms.core.model.DayRegister
import lk.eudora.lms.core.model.MarkDay
import lk.eudora.lms.core.model.Members
import lk.eudora.lms.core.model.NewNotice
import lk.eudora.lms.core.model.Notices
import lk.eudora.lms.core.model.PupilMark
import lk.eudora.lms.core.model.ReviewQueue
import lk.eudora.lms.core.model.TeacherSend
import lk.eudora.lms.core.model.Thread
import lk.eudora.lms.core.model.Threads
import lk.eudora.lms.core.net.ApiJson
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.sync.Outbox
import lk.eudora.lms.ui.components.EmptyState
import lk.eudora.lms.ui.components.LoadView
import lk.eudora.lms.ui.components.PrimaryButton
import lk.eudora.lms.ui.components.Load
import lk.eudora.lms.ui.learn.MoreButton
import lk.eudora.lms.ui.learn.rememberPager
import lk.eudora.lms.ui.learn.Dest
import lk.eudora.lms.ui.learn.LibraryTab
import lk.eudora.lms.ui.learn.Page
import lk.eudora.lms.ui.learn.RowCard
import lk.eudora.lms.ui.learn.SectionTitle
import lk.eudora.lms.ui.learn.Who
import lk.eudora.lms.ui.learn.keyed
import lk.eudora.lms.ui.learn.keyedF
import lk.eudora.lms.ui.learn.rememberCached
import lk.eudora.lms.ui.learn.subjectName
import lk.eudora.lms.core.data.SessionState
import lk.eudora.lms.ui.shell.Tab
import lk.eudora.lms.ui.theme.Space
import org.koin.compose.koinInject
import org.jetbrains.compose.resources.stringResource
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.app_reviewOnWeb
import lk.eudora.lms.ui.res.app_children
import lk.eudora.lms.ui.res.app_openChild

// Teacher, school admin, principal/zonal officer and reviewer screens (app-plan §3.2). Paths and fields are the
// Worker's (classes, board, orgs, practice .rs). Leader and reviewer screens are thin and read-only (decision D6).

@Composable
private fun Line(text: String, sub: String? = null) = ListItem(supportingContent = sub?.let { { Text(it) } }) { Text(text) }

/** The org whose members a school admin, principal or zonal officer looks after: their first active staff membership. */
private fun staffOrg(s: SessionState): Long? =
    s.me?.memberships?.firstOrNull { it.status == "active" && it.role in setOf("school_admin", "principal", "zonal_officer") }?.orgId

@Composable
fun StaffTab(tab: Tab, home: Home?, s: SessionState, who: Who, go: (Dest) -> Unit) {
    when (tab) {
        Tab.TODAY, Tab.CLASSES -> ClassList(who, go)
        Tab.MESSAGES -> ClassList(who, go, messages = true)
        Tab.CONTENT -> LibraryTab(who, go)
        Tab.ORG, Tab.OVERVIEW, Tab.MEMBERS -> staffOrg(s)?.let { MembersPane(who, it, canDecide = home == Home.SCHOOL_ADMIN) }
            ?: EmptyState(keyed("teacher.noOrgs", "You are not in a school or class yet."))
        Tab.LEARNERS -> staffOrg(s)?.let { MembersPane(who, it, canDecide = false, role = "student") } ?: EmptyState()
        Tab.QUEUE, Tab.LESSONS -> ReviewPane(who, lessons = tab == Tab.LESSONS)
        else -> EmptyState()
    }
}

@Composable
private fun ClassList(who: Who, go: (Dest) -> Unit, messages: Boolean = false) {
    val c = rememberCached(who.accountId, "classes", Classes.serializer(), isEmpty = { it.classes.isEmpty() })
    LoadView(c.state, c.retry, empty = { EmptyState(keyed("class.none", "No classes yet.")) }) { cs ->
        Column(Modifier.verticalScroll(rememberScrollState())) {
            if (!messages) BoardEntry(go)
            cs.classes.forEach { k ->
                RowCard(k.name, listOfNotNull(k.orgName, keyedF("class.count", "${k.students}", k.students)).joinToString(" · ")) {
                    go(Dest.Klass(k.id, k.name, messages))
                }
            }
        }
    }
}

/** One class: register and notices, marks, competencies, term plan, groups and tasks; or, from the Messages tab, the parent threads. */
@Composable
fun ClassScreen(d: Dest.Klass, who: Who, go: (Dest) -> Unit, back: () -> Unit) = Page(d.name, back) {
    Column(Modifier.verticalScroll(rememberScrollState())) {
        if (d.messages) {
            val t = rememberCached(who.accountId, "classes/${d.id}/messages", Threads.serializer(), isEmpty = { it.threads.isEmpty() })
            LoadView(t.state, t.retry, empty = { EmptyState(keyed("msg.none", "No messages yet.")) }) { th ->
                th.threads.forEach { r ->
                    RowCard(r.name, listOfNotNull(keyedF("msg.count", "${r.count}", r.count), if (r.unread > 0) keyedF("msg.unread", "${r.unread}", r.unread) else null).joinToString(" · ")) {
                        go(Dest.TeacherThread(d.id, r.childId, r.name))
                    }
                }
            }
            return@Column
        }
        var sec by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(CLASS_SECTIONS.first()) }
        SectionChips(sec) { sec = it }
        val detail = rememberCached(who.accountId, "classes/${d.id}", ClassDetail.serializer())
        when (sec) {
            "marks" -> LoadView(detail.state, detail.retry) { cd -> MarksPane(who, d.id, cd) }
            "competencies" -> LoadView(detail.state, detail.retry) { cd -> CompetencyPane(who, d.id, cd) }
            "record" -> RecordPane(who, d.id)
            "plan" -> PlanPane(who, d.id)
            "groups" -> GroupsPane(who, d.id)
            else -> {
                LoadView(detail.state, detail.retry) { cd -> Register(who, d.id, cd) }
                NoticesPane(who, d.id)
            }
        }
    }
}

@Composable
private fun Register(who: Who, classId: Long, cd: ClassDetail) {
    val outbox = koinInject<Outbox>()
    val scope = rememberCoroutineScope()
    val reg = rememberCached(who.accountId, "classes/$classId/attendance", DayRegister.serializer())
    SectionTitle(keyed("class.tab.attendance", "Attendance"))
    LoadView(reg.state, reg.retry) { r ->
        val marks = remember(r) { mutableStateMapOf<Long, String>().apply { r.marks.forEach { put(it.userId, it.status) } } }
        var saved by remember(r) { mutableStateOf(false) }
        Text(r.day, Modifier.padding(horizontal = Space.l))
        cd.students.forEach { p ->
            ListItem(supportingContent = {
                Row(horizontalArrangement = Arrangement.spacedBy(Space.xs)) {
                    listOf("present", "late", "absent").forEach { st ->
                        FilterChip(marks[p.id] == st, { if (r.markable) { marks[p.id] = st; saved = false } }, { Text(keyed("att.$st", st)) }, enabled = r.markable)
                    }
                }
            }) { Text(p.name) }
        }
        if (cd.students.isEmpty()) Line(keyed("class.noStudents", "No children in this class yet."))
        if (r.markable && cd.students.isNotEmpty()) PrimaryButton(if (saved) keyed("act.saved", "Saved") else keyed("act.save", "Save"),
            modifier = Modifier.padding(Space.l), enabled = marks.isNotEmpty(), onClick = {
                val body = MarkDay(r.day, marks.map { (u, st) -> PupilMark(u, st) })
                // Offline-safe: the register is queued and sent when the network is back.
                scope.launch {
                    outbox.enqueue(who.accountId, "attendance", HttpMethod.Post, "classes/$classId/attendance", ApiJson.encodeToString(MarkDay.serializer(), body))
                    outbox.drain(who.accountId); saved = true
                }
            })
    }
}

@Composable
private fun NoticesPane(who: Who, classId: Long) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    val n = rememberCached(who.accountId, "classes/$classId/notices", Notices.serializer())
    SectionTitle(keyed("notice.chip", "Notices"))
    LoadView(n.state, n.retry, empty = {}) { ns ->
        if (ns.notices.isEmpty()) Line(keyed("notice.none", "No notices yet."))
        ns.notices.forEach { Line(it.title, it.body) }
    }
    var title by remember { mutableStateOf("") }; var body by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<Throwable?>(null) }
    Column(Modifier.padding(horizontal = Space.l)) {
        OutlinedTextField(title, { title = it }, label = { Text(keyed("notice.title", "Title")) }, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(body, { body = it }, label = { Text(keyed("notice.body", "Message")) }, modifier = Modifier.fillMaxWidth(),
            supportingText = { Text(err?.let { lk.eudora.lms.ui.components.errorText(it) } ?: keyed("notice.who", "")) })
        PrimaryButton(keyed("notice.post", "Post"), enabled = title.isNotBlank() && body.isNotBlank(), onClick = {
            scope.launch {
                err = try {
                    learn.send(who.accountId, HttpMethod.Post, "classes/$classId/notices", ApiJson.encodeToString(NewNotice.serializer(), NewNotice(title.trim(), body.trim())))
                    title = ""; body = ""; n.retry(); null
                } catch (e: AppException) { e }
            }
        })
    }
}

@Composable
fun TeacherThreadScreen(d: Dest.TeacherThread, who: Who, back: () -> Unit) = Page(d.name, back) {
    val path = "classes/${d.classId}/messages/${d.child}?limit=50"
    val t = rememberCached(who.accountId, path, Thread.serializer(), isEmpty = { it.messages.isEmpty() })
    // Each older page comes oldest-first; put it above what is already shown.
    val older = rememberPager(who.accountId, path, (t.state as? Load.Ready)?.value?.nextCursor, Thread.serializer(), { it.messages.reversed() }, { it.nextCursor })
    val outbox = koinInject<Outbox>()
    val scope = rememberCoroutineScope()
    var text by remember { mutableStateOf("") }
    var meeting by remember { mutableStateOf(false) }
    Column(Modifier.verticalScroll(rememberScrollState())) {
        LoadView(t.state, t.retry, empty = { EmptyState(keyed("msg.none", "No messages yet.")) }) { th ->
            MoreButton(older, keyed("msg.older", "Older messages"))
            (older.rows.reversed() + th.messages).distinctBy { it.id }.forEach { m -> Line(m.body, if (m.kind == "meeting") keyed("msg.meeting", "Meeting note") else m.fromName) }
        }
        OutlinedTextField(text, { text = it }, label = { Text(keyed("msg.write", "Your message")) }, modifier = Modifier.fillMaxWidth().padding(Space.l))
        FilterChip(meeting, { meeting = !meeting }, { Text(keyed("msg.asMeeting", "Meeting note")) }, Modifier.padding(horizontal = Space.l))
        PrimaryButton(keyed("msg.send", "Send"), enabled = text.isNotBlank(), modifier = Modifier.padding(horizontal = Space.l), onClick = {
            val body = TeacherSend(text.trim(), if (meeting) "meeting" else "msg"); text = ""
            scope.launch {
                outbox.enqueue(who.accountId, "message", HttpMethod.Post, path.substringBefore('?'), ApiJson.encodeToString(TeacherSend.serializer(), body))
                outbox.drain(who.accountId); t.retry()
            }
        })
    }
}

@Composable
private fun MembersPane(who: Who, orgId: Long, canDecide: Boolean, role: String? = null) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    val path = "orgs/$orgId/members?limit=100"
    val m = rememberCached(who.accountId, path, Members.serializer(), isEmpty = { it.members.isEmpty() })
    val more = rememberPager(who.accountId, path, (m.state as? Load.Ready)?.value?.nextCursor, Members.serializer(), { it.members }, { it.nextCursor })
    LoadView(m.state, m.retry) { ms ->
        Column(Modifier.verticalScroll(rememberScrollState())) {
            val list = (ms.members + more.rows).distinctBy { it.id }.filter { role == null || it.role == role }.sortedWith(compareBy({ it.status != "pending" }, { it.role }, { it.name }))
            if (list.isEmpty()) EmptyState()
            list.forEach { x ->
                ListItem(supportingContent = {
                    Column {
                        Text(listOf(keyed("role.${x.role}", x.role), keyed("status.${x.status}", x.status), x.scope).filter { it.isNotBlank() }.joinToString(" · "))
                        if (canDecide && x.status == "pending") Row(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                            listOf(true, false).forEach { yes ->
                                OutlinedButton({
                                    scope.launch {
                                        try { learn.send(who.accountId, HttpMethod.Post, "memberships/${x.id}/${if (yes) "approve" else "reject"}"); m.retry() } catch (_: AppException) {}
                                    }
                                }) { Text(keyed(if (yes) "act.approve" else "act.reject", if (yes) "Approve" else "Reject")) }
                            }
                        }
                    }
                }) { Text(x.name) }
            }
            MoreButton(more)
        }
    }
}

@Composable
private fun ReviewPane(who: Who, lessons: Boolean) {
    val q = rememberCached(who.accountId, "review?lang=${who.lang}", ReviewQueue.serializer())
    LoadView(q.state, q.retry) { r ->
        Column(Modifier.verticalScroll(rememberScrollState())) {
            if (lessons) {
                if (r.lessons.isEmpty()) EmptyState()
                r.lessons.forEach { l -> Line(l.title, listOfNotNull(l.grade?.let { keyedF("grade.n", "Grade $it", it) }, subjectName(l.subject), l.kind, l.lang).joinToString(" · ")) }
            } else {
                SectionTitle(keyed("review.questions", "Questions"))
                r.subjects.forEach { Line(subjectName(it.subject), it.drafts.toString()) }
                Line(keyed("review.lessons", "Lessons"), r.lessons.size.toString())
                Line(keyed("review.pages", "Pages"), r.pages.size.toString())
                // Approving stays on the website for now (D6: thin read-only screens on the phone).
                Text(stringResource(Res.string.app_reviewOnWeb), Modifier.padding(Space.l))
            }
        }
    }
}

/** Smart board: large screens open board mode here; phones get the remote for the classroom board (web, signed in). */
@Composable
private fun BoardEntry(go: (Dest) -> Unit) = BoxWithConstraints(Modifier.fillMaxWidth()) {
    val title = keyed("board.open", "Smart board")
    val remote = keyed("board.remote", "Phone remote")
    if (maxWidth >= 840.dp) RowCard(title, keyed("board.openSub", "Show a lesson on this screen for the class")) {
        go(Dest.Web(title, "https://eschool.edu.lk/app/#/smartboard", signedIn = true))
    } else RowCard(remote, keyed("board.remoteSub", "Control the classroom board from this phone")) {
        go(Dest.Web(remote, "https://eschool.edu.lk/app/#/remote", signedIn = true))
    }
}
