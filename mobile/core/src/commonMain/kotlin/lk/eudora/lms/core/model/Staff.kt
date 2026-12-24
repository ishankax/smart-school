package lk.eudora.lms.core.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

// Shapes copied from the Worker (api/worker/src/{classes,board,orgs,practice}.rs).

@Serializable data class ClassRow(val id: Long, val orgId: Long = 0, val grade: Int? = null, val name: String, val lang: String = "si",
    val teacherId: Long? = null, val orgName: String? = null, val students: Int = 0)
@Serializable data class Classes(val classes: List<ClassRow> = emptyList())
@Serializable data class Pupil(val id: Long, val name: String, val username: String? = null, val grade: Int? = null)
@Serializable data class ClassDetail(val `class`: ClassRow, val students: List<Pupil> = emptyList())
@Serializable data class PupilMark(val userId: Long, val status: String)
@Serializable data class DayRegister(val day: String, val today: String = "", val markable: Boolean = false, val marks: List<PupilMark> = emptyList())
@Serializable data class MarkDay(val day: String, val marks: List<PupilMark>)
@Serializable data class ThreadRow(val childId: Long, val name: String, val count: Int = 0, val unread: Int = 0, val lastAt: Long? = null)
@Serializable data class Threads(val threads: List<ThreadRow> = emptyList())
@Serializable data class Notices(val notices: List<Notice> = emptyList())
@Serializable data class NewNotice(val title: String, val body: String, val day: String? = null)
@Serializable data class TeacherSend(val body: String, val kind: String = "msg")

@Serializable data class Member(val id: Long, val userId: Long, val name: String, val role: String, val scope: String = "", val status: String)
@Serializable data class Members(val members: List<Member> = emptyList(), val nextCursor: String? = null)

@Serializable data class DraftCount(val subject: String, val drafts: Int = 0)
@Serializable data class DraftLesson(val unit: String, val kind: String, val lang: String, val title: String = "", val grade: Int? = null,
    val subject: String = "", val chars: Int = 0)
@Serializable data class ReviewQueue(val subjects: List<DraftCount> = emptyList(), val questions: List<JsonElement> = emptyList(),
    val lessons: List<DraftLesson> = emptyList(), val pages: List<JsonElement> = emptyList())

// Class assessment and planning (Worker assess.rs, plan.rs, groups.rs). Requests carry no defaults: ApiJson leaves
// defaults and nulls out, and a missing mark or level means "clear it" on the server.
@Serializable data class TermMark(val userId: Long, val subject: String, val mark: Int? = null)
@Serializable data class TermComment(val userId: Long, val comment: String = "")
@Serializable data class ClassMarks(val term: Int = 1, val subjects: List<String> = emptyList(), val marks: List<TermMark> = emptyList(),
    val comments: List<TermComment> = emptyList())
@Serializable data class SaveMark(val term: Int, val userId: Long, val subject: String, val mark: Int?)
@Serializable data class SaveComment(val term: Int, val userId: Long, val comment: String)

@Serializable data class Competency(val id: String, val num: Int, val textSi: String = "", val textEn: String? = null)
@Serializable data class ClassLevel(val userId: Long, val competencyId: String, val level: String? = null)
@Serializable data class ClassCompetencies(val competencies: List<Competency> = emptyList(), val levels: List<ClassLevel> = emptyList())
@Serializable data class SaveLevel(val userId: Long, val competencyId: String, val level: String?)

@Serializable data class PlannedUnit(val id: String, val title: String, val subject: String, val periods: Int? = null, val day: String = "",
    val moved: Boolean = false)
@Serializable data class TermPlan(val term: Int = 1, val needsDates: Boolean = false, val start: String? = null, val end: String? = null,
    val schoolDays: Int = 0, val units: List<PlannedUnit> = emptyList())

@Serializable data class GroupMember(val id: Long, val name: String)
@Serializable data class ClassGroup(val id: Long, val num: Int, val members: List<GroupMember> = emptyList())
@Serializable data class ClassGroups(val mode: String? = null, val groups: List<ClassGroup> = emptyList())
@Serializable data class GroupTask(val id: Long, val kind: String = "practical", val title: String, val materials: String? = null,
    val steps: String? = null, val due: String? = null)
@Serializable data class TaskStatus(val taskId: Long, val groupId: Long, val status: String)
@Serializable data class ClassTasks(val tasks: List<GroupTask> = emptyList(), val status: List<TaskStatus> = emptyList())
@Serializable data class SaveTaskStatus(val groupId: Long, val status: String?)

/** GET classes/:id/record?from&to (at most 7 days): planned units per day and what the teacher recorded. */
@Serializable data class RecordUnit(val id: String, val title: String = "", val subject: String = "")
@Serializable data class RecordDay(val day: String, val units: List<RecordUnit> = emptyList())
@Serializable data class RecordEntry(val day: String, val unitId: String, val status: String, val note: String? = null)
@Serializable data class RecordWeek(val days: List<RecordDay> = emptyList(), val entries: List<RecordEntry> = emptyList())
/** POST classes/:id/record; status done, partly or not; note up to 500 characters. */
@Serializable data class SaveRecord(val day: String, val unitId: String, val status: String, val note: String? = null)

/** ISO dates without a date library: days since 1970-01-01 <-> "yyyy-mm-dd" (proleptic Gregorian). */
object Days {
    fun format(epochDay: Long): String {
        val z = epochDay + 719468
        val era = (if (z >= 0) z else z - 146096) / 146097
        val doe = z - era * 146097
        val yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365
        val doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
        val mp = (5 * doy + 2) / 153
        val d = doy - (153 * mp + 2) / 5 + 1
        val m = if (mp < 10) mp + 3 else mp - 9
        val y = yoe + era * 400 + if (m <= 2) 1 else 0
        return "${y.toString().padStart(4, '0')}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}"
    }
    /** The Monday on or before the day (1970-01-01 was a Thursday). */
    fun monday(epochDay: Long): Long = epochDay - (epochDay + 3).mod(7L)
}
