package lk.eudora.lms.ui.learn

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.ImeAction
import lk.eudora.lms.core.data.SessionState
import lk.eudora.lms.core.learn.Paths
import lk.eudora.lms.core.model.Curriculum
import lk.eudora.lms.core.model.Library
import lk.eudora.lms.core.model.MockList
import lk.eudora.lms.core.model.Practice
import lk.eudora.lms.core.model.PracticeMe
import lk.eudora.lms.core.model.Progress
import lk.eudora.lms.core.model.Scores
import lk.eudora.lms.ui.components.EmptyState
import lk.eudora.lms.ui.components.Load
import lk.eudora.lms.ui.components.LoadView
import lk.eudora.lms.ui.res.*
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.painterResource
import org.jetbrains.compose.resources.stringResource

/** The signed-in pupil as the learning screens need them. grade is null until a parent or teacher sets it. */
data class Who(val accountId: Long, val name: String, val grade: Int?, val lang: String, val child: Boolean)

fun SessionState.who(): Who {
    val u = me?.user
    val lang = (u?.lang ?: account.lang).takeIf { it in setOf("si", "en", "ta") } ?: "si"
    return Who(account.user_id, u?.name ?: account.name, u?.grade ?: account.grade?.toInt(), lang, account.is_child == 1L)
}

/** Places the learning screens open; AppRoot pushes them on its back stack. */
sealed interface Dest {
    data class UnitPage(val id: String, val title: String) : Dest
    data class Reader(val docId: String, val page: Int = 1, val title: String = "", val paper: Boolean = false) : Dest
    data class Round(val subject: String, val unit: String? = null, val missed: Boolean = false) : Dest
    data class Mock(val title: String, val paper: String? = null, val subject: String? = null) : Dest
    data class Ask(val context: String = "") : Dest
    data object Papers : Dest
    data class Thread(val child: Long, val classId: Long, val title: String) : Dest
    /** Parent forms: "addChild" or "linkChild". */
    data class Form(val kind: String) : Dest
    data class Klass(val id: Long, val name: String, val messages: Boolean = false) : Dest
    data class TeacherThread(val classId: Long, val child: Long, val name: String) : Dest
    /** A lab or the video player in the in-app web pane. */
    /** signedIn: the page runs as this account (board mode and remote need the teacher's session). */
    data class Web(val title: String, val url: String, val signedIn: Boolean = false) : Dest
}

@Composable
private fun NoGrade() = EmptyState(stringResource(Res.string.app_noGrade))

private fun <T> Load<T>.isStale() = this is Load.Ready && stale

@Composable
fun HomeTab(who: Who, go: (Dest) -> Unit) {
    val progress = rememberCached(who.accountId, Paths.progress(who.accountId), Progress.serializer())
    val me = rememberCached(who.accountId, Paths.PRACTICE_ME, PracticeMe.serializer())
    LoadView(progress.state, progress.retry) { p ->
        LazyColumn {
            item { SectionTitle(stringResource(Res.string.home_hello, who.name.substringBefore(' '))) }
            item {
                val next = p.next
                if (next == null) RowCard(stringResource(Res.string.progress_next), stringResource(if (p.done > 0) Res.string.progress_allDone else Res.string.progress_notStarted)) { go(Dest.Papers) }
                else RowCard(stringResource(Res.string.student_today), "${subjectName(next.subject)} · ${next.title}") { go(Dest.UnitPage(next.id, next.title)) }
            }
            item { Text(stringResource(Res.string.progress_week, p.doneThisWeek.toString(), p.pagesThisWeek.toString()), Modifier.padding(horizontal = Space.l, vertical = Space.s)) }
            (me.state as? Load.Ready)?.value?.let { m ->
                item {
                    RowCard(stringResource(Res.string.practice_daily, m.today.toString(), m.goal.toString()),
                        if (m.streak > 0) stringResource(Res.string.practice_streak, m.streak.toString()) else stringResource(Res.string.practice_startHint),
                        progress = m.today.toFloat() / m.goal.coerceAtLeast(1)) {
                        go(m.weakest?.let { Dest.Round(it) } ?: Dest.Papers)
                    }
                }
            }
            item { OutlinedButton(onClick = { go(Dest.Ask()) }, modifier = Modifier.padding(Space.l)) { Text(stringResource(Res.string.ask_title)) } }
        }
    }
}

