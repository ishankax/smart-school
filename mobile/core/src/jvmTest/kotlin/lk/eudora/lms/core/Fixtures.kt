package lk.eudora.lms.core

import app.cash.sqldelight.driver.jdbc.sqlite.JdbcSqliteDriver
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.MockRequestHandleScope
import io.ktor.client.engine.mock.respond
import io.ktor.client.request.HttpRequestData
import io.ktor.client.request.HttpResponseData
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.db.AppDatabase
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.AuthApi
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.core.platform.SecureStore

class MemoryStore : SecureStore {
    val map = mutableMapOf<String, String>()
    override fun get(key: String) = map[key]
    override fun put(key: String, value: String) { map[key] = value }
    override fun remove(key: String) { map.remove(key) }
}

class TestClock(var t: Long = 1_765_500_000) : Clock { override fun now() = t }

/** A test world: in-memory database, fake store, scripted server. */
class World(handler: suspend MockRequestHandleScope.(HttpRequestData) -> HttpResponseData) {
    val requests = mutableListOf<HttpRequestData>()
    val db = AppDatabase(JdbcSqliteDriver(JdbcSqliteDriver.IN_MEMORY).also { AppDatabase.Schema.create(it) })
    val store = MemoryStore()
    val clock = TestClock()
    val api = ApiClient(MockEngine { requests += it; handler(it) }, "https://x", TEST_CLIENT, { DEVICE })
    val accounts = Accounts(db, store, AuthApi(api), clock)
}

fun MockRequestHandleScope.json(body: String, status: Int = 200, etag: String? = null) =
    respond(body, HttpStatusCode.fromValue(status),
        if (etag == null) headersOf("Content-Type", "application/json") else headersOf("Content-Type" to listOf("application/json"), "etag" to listOf(etag)))

fun signedIn(id: Long, pin: Boolean = false, token: String = "t$id", expiresAt: Long? = null) =
    """{"user":{"id":$id,"name":"U$id","lang":"si","grade":${if (pin) 2 else null},"secret_kind":"${if (pin) "pin" else "password"}"},"token":"$token"${expiresAt?.let { ",\"expiresAt\":$it" } ?: ""}}"""
