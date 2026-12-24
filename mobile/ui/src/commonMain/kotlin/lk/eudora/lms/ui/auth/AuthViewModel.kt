package lk.eudora.lms.ui.auth

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.launch
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.model.RegisterBody
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.net.AuthApi

/** Which field an error belongs under, so it shows next to that field. */
enum class FieldKey { IDENTIFIER, SECRET, NAME, CONTACT, CODE, FORM }

data class FormError(val field: FieldKey, val code: String)

fun fieldFor(code: String): FieldKey = when (code) {
    "bad_password" -> FieldKey.SECRET
    "bad_name" -> FieldKey.NAME
    "bad_email", "bad_phone", "need_contact", "exists" -> FieldKey.CONTACT
    "bad_code" -> FieldKey.CODE
    else -> FieldKey.FORM
}

const val PASSWORD_MIN = 8 // auth.rs: passwords 8-64 characters
const val PASSWORD_MAX = 64

class AuthViewModel(private val accounts: Accounts, private val auth: AuthApi, private val lang: () -> String) : ViewModel() {
    var busy by mutableStateOf(false); private set
    var error by mutableStateOf<FormError?>(null); private set
    var codeSent by mutableStateOf(false); private set

    fun clearError() { error = null }

    private fun run(block: suspend () -> Unit) {
        if (busy) return
        busy = true
        error = null
        viewModelScope.launch {
            try { block() } catch (e: AppException) { error = FormError(fieldFor(e.code), e.code) } finally { busy = false }
        }
    }

    private fun local(field: FieldKey, code: String): Boolean { error = FormError(field, code); return false }

    fun signIn(identifier: String, secret: String) {
        if (identifier.isBlank()) { local(FieldKey.IDENTIFIER, "need_contact"); return }
        if (secret.isEmpty()) { local(FieldKey.SECRET, "bad_login"); return }
        run { accounts.signIn(identifier, secret) }
    }

    fun register(name: String, contact: String, password: String, intent: String) {
        val c = contact.trim()
        when {
            name.isBlank() -> local(FieldKey.NAME, "bad_name")
            c.isEmpty() -> local(FieldKey.CONTACT, "need_contact")
            password.length !in PASSWORD_MIN..PASSWORD_MAX -> local(FieldKey.SECRET, "bad_password")
            else -> run {
                val email = c.takeIf { '@' in it }
                accounts.register(RegisterBody(name.trim(), email, if (email == null) c else null, password, lang(), intent))
            }
        }
    }

    fun sendCode(identifier: String) {
        if (identifier.isBlank()) { local(FieldKey.IDENTIFIER, "need_contact"); return }
        run { auth.resetStart(identifier.trim()); codeSent = true }
    }

    fun finishReset(identifier: String, code: String, password: String) {
        when {
            code.trim().length != 6 -> local(FieldKey.CODE, "bad_code")
            password.length !in PASSWORD_MIN..PASSWORD_MAX -> local(FieldKey.SECRET, "bad_password")
            else -> run { accounts.finishReset(identifier, code, password) }
        }
    }
}
