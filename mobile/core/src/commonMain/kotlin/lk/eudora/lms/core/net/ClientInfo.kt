package lk.eudora.lms.core.net

/** Identifies the app to the server (backend change B2: `X-Client`, `X-Device-Name`). */
data class ClientInfo(
    val platform: String,
    val versionName: String,
    val versionCode: Int,
    val deviceName: String,
) {
    val header: String get() = "$platform/$versionName ($versionCode)"
}
