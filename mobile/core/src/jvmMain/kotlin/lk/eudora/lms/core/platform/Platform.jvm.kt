package lk.eudora.lms.core.platform

import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.engine.okhttp.OkHttp
import java.security.SecureRandom

private val random = SecureRandom()

actual fun epochSeconds(): Long = System.currentTimeMillis() / 1000

actual fun secureRandomBytes(n: Int): ByteArray = ByteArray(n).also(random::nextBytes)

actual fun platformHttpEngine(): HttpClientEngine = OkHttp.create()