/** Curriculum: subject chips, then the units of that subject by term. */
@Composable
fun LearnTab(who: Who, go: (Dest) -> Unit) {
    val grade = who.grade ?: return NoGrade()
    val cur = rememberCached(who.accountId, Paths.curriculum(grade, who.lang), Curriculum.serializer()) { it.syllabi.isEmpty() }
    var pick by rememberSaveable { mutableStateOf<String?>(null) }
    LoadView(cur.state, cur.retry, empty = { EmptyState(stringResource(Res.string.student_noSubjects)) }) { c ->
        val subject = c.syllabi.firstOrNull { it.subject == pick } ?: c.syllabi.first()
        Column {
            Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                c.syllabi.forEach { s -> FilterChip(selected = s.subject == subject.subject, onClick = { pick = s.subject }, label = { Text(subjectName(s.subject)) }) }
            }
            LazyColumn {
                subject.units.groupBy { it.term }.toSortedMap().forEach { (term, units) ->
                    item { SectionTitle(stringResource(Res.string.cur_term, term.toString())) }
                    items(units, key = { it.id }) { u ->
                        val pages = if (u.fromPage != null && u.toPage != null) stringResource(Res.string.cur_pages, u.fromPage.toString(), u.toPage.toString()) else null
                        RowCard("${u.ord}. ${u.title}", pages) { go(Dest.UnitPage(u.id, u.title)) }
                    }
                }
            }
        }
    }
}

/** Practice by subject, the mock exams and the past papers. */
@Composable
fun PracticeTab(who: Who, go: (Dest) -> Unit) {
    val grade = who.grade ?: return NoGrade()
    val subjects = rememberCached(who.accountId, Paths.practiceSubjects(grade, who.lang), Practice.serializer()) { it.subjects.isEmpty() }
    val mock = rememberCached(who.accountId, Paths.mock(grade, who.lang), MockList.serializer())
    LoadView(subjects.state, subjects.retry, empty = { EmptyState(stringResource(Res.string.practice_none)) }) { p ->
        LazyColumn {
            item { Text(stringResource(Res.string.practice_intro), Modifier.padding(Space.l), style = MaterialTheme.typography.bodyMedium) }
            items(p.subjects, key = { it.subject }) { s ->
                Card(Modifier.fillMaxWidth().padding(horizontal = Space.l, vertical = Space.xs)) {
                    Column(Modifier.padding(Space.l)) {
                        Text(subjectName(s.subject), style = MaterialTheme.typography.titleMedium)
                        Text(stringResource(Res.string.practice_count, s.total.toString(), s.mastered.toString()), style = MaterialTheme.typography.bodyMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                            AssistChip(onClick = { go(Dest.Round(s.subject)) }, label = { Text(stringResource(Res.string.practice_start)) })
                            if (s.done > s.mastered) AssistChip(onClick = { go(Dest.Round(s.subject, missed = true)) }, label = { Text(stringResource(Res.string.practice_missed)) })
                        }
                    }
                }
            }
            (mock.state as? Load.Ready)?.value?.let { m ->
                if (m.subjects.isNotEmpty() || m.papers.isNotEmpty()) item { SectionTitle(stringResource(Res.string.mock_title)) }
                items(m.subjects, key = { "s-" + it.subject }) { s ->
                    val name = subjectName(s.subject)
                    RowCard("${stringResource(Res.string.mock_mixed)}: $name", stringResource(Res.string.mock_size, minOf(s.questions, m.mixed).toString(), m.mixedMinutes.toString())) {
                        go(Dest.Mock(name, subject = s.subject))
                    }
                }
                items(m.papers, key = { "p-" + it.id }) { x ->
                    RowCard(x.title, stringResource(Res.string.mock_size, x.questions.toString(), x.minutes.toString())) { go(Dest.Mock(x.title, paper = x.id)) }
                }
            }
            item { RowCard(stringResource(Res.string.papers_title)) { go(Dest.Papers) } }
        }
    }
}

