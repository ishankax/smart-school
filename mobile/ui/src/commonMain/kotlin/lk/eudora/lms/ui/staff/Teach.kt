package lk.eudora.lms.ui.staff

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.FilterChip
import androidx.compose.material3.ListItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import io.ktor.http.HttpMethod
import kotlinx.coroutines.launch
import kotlinx.serialization.KSerializer
import lk.eudora.lms.core.model.ClassCompetencies
import lk.eudora.lms.core.model.ClassDetail
import lk.eudora.lms.core.model.ClassGroups
import lk.eudora.lms.core.model.ClassMarks
import lk.eudora.lms.core.model.ClassTasks
import lk.eudora.lms.core.model.SaveComment
import lk.eudora.lms.core.model.SaveLevel
import lk.eudora.lms.core.model.SaveMark
import lk.eudora.lms.core.model.SaveTaskStatus
import lk.eudora.lms.core.model.Days
import lk.eudora.lms.core.model.RecordWeek
import lk.eudora.lms.core.model.SaveRecord
import lk.eudora.lms.core.model.TermPlan
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.core.net.ApiJson
import lk.eudora.lms.core.sync.Outbox
import lk.eudora.lms.ui.components.EmptyState
import lk.eudora.lms.ui.components.LoadView
import lk.eudora.lms.ui.components.PrimaryButton
import lk.eudora.lms.ui.learn.SectionTitle
import lk.eudora.lms.ui.learn.Who
import lk.eudora.lms.ui.learn.keyed
import lk.eudora.lms.ui.learn.keyedF
import lk.eudora.lms.ui.learn.rememberCached
import lk.eudora.lms.ui.learn.subjectName
import lk.eudora.lms.ui.theme.Space
import org.koin.compose.koinInject

// Class sections beyond the register (design 2026-12-12 part 6): marks, competencies, term plan, groups and group
// tasks. Same Worker paths and bodies as the website's class page (public/views/class.js). Every write goes through
// the outbox, so a teacher can mark in a classroom with no signal and it is sent later.

/** Section keys, in order; their names are the website's class.tab.* strings. */
val CLASS_SECTIONS = listOf("attendance", "record", "marks", "competencies", "plan", "groups")

@Composable
fun SectionChips(current: String, pick: (String) -> Unit) =
    Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.xs)) {
        CLASS_SECTIONS.forEach { k -> FilterChip(k == current, { pick(k) }, { Text(keyed("class.tab.$k", k)) }) }
    }

/** Queues one write for this account and sends it now if the network is up. */
@Composable
private fun rememberWriter(who: Who): (String, String, String) -> Unit {
    val outbox = koinInject<Outbox>()
    val scope = rememberCoroutineScope()
    return { kind, path, body -> scope.launch { outbox.enqueue(who.accountId, kind, HttpMethod.Post, path, body); outbox.drain(who.accountId) } }
}

private fun <T> json(s: KSerializer<T>, v: T) = ApiJson.encodeToString(s, v)

@Composable
private fun TermChips(term: Int, pick: (Int) -> Unit) =
    Row(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.xs)) {
        (1..3).forEach { k -> FilterChip(k == term, { pick(k) }, { Text(keyedF("class.term", "Term $k", k)) }) }
    }

@Composable
private fun Note(text: String) = Text(text, Modifier.padding(horizontal = Space.l, vertical = Space.xs))

