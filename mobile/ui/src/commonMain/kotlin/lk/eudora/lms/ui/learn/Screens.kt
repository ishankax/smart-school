package lk.eudora.lms.ui.learn

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import io.ktor.http.encodeURLParameter
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import coil3.compose.AsyncImage
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import lk.eudora.lms.core.learn.Learn
import lk.eudora.lms.core.learn.Paths
import lk.eudora.lms.core.learn.Task
import lk.eudora.lms.core.learn.parseTasks
import lk.eudora.lms.core.learn.splitSteps
import lk.eudora.lms.core.learn.youtubeId
import lk.eudora.lms.core.model.Checked
import lk.eudora.lms.core.model.DocDetail
import lk.eudora.lms.core.model.Explained
import lk.eudora.lms.core.model.Lesson
import lk.eudora.lms.core.model.MockExam
import lk.eudora.lms.core.model.MockResult
import lk.eudora.lms.core.model.Papers
import lk.eudora.lms.core.model.Practice
import lk.eudora.lms.core.model.Question
import lk.eudora.lms.core.model.UnitLessons
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.ui.AppPlatform
import lk.eudora.lms.ui.res.app_comingSoon
import lk.eudora.lms.ui.components.EmptyState
import lk.eudora.lms.ui.components.ErrorState
import lk.eudora.lms.ui.components.Field
import lk.eudora.lms.ui.components.Load
import lk.eudora.lms.ui.components.LoadView
import lk.eudora.lms.ui.components.LoadingState
import lk.eudora.lms.ui.components.PrimaryButton
import lk.eudora.lms.ui.components.errorText
import lk.eudora.lms.ui.res.*
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.stringResource
import org.koin.compose.koinInject

/** One pushed learning screen. */
@Composable
fun DestScreen(d: Dest, who: Who, go: (Dest) -> Unit, back: () -> Unit) = when (d) {
    is Dest.UnitPage -> UnitScreen(d, who, go, back)
    is Dest.Reader -> ReaderScreen(d, who, back)
    is Dest.Round -> RoundScreen(d, who, back)
    is Dest.Mock -> MockScreen(d, who, back)
    is Dest.Ask -> AskScreen(d, who, go, back)
    Dest.Papers -> PapersScreen(who, go, back)
    is Dest.Thread -> lk.eudora.lms.ui.family.ThreadScreen(d, who, back)
    is Dest.Form -> lk.eudora.lms.ui.family.FormScreen(d, who, back)
    is Dest.Klass -> lk.eudora.lms.ui.staff.ClassScreen(d, who, go, back)
    is Dest.TeacherThread -> lk.eudora.lms.ui.staff.TeacherThreadScreen(d, who, back)
    is Dest.Web -> Page(d.title, back) {
        val sid = if (d.signedIn) koinInject<lk.eudora.lms.core.auth.Accounts>().token(who.accountId) else null
        koinInject<AppPlatform>().web?.invoke(d.url, sid)
    }
}

/** Labs and games for the pupil's grade, from the website's sign-in-free lab page. */
@Composable
fun PlayTab(who: Who, go: (Dest) -> Unit) {
    val url = "https://eschool.edu.lk/play?lang=${who.lang}&child=${if (who.child) 1 else 0}" + (who.grade?.let { "&grade=$it" } ?: "")
    val web = koinInject<AppPlatform>().web
    if (web != null) web(url, null) else EmptyState(stringResource(Res.string.app_comingSoon))
}

/** A one-off suspend call as a Load, with retry. */
@Composable
internal fun <T> rememberCall(vararg keys: Any?, block: suspend () -> T): Pair<Load<T>, () -> Unit> {
    var tick by remember { mutableIntStateOf(0) }
    var state by remember(*keys) { mutableStateOf<Load<T>>(Load.Loading) }
    LaunchedEffect(*keys, tick) {
        state = Load.Loading
        state = try { Load.Ready(block()) } catch (e: AppException) { Load.Failed(e) }
    }
    return state to { tick++ }
}

private val KINDS = listOf("intro", "full", "practical", "activity")

@Composable
private fun kindName(k: String) = when (k) {
    "intro" -> stringResource(Res.string.lesson_intro)
    "full" -> stringResource(Res.string.lesson_full)
    "practical" -> stringResource(Res.string.lesson_practical)
    else -> stringResource(Res.string.lesson_activity)
}

