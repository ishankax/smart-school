package lk.eudora.lms.core.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

// Shapes copied from the Worker (api/worker/src/{family,board,classes,assess,profile,money}.rs).

@Serializable data class ChildRow(val id: Long, val name: String, val username: String? = null, val lang: String = "si",
    val grade: Int? = null, val linkCode: String? = null)
@Serializable data class Children(val children: List<ChildRow> = emptyList())
@Serializable data class NewChild(val name: String, val grade: Int, val lang: String, val pin: String)
@Serializable data class ChildMade(val child: User, val username: String? = null, val linkCode: String? = null)
@Serializable data class LinkChild(val linkCode: String, val relation: String? = null)
@Serializable data class LinkCode(val linkCode: String)
@Serializable data class NewSecret(val secret: String)

@Serializable data class Notice(val id: Long, val title: String = "", val body: String = "", val day: String? = null, val createdAt: Long = 0)
@Serializable data class BoardClass(val id: Long, val name: String, val grade: Int? = null, val teacher: String = "",
    val unread: Int = 0, val notices: List<Notice> = emptyList())
@Serializable data class Board(val canMessage: Boolean = false, val classes: List<BoardClass> = emptyList())
@Serializable data class Message(val id: Long, val fromTeacher: Int = 0, val kind: String = "msg", val body: String = "",
    val at: Long = 0, val readAt: Long? = null, val fromName: String = "")
@Serializable data class Thread(val messages: List<Message> = emptyList(), val nextCursor: String? = null)
@Serializable data class Send(val body: String, val classId: Long, val kind: String = "msg")

@Serializable data class DayMark(val day: String, val status: String, val className: String = "")
@Serializable data class Attendance(val since: String? = null, val marks: List<DayMark> = emptyList())

@Serializable data class ReportClass(val id: Long, val name: String = "", val grade: Int? = null)
@Serializable data class ReportInfo(val child: String = "", val teacher: String = "", val org: String? = null)
@Serializable data class Counts(val present: Int? = null, val late: Int? = null, val absent: Int? = null)
@Serializable data class SubjectMark(val subject: String, val mark: Int? = null)
@Serializable data class CompLevel(val num: JsonElement? = null, val textSi: String = "", val textEn: String = "", val level: String? = null)
@Serializable data class Report(val `class`: ReportClass, val term: Int = 1, val start: String? = null, val end: String? = null,
    val info: ReportInfo? = null, val attendance: Counts? = null, val subjects: List<String> = emptyList(),
    val marks: List<SubjectMark> = emptyList(), val comment: String? = null, val competencies: List<CompLevel> = emptyList())
@Serializable data class ReportBox(val report: Report? = null)

@Serializable data class HealthProfile(val healthNotes: String? = null, val notes: String? = null, val updatedAt: Long? = null)
@Serializable data class Measure(val day: String, val heightCm: Double? = null, val weightKg: Double? = null)
@Serializable data class ChildProfile(val profile: HealthProfile? = null, val measures: List<Measure> = emptyList(), val canEdit: Boolean = false)

@Serializable data class Product(val id: Long, val code: String, val nameEn: String, val nameSi: String, val nameTa: String,
    val scope: String, val days: Long, val priceLkr: Long, val active: Long = 1)
@Serializable data class Access(val id: Long, val name: String, val until: Long? = null, val government: Boolean = false)
@Serializable data class Order(val id: Long, val product: String, val method: String, val status: String, val amountLkr: Long,
    val note: String? = null, val createdAt: Long = 0)
@Serializable data class PayOverview(val products: List<Product> = emptyList(), val bankDetails: String = "",
    val access: List<Access> = emptyList(), val orders: List<Order> = emptyList(), val locked: List<String> = emptyList())
@Serializable data class Redeem(val code: String, val childId: Long? = null)