/** Term marks per subject (0-100, optional) and the report comment, saved together with one button. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MarksPane(who: Who, classId: Long, cd: ClassDetail) {
    var term by rememberSaveable { mutableIntStateOf(1) }
    TermChips(term) { term = it }
    Note(keyed("marks.lead", "Marks are optional. Enter whole numbers from 0 to 100."))
    val m = rememberCached(who.accountId, "classes/$classId/marks?term=$term", ClassMarks.serializer())
    val write = rememberWriter(who)
    LoadView(m.state, m.retry) { r ->
        val was = remember(r) { r.marks.associate { "${it.userId}|${it.subject}" to (it.mark?.toString() ?: "") } }
        val wasNote = remember(r) { r.comments.associate { it.userId to it.comment } }
        val marks = remember(r) { mutableStateMapOf<String, String>().apply { putAll(was) } }
        val notes = remember(r) { mutableStateMapOf<Long, String>().apply { putAll(wasNote) } }
        var bad by remember(r) { mutableStateOf(false) }
        var saved by remember(r) { mutableStateOf(false) }
        cd.students.forEach { p ->
            Text(p.name, Modifier.padding(start = Space.l, top = Space.m), fontWeight = FontWeight.Bold)
            FlowRow(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.xs)) {
                r.subjects.forEach { sub ->
                    val k = "${p.id}|$sub"
                    OutlinedTextField(marks[k] ?: "", { v -> if (v.length <= 3 && v.all(Char::isDigit)) { marks[k] = v; saved = false } },
                        Modifier.width(128.dp), label = { Text(subjectName(sub)) }, singleLine = true,
                        isError = (marks[k] ?: "").let { it.isNotEmpty() && it.toInt() > 100 },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                }
            }
            OutlinedTextField(notes[p.id] ?: "", { if (it.length <= 600) { notes[p.id] = it; saved = false } },
                Modifier.fillMaxWidth().padding(horizontal = Space.l), label = { Text(keyed("marks.comment", "Comment")) }, minLines = 2)
        }
        if (cd.students.isEmpty()) Note(keyed("class.noStudents", "No children in this class yet."))
        if (bad) Note(keyed("marks.bad", "Enter a whole number from 0 to 100."))
        if (cd.students.isNotEmpty()) PrimaryButton(if (saved) keyed("act.saved", "Saved") else keyed("act.save", "Save"),
            modifier = Modifier.padding(Space.l), onClick = {
                bad = marks.values.any { it.isNotEmpty() && it.toInt() > 100 }
                if (bad) return@PrimaryButton
                marks.filter { (k, v) -> v != (was[k] ?: "") }.forEach { (k, v) ->
                    val (u, sub) = k.split('|', limit = 2)
                    write("mark", "classes/$classId/marks", json(SaveMark.serializer(), SaveMark(term, u.toLong(), sub, v.toIntOrNull())))
                }
                notes.filter { (u, v) -> v != (wasNote[u] ?: "") }.forEach { (u, v) ->
                    write("comment", "classes/$classId/comments", json(SaveComment.serializer(), SaveComment(term, u, v)))
                }
                saved = true
            })
    }
}

/** NIE competencies: one at a time, one level per child; tap a level again to clear it. Saved on each tap. */
@Composable
fun CompetencyPane(who: Who, classId: Long, cd: ClassDetail) {
    val r = rememberCached(who.accountId, "classes/$classId/competencies", ClassCompetencies.serializer(), isEmpty = { it.competencies.isEmpty() })
    val write = rememberWriter(who)
    LoadView(r.state, r.retry, empty = { EmptyState(keyed("comp.noList", "The competency list for this grade is not loaded yet.")) }) { c ->
        var at by rememberSaveable { mutableIntStateOf(0) }
        val k = c.competencies[at.coerceIn(0, c.competencies.lastIndex)]
        val levels = remember(c) { mutableStateMapOf<String, String>().apply { c.levels.forEach { l -> l.level?.let { put("${l.userId}|${l.competencyId}", it) } } } }
        Row(Modifier.fillMaxWidth().padding(horizontal = Space.s), verticalAlignment = Alignment.CenterVertically) {
            TextButton({ at = (at - 1).coerceAtLeast(0) }, enabled = at > 0) { Text("‹") }
            Text("${k.num}. ${if (who.lang == "si") k.textSi else k.textEn ?: k.textSi}", Modifier.weight(1f))
            TextButton({ at = (at + 1).coerceAtMost(c.competencies.lastIndex) }, enabled = at < c.competencies.lastIndex) { Text("›") }
        }
        cd.students.forEach { p ->
            val key = "${p.id}|${k.id}"
            ListItem(supportingContent = {
                Row(horizontalArrangement = Arrangement.spacedBy(Space.xs)) {
                    listOf("far", "near", "proficient").forEach { l ->
                        FilterChip(levels[key] == l, {
                            val level = if (levels[key] == l) null else l
                            if (level == null) levels.remove(key) else levels[key] = level
                            write("level", "classes/$classId/competencies", json(SaveLevel.serializer(), SaveLevel(p.id, k.id, level)))
                        }, { Text(keyed("comp.$l", l)) })
                    }
                }
            }) { Text(p.name) }
        }
        if (cd.students.isEmpty()) Note(keyed("class.noStudents", "No children in this class yet."))
    }
}

/**
 * Record book: one week of planned lessons, each marked done, partly or not done with an optional note; saved on
 * each tap (a note goes with the next tap). Days are Sri Lanka dates (UTC+5:30).
 */