@Composable
fun UnitScreen(d: Dest.UnitPage, who: Who, go: (Dest) -> Unit, back: () -> Unit) {
    val data = rememberCached(who.accountId, Paths.unitLessons(d.id), UnitLessons.serializer())
    val platform = koinInject<AppPlatform>()
    Page(d.title, back) {
        LoadView(data.state, data.retry) { u ->
            // The pupil's language first, then any other language that has the lesson.
            // Kinds the app cannot show yet (the web "lab" packs, 13 Dec 2026) are left out.
            val known = u.lessons.filter { it.kind in KINDS }
            val lessons = known.filter { it.lang == who.lang }.ifEmpty { known }.sortedBy { KINDS.indexOf(it.kind) }
            var kind by rememberSaveable(d.id) { mutableStateOf(lessons.firstOrNull()?.kind) }
            val lesson = lessons.firstOrNull { it.kind == kind }
            Column(Modifier.fillMaxSize()) {
                FlowRow(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                    lessons.forEach { l -> FilterChip(l.kind == kind, { kind = l.kind }, { Text(kindName(l.kind)) }) }
                    u.unit.docId?.let { doc ->
                        FilterChip(false, { go(Dest.Reader(doc, u.unit.fromPage ?: 1, d.title)) }, { Text(stringResource(Res.string.lesson_textbook)) })
                    }
                    FilterChip(false, { go(Dest.Ask(d.title)) }, { Text(stringResource(Res.string.ask_title)) })
                }
                // The narrated video plays in the web pane (eschool.edu.lk/watch), subtitles in the reader's language.
                u.video?.takeIf { platform.web != null }?.let { v ->
                    val sub = if (who.child || v.lang == who.lang) "" else who.lang
                    OutlinedButton(onClick = { go(Dest.Web(d.title, "https://eschool.edu.lk/watch?v=${v.id.encodeURLParameter()}&sub=$sub")) },
                        Modifier.padding(horizontal = Space.l)) { Text(stringResource(Res.string.app_watchVideo)) }
                }
                when {
                    lesson == null -> EmptyState(stringResource(if (who.child) Res.string.lesson_noneKid else Res.string.lesson_none))
                    lesson.kind == "activity" -> ActivityRunner(parseTasks(lesson.body), who.lang)
                    else -> LessonText(lesson) { v ->
                        val id = youtubeId(v)
                        if (id != null && platform.web != null) go(Dest.Web(d.title, "https://www.youtube-nocookie.com/embed/$id?autoplay=1&rel=0")) else platform.openUrl(v)
                    }
                }
            }
        }
    }
}

/** Lesson text one step (heading) at a time; a YouTube video plays in the app's player. */
@Composable
private fun LessonText(l: Lesson, open: (String) -> Unit) {
    val steps = remember(l.body) { splitSteps(l.body) }
    var i by rememberSaveable(l.kind, l.lang) { mutableIntStateOf(0) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Space.l), verticalArrangement = Arrangement.spacedBy(Space.m)) {
        l.video?.takeIf { it.isNotBlank() }?.let { v -> OutlinedButton(onClick = { open(v) }) { Text(stringResource(Res.string.app_watchVideo)) } }
        if (l.source == "ai") Text(stringResource(Res.string.lesson_ai), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.tertiary)
        if (steps.isEmpty()) Text(stringResource(Res.string.lesson_none))
        steps.getOrNull(i)?.forEach { p ->
            val heading = p.startsWith("# ")
            if (heading) Text(p.removePrefix("# ").substringBefore('\n'), style = MaterialTheme.typography.titleLarge)
            val rest = if (heading) p.substringAfter('\n', "") else p
            if (rest.isNotBlank()) Text(rest, style = MaterialTheme.typography.bodyLarge)
        }
        if (steps.size > 1) {
            Text(stringResource(Res.string.lesson_step, (i + 1).toString(), steps.size.toString()), style = MaterialTheme.typography.labelLarge)
            Row(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                OutlinedButton(onClick = { i-- }, enabled = i > 0) { Text(stringResource(Res.string.lesson_prev)) }
                OutlinedButton(onClick = { i++ }, enabled = i < steps.lastIndex) { Text(stringResource(Res.string.lesson_nextStep)) }
            }
        }
    }
}

