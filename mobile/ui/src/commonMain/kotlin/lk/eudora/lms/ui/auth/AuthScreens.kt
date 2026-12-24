package lk.eudora.lms.ui.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AssistChip
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import lk.eudora.lms.ui.LANGUAGES
import lk.eudora.lms.ui.components.Field
import lk.eudora.lms.ui.components.PrimaryButton
import lk.eudora.lms.ui.components.errorRes
import lk.eudora.lms.ui.res.*
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.StringResource
import org.jetbrains.compose.resources.stringResource

/** Each language in its own script, the same in every UI language. */
fun langName(code: String): StringResource = when (code) {
    "si" -> Res.string.app_langName_si
    "ta" -> Res.string.app_langName_ta
    else -> Res.string.app_langName_en
}

/** Centered, scrollable column that stays clear of system bars and the keyboard. */
@Composable
fun FormPage(content: @Composable () -> Unit) {
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Box(Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(Modifier.widthIn(max = 480.dp).fillMaxWidth().padding(Space.xl), verticalArrangement = Arrangement.spacedBy(Space.l)) { content() }
        }
    }
}

@Composable
private fun Title(title: String, lead: String?) {
    Text(title, style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.onBackground, modifier = Modifier.semantics { heading() })
    lead?.let { Text(it, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant) }
}

@Composable
private fun FormErrorText(e: FormError?) {
    if (e?.field == FieldKey.FORM) Text(stringResource(errorRes(e.code)), color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
}

@Composable
private fun err(e: FormError?, f: FieldKey): String? = e?.takeIf { it.field == f }?.let { stringResource(errorRes(it.code)) }

@Composable
fun LanguageChip(lang: String, onClick: () -> Unit) {
    AssistChip(onClick = onClick, label = { Text(stringResource(langName(lang))) })
}

@Composable
fun SignInScreen(vm: AuthViewModel, lang: String, onLanguage: () -> Unit, onRegister: () -> Unit, onForgot: () -> Unit) {
    var id by rememberSaveable { mutableStateOf("") }
    var secret by rememberSaveable { mutableStateOf("") }
    val e = vm.error
    FormPage {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(stringResource(Res.string.app_name), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
            LanguageChip(lang, onLanguage)
        }
        Title(stringResource(Res.string.auth_loginTitle), stringResource(Res.string.auth_loginLead))
        Field(id, { id = it; vm.clearError() }, stringResource(Res.string.auth_identifier), hint = stringResource(Res.string.auth_identifierHint),
            error = err(e, FieldKey.IDENTIFIER), keyboardType = KeyboardType.Email)
        Field(secret, { secret = it; vm.clearError() }, stringResource(Res.string.auth_secret), error = err(e, FieldKey.SECRET),
            secret = true, imeAction = ImeAction.Go, onDone = { vm.signIn(id, secret) })
        FormErrorText(e)
        PrimaryButton(stringResource(Res.string.auth_login), { vm.signIn(id, secret) }, busy = vm.busy)
        FlowRow(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            TextButton(onClick = onForgot) { Text(stringResource(Res.string.app_forgot)) }
            TextButton(onClick = onRegister) { Text(stringResource(Res.string.auth_noAccount)) }
        }
    }
}

@Composable
fun RegisterScreen(vm: AuthViewModel, onSignIn: () -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var contact by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var intent by rememberSaveable { mutableStateOf("parent") }
    val e = vm.error
    val go = { vm.register(name, contact, password, intent) }
    FormPage {
        Title(stringResource(Res.string.auth_registerTitle), stringResource(Res.string.auth_registerLead))
        Text(stringResource(Res.string.auth_iAm), style = MaterialTheme.typography.labelLarge)
        Row(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
            listOf("parent" to Res.string.role_parent, "teacher" to Res.string.role_teacher).forEach { (k, r) ->
                FilterChip(selected = intent == k, onClick = { intent = k }, label = { Text(stringResource(r)) })
            }
        }
        Field(name, { name = it; vm.clearError() }, stringResource(Res.string.auth_name), error = err(e, FieldKey.NAME))
        Field(contact, { contact = it; vm.clearError() }, stringResource(Res.string.auth_phoneOrEmail), hint = stringResource(Res.string.auth_phoneOrEmailHint),
            error = err(e, FieldKey.CONTACT), keyboardType = KeyboardType.Email)
        Field(password, { password = it; vm.clearError() }, stringResource(Res.string.auth_newPassword), hint = stringResource(Res.string.auth_passwordHint),
            error = err(e, FieldKey.SECRET), secret = true, imeAction = ImeAction.Go, onDone = go)
        FormErrorText(e)
        PrimaryButton(stringResource(Res.string.auth_register), go, busy = vm.busy)
        alignCenter { TextButton(onClick = onSignIn) { Text(stringResource(Res.string.auth_haveAccount)) } }
    }
}

@Composable
private fun alignCenter(content: @Composable () -> Unit) = Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { content() }

@Composable
fun ResetScreen(vm: AuthViewModel, onBack: () -> Unit) {
    var id by rememberSaveable { mutableStateOf("") }
    var code by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    val e = vm.error
    FormPage {
        Title(stringResource(Res.string.app_resetTitle), stringResource(Res.string.app_resetLead))
        Field(id, { id = it; vm.clearError() }, stringResource(Res.string.auth_phoneOrEmail), error = err(e, FieldKey.IDENTIFIER),
            keyboardType = KeyboardType.Email, enabled = !vm.codeSent)
        if (!vm.codeSent) {
            FormErrorText(e)
            PrimaryButton(stringResource(Res.string.app_sendCode), { vm.sendCode(id) }, busy = vm.busy)
            Text(stringResource(Res.string.app_childNoReset), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        } else {
            Text(stringResource(Res.string.app_codeSent), style = MaterialTheme.typography.bodyMedium)
            Field(code, { code = it.filter(Char::isDigit).take(6); vm.clearError() }, stringResource(Res.string.app_code), error = err(e, FieldKey.CODE), keyboardType = KeyboardType.NumberPassword)
            Field(password, { password = it; vm.clearError() }, stringResource(Res.string.auth_newPassword), hint = stringResource(Res.string.auth_passwordHint),
                error = err(e, FieldKey.SECRET), secret = true, imeAction = ImeAction.Go, onDone = { vm.finishReset(id, code, password) })
            FormErrorText(e)
            PrimaryButton(stringResource(Res.string.app_setPassword), { vm.finishReset(id, code, password) }, busy = vm.busy)
        }
        alignCenter { TextButton(onClick = onBack) { Text(stringResource(Res.string.app_back)) } }
    }
}

@Composable
fun LanguageScreen(current: String, onPick: (String) -> Unit, onBack: () -> Unit) {
    FormPage {
        Title(stringResource(Res.string.app_language), stringResource(Res.string.app_languageLead))
        Column(Modifier.selectableGroup()) {
            LANGUAGES.forEach { code ->
                Row(
                    Modifier.fillMaxWidth().selectable(selected = code == current, onClick = { onPick(code) }, role = Role.RadioButton).padding(vertical = Space.m),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    RadioButton(selected = code == current, onClick = null)
                    Text(stringResource(langName(code)), style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(start = Space.l))
                }
            }
        }
        alignCenter { TextButton(onClick = onBack) { Text(stringResource(Res.string.app_done)) } }
    }
}
