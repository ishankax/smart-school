package lk.eudora.lms.core.sync

import io.ktor.http.HttpMethod
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.db.AppDatabase
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.ApiRequest
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.net.SIGNED_OUT
import lk.eudora.lms.core.net.UPGRADE_REQUIRED
import lk.eudora.lms.core.net.isTransient
import lk.eudora.lms.core.net.orThrow
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.core.platform.uuid4
import kotlin.math.min

/** Why draining stopped before the queue was empty. */
enum class Blocked { NONE, WAITING, SIGNED_OUT, UPGRADE }

data class DrainResult(val sent: Int, val failed: Int, val blocked: Blocked)

/**
 * Offline writes (app-plan §5.2). Each item is sent with its own `Idempotency-Key` (backend change B4), so a retry
 * after a lost response cannot create a duplicate. Items of one account go in order; a transient error stops the
 * drain (later items wait their turn), a permanent error marks only that item failed.
 */
class Outbox(
    private val db: AppDatabase,
    private val api: ApiClient,
    private val accounts: Accounts,
    private val clock: Clock,
    /** Seconds of random jitter added to a retry delay; tests pass `{ 0 }`. */
    private val jitter: (Long) -> Long = { (it / 5) * (0..100).random() / 100 },
    private val onSent: (kind: String, path: String) -> Unit = { _, _ -> },
) {
    private val q = db.outboxQueries

    fun enqueue(accountId: Long, kind: String, method: HttpMethod, path: String, body: String?): Long =
        db.transactionWithResult {
            q.add(accountId, kind, method.value, path, body, uuid4(), clock.now())
            q.lastId().executeAsOne()
        }

    fun accountsWithWork(): List<Long> = q.pendingAccounts().executeAsList()

    suspend fun drain(accountId: Long): DrainResult {
        var sent = 0
        var failed = 0
        while (true) {
            val item = q.nextDue(accountId).executeAsOneOrNull() ?: return DrainResult(sent, failed, Blocked.NONE)
            if (item.next_try_at > clock.now()) return DrainResult(sent, failed, Blocked.WAITING)
            val token = accounts.token(accountId)
            if (token == null || accounts.byId(accountId)?.signed_out == 1L) return DrainResult(sent, failed, Blocked.SIGNED_OUT)
            try {
                api.send(
                    ApiRequest(HttpMethod.parse(item.method), item.path, token, item.body, idempotencyKey = item.idem_key),
                ).orThrow()
                q.markDone(clock.now(), item.id)
                onSent(item.kind, item.path)
                sent++
            } catch (e: AppException) {
                when {
                    e.code == SIGNED_OUT -> {
                        accounts.markSignedOut(accountId)
                        return DrainResult(sent, failed, Blocked.SIGNED_OUT)
                    }
                    e.code == UPGRADE_REQUIRED -> return DrainResult(sent, failed, Blocked.UPGRADE)
                    e.isTransient() -> {
                        val delay = backoff(item.attempts)
                        q.markRetry(clock.now() + delay + jitter(delay), e.code, item.id)
                        return DrainResult(sent, failed, Blocked.WAITING)
                    }
                    else -> {
                        q.markFailed(e.code, item.id)
                        failed++
                    }
                }
            }
        }
    }

    fun retry(id: Long) = q.retry(id)
    fun discard(id: Long) = q.discard(id)
    fun sweep() = q.sweepDone(clock.now() - 7 * 86_400)

    companion object {
        /** 30 s doubling per attempt, at most one hour. */
        fun backoff(attempts: Long): Long = min(3600L, 30L shl min(attempts, 7L).toInt())
    }
}
