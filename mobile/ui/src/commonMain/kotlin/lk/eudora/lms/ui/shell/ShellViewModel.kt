package lk.eudora.lms.ui.shell

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import lk.eudora.lms.core.ServerSignals
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.data.Session
import lk.eudora.lms.core.data.SessionState
import lk.eudora.lms.core.db.Account
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.sync.Outbox
import lk.eudora.lms.core.net.AuthApi
import lk.eudora.lms.core.net.NetworkException
import lk.eudora.lms.ui.AppPlatform

sealed interface Root {
    data object Boot : Root
    data object SignedOut : Root
    data class In(val s: SessionState) : Root
}

const val STORE_URL = "https://play.google.com/store/apps/details?id=lk.eudora.lms"

class ShellViewModel(
    private val accounts: Accounts,
    private val session: Session,
    private val signals: ServerSignals,
    private val auth: AuthApi,
    private val platform: AppPlatform,
    private val outbox: Outbox,
) : ViewModel() {
    val root: StateFlow<Root> = session.state.map { if (it == null) Root.SignedOut else Root.In(it) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, Root.Boot)
    val all: StateFlow<List<Account>> = accounts.all.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())
    val upgrade: StateFlow<Boolean> = signals.upgradeRequired

    var updateUrl by mutableStateOf(STORE_URL); private set
    var refreshError by mutableStateOf<Throwable?>(null); private set
    var switchError by mutableStateOf<String?>(null); private set
    var busy by mutableStateOf(false); private set

    /** Index into the profile's homes: which role an adult is acting as. */
    var acting by mutableIntStateOf(0)
    /** Admin "View as" choice (core viewAsChoices), or null for the admin's own screens. Not saved. */
    var viewAs by mutableStateOf<String?>(null)

    val offline: Boolean get() = refreshError is NetworkException

    init {
        viewModelScope.launch { checkVersion() }
        viewModelScope.launch {
            accounts.active.map { it?.user_id }.distinctUntilChanged().collect { id ->
                acting = 0
                if (id != null) refresh()
            }
        }
        viewModelScope.launch { accounts.refreshExpiring() }
    }

    private suspend fun checkVersion() {
        try {
            val c = auth.appConfig("android")
            if (c.updateUrl.isNotBlank()) updateUrl = c.updateUrl
            if (platform.versionCode < c.minVersionCode) signals.upgradeRequired.value = true
        } catch (_: AppException) {
            // Offline, or the server does not serve app/config yet: any 426 later still shows the update screen.
        }
    }

    fun refresh() {
        val a = accounts.activeNow() ?: return
        viewModelScope.launch {
            refreshError = try { session.refresh(a.user_id); null } catch (e: AppException) { e }
            // shortcut: queued writes go out when the app refreshes; a WorkManager job (phase 8) will cover closed-app retries.
            if (refreshError == null) outbox.accountsWithWork().forEach { outbox.drain(it) }
        }
    }

    private fun act(block: suspend () -> Unit) {
        if (busy) return
        busy = true
        switchError = null
        viewModelScope.launch {
            try { block() } catch (e: AppException) { switchError = e.code } finally { busy = false }
        }
    }

    fun clearSwitchError() { switchError = null }
    fun switchTo(id: Long, secret: String? = null) = act { viewAs = null; accounts.switchTo(id, secret) }
    fun openChild(id: Long) = act { viewAs = null; accounts.openChild(id) }
    fun signOut(id: Long) = act { viewAs = null; accounts.signOut(id) }
}
