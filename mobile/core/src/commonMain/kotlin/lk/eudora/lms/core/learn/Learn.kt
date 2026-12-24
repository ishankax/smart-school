package lk.eudora.lms.core.learn

import io.ktor.http.HttpMethod
import io.ktor.http.encodeURLParameter
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.model.AskBody
import lk.eudora.lms.core.model.Checked
import lk.eudora.lms.core.model.Explained
import lk.eudora.lms.core.model.Forward
import lk.eudora.lms.core.model.Given
import lk.eudora.lms.core.model.MockExam
import lk.eudora.lms.core.model.MockResult
import lk.eudora.lms.core.model.MockSubmit
import lk.eudora.lms.core.model.Practice
import lk.eudora.lms.core.model.PaperAttempt
import lk.eudora.lms.core.model.Seen
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.ApiJson
import lk.eudora.lms.core.net.ApiRequest
import lk.eudora.lms.core.net.Upload
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.net.SIGNED_OUT
import lk.eudora.lms.core.net.orThrow
import lk.eudora.lms.core.sync.Outbox

/** Cache paths for the student reads (observed through ApiCache); every value is a query-safe string. */
object Paths {
    private fun q(vararg p: Pair<String, Any?>) =
        p.filter { it.second != null && it.second != "" }.joinToString("&") { "${it.first}=${it.second.toString().encodeURLParameter()}" }

    fun curriculum(grade: Int, lang: String) = "curriculum?${q("grade" to grade, "lang" to lang)}"
    fun unitLessons(unitId: String) = "units/${unitId.encodeURLParameter()}/lessons"
    /** Browse is paged (B6) and filtered by grade on the server; a search returns its hits in one go. */
    fun library(query: String? = null, grade: Int? = null) =
        if (query.isNullOrBlank()) "library?${q("grade" to grade, "limit" to PAGE)}" else "library?${q("q" to query.trim())}"
    fun document(id: String) = "library/${id.encodeURLParameter()}"
    fun page(id: String, n: Int) = "library/${id.encodeURLParameter()}/pages/$n"
    fun practiceSubjects(grade: Int, lang: String) = "practice?${q("grade" to grade, "lang" to lang)}"
    const val PRACTICE_ME = "practice/me"
    fun progress(userId: Long) = "users/$userId/progress"
    const val SCORES = "scores"
    fun mock(grade: Int, lang: String) = "mock?${q("grade" to grade, "lang" to lang)}"
    fun papers(grade: Int, lang: String, subject: String? = null) = "papers?${q("grade" to grade, "lang" to lang, "subject" to subject, "limit" to PAGE)}"
    /** Page size for B6 paged lists; the rest come with "Show more". */
    const val PAGE = 50
    fun practiceRound(grade: Int, lang: String, subject: String, unit: String?, missed: Boolean) =
        "practice?${q("grade" to grade, "lang" to lang, "subject" to subject, "unit" to unit, "missed" to if (missed) 1 else null)}"
}

/**
 * Student writes. Answers, exams and Ask need the server's reply, so they go straight out; reading progress and
 * paper marks are fire-and-forget, so they queue in the Outbox and survive being offline.
 */
class Learn(private val api: ApiClient, private val accounts: Accounts, private val outbox: Outbox) {

    suspend fun send(accountId: Long, method: HttpMethod, path: String, body: String? = null, upload: Upload? = null): String {
        val token = accounts.token(accountId) ?: throw AppException(SIGNED_OUT, 401)
        try {
            return api.send(ApiRequest(method, path, token, body, upload = upload)).orThrow().body
        } catch (e: AppException) {
            if (e.code == SIGNED_OUT) accounts.markSignedOut(accountId)
            throw e
        }
    }

    /** A fresh random round; not cached (each call is a new set). */
    suspend fun round(accountId: Long, grade: Int, lang: String, subject: String, unit: String?, missed: Boolean): Practice =
        ApiJson.decodeFromString(send(accountId, HttpMethod.Get, Paths.practiceRound(grade, lang, subject, unit, missed)))

    suspend fun answer(accountId: Long, id: Long, given: String): Checked =
        ApiJson.decodeFromString(send(accountId, HttpMethod.Post, "practice/answer", ApiJson.encodeToString(Given(id, given))))

    /** Either a whole paper (doc id) or a mixed paper of one subject. */
    suspend fun startMock(accountId: Long, paper: String?, subject: String?): MockExam {
        val q = if (paper != null) "paper=${paper.encodeURLParameter()}" else "subject=${subject.orEmpty().encodeURLParameter()}"
        return ApiJson.decodeFromString(send(accountId, HttpMethod.Get, "mock/start?$q"))
    }

    suspend fun submitMock(accountId: Long, exam: MockExam, seconds: Long, answers: Map<Long, String>): MockResult {
        val b = MockSubmit(exam.kind, exam.ref, exam.title, exam.grade, exam.lang, seconds, exam.questions.map { Given(it.id, answers[it.id].orEmpty()) })
        return ApiJson.decodeFromString(send(accountId, HttpMethod.Post, "mock/submit", ApiJson.encodeToString(b)))
    }

    suspend fun explain(accountId: Long, q: String, grade: Int?, lang: String?): Explained =
        ApiJson.decodeFromString(send(accountId, HttpMethod.Post, "ask/explain", ApiJson.encodeToString(AskBody(q, grade, lang))))

    suspend fun forward(accountId: Long, q: String) {
        send(accountId, HttpMethod.Post, "ask/forward", ApiJson.encodeToString(Forward(q)))
    }

    suspend fun pageSeen(accountId: Long, docId: String, page: Int) {
        outbox.enqueue(accountId, "progress", HttpMethod.Post, "progress", ApiJson.encodeToString(Seen(docId, page)))
        outbox.drain(accountId)
    }

    suspend fun paperDone(accountId: Long, docId: String, seconds: Long, mark: Int?) {
        outbox.enqueue(accountId, "paper", HttpMethod.Post, "papers/${docId.encodeURLParameter()}/attempt", ApiJson.encodeToString(PaperAttempt(seconds, mark)))
        outbox.drain(accountId)
    }
}

/** The video id of a YouTube link (watch, youtu.be, embed or shorts), or null for anything else. */
fun youtubeId(url: String): String? =
    Regex("""(?:youtube(?:-nocookie)?\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})""").find(url)?.groupValues?.get(1)
