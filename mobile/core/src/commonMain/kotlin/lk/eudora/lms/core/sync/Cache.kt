package lk.eudora.lms.core.sync

import app.cash.sqldelight.coroutines.asFlow
import app.cash.sqldelight.coroutines.mapToOneOrNull
import io.ktor.http.HttpMethod
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.DeserializationStrategy
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.db.AppDatabase
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.ApiJson
import lk.eudora.lms.core.net.ApiRequest
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.net.SIGNED_OUT
import lk.eudora.lms.core.net.orThrow
import lk.eudora.lms.core.platform.Clock

/** A cached GET body decoded for a screen, with when it was last confirmed by the server. */
data class Cached<T>(val value: T, val fetchedAt: Long)

/**
 * Stale-while-revalidate cache over `api_cache` (app-plan §5.1): screens observe, [refresh] revalidates with
 * `If-None-Match` (backend change B5). A 401 marks the account signed out and rethrows.
 */
class ApiCache(
    private val db: AppDatabase,
    private val api: ApiClient,
    private val accounts: Accounts,
    private val clock: Clock,
) {
    private val q = db.apiCacheQueries

    fun <T> observe(accountId: Long, path: String, decoder: DeserializationStrategy<T>): Flow<Cached<T>?> =
        q.get(accountId, path).asFlow().mapToOneOrNull(Dispatchers.Default).map { row ->
            row?.let { r -> runCatching { Cached(ApiJson.decodeFromString(decoder, r.body), r.fetched_at) }.getOrNull() }
        }

    fun <T> peek(accountId: Long, path: String, decoder: DeserializationStrategy<T>): T? =
        q.get(accountId, path).executeAsOneOrNull()?.let { runCatching { ApiJson.decodeFromString(decoder, it.body) }.getOrNull() }

    /** Returns true when the server sent new content, false on 304. */
    suspend fun refresh(accountId: Long, path: String): Boolean {
        val token = accounts.token(accountId) ?: throw AppException(SIGNED_OUT, 401)
        val etag = q.get(accountId, path).executeAsOneOrNull()?.etag
        val res = try {
            api.send(ApiRequest(HttpMethod.Get, path, token = token, ifNoneMatch = etag)).orThrow()
        } catch (e: AppException) {
            if (e.code == SIGNED_OUT) accounts.markSignedOut(accountId)
            throw e
        }
        if (res.status == 304) {
            q.touch(clock.now(), accountId, path)
            return false
        }
        q.put(accountId, path, res.etag, res.body, clock.now())
        return true
    }
}
