package lk.eudora.lms.core.net

/** Every failure the API layer raises. `code` is the server's `error` field, or a local code below. */
open class AppException(val code: String, val status: Int = 0, val serverMessage: String? = null) :
    Exception("$code ($status)")

class ApiException(status: Int, code: String, serverMessage: String?) : AppException(code, status, serverMessage)

/** No connection, DNS failure, timeout: the request may not have reached the server. */
class NetworkException(cause: Throwable?) : AppException(NETWORK) {
    init { cause?.let { initCause(it) } }
}

const val NETWORK = "network"
const val UPGRADE_REQUIRED = "upgrade_required"
const val SIGNED_OUT = "signed_out"

/** Error codes the server sends (brief §2.1, backend-changes B1-B10). The UI maps each to `error_<code>`. */
val KNOWN_ERROR_CODES = setOf(
    "signed_out", "bad_login", "locked", "slow_down", "rate_limited", "disabled", "forbidden", "need_secret",
    "cross_site", "not_found", "no_page", "no_file", "exists", "bad_json", "bad_input", "bad_email", "bad_phone",
    "bad_password", "bad_name", "need_contact", "bad_day", "bad_video", "bad_activity", "too_long", "too_big",
    "error", "bad_device", "upgrade_required", "key_reused", "bad_cursor", "bad_code", "ai_busy", "ai_off",
    "bad_key", "no_class", "role_disabled", "adults_only", "bad_message", "busy", "not_yours", "websocket", NETWORK,
)

/** Errors worth retrying later without user action (outbox). */
fun AppException.isTransient(): Boolean = this is NetworkException || status >= 500 || status == 429
