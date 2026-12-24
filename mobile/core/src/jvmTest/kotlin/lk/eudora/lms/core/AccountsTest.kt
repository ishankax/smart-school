package lk.eudora.lms.core

import io.ktor.client.request.HttpRequestData
import io.ktor.http.content.TextContent
import kotlinx.coroutines.test.runTest
import lk.eudora.lms.core.auth.REFRESH_BEFORE
import lk.eudora.lms.core.auth.SESSION_SECONDS
import lk.eudora.lms.core.net.AppException
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull

private val HttpRequestData.text get() = (body as? TextContent)?.text

class AccountsTest {
    @Test
    fun signInStoresTokenAndActivates() = runTest {
        val w = World { json(signedIn(7)) }
        val a = w.accounts.signIn(" 0771234567 ", "secret12")
        assertEquals(7, a.user_id)
        assertEquals(1, a.is_active)
        assertEquals("t7", w.store.get("token.7"))
        assertEquals(w.clock.t + SESSION_SECONDS, a.expires_at)
        assertEquals("""{"identifier":"0771234567","secret":"secret12"}""", w.requests.single().text)
    }

    @Test
    fun parentOpensChildInstantlyButComingBackNeedsSecret() = runTest {
        val w = World { req ->
            when (req.url.encodedPath) {
                "/api/v1/auth/login" -> json(signedIn(1))
                "/api/v1/device/switch" ->
                    if (req.text!!.contains("\"userId\":2")) json(signedIn(2, pin = true)) else json(signedIn(1, token = "t1b"))
                else -> json("{}", 404)
            }
        }
        w.accounts.signIn("p@x.lk", "pw123456")
        assertEquals(2, w.accounts.openChild(2).user_id)
        assertEquals("Bearer t1", w.requests.last().headers["Authorization"])
        // Back to the adult: refused without a secret, local after biometric, server with a secret.
        assertEquals("need_secret", assertFailsWith<AppException> { w.accounts.switchTo(1) }.code)
        assertEquals(1, w.accounts.switchTo(1, verifiedLocally = true).user_id)
        // Child again: stored locally, no request.
        val before = w.requests.size
        assertEquals(2, w.accounts.switchTo(2).user_id)
        assertEquals(before, w.requests.size)
        assertEquals(1, w.accounts.switchTo(1, secret = "pw123456").user_id)
        assertEquals("t1b", w.store.get("token.1"))
    }

    @Test
    fun refreshRotatesExpiringTokensAndSignsOutRevoked() = runTest {
        val w = World { req ->
            when {
                req.url.encodedPath.endsWith("login") -> json(signedIn(if (req.text!!.contains("a@")) 1 else 2))
                req.headers["Authorization"] == "Bearer t1" -> json(signedIn(1, token = "n1", expiresAt = 99_999_999_999))
                else -> json("""{"error":"signed_out","message":"x"}""", 401)
            }
        }
        w.accounts.signIn("a@x.lk", "pw123456")
        w.accounts.signIn("b@x.lk", "pw123456")
        w.clock.t += SESSION_SECONDS - REFRESH_BEFORE + 1
        w.accounts.refreshExpiring()
        assertEquals("n1", w.store.get("token.1"))
        assertEquals(99_999_999_999, w.accounts.byId(1)!!.expires_at)
        assertEquals(1, w.accounts.byId(2)!!.signed_out)
    }

    @Test
    fun signOutRemovesTokenDataAndPicksAnotherAccount() = runTest {
        val w = World { req -> if (req.url.encodedPath.endsWith("login")) json(signedIn(if (req.text!!.contains("a@")) 1 else 2)) else json("""{"ok":true}""") }
        w.accounts.signIn("a@x.lk", "pw123456")
        w.accounts.signIn("b@x.lk", "pw123456")
        w.db.apiCacheQueries.put(2, "me", null, "{}", 0)
        w.accounts.signOut(2)
        assertNull(w.store.get("token.2"))
        assertNull(w.db.apiCacheQueries.get(2, "me").executeAsOneOrNull())
        assertEquals(1, w.accounts.activeNow()!!.user_id)
    }
}
