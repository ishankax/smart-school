package lk.eudora.lms.core.data

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.db.Account
import lk.eudora.lms.core.domain.PLATFORM_ORG
import lk.eudora.lms.core.domain.Profile
import lk.eudora.lms.core.domain.resolveProfile
import lk.eudora.lms.core.model.Me
import lk.eudora.lms.core.model.OrgSettings
import lk.eudora.lms.core.sync.ApiCache

/** What the shell needs about the active account: who, which mode and homes, which feature flags. */
data class SessionState(val account: Account, val me: Me?, val settings: OrgSettings?, val profile: Profile?)

class Session(private val accounts: Accounts, private val cache: ApiCache) {

    @OptIn(ExperimentalCoroutinesApi::class)
    val state: Flow<SessionState?> = accounts.active.flatMapLatest { a ->
        if (a == null) return@flatMapLatest flowOf(null)
        cache.observe(a.user_id, ME, Me.serializer()).flatMapLatest { me ->
            val org = me?.value?.let { resolveProfile(it, null).settingsOrg } ?: PLATFORM_ORG
            cache.observe(a.user_id, settingsPath(org), OrgSettings.serializer()).map { s ->
                SessionState(a, me?.value, s?.value, me?.value?.let { resolveProfile(it, s?.value?.values) })
            }
        }
    }

    /** Re-reads `/me` and the org settings for an account; keeps the cached copy when offline. */
    suspend fun refresh(accountId: Long) {
        cache.refresh(accountId, ME)
        val me = cache.peek(accountId, ME, Me.serializer()) ?: return
        accounts.updateProfile(accountId, me.user.name, me.user.isChild, me.user.grade, me.user.lang)
        cache.refresh(accountId, settingsPath(resolveProfile(me, null).settingsOrg))
    }

    companion object {
        const val ME = "me"
        fun settingsPath(org: Long) = "orgs/$org/settings"
    }
}
