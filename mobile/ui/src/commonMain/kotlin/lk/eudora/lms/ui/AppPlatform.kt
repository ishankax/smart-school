package lk.eudora.lms.ui

/** What the shared UI needs from the Android app (implemented in androidApp). */
interface AppPlatform {
    val versionCode: Int

    /** "direct" build: slip upload and key redeem; "play" build: payment status only. */
    val directPayments: Boolean

    /** Current app language: "si", "en" or "ta". */
    fun language(): String

    /** Applies the per-app language; the activity recreates with it. */
    fun setLanguage(lang: String)

    fun openUrl(url: String)

    /**
     * In-app web pane for labs, the video player and board mode (androidApp/app/labs); null where there is none,
     * e.g. tests. sid: the account's session token, set as the site cookie for this pane only; null for anonymous.
     */
    val web: (@androidx.compose.runtime.Composable (url: String, sid: String?) -> Unit)? get() = null

    /**
     * Direct build: remembers a system picker for a bank slip (photo or PDF) and returns the function that opens it.
     * The callback gets the file ready to upload (photos re-encoded as JPEG), or null when the parent cancels.
     */
    val slipPicker: (@androidx.compose.runtime.Composable (onPicked: (PickedFile?) -> Unit) -> () -> Unit)? get() = null
}

class PickedFile(val name: String, val mime: String, val bytes: ByteArray)

/** The server's slip limit (lms_core::money::SLIP_MAX). */
const val SLIP_MAX = 5 * 1024 * 1024

val LANGUAGES = listOf("si", "en", "ta")