@Composable
fun RecordPane(who: Who, classId: Long) {
    val clock = koinInject<Clock>()
    val today = remember { (clock.now() + 19_800) / 86_400 }
    var week by rememberSaveable { mutableStateOf(Days.monday(today)) }
    val from = Days.format(week)
    val to = Days.format(week + 6)
    Row(Modifier.fillMaxWidth().padding(horizontal = Space.s), verticalAlignment = Alignment.CenterVertically) {
        TextButton({ week -= 7 }) { Text("‹ " + keyed("class.prevWeek", "Previous week")) }
        Text(keyed("class.week", "Week of") + " " + from, Modifier.weight(1f))
        TextButton({ week += 7 }) { Text(keyed("class.nextWeek", "Next week") + " ›") }
    }
    val r = rememberCached(who.accountId, "classes/$classId/record?from=$from&to=$to", RecordWeek.serializer(),
        isEmpty = { w -> w.days.all { it.units.isEmpty() } })
    val write = rememberWriter(who)
    LoadView(r.state, r.retry, empty = { EmptyState(keyed("class.noPlanWeek", "No lessons planned this week. Set the term dates in the term plan first.")) }) { w ->
        val status = remember(w) { mutableStateMapOf<String, String>().apply { w.entries.forEach { put("${it.day}|${it.unitId}", it.status) } } }
        val notes = remember(w) { mutableStateMapOf<String, String>().apply { w.entries.forEach { e -> e.note?.let { put("${e.day}|${e.unitId}", it) } } } }
        w.days.filter { it.units.isNotEmpty() }.forEach { d ->
            SectionTitle(d.day)
            d.units.forEach { u ->
                val k = "${d.day}|${u.id}"
                Text(subjectName(u.subject) + " · " + u.title, Modifier.padding(start = Space.l, top = Space.s), fontWeight = FontWeight.Bold)
                Row(Modifier.padding(horizontal = Space.l), horizontalArrangement = Arrangement.spacedBy(Space.xs)) {
                    listOf("done", "partly", "not").forEach { st ->
                        FilterChip(status[k] == st, {
                            status[k] = st
                            val note = notes[k]?.trim()?.takeIf { it.isNotEmpty() }
                            write("record", "classes/$classId/record", json(SaveRecord.serializer(), SaveRecord(d.day, u.id, st, note)))
                        }, { Text(keyed("rec.$st", st)) })
                    }
                }
                OutlinedTextField(notes[k] ?: "", { if (it.length <= 500) notes[k] = it },
                    Modifier.fillMaxWidth().padding(horizontal = Space.l), label = { Text(keyed("class.note", "Note (optional)")) }, singleLine = true)
            }
        }
    }
}

/** The term plan, read-only here: term dates and moving a lesson stay on the website. */
@Composable
fun PlanPane(who: Who, classId: Long) {
    var term by rememberSaveable { mutableIntStateOf(1) }
    TermChips(term) { term = it }
    val r = rememberCached(who.accountId, "classes/$classId/plan?term=$term", TermPlan.serializer())
    LoadView(r.state, r.retry) { p ->
        if (p.needsDates) { Note(keyed("class.needDates", "Enter this term's start and end dates to see the plan.")); return@LoadView }
        Note(keyedF("class.planLead", "${p.schoolDays} school days.", p.schoolDays))
        p.units.groupBy { it.subject }.forEach { (sub, units) ->
            SectionTitle(subjectName(sub))
            units.forEach { u ->
                ListItem(supportingContent = { Text(listOfNotNull(u.day, u.periods?.let { keyedF("class.periods", "$it periods", it) }).joinToString(" · ")) }) { Text(u.title) }
            }
        }
        Note(keyed("board.planWeb", "Change term dates and lesson days on the website."))
    }
}

/** Groups and their group tasks (practicals): done, partly or not per group, tap again to clear. */
@Composable
fun GroupsPane(who: Who, classId: Long) {
    val g = rememberCached(who.accountId, "classes/$classId/groups", ClassGroups.serializer(), isEmpty = { it.groups.isEmpty() })
    val t = rememberCached(who.accountId, "classes/$classId/tasks", ClassTasks.serializer())
    val write = rememberWriter(who)
    LoadView(g.state, g.retry, empty = { Column { Note(keyed("grp.none", "No groups yet.")); Note(keyed("board.groupsWeb", "Make groups and add group tasks on the website.")) } }) { gs ->
        SectionTitle(keyed("class.tab.groups", "Groups"))
        gs.groups.forEach { gr -> ListItem(supportingContent = { Text(gr.members.joinToString(", ") { it.name }) }) { Text(keyedF("grp.n", "Group ${gr.num}", gr.num)) } }
        LoadView(t.state, t.retry) { ts ->
            SectionTitle(keyed("class.tab.tasks", "Group tasks"))
            if (ts.tasks.isEmpty()) Note(keyed("task.none", "No tasks yet."))
            val status = remember(ts) { mutableStateMapOf<String, String>().apply { ts.status.forEach { put("${it.taskId}|${it.groupId}", it.status) } } }
            ts.tasks.forEach { task ->
                Text(task.title, Modifier.padding(start = Space.l, top = Space.m), fontWeight = FontWeight.Bold)
                task.due?.let { Note(keyedF("task.dueOn", "Due $it", it)) }
                task.materials?.takeIf { it.isNotBlank() }?.let { Note("${keyed("task.materials", "Materials")}: $it") }
                gs.groups.forEach { gr ->
                    val key = "${task.id}|${gr.id}"
                    ListItem(supportingContent = {
                        Row(horizontalArrangement = Arrangement.spacedBy(Space.xs)) {
                            listOf("done", "partly", "not").forEach { s ->
                                FilterChip(status[key] == s, {
                                    val v = if (status[key] == s) null else s
                                    if (v == null) status.remove(key) else status[key] = v
                                    write("task", "classes/$classId/tasks/${task.id}/status", json(SaveTaskStatus.serializer(), SaveTaskStatus(gr.id, v)))
                                }, { Text(keyed("rec.$s", s)) })
                            }
                        }
                    }) { Text(keyedF("grp.n", "Group ${gr.num}", gr.num)) }
                }
            }
        }
    }
}
