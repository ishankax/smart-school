package lk.eudora.lms.core.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

// Shapes copied from the Worker (api/worker/src/{curriculum,library,practice,mock,papers,scores,ask,progress,insights}.rs).

@Serializable
data class UnitInfo(
    val id: String,
    val syllabusId: String? = null,
    val term: Int = 0,
    val ord: Int = 0,
    val title: String,
    val titleEn: String? = null,
    val periods: Int? = null,
    val review: String = "draft",
    val docId: String? = null,
    val fromPage: Int? = null,
    val toPage: Int? = null,
    val subject: String? = null,
)

@Serializable
data class Syllabus(val id: String, val subject: String, val status: String, val guideDocId: String? = null, val units: List<UnitInfo> = emptyList())

/** GET curriculum?grade=&lang= */
@Serializable
data class Curriculum(val grade: Int, val lang: String, val framework: String? = null, val requested: String? = null, val syllabi: List<Syllabus> = emptyList())

@Serializable
data class Lesson(val kind: String, val lang: String, val video: String? = null, val body: String? = null, val review: String = "draft", val source: String = "person")

/** GET units/:id/lessons */
@Serializable
data class UnitLessons(val unit: UnitInfo, val canWrite: Boolean = false, val canApprove: Boolean = false, val lessons: List<Lesson> = emptyList(),
    val video: UnitVideo? = null)

/** The unit's narrated video (files.eschool.edu.lk/videos/<id>/); the API sends it to pupils only once approved. */
@Serializable
data class UnitVideo(val id: String, val lang: String, val review: String = "draft")

@Serializable
data class Doc(
    val id: String,
    val kind: String,
    val grade: Int = 0,
    val subject: String? = null,
    val lang: String,
    val title: String,
    val pages: Int = 0,
    val sourceUrl: String? = null,
    val status: String = "ready",
)

@Serializable
data class Hit(val id: String, val title: String, val grade: Int = 0, val lang: String, val kind: String, val n: Int, val snippet: String = "")

/** GET library (documents) or library?q= (hits). */
@Serializable
data class Library(val documents: List<Doc> = emptyList(), val hits: List<Hit> = emptyList(), val nextCursor: String? = null)

@Serializable
data class PageInfo(val n: Int, val hasImage: Boolean = false, val ocr: Boolean = false)

/** GET library/:id */
@Serializable
data class DocDetail(val document: Doc, val pages: List<PageInfo> = emptyList())

/** GET library/:id/pages/:n — image is a full URL or null. */
@Serializable
data class Page(val n: Int, val text: String = "", val image: String? = null)

@Serializable
data class PracticeSubject(val subject: String, val total: Int = 0, val done: Int = 0, val mastered: Int = 0)

@Serializable
data class PracticeUnit(val id: String? = null, val title: String? = null, val total: Int = 0, val mastered: Int = 0)

@Serializable
data class Question(
    val id: Long,
    val n: String = "",
    val kind: String,
    val stem: String,
    val options: List<String> = emptyList(),
    /** Only on missed-question rounds (the pupil has seen it already). */
    val answer: String? = null,
    val explanation: String? = null,
    val needsPicture: Int = 0,
    val answerFrom: String? = null,
    val review: String? = null,
    val paper: String? = null,
    val image: String? = null,
    val subject: String? = null,
)

/** GET practice?grade=&lang= gives subjects; with &subject= gives units and a round of questions. */
@Serializable
data class Practice(val subjects: List<PracticeSubject> = emptyList(), val units: List<PracticeUnit> = emptyList(), val questions: List<Question> = emptyList())

@Serializable
data class Given(val id: Long, val given: String)

@Serializable
data class Checked(val correct: Boolean, val answer: String, val explanation: String = "", val answerFrom: String = "ai")

/** GET practice/me */
@Serializable
data class PracticeMe(val today: Int = 0, val goal: Int = 10, val streak: Int = 0, val weakest: String? = null)

