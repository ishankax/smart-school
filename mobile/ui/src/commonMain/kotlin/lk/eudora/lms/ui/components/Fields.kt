package lk.eudora.lms.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.OutlinedTextField
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.app_hidePassword
import lk.eudora.lms.ui.res.app_loading
import lk.eudora.lms.ui.res.app_showPassword
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.stringResource

/** Labelled field; an error shows under the field it belongs to. Secrets use the secure field (no copy, hidden). */
@Composable
fun Field(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    hint: String? = null,
    error: String? = null,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    onDone: () -> Unit = {},
    secret: Boolean = false,
    enabled: Boolean = true,
) {
    val support: (@Composable () -> Unit)? = (error ?: hint)?.let { { Text(it) } }
    if (!secret) {
        OutlinedTextField(
            value = value, onValueChange = onValueChange, label = { Text(label) }, supportingText = support, isError = error != null,
            singleLine = true, enabled = enabled, keyboardOptions = KeyboardOptions(keyboardType = keyboardType, imeAction = imeAction),
            keyboardActions = KeyboardActions(onDone = { onDone() }, onGo = { onDone() }), modifier = modifier.fillMaxWidth(),
        )
        return
    }
    var shown by rememberSaveable { mutableStateOf(false) }
    val state = rememberTextFieldState(value)
    val latest by rememberUpdatedState(onValueChange)
    LaunchedEffect(state) { snapshotFlow { state.text.toString() }.collect { latest(it) } }
    OutlinedSecureTextField(
        state = state,
        label = { Text(label) },
        supportingText = support,
        isError = error != null,
        enabled = enabled,
        textObfuscationMode = if (shown) TextObfuscationMode.Visible else TextObfuscationMode.RevealLastTyped,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = imeAction),
        onKeyboardAction = { onDone() },
        trailingIcon = {
            TextButton(onClick = { shown = !shown }) {
                Text(stringResource(if (shown) Res.string.app_hidePassword else Res.string.app_showPassword))
            }
        },
        modifier = modifier.fillMaxWidth(),
    )
}

@Composable
fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, busy: Boolean = false, enabled: Boolean = true) {
    val loading = stringResource(Res.string.app_loading)
    Button(
        onClick = onClick,
        enabled = enabled && !busy,
        modifier = modifier.fillMaxWidth().heightIn(min = Space.touch + 4.dp).then(if (busy) Modifier.semantics { contentDescription = loading } else Modifier),
    ) {
        Box(contentAlignment = Alignment.Center) {
            if (busy) CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp, color = LocalContentColor.current)
            else Text(text)
        }
    }
}
