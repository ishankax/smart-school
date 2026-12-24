package lk.eudora.lms.ui.shell

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.foundation.clickable
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import lk.eudora.lms.core.db.Account
import lk.eudora.lms.core.model.User
import lk.eudora.lms.ui.components.Field
import lk.eudora.lms.ui.components.errorRes
import lk.eudora.lms.ui.res.*
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.painterResource
import org.jetbrains.compose.resources.stringResource

/** One row per account on the device, plus the active adult's children not opened yet (instant, no secret). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountsSheet(
    accounts: List<Account>,
    children: List<User>,
    error: String?,
    onDismiss: () -> Unit,
    onSwitch: (Long, String?) -> Unit,
    onOpenChild: (Long) -> Unit,
    onAdd: () -> Unit,
    onSignOut: (Long) -> Unit,
) {
    var askFor by remember { mutableStateOf<Account?>(null) }
    val active = accounts.firstOrNull { it.is_active == 1L }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.navigationBarsPadding().padding(bottom = Space.l)) {
            Text(stringResource(Res.string.app_accounts), style = MaterialTheme.typography.titleLarge,
                modifier = Modifier.padding(horizontal = Space.xl, vertical = Space.s).semantics { heading() })
            accounts.forEach { a ->
                val mine = a.user_id == active?.user_id
                ListItem(
                    supportingContent = when {
                        a.signed_out == 1L -> { { Text(stringResource(Res.string.app_signedOutTitle), color = MaterialTheme.colorScheme.error) } }
                        a.is_child == 1L -> { { Text(stringResource(Res.string.role_student)) } }
                        else -> null
                    },
                    leadingContent = { Icon(painterResource(if (a.is_child == 1L) Res.drawable.ic_star else Res.drawable.ic_person), null) },
                    trailingContent = if (mine) { { Icon(painterResource(Res.drawable.ic_check), stringResource(Res.string.switch_current)) } } else null,
                    modifier = Modifier.clickable(enabled = !mine, role = Role.Button) {
                        // Children open at once; another adult needs its secret (biometric unlock comes in phase 7).
                        if (a.is_child == 1L || a.signed_out == 1L) onSwitch(a.user_id, null) else askFor = a
                    }) { Text(a.name) }
            }
            children.filter { c -> accounts.none { it.user_id == c.id } }.forEach { c ->
                ListItem(
                    supportingContent = { Text(stringResource(Res.string.role_student)) },
                    leadingContent = { Icon(painterResource(Res.drawable.ic_star), null) },
                    modifier = Modifier.clickable(role = Role.Button) { onOpenChild(c.id) }) { Text(c.name) }
            }
            error?.let { Text(stringResource(errorRes(it)), color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(horizontal = Space.xl)) }
            HorizontalDivider(Modifier.padding(vertical = Space.s))
            TextButton(onClick = onAdd, modifier = Modifier.padding(horizontal = Space.m)) { Text(stringResource(Res.string.app_addAccount)) }
            active?.let { a -> TextButton(onClick = { onSignOut(a.user_id) }, modifier = Modifier.padding(horizontal = Space.m)) { Text(stringResource(Res.string.app_signOutThis)) } }
        }
    }
    askFor?.let { a -> SecretDialog(a.name, onDismiss = { askFor = null }) { s -> askFor = null; onSwitch(a.user_id, s) } }
}

@Composable
fun SecretDialog(name: String, onDismiss: () -> Unit, onSubmit: (String) -> Unit) {
    var secret by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(name) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(Space.m)) {
                Text(stringResource(Res.string.app_switchNeedsSecret, name))
                Field(secret, { secret = it }, stringResource(Res.string.auth_secret), secret = true, onDone = { onSubmit(secret) })
            }
        },
        confirmButton = { TextButton(onClick = { onSubmit(secret) }, enabled = secret.isNotEmpty()) { Text(stringResource(Res.string.app_continue)) } },
        dismissButton = { TextButton(onClick = onDismiss) { Text(stringResource(Res.string.app_cancel)) } },
    )
}
