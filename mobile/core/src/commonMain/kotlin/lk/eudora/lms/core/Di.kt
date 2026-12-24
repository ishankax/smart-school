package lk.eudora.lms.core

import app.cash.sqldelight.db.SqlDriver
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.data.Session
import lk.eudora.lms.core.learn.Learn
import lk.eudora.lms.core.db.AppDatabase
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.AuthApi
import lk.eudora.lms.core.net.ClientInfo
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.core.platform.SecureStore
import lk.eudora.lms.core.platform.deviceId
import lk.eudora.lms.core.platform.platformHttpEngine
import lk.eudora.lms.core.sync.ApiCache
import lk.eudora.lms.core.sync.Outbox
import org.koin.dsl.module

/** App-wide facts learned from responses. */
class ServerSignals {
    val upgradeRequired = kotlinx.coroutines.flow.MutableStateFlow(false)
    fun onStatus(status: Int) {
        if (status == 426) upgradeRequired.value = true
    }
}

const val API_BASE = "https://eschool.edu.lk"

fun coreModule(client: ClientInfo, store: SecureStore, driver: () -> SqlDriver, baseUrl: String = API_BASE) = module {
    single { store }
    single { Clock.System }
    single { AppDatabase(driver()) }
    single { ServerSignals() }
    single { ApiClient(platformHttpEngine(), baseUrl, client, { store.deviceId() }, get<ServerSignals>()::onStatus) }
    single { AuthApi(get()) }
    single { Accounts(get(), get(), get(), get()) }
    single { ApiCache(get(), get(), get(), get()) }
    single { Outbox(get(), get(), get(), get()) }
    single { Session(get(), get()) }
    single { Learn(get(), get(), get()) }
}