@Composable
fun ReaderScreen(d: Dest.Reader, who: Who, back: () -> Unit) {
    val learn = koinInject<Learn>()
    val platform = koinInject<AppPlatform>()
    val scope = rememberCoroutineScope()
    val doc = rememberCached(who.accountId, Paths.document(d.docId), DocDetail.serializer())
    var n by rememberSaveable(d.docId) { mutableIntStateOf(d.page) }
    val started = remember { Clock.System.now() }
    var finishing by remember { mutableStateOf(false) }
    Page((doc.state as? Load.Ready)?.value?.document?.title ?: d.title, back) {
        LoadView(doc.state, doc.retry) { dd ->
            val total = dd.document.pages
            if (total == 0) {
                EmptyState(stringResource(Res.string.reader_linkOnly), action = dd.document.sourceUrl?.let { stringResource(Res.string.reader_openPdf) },
                    onAction = dd.document.sourceUrl?.let { u -> { platform.openUrl(u) } })
                return@LoadView
            }
            val page = rememberCached(who.accountId, Paths.page(d.docId, n.coerceIn(1, total)), lk.eudora.lms.core.model.Page.serializer())
            LaunchedEffect(d.docId, n) { learn.pageSeen(who.accountId, d.docId, n) }
            Column(Modifier.fillMaxSize()) {
                Row(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                    OutlinedButton(onClick = { n-- }, enabled = n > 1) { Text(stringResource(Res.string.reader_prev)) }
                    Text(stringResource(Res.string.reader_of, n.toString(), total.toString()), Modifier.padding(top = Space.m))
                    OutlinedButton(onClick = { n++ }, enabled = n < total) { Text(stringResource(Res.string.reader_next)) }
                    if (d.paper) TextButton(onClick = { finishing = true }) { Text(stringResource(Res.string.papers_finish)) }
                }
                LoadView(page.state, page.retry) { p ->
                    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Space.l)) {
                        val alt = stringResource(Res.string.reader_pageAlt, p.n.toString())
                        if (p.image != null) AsyncImage(p.image, alt, Modifier.fillMaxWidth())
                        else {
                            Text(stringResource(Res.string.reader_noImage), style = MaterialTheme.typography.labelMedium)
                            Text(p.text.ifBlank { stringResource(Res.string.reader_noText) }, style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                }
            }
        }
    }
    if (finishing) {
        var mark by remember { mutableStateOf("") }
        val took = (Clock.System.now() - started)
        AlertDialog(onDismissRequest = { finishing = false },
            title = { Text(stringResource(Res.string.papers_done)) },
            text = {
                Column {
                    Text(stringResource(Res.string.papers_took, (took / 60).toString(), (took % 60).toString()))
                    Field(mark, { v -> mark = v.filter { it.isDigit() }.take(3) }, stringResource(Res.string.papers_myMark),
                        hint = stringResource(Res.string.papers_markHint), keyboardType = KeyboardType.Number)
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    finishing = false
                    scope.launch { learn.paperDone(who.accountId, d.docId, took, mark.toIntOrNull()?.coerceIn(0, 100)) }
                    back()
                }) { Text(stringResource(Res.string.papers_save)) }
            },
            dismissButton = { TextButton(onClick = { finishing = false }) { Text(stringResource(Res.string.app_back)) } })
    }
}

