package lk.eudora.lms.ui.shell

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.ui.components.Field
import lk.eudora.lms.ui.components.errorText
import lk.eudora.lms.ui.learn.keyed
import org.koin.compose.koinInject
import org.jetbrains.compose.resources.stringResource
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.app_cancel

/** B8 (Google Play): an adult deletes their account after typing their password. The server does the work. */
@Composable
fun DeleteAccountDialog(userId: Long, onClose: () -> Unit) {
    val accounts = koinInject<Accounts>()
    val scope = rememberCoroutineScope()
    var password by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<Throwable?>(null) }
    var busy by remember { mutableStateOf(false) }
    val failed = error?.let { errorText(it) }
    AlertDialog(
        onDismissRequest = { if (!busy) onClose() },
        title = { Text(keyed("del.title", "Delete my account")) },
        text = {
            Column {
                Text(keyed("del.lead", ""))
                Field(password, { password = it }, keyed("del.password", "Type your password to confirm"), secret = true, error = failed)
            }
        },
        confirmButton = {
            TextButton(enabled = password.isNotEmpty() && !busy, onClick = {
                busy = true
                scope.launch {
                    try { accounts.deleteAccount(userId, password); onClose() } catch (e: AppException) { error = e } finally { busy = false }
                }
            }) { Text(keyed("del.go", "Delete my account")) }
        },
        dismissButton = { TextButton(enabled = !busy, onClick = onClose) { Text(stringResource(Res.string.app_cancel)) } },
    )
}
