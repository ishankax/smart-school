package lk.eudora.lms.core.auth

import app.cash.sqldelight.coroutines.asFlow
import app.cash.sqldelight.coroutines.mapToList
import app.cash.sqldelight.coroutines.mapToOneOrNull
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import lk.eudora.lms.core.db.Account
import lk.eudora.lms.core.db.AppDatabase
import lk.eudora.lms.core.model.RegisterBody
import lk.eudora.lms.core.model.SignedIn
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.net.AuthApi
import lk.eudora.lms.core.net.SIGNED_OUT
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.core.platform.SecureStore

const val SESSION_SECONDS = 60L * 86_400 // auth.rs SESSION_DAYS
const val REFRESH_BEFORE = 7L * 86_400

/**
 * Every account signed in on this device, each with its own token (app-plan §6). Switching between stored
 * accounts is local; the server is asked only to open a child (no secret) or an adult (secret needed).
 */
class Accounts(
    private val db: AppDatabase,
    private val store: SecureStore,
    private val auth: AuthApi,
    private val clock: Clock,
) {
    private val q = db.accountQueries

    val all: Flow<List<Account>> = q.all().asFlow().mapToList(Dispatchers.Default)
    val active: Flow<Account?> = q.active().asFlow().mapToOneOrNull(Dispatchers.Default)

    fun activeNow(): Account? = q.active().executeAsOneOrNull()
    fun byId(id: Long): Account? = q.byId(id).executeAsOneOrNull()
    fun token(userId: Long): String? = store.get(tokenKey(userId))

    suspend fun signIn(identifier: String, secret: String): Account = save(auth.login(identifier.trim(), secret), null)

    suspend fun register(b: RegisterBody): Account = save(auth.register(b), null)

    suspend fun finishReset(identifier: String, code: String, password: String): Account =
        save(auth.resetFinish(identifier.trim(), code.trim(), password), null)

    /** Opens a PIN child the active adult created or is linked to. No secret (auth.rs switch_allowed). */
    suspend fun openChild(childId: Long): Account {
        val from = requireNotNull(activeNow()) { "no active account" }
        local(childId)?.let { return activate(it) }
        return save(auth.switch(token(from.user_id), childId), from.user_id)
    }

    /**
     * Switches to a stored account. Children open instantly. An adult other than the active one needs [secret]
     * (sent to the server like the web switcher) unless [verifiedLocally] is true (biometric unlock).
     */
    suspend fun switchTo(userId: Long, secret: String? = null, verifiedLocally: Boolean = false): Account {
        val target = local(userId)
        val current = activeNow()
        if (target != null && (target.is_child == 1L || current?.user_id == userId || verifiedLocally)) {
            return activate(target)
        }
        if (secret.isNullOrEmpty()) throw AppException("need_secret", 403)
        return save(auth.switch(current?.let { token(it.user_id) }, userId, secret), null)
    }

    /** Refreshes every token with fewer than [REFRESH_BEFORE] seconds left (backend change B3). */
    suspend fun refreshExpiring() {
        for (a in q.all().executeAsList()) {
            if (a.signed_out == 1L || a.expires_at - clock.now() > REFRESH_BEFORE) continue
            val t = token(a.user_id) ?: continue
            try {
                val s = auth.refresh(t)
                store.put(tokenKey(a.user_id), s.token)
                q.setExpiry(s.expiresAt ?: (clock.now() + SESSION_SECONDS), a.user_id)
            } catch (e: AppException) {
                if (e.code == SIGNED_OUT) q.markSignedOut(a.user_id)
                // Other failures (offline, route not deployed yet) wait for the next run.
            }
        }
    }

    fun markSignedOut(userId: Long) = q.markSignedOut(userId)

    /** Signs out one account on this device and removes its local data. */
    suspend fun signOut(userId: Long) {
        // Best effort: the local sign-out must work offline; the server session then expires on its own.
        token(userId)?.let { t -> try { auth.logout(t) } catch (_: AppException) {} }
        forget(userId)
    }

    /** B8: deletes the account on the server (needs the network), then forgets it and its deleted children here. */
    suspend fun deleteAccount(userId: Long, password: String) {
        val t = token(userId) ?: throw AppException(SIGNED_OUT)
        val gone = auth.deleteMe(t, password)
        (gone.children + userId).forEach { forget(it) }
    }

    /** A parent deletes a PIN child's account; the child is forgotten on this device too. */
    suspend fun deleteChild(parentId: Long, childId: Long) {
        val t = token(parentId) ?: throw AppException(SIGNED_OUT)
        auth.deleteChild(t, childId)
        forget(childId)
    }

    private fun forget(userId: Long) {
        store.remove(tokenKey(userId))
        db.transaction {
            db.apiCacheQueries.deleteAccount(userId)
            db.outboxQueries.deleteAccount(userId)
            q.delete(userId)
            if (q.active().executeAsOneOrNull() == null) {
                q.all().executeAsList().firstOrNull { it.signed_out == 0L }?.let { q.setActive(it.user_id) }
            }
        }
    }

    fun updateProfile(userId: Long, name: String, isChild: Boolean, grade: Int?, lang: String) =
        q.updateProfile(name, if (isChild) 1 else 0, grade?.toLong(), lang, userId)

    private fun local(userId: Long): Account? = byId(userId)?.takeIf { it.signed_out == 0L && token(userId) != null }

    private fun activate(a: Account): Account {
        db.transaction {
            q.clearActive()
            q.setActive(a.user_id)
        }
        return q.byId(a.user_id).executeAsOne()
    }

    private fun save(s: SignedIn, openedBy: Long?): Account {
        val u = requireNotNull(s.user) { "sign-in answer without user" }
        store.put(tokenKey(u.id), s.token)
        q.upsert(
            u.id, u.name, if (u.isChild) 1 else 0, u.grade?.toLong(), u.lang,
            s.expiresAt ?: (clock.now() + SESSION_SECONDS), openedBy, clock.now(),
        )
        return activate(q.byId(u.id).executeAsOne())
    }

    private fun tokenKey(userId: Long) = "token.$userId"
}