@Composable
private fun QuestionCard(q: Question, index: Int, of: Int, chosen: String, onChoose: (String) -> Unit, enabled: Boolean) {
    Column(verticalArrangement = Arrangement.spacedBy(Space.s)) {
        Text(stringResource(Res.string.practice_of, (index + 1).toString(), of.toString()), style = MaterialTheme.typography.labelLarge)
        q.paper?.let { Text(it, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        Text(q.stem, style = MaterialTheme.typography.titleMedium)
        q.image?.let { AsyncImage(it, stringResource(Res.string.practice_pagePic), Modifier.fillMaxWidth().aspectRatio(0.7f)) }
        if (q.kind == "mcq" && q.options.isNotEmpty()) q.options.forEachIndexed { k, o ->
            Row(Modifier.fillMaxWidth().selectable(chosen == k.toString(), enabled, Role.RadioButton) { onChoose(k.toString()) }.padding(vertical = Space.xs)) {
                RadioButton(chosen == k.toString(), null, enabled = enabled)
                Text("${k + 1}. $o", Modifier.padding(start = Space.s, top = Space.xs))
            }
        } else Field(chosen, onChoose, stringResource(Res.string.practice_yourAnswer), enabled = enabled)
    }
}

@Composable
private fun answerText(q: Question, answer: String) =
    if (q.kind == "mcq") answer.toIntOrNull()?.let { "${it + 1}. ${q.options.getOrNull(it).orEmpty()}" } ?: answer else answer

/** One question at a time: answer, check (the server marks it), next; a score at the end. */
@Composable
fun RoundScreen(d: Dest.Round, who: Who, back: () -> Unit) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    val grade = who.grade ?: 1
    var round by remember { mutableIntStateOf(0) }
    val (state, retry) = rememberCall(d, round) { learn.round(who.accountId, grade, who.lang, d.subject, d.unit, d.missed) }
    Page(subjectName(d.subject), back) {
        LoadView(state, retry) { p ->
            val qs = p.questions
            if (qs.isEmpty()) return@LoadView EmptyState(stringResource(if (d.missed) Res.string.practice_noneMissed else Res.string.practice_none))
            var i by remember(p) { mutableIntStateOf(0) }
            var right by remember(p) { mutableIntStateOf(0) }
            var given by remember(p, i) { mutableStateOf("") }
            var result by remember(p, i) { mutableStateOf<Checked?>(null) }
            var error by remember(p, i) { mutableStateOf<AppException?>(null) }
            var busy by remember { mutableStateOf(false) }
            if (i >= qs.size) {
                EmptyState(if (right * 2 >= qs.size) stringResource(Res.string.practice_great) else stringResource(Res.string.practice_keepGoing),
                    title = stringResource(Res.string.practice_score, right.toString(), qs.size.toString()),
                    action = stringResource(Res.string.practice_again), onAction = { round++ })
                return@LoadView
            }
            val q = qs[i]
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Space.l), verticalArrangement = Arrangement.spacedBy(Space.m)) {
                QuestionCard(q, i, qs.size, given, { given = it }, enabled = result == null && !busy)
                result?.let { r ->
                    Card(colors = CardDefaults.cardColors(containerColor = if (r.correct) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer),
                        modifier = Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite }) {
                        Column(Modifier.padding(Space.l)) {
                            Text(stringResource(if (r.correct) Res.string.practice_right else Res.string.practice_wrong), style = MaterialTheme.typography.titleMedium)
                            if (!r.correct) Text("${stringResource(Res.string.practice_answerIs)} ${answerText(q, r.answer)}")
                            if (r.explanation.isNotBlank()) Text(r.explanation)
                            if (r.answerFrom == "ai") Text(stringResource(Res.string.practice_aiAnswer), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
                error?.let { Text(errorText(it), color = MaterialTheme.colorScheme.error) }
                if (result == null) PrimaryButton(stringResource(Res.string.practice_check), {
                    busy = true
                    scope.launch {
                        try {
                            val r = learn.answer(who.accountId, q.id, given.trim())
                            if (r.correct) right++
                            result = r
                        } catch (e: AppException) { error = e } finally { busy = false }
                    }
                }, busy = busy, enabled = given.isNotBlank())
                else PrimaryButton(stringResource(if (i == qs.lastIndex) Res.string.practice_finish else Res.string.practice_next), { i++ })
            }
        }
    }
}

/** A timed exam: every question on one page, hand in at the end or when time runs out. */
@Composable
fun MockScreen(d: Dest.Mock, who: Who, back: () -> Unit) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    val (state, retry) = rememberCall(d) { learn.startMock(who.accountId, d.paper, d.subject) }
    var result by remember { mutableStateOf<Load<MockResult>?>(null) }
    Page(d.title, back) {
        val r = result
        if (r != null) return@Page MockResultView(r, (state as? Load.Ready)?.value, back)
        LoadView(state, retry) { exam ->
            val answers = remember(exam) { mutableStateMapOf<Long, String>() }
            val started = remember(exam) { Clock.System.now() }
            var left by remember(exam) { mutableLongStateOf(exam.minutes * 60L) }
            var asking by remember { mutableStateOf(false) }
            val handIn = {
                result = Load.Loading
                scope.launch {
                    result = try { Load.Ready(learn.submitMock(who.accountId, exam, Clock.System.now() - started, answers)) } catch (e: AppException) { Load.Failed(e) }
                }
                Unit
            }
            LaunchedEffect(exam) {
                while (left > 0) { delay(1000); left = exam.minutes * 60L - (Clock.System.now() - started) }
                handIn()
            }
            Column(Modifier.fillMaxSize()) {
                Text("${left / 60}:${(left % 60).toString().padStart(2, '0')} · " + stringResource(Res.string.mock_answered, answers.size.toString(), exam.questions.size.toString()),
                    Modifier.padding(horizontal = Space.l), style = MaterialTheme.typography.titleMedium,
                    color = if (left < 300) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface)
                LazyColumn(Modifier.weight(1f), contentPadding = androidx.compose.foundation.layout.PaddingValues(Space.l), verticalArrangement = Arrangement.spacedBy(Space.xl)) {
                    itemsIndexed(exam.questions, key = { _, q -> q.id }) { i, q ->
                        QuestionCard(q, i, exam.questions.size, answers[q.id].orEmpty(), { v -> if (v.isBlank()) answers.remove(q.id) else answers[q.id] = v }, enabled = true)
                    }
                }
                PrimaryButton(stringResource(Res.string.mock_handIn), { if (answers.size < exam.questions.size) asking = true else handIn() }, Modifier.padding(Space.l))
            }
            if (asking) AlertDialog(onDismissRequest = { asking = false },
                text = { Text(stringResource(Res.string.mock_confirm, (exam.questions.size - answers.size).toString())) },
                confirmButton = { TextButton(onClick = { asking = false; handIn() }) { Text(stringResource(Res.string.mock_handIn)) } },
                dismissButton = { TextButton(onClick = { asking = false }) { Text(stringResource(Res.string.app_back)) } })
        }
    }
}

@Composable
private fun MockResultView(r: Load<MockResult>, exam: MockExam?, back: () -> Unit) {
    when (r) {
        Load.Loading, Load.Empty -> LoadingState()
        // shortcut: a failed hand-in is not kept for a later retry; the pupil sees the error and can go back.
        is Load.Failed -> ErrorState(r.error, back)
        is Load.Ready -> {
            val res = r.value
            val byId = exam?.questions?.associateBy { it.id }.orEmpty()
            LazyColumn(contentPadding = androidx.compose.foundation.layout.PaddingValues(Space.l), verticalArrangement = Arrangement.spacedBy(Space.s)) {
                item {
                    val pct = if (res.total > 0) res.score * 100 / res.total else 0
                    Text(stringResource(Res.string.mock_score, res.score.toString(), res.total.toString(), pct.toString()), style = MaterialTheme.typography.headlineSmall)
                }
                res.units.forEach { u -> item { Text("${stringResource(Res.string.mock_unit)}: ${u.unit.ifBlank { "-" }} · ${u.right}/${u.total}") } }
                itemsIndexed(res.results) { i, x ->
                    val q = byId[x.id]
                    Card(colors = CardDefaults.cardColors(containerColor = if (x.correct) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer)) {
                        Column(Modifier.padding(Space.m)) {
                            Text("${stringResource(Res.string.mock_q, (i + 1).toString())}: ${q?.stem.orEmpty()}", style = MaterialTheme.typography.bodyMedium)
                            if (!x.correct) Text("${stringResource(Res.string.practice_answerIs)} ${q?.let { answerText(it, x.answer) } ?: x.answer}", style = MaterialTheme.typography.bodySmall)
                            if (x.explanation.isNotBlank()) Text(x.explanation, style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
                item { PrimaryButton(stringResource(Res.string.mock_another), back) }
            }
        }
    }
}

/** Ask me more: the AI teacher answers only from the book pages it finds; or send the question to the teacher. */
@Composable
fun AskScreen(d: Dest.Ask, who: Who, go: (Dest) -> Unit, back: () -> Unit) {
    val learn = koinInject<Learn>()
    val scope = rememberCoroutineScope()
    var q by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var answer by remember { mutableStateOf<Explained?>(null) }
    var error by remember { mutableStateOf<AppException?>(null) }
    var sent by remember { mutableStateOf(false) }
    Page(stringResource(Res.string.ask_title), back, busy) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Space.l), verticalArrangement = Arrangement.spacedBy(Space.m)) {
            Text(stringResource(Res.string.ask_lead), style = MaterialTheme.typography.bodyMedium)
            if (d.context.isNotBlank()) Text(d.context, style = MaterialTheme.typography.labelLarge)
            OutlinedTextField(q, { q = it.take(200) }, Modifier.fillMaxWidth(), label = { Text(stringResource(Res.string.ask_label)) }, minLines = 2)
            PrimaryButton(stringResource(Res.string.ask_explain), {
                busy = true; error = null; sent = false
                scope.launch {
                    try { answer = learn.explain(who.accountId, q.trim(), who.grade, who.lang) } catch (e: AppException) { error = e } finally { busy = false }
                }
            }, busy = busy, enabled = q.isNotBlank())
            error?.let { Text(errorText(it), color = MaterialTheme.colorScheme.error) }
            answer?.let { a ->
                if (a.answer != null) Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(Space.l)) {
                        Text(stringResource(Res.string.ask_aiChip), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.tertiary)
                        Text(a.answer.orEmpty(), style = MaterialTheme.typography.bodyLarge)
                        Text(stringResource(Res.string.ask_aiNote), style = MaterialTheme.typography.labelSmall)
                    }
                } else Text(stringResource(if (a.picks.isEmpty()) Res.string.ask_none else Res.string.ask_aiNone))
                if (a.picks.isNotEmpty()) Text(stringResource(Res.string.ask_fromBooks), style = MaterialTheme.typography.titleSmall)
                a.picks.forEach { p -> RowCard(stringResource(Res.string.ask_page, p.title, p.n.toString()), p.text) { go(Dest.Reader(p.docId, p.n, p.title)) } }
                if (sent) Text(stringResource(Res.string.ask_sent))
                else OutlinedButton(onClick = {
                    scope.launch { try { learn.forward(who.accountId, q.trim()); sent = true } catch (e: AppException) { error = e } }
                }) { Text(stringResource(Res.string.ask_send)) }
            }
        }
    }
}

