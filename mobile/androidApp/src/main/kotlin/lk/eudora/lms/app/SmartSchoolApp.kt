package lk.eudora.lms.app

import kotlinx.coroutines.launch

import android.app.Application
import android.app.LocaleManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.LocaleList
import lk.eudora.lms.core.coreModule
import lk.eudora.lms.core.net.ClientInfo
import lk.eudora.lms.core.platform.KeystoreSecureStore
import lk.eudora.lms.core.platform.encryptedDriver
import lk.eudora.lms.ui.AppPlatform
import lk.eudora.lms.ui.LANGUAGES
import lk.eudora.lms.ui.uiModule
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.startKoin

class SmartSchoolApp : Application() {
    override fun onCreate() {
        super.onCreate()
        val store = KeystoreSecureStore(this)
        val client = ClientInfo("android", BuildConfig.VERSION_NAME, BuildConfig.VERSION_CODE, Build.MODEL)
        startKoin {
            androidContext(this@SmartSchoolApp)
            modules(coreModule(client, store, { encryptedDriver(this@SmartSchoolApp, store) }), uiModule(AndroidPlatform(this@SmartSchoolApp)))
        }
        drainWhenOnline()
    }

    /**
     * Sends queued writes (messages, registers, marks, pages read) as soon as the network is back: at once while the
     * app runs, and through WorkManager (OutboxWorker) when it is closed.
     */
    private fun drainWhenOnline() {
        val outbox = org.koin.core.context.GlobalContext.get().get<lk.eudora.lms.core.sync.Outbox>()
        lk.eudora.lms.app.sync.OutboxWorker.schedule(this)
        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob() + kotlinx.coroutines.Dispatchers.IO)
        getSystemService(android.net.ConnectivityManager::class.java).registerDefaultNetworkCallback(object : android.net.ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: android.net.Network) {
                // A failure waits for the next network change.
                scope.launch { for (id in outbox.accountsWithWork()) try { outbox.drain(id) } catch (_: Exception) {} }
            }
        })
    }
}

class AndroidPlatform(private val context: Context) : AppPlatform {
    private val locales get() = context.getSystemService(LocaleManager::class.java)

    override val versionCode = BuildConfig.VERSION_CODE
    override val directPayments = BuildConfig.DIRECT_PAYMENTS
    override val web: @androidx.compose.runtime.Composable (String, String?) -> Unit = { url, sid -> lk.eudora.lms.app.labs.WebPane(url, sid) }
    override val slipPicker: @androidx.compose.runtime.Composable ((lk.eudora.lms.ui.PickedFile?) -> Unit) -> () -> Unit =
        { done -> lk.eudora.lms.app.pay.rememberSlipPicker(done) }

    /** Per-app language (Android 13+). Never set yet: the phone's language if we have it, else Sinhala. */
    override fun language(): String {
        val app = locales.applicationLocales
        val tag = if (app.isEmpty) locales.systemLocales[0]?.language else app[0]?.language
        return tag?.takeIf { it in LANGUAGES } ?: "si"
    }

    override fun setLanguage(lang: String) {
        locales.applicationLocales = LocaleList.forLanguageTags(lang)
    }

    override fun openUrl(url: String) {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    /** Pins the resolved language so string resources and fonts always agree. */
    fun pinLanguage() {
        if (locales.applicationLocales.isEmpty) setLanguage(language())
    }
}