/** Books and papers: my grade or all, with full-text search inside the pages. */
@Composable
fun LibraryTab(who: Who, go: (Dest) -> Unit) {
    var text by rememberSaveable { mutableStateOf("") }
    var query by rememberSaveable { mutableStateOf("") }
    var mine by rememberSaveable { mutableStateOf(who.grade != null) }
    val path = Paths.library(query, who.grade?.takeIf { mine })
    val lib = rememberCached(who.accountId, path, Library.serializer())
    val more = rememberPager(who.accountId, path, (lib.state as? Load.Ready)?.value?.nextCursor, Library.serializer(), { it.documents }, { it.nextCursor })
    Column {
        OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth().padding(horizontal = Space.l), singleLine = true,
            label = { Text(stringResource(Res.string.lib_searchHint)) },
            leadingIcon = { Icon(painterResource(Res.drawable.ic_search), null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { query = text.trim() }))
        if (query.isEmpty() && who.grade != null) Row(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
            FilterChip(mine, { mine = true }, { Text(stringResource(Res.string.app_myGrade)) })
            FilterChip(!mine, { mine = false }, { Text(stringResource(Res.string.lib_allGrades)) })
        }
        LoadView(lib.state, lib.retry) { l ->
            if (query.isNotEmpty()) {
                if (l.hits.isEmpty()) EmptyState(stringResource(Res.string.lib_noHits))
                else LazyColumn {
                    item { SectionTitle(stringResource(Res.string.lib_hits, l.hits.size.toString())) }
                    items(l.hits, key = { "${it.id}/${it.n}" }) { h -> RowCard("${h.title} · ${stringResource(Res.string.lib_pageN, h.n.toString())}", h.snippet) { go(Dest.Reader(h.id, h.n, h.title)) } }
                }
            } else {
                // Each page keeps the server's order (grade, kind, title), so "Show more" adds to the end.
                val docs = (l.documents + more.rows).distinctBy { it.id }.filter { !mine || it.grade == who.grade }
                if (docs.isEmpty()) EmptyState(stringResource(Res.string.lib_none))
                else LazyColumn {
                    items(docs, key = { it.id }) { d ->
                        RowCard(d.title, "${keyed("kind.${d.kind}", d.kind)} · ${stringResource(Res.string.lib_pages, d.pages.toString())}") { go(Dest.Reader(d.id, 1, d.title)) }
                    }
                    item { MoreButton(more) }
                }
            }
        }
    }
}

/** Stars: week points, best games, badges and the class board. The Me tab adds account settings under it. */
@Composable
fun StarsPane(who: Who) {
    val scores = rememberCached(who.accountId, Paths.SCORES, Scores.serializer())
    val progress = rememberCached(who.accountId, Paths.progress(who.accountId), Progress.serializer())
    Column {
        (scores.state as? Load.Ready)?.value?.let { s ->
            Card(Modifier.fillMaxWidth().padding(Space.l), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)) {
                Column(Modifier.padding(Space.l)) {
                    Text(stringResource(Res.string.scores_weekPoints, s.week.toString()), style = MaterialTheme.typography.titleMedium)
                    Text(stringResource(Res.string.scores_resets), style = MaterialTheme.typography.bodySmall)
                }
            }
            s.klass?.let { c ->
                SectionTitle(stringResource(Res.string.scores_classWeek, c.name))
                s.board.forEachIndexed { i, r ->
                    Text("${i + 1}. ${r.name} · ${r.points}", Modifier.padding(horizontal = Space.l, vertical = Space.xs),
                        style = if (r.me) MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium)
                }
            }
        }
        (progress.state as? Load.Ready)?.value?.let { p ->
            SectionTitle(stringResource(Res.string.app_badges))
            if (p.streak > 0) Text("${p.streak} ${stringResource(Res.string.badges_streak)}", Modifier.padding(horizontal = Space.l))
            FlowRow(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                BADGES.forEach { b ->
                    val got = b in p.badges
                    AssistChip(onClick = {}, enabled = got, label = { Text(keyed("badge.$b", b) + if (got) "" else " (${stringResource(Res.string.badges_locked)})") })
                }
            }
        }
        if (scores.state.isStale() || scores.state is Load.Failed) OutlinedButton(onClick = scores.retry, modifier = Modifier.padding(Space.l)) { Text(stringResource(Res.string.app_retry)) }
    }
}

/** Same order as lms_core::badges::BADGES. */
val BADGES = listOf("first-page", "pages-50", "pages-200", "first-lesson", "lessons-10", "first-game", "games-20", "three-stars", "all-games", "streak-3", "streak-7")
