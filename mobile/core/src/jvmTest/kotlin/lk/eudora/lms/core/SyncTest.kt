package lk.eudora.lms.core

import io.ktor.http.HttpMethod
import kotlinx.coroutines.test.runTest
import lk.eudora.lms.core.sync.ApiCache
import lk.eudora.lms.core.sync.Blocked
import lk.eudora.lms.core.sync.Outbox
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class SyncTest {
    private suspend fun World.login() = accounts.signIn("a@x.lk", "pw123456")

    @Test
    fun backoffDoublesUpToAnHour() {
        assertEquals(listOf(30L, 60L, 120L, 240L, 480L, 960L, 1920L, 3600L, 3600L), (0L..8L).map { Outbox.backoff(it) })
    }

    @Test
    fun outboxSendsInOrderWithIdempotencyKeys() = runTest {
        var calls = 0
        val w = World { req ->
            if (req.url.encodedPath.endsWith("login")) return@World json(signedIn(1))
            calls++
            when (calls) {
                1 -> json("""{"ok":true}""")
                2 -> json("""{"error":"bad_input","message":"x"}""", 400) // permanent: marked failed, drain goes on
                3 -> json("""{"error":"error","message":"x"}""", 503) // transient: stop and wait
                else -> json("""{"ok":true}""")
            }
        }
        w.login()
        val box = Outbox(w.db, w.api, w.accounts, w.clock, jitter = { 0 })
        repeat(4) { box.enqueue(1, "message", HttpMethod.Post, "users/5/messages", """{"body":"$it"}""") }
        val r = box.drain(1)
        assertEquals(1, r.sent)
        assertEquals(1, r.failed)
        assertEquals(Blocked.WAITING, r.blocked)
        val keys = w.requests.drop(1).map { it.headers["Idempotency-Key"]!! }
        assertEquals(3, keys.toSet().size)
        val items = w.db.outboxQueries.forAccount(1).executeAsList()
        assertEquals(listOf("failed", "pending", "pending"), items.map { it.status })
        assertEquals(w.clock.t + 30, items[1].next_try_at)
        // Not due yet: nothing sent.
        assertEquals(Blocked.WAITING, box.drain(1).blocked)
        w.clock.t += 31
        val again = box.drain(1)
        assertEquals(2, again.sent)
        assertEquals(keys[2], w.requests[4].headers["Idempotency-Key"]) // same key on retry
    }

    @Test
    fun outboxStopsWhenSignedOut() = runTest {
        val w = World { req -> if (req.url.encodedPath.endsWith("login")) json(signedIn(1)) else json("""{"error":"signed_out","message":"x"}""", 401) }
        w.login()
        val box = Outbox(w.db, w.api, w.accounts, w.clock, jitter = { 0 })
        box.enqueue(1, "attendance", HttpMethod.Post, "classes/3/attendance", "{}")
        assertEquals(Blocked.SIGNED_OUT, box.drain(1).blocked)
        assertEquals(1, w.accounts.byId(1)!!.signed_out)
    }

    @Test
    fun cacheRevalidatesWithEtag() = runTest {
        var n = 0
        val w = World { req ->
            if (req.url.encodedPath.endsWith("login")) return@World json(signedIn(1))
            n++
            if (n == 1) json("""{"a":1}""", etag = "W/\"e1\"") else { assertEquals("W/\"e1\"", req.headers["If-None-Match"]); json("", 304) }
        }
        w.login()
        val cache = ApiCache(w.db, w.api, w.accounts, w.clock)
        assertTrue(cache.refresh(1, "me"))
        w.clock.t += 60
        assertFalse(cache.refresh(1, "me"))
        val row = w.db.apiCacheQueries.get(1, "me").executeAsOne()
        assertEquals("""{"a":1}""", row.body)
        assertEquals(w.clock.t, row.fetched_at)
    }
}
