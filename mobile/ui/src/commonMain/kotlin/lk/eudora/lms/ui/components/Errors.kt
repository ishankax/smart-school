package lk.eudora.lms.ui.components

import androidx.compose.runtime.Composable
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.ui.res.*
import org.jetbrains.compose.resources.StringResource
import org.jetbrains.compose.resources.stringResource

/** Server and local error codes → localized text. Anything unknown reads as the generic message. */
fun errorRes(code: String?): StringResource = when (code) {
    "network" -> Res.string.err_network
    "offline" -> Res.string.err_offline
    "bad_login" -> Res.string.err_bad_login
    "exists" -> Res.string.err_exists
    "forbidden", "cross_site" -> Res.string.err_forbidden
    "locked" -> Res.string.err_locked
    "ai_busy" -> Res.string.err_ai_busy
    "ai_off" -> Res.string.err_ai_off
    "bad_key" -> Res.string.err_bad_key
    "no_class" -> Res.string.err_no_class
    "role_disabled" -> Res.string.err_role_disabled
    "disabled" -> Res.string.err_disabled
    "slow_down" -> Res.string.err_slow_down
    "rate_limited" -> Res.string.err_rate_limited
    "need_secret" -> Res.string.err_need_secret
    "signed_out" -> Res.string.err_signed_out
    "bad_input", "bad_json", "bad_day", "bad_video", "bad_activity", "too_long" -> Res.string.err_bad_input
    "bad_email" -> Res.string.err_bad_email
    "bad_phone" -> Res.string.err_bad_phone
    "bad_password" -> Res.string.err_bad_password
    "bad_code" -> Res.string.err_bad_code
    "bad_name" -> Res.string.err_bad_name
    "need_contact" -> Res.string.err_need_contact
    "not_found", "no_page", "no_file" -> Res.string.err_not_found
    "too_big" -> Res.string.err_too_big
    "upgrade_required" -> Res.string.err_upgrade_required
    "bad_device" -> Res.string.err_bad_device
    else -> Res.string.err_generic
}

@Composable
fun errorText(e: Throwable?): String = stringResource(errorRes((e as? AppException)?.code))
