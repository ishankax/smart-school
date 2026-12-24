package lk.eudora.lms.core

import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.engine.mock.respondError
import io.ktor.client.engine.mock.toByteArray
import io.ktor.http.HttpMethod
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import kotlinx.coroutines.test.runTest
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.ApiException
import lk.eudora.lms.core.net.ApiRequest
import lk.eudora.lms.core.net.AuthApi
import lk.eudora.lms.core.net.ClientInfo
import lk.eudora.lms.core.net.NetworkException
import lk.eudora.lms.core.net.Upload
import lk.eudora.lms.core.net.orThrow
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

val TEST_CLIENT = ClientInfo("android", "1.0.0", 100, "Pixel 9 ✓")
const val DEVICE = "0123456789abcdef0123456789abcdef"
val JSON = headersOf("Content-Type", "application/json")

class ApiClientTest {
    @Test
    fun sendsAppHeadersAndNeverOrigin() = runTest {
        val engine = MockEngine { req ->
            assertEquals("/api/v1/me", req.url.encodedPath)
            assertEquals("Bearer tok", req.headers["Authorization"])
            assertEquals(DEVICE, req.headers["X-Device-Id"])
            assertEquals("did=$DEVICE", req.headers["Cookie"])
            assertEquals("android/1.0.0 (100)", req.headers["X-Client"])
            assertEquals("Pixel 9 ", req.headers["X-Device-Name"])
            assertFalse(req.headers.names().any { it.equals("Origin", true) || it.startsWith("Sec-Fetch", true) })
            respond("""{"user":{"id":1,"name":"A","lang":"si","secret_kind":"password"}}""", HttpStatusCode.OK, JSON)
        }
        val me = AuthApi(ApiClient(engine, "https://x", TEST_CLIENT, { DEVICE })).me("tok")
        assertEquals(1, me.user.id)
        assertTrue(me.memberships.isEmpty())
    }

    @Test
    fun uploadsSlipAsMultipart() = runTest {
        val engine = MockEngine { req ->
            assertEquals("/api/v1/pay/slip", req.url.encodedPath)
            val type = req.body.contentType.toString()
            assertTrue(type.startsWith("multipart/form-data"), type)
            val sent = req.body.toByteArray().decodeToString()
            assertTrue("name=\"productId\"" in sent && "\r\n\r\n3\r\n" in sent, sent)
            assertTrue("name=\"file\"; filename=\"slip.jpg\"" in sent && "Content-Type: image/jpeg" in sent && "JPEGDATA" in sent, sent)
            respond("""{"orderId":9,"status":"pending"}""", HttpStatusCode.OK, JSON)
        }
        val up = Upload(mapOf("productId" to "3"), "slip.jpg", "image/jpeg", "JPEGDATA".encodeToByteArray())
        val r = ApiClient(engine, "https://x", TEST_CLIENT, { DEVICE }).send(ApiRequest(HttpMethod.Post, "pay/slip", "tok", upload = up))
        assertEquals(200, r.status)
    }

    @Test
    fun mapsServerErrorBody() = runTest {
        val engine = MockEngine { respond("""{"error":"locked","message":"Wait"}""", HttpStatusCode.TooManyRequests, JSON) }
        val e = assertFailsWith<ApiException> { AuthApi(ApiClient(engine, "https://x", TEST_CLIENT, { DEVICE })).login("a", "b") }
        assertEquals("locked", e.code)
        assertEquals(429, e.status)
        assertEquals("Wait", e.serverMessage)
    }

    @Test
    fun upgradeWithoutJsonBodyRaisesTheSignal() = runTest {
        val engine = MockEngine { respondError(HttpStatusCode.UpgradeRequired) }
        val signals = ServerSignals()
        val r = ApiClient(engine, "https://x", TEST_CLIENT, { DEVICE }, signals::onStatus).send(ApiRequest(HttpMethod.Get, "me"))
        assertEquals("upgrade_required", assertFailsWith<ApiException> { r.orThrow() }.code)
        assertTrue(signals.upgradeRequired.value)
    }

    @Test
    fun connectionFailureIsNetwork() = runTest {
        val engine = MockEngine { throw kotlinx.io.IOException("down") }
        assertFailsWith<NetworkException> { ApiClient(engine, "https://x", TEST_CLIENT, { DEVICE }).send(ApiRequest(HttpMethod.Get, "me")) }
    }
}