@Serializable
data class MockPaper(val id: String, val title: String, val subject: String, val questions: Int, val minutes: Int = 0)

@Serializable
data class MockSubject(val subject: String, val questions: Int)

@Serializable
data class MockHistory(val id: Long, val kind: String, val ref: String, val title: String, val score: Int, val total: Int, val seconds: Int = 0, val at: Long = 0)

/** GET mock?grade=&lang= */
@Serializable
data class MockList(
    val grade: Int,
    val lang: String,
    val papers: List<MockPaper> = emptyList(),
    val subjects: List<MockSubject> = emptyList(),
    val mixed: Int = 0,
    val mixedMinutes: Int = 0,
    val history: List<MockHistory> = emptyList(),
)

/** GET mock/start?paper= or ?subject= */
@Serializable
data class MockExam(val kind: String, val ref: String, val title: String, val grade: Int, val lang: String, val minutes: Int, val questions: List<Question> = emptyList())

@Serializable
data class MockSubmit(val kind: String, val ref: String, val title: String, val grade: Int, val lang: String, val seconds: Long, val answers: List<Given>)

@Serializable
data class MockResultRow(val id: Long, val correct: Boolean, val answer: String = "", val explanation: String = "", val answerFrom: String = "ai")

@Serializable
data class MockUnitScore(val unit: String, val right: Int, val total: Int)

@Serializable
data class MockResult(val score: Int, val total: Int, val results: List<MockResultRow> = emptyList(), val units: List<MockUnitScore> = emptyList())

@Serializable
data class Paper(
    val id: String,
    val title: String,
    val grade: Int,
    val subject: String,
    val lang: String,
    val pages: Int = 0,
    val year: Int? = null,
    val term: Int? = null,
    val kind: String,
    val source: String = "",
    val schemeId: String? = null,
    val withAnswers: Int = 0,
    val best: Int? = null,
    val tries: Int = 0,
)

/** GET papers?grade=&subject=&kind=&lang=&year=&q= */
@Serializable
data class Papers(val papers: List<Paper> = emptyList(), val nextCursor: String? = null)

@Serializable
data class PaperAttempt(val seconds: Long, val mark: Int? = null)

@Serializable
data class BestGame(val game: String, val best: Int, val rounds: Int)

@Serializable
data class BoardRow(val id: Long, val name: String, val avatar: String? = null, val points: Int, val rounds: Int, val me: Boolean = false)

@Serializable
data class ClassRef(val id: Long, val name: String)

/** GET scores — the class board is only there when the pupil is in a class. */
@Serializable
data class Scores(
    val week: Int = 0,
    val total: Int = 0,
    val best: List<BestGame> = emptyList(),
    @SerialName("class") val klass: ClassRef? = null,
    val board: List<BoardRow> = emptyList(),
)

@Serializable
data class NextUnit(val id: String, val title: String, val subject: String, val syllabusId: String? = null, val docId: String? = null, val fromPage: Int? = null)

/** GET users/:id/progress */
@Serializable
data class Progress(
    val next: NextUnit? = null,
    val done: Int = 0,
    val doneIds: List<String> = emptyList(),
    val doneThisWeek: Int = 0,
    val pagesThisWeek: Int = 0,
    val days: List<Boolean> = emptyList(),
    val badges: List<String> = emptyList(),
    val streak: Int = 0,
)

@Serializable
data class Seen(val docId: String, val page: Int)

@Serializable
data class AskBody(val q: String, val grade: Int? = null, val lang: String? = null)

@Serializable
data class Pick(val text: String, val docId: String, val title: String, val grade: Int = 0, val n: Int)

/** POST ask/explain — answer is null when the books hold nothing on it. */
@Serializable
data class Explained(val answer: String? = null, val picks: List<Pick> = emptyList(), val words: List<String> = emptyList())

@Serializable
data class Forward(val q: String)

/** Untyped body for the Worker's `{ "sent": true }` style replies. */
typealias Ack = JsonElement
