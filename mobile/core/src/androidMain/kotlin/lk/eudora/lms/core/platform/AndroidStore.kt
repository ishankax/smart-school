package lk.eudora.lms.core.platform

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import app.cash.sqldelight.db.SqlDriver
import app.cash.sqldelight.driver.android.AndroidSqliteDriver
import lk.eudora.lms.core.db.AppDatabase
import net.zetetic.database.sqlcipher.SupportOpenHelperFactory
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Values encrypted with an AES-256-GCM key that never leaves the Android Keystore; ciphertext in private prefs.
 * Replaces the deprecated EncryptedSharedPreferences. If the key is lost (restore to a new phone), reads return
 * null and the user signs in again.
 */
class KeystoreSecureStore(context: Context) : SecureStore {
    private val prefs = context.getSharedPreferences("secure_store", Context.MODE_PRIVATE)

    private val key: SecretKey by lazy {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getEntry(ALIAS, null) as? KeyStore.SecretKeyEntry)?.secretKey ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(
                KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build(),
            )
            generateKey()
        }
    }

    @Synchronized
    override fun get(key: String): String? {
        val stored = prefs.getString(key, null) ?: return null
        return try {
            val raw = Base64.decode(stored, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(TRANSFORM)
            cipher.init(Cipher.DECRYPT_MODE, this.key, GCMParameterSpec(128, raw, 0, IV))
            String(cipher.doFinal(raw, IV, raw.size - IV), Charsets.UTF_8)
        } catch (_: java.security.GeneralSecurityException) {
            null
        }
    }

    @Synchronized
    override fun put(key: String, value: String) {
        val cipher = Cipher.getInstance(TRANSFORM)
        cipher.init(Cipher.ENCRYPT_MODE, this.key)
        val out = cipher.iv + cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        prefs.edit().putString(key, Base64.encodeToString(out, Base64.NO_WRAP)).commit()
    }

    @Synchronized
    override fun remove(key: String) {
        prefs.edit().remove(key).commit()
    }

    private companion object {
        const val ALIAS = "smartschool.secure"
        const val TRANSFORM = "AES/GCM/NoPadding"
        const val IV = 12
    }
}

/** SQLCipher-encrypted database; its random 32-byte key lives in [store]. */
fun encryptedDriver(context: Context, store: SecureStore, name: String = "smartschool.db"): SqlDriver {
    System.loadLibrary("sqlcipher")
    val pass = store.get("db_key") ?: secureRandomBytes(32).hex().also { store.put("db_key", it) }
    return AndroidSqliteDriver(AppDatabase.Schema, context, name, factory = SupportOpenHelperFactory(pass.toByteArray()))
}
