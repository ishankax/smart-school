package lk.eudora.lms.core.platform

import io.ktor.client.engine.HttpClientEngine

/** Encrypted key-value store for tokens, the device id and the database key (Android: Keystore AES-GCM). */
interface SecureStore {
    fun get(key: String): String?
    fun put(key: String, value: String)
    fun remove(key: String)
}

fun interface Clock {
    /** Unix seconds. */
    fun now(): Long

    companion object {
        val System = Clock { epochSeconds() }
    }
}

expect fun epochSeconds(): Long

expect fun secureRandomBytes(n: Int): ByteArray

expect fun platformHttpEngine(): HttpClientEngine

fun ByteArray.hex(): String = joinToString("") { (it.toInt() and 0xff).toString(16).padStart(2, '0') }

/** Random UUID v4 string (idempotency keys). */
fun uuid4(): String {
    val b = secureRandomBytes(16)
    b[6] = ((b[6].toInt() and 0x0f) or 0x40).toByte()
    b[8] = ((b[8].toInt() and 0x3f) or 0x80).toByte()
    val h = b.hex()
    return "${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}"
}

/** The device id sent with every request (backend change B1): 16 random bytes as 32 hex chars, made once. */
fun SecureStore.deviceId(): String =
    get("device_id") ?: secureRandomBytes(16).hex().also { put("device_id", it) }