/** Past papers of the pupil's grade: open one to sit it on paper, then save the time and mark. */
@Composable
fun PapersScreen(who: Who, go: (Dest) -> Unit, back: () -> Unit) {
    val grade = who.grade ?: 1
    val path = Paths.papers(grade, who.lang)
    val papers = rememberCached(who.accountId, path, Papers.serializer()) { it.papers.isEmpty() }
    val more = rememberPager(who.accountId, path, (papers.state as? Load.Ready)?.value?.nextCursor, Papers.serializer(), { it.papers }, { it.nextCursor })
    Page(stringResource(Res.string.papers_title), back) {
        LoadView(papers.state, papers.retry, empty = { EmptyState(stringResource(Res.string.papers_none)) }) { p ->
            LazyColumn {
                item { Text(stringResource(Res.string.papers_howTo), Modifier.padding(Space.l), style = MaterialTheme.typography.bodyMedium) }
                (p.papers + more.rows).distinctBy { it.id }.forEach { x ->
                    item(key = x.id) {
                        val sub = listOfNotNull(subjectName(x.subject), x.year?.toString(), keyed("papers.kind.${x.kind}", x.kind),
                            x.best?.let { stringResource(Res.string.papers_best, it.toString()) }).joinToString(" · ")
                        RowCard(x.title, sub) { go(Dest.Reader(x.id, 1, x.title, paper = true)) }
                    }
                }
                item { MoreButton(more) }
            }
        }
    }
}

