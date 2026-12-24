package lk.eudora.lms.core.net

import io.ktor.client.HttpClient
import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.request.forms.MultiPartFormDataContent
import io.ktor.client.request.forms.formData
import io.ktor.client.request.header
import io.ktor.client.request.request
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.Headers
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpMethod
import io.ktor.http.contentType
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

data class ApiRequest(
    val method: HttpMethod,
    /** Path under the API root, e.g. `auth/login` → `/api/v1/auth/login`. */
    val path: String,
    val token: String? = null,
    val body: String? = null,
    val ifNoneMatch: String? = null,
    val idempotencyKey: String? = null,
    /** A file upload (multipart/form-data) instead of a JSON body. */
    val upload: Upload? = null,
)

/** One file plus plain form fields, e.g. a payment slip: `file`, `productId`, `childId`. */
class Upload(val fields: Map<String, String>, val fileName: String, val mime: String, val bytes: ByteArray)

data class RawResponse(val status: Int, val body: String, val etag: String?)

val ApiJson = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    encodeDefaults = false
}

/**
 * The only HTTP entry point. Native requests carry no `Origin` or `Sec-Fetch-*` headers, so the backend's
 * same-site write check lets them through (brief §3); ApiClientTest asserts this.
 */
class ApiClient(
    engine: HttpClientEngine,
    private val baseUrl: String,
    private val client: ClientInfo,
    private val deviceId: suspend () -> String,
    /** Sees every response status; the shell uses it to notice 426 (update needed) from any call. */
    private val onStatus: (Int) -> Unit = {},
) {
    private val http = HttpClient(engine) {
        expectSuccess = false
        followRedirects = false
        install(HttpTimeout) {
            connectTimeoutMillis = 15_000
            requestTimeoutMillis = 60_000
        }
    }

    suspend fun send(req: ApiRequest): RawResponse {
        val device = deviceId()
        try {
            val res = http.request("$baseUrl/api/v1/${req.path.trimStart('/')}") {
                method = req.method
                header("Accept", "application/json")
                header("X-Client", client.header)
                header("X-Device-Name", client.deviceName.asciiHeader())
                header("X-Device-Id", device)
                // Accepted by the server before backend change B1 is live.
                header("Cookie", "did=$device")
                req.token?.let { header("Authorization", "Bearer $it") }
                req.ifNoneMatch?.let { header("If-None-Match", it) }
                req.idempotencyKey?.let { header("Idempotency-Key", it) }
                req.body?.let {
                    contentType(ContentType.Application.Json)
                    setBody(it)
                }
                req.upload?.let { u ->
                    setBody(MultiPartFormDataContent(formData {
                        u.fields.forEach { (k, v) -> append(k, v) }
                        append("file", u.bytes, Headers.build {
                            append(HttpHeaders.ContentType, u.mime)
                            append(HttpHeaders.ContentDisposition, "filename=\"${u.fileName}\"")
                        })
                    }))
                }
            }
            onStatus(res.status.value)
            return RawResponse(res.status.value, res.bodyAsText(), res.headers["etag"])
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            throw NetworkException(e)
        }
    }
}

/** Throws [ApiException] for any status ≥ 400, using the server's `{error, message}` when present. */
fun RawResponse.orThrow(): RawResponse {
    if (status < 400) return this
    val obj = runCatching { ApiJson.parseToJsonElement(body).jsonObject }.getOrNull()
    val code = obj?.get("error")?.jsonPrimitive?.content ?: if (status == 426) UPGRADE_REQUIRED else "http_$status"
    throw ApiException(status, code, obj?.get("message")?.jsonPrimitive?.content)
}

suspend inline fun <reified T> ApiClient.call(req: ApiRequest): T =
    ApiJson.decodeFromString(send(req).orThrow().body)

inline fun <reified T> body(value: T): String = ApiJson.encodeToString(value)

private fun String.asciiHeader(): String = filter { it.code in 0x20..0x7e }.take(60).ifBlank { "device" }