/** Activity tasks, one at a time; a wrong tap says "try again" and counts as a miss for the score. */
@Composable
fun ActivityRunner(tasks: List<Task>, lang: String, rand: kotlin.random.Random = kotlin.random.Random.Default) {
    if (tasks.isEmpty()) return EmptyState(stringResource(Res.string.lesson_none))
    val pics = rememberPics()
    var i by rememberSaveable { mutableIntStateOf(0) }
    var firstTry by rememberSaveable { mutableIntStateOf(0) }
    if (i >= tasks.size) return EmptyState(stringResource(Res.string.activity_done, firstTry.toString(), tasks.size.toString()),
        title = stringResource(Res.string.lesson_didDone), action = stringResource(Res.string.practice_again), onAction = { i = 0; firstTry = 0 })
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Space.l), verticalArrangement = Arrangement.spacedBy(Space.m)) {
        if (tasks.size > 1) Text(stringResource(Res.string.activity_progress, (i + 1).toString(), tasks.size.toString()), style = MaterialTheme.typography.labelLarge)
        TaskView(tasks[i], pics, lang, key = i, rand = rand) { clean -> if (clean) firstTry++; i++ }
    }
}

@Composable
fun Label(s: String, pics: Map<String, Pic>, lang: String, big: Boolean = false) {
    val p = lk.eudora.lms.core.learn.picKey(s)?.let { pics[it] }
    if (p == null) return Text(s)
    Column {
        AsyncImage(p.url, null, Modifier.fillMaxWidth(if (big) 1f else 0.5f).aspectRatio(p.w.toFloat() / p.h))
        Text(p.name(lang))
    }
}
