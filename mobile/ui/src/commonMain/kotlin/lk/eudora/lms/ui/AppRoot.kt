package lk.eudora.lms.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.ui.NavDisplay
import lk.eudora.lms.core.domain.Mode
import lk.eudora.lms.core.domain.resolveProfile
import lk.eudora.lms.core.domain.viewAsChoices
import lk.eudora.lms.core.domain.viewedAs
import lk.eudora.lms.ui.auth.AuthViewModel
import lk.eudora.lms.ui.auth.LanguageScreen
import lk.eudora.lms.ui.auth.RegisterScreen
import lk.eudora.lms.ui.auth.ResetScreen
import lk.eudora.lms.ui.auth.SignInScreen
import lk.eudora.lms.ui.components.EmptyState
import lk.eudora.lms.ui.components.ErrorState
import lk.eudora.lms.ui.components.LoadingState
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.app_signInAgain
import lk.eudora.lms.ui.res.app_signedOutLead
import lk.eudora.lms.ui.res.app_signedOutTitle
import lk.eudora.lms.ui.shell.AccountsSheet
import lk.eudora.lms.ui.shell.ChildHome
import lk.eudora.lms.ui.shell.MainShell
import lk.eudora.lms.ui.shell.Root
import lk.eudora.lms.ui.shell.ShellActions
import lk.eudora.lms.ui.shell.ShellViewModel
import lk.eudora.lms.ui.shell.UpdateScreen
import lk.eudora.lms.ui.shell.ViewAsDialog
import lk.eudora.lms.ui.shell.viewAsLabel
import lk.eudora.lms.ui.shell.Tab
import lk.eudora.lms.ui.shell.TabContent
import lk.eudora.lms.ui.learn.Dest
import lk.eudora.lms.ui.learn.DestScreen
import lk.eudora.lms.ui.learn.Page
import lk.eudora.lms.ui.learn.who
import lk.eudora.lms.ui.theme.AppTheme
import org.jetbrains.compose.resources.stringResource
import org.koin.compose.viewmodel.koinViewModel
import org.koin.core.module.dsl.viewModel
import org.koin.dsl.module

sealed interface Route {
    data object SignIn : Route
    data object Register : Route
    data object Reset : Route
    data object Language : Route
    data object AddAccount : Route
    data object Home : Route
    data class Go(val d: Dest) : Route
    data class Tile(val tab: Tab) : Route
}

fun uiModule(platform: AppPlatform) = module {
    single { platform }
    viewModel { AuthViewModel(get(), get()) { get<AppPlatform>().language() } }
    viewModel { ShellViewModel(get(), get(), get(), get(), get(), get()) }
}

@Composable
fun AppRoot(platform: AppPlatform) {
    val shell = koinViewModel<ShellViewModel>()
    val auth = koinViewModel<AuthViewModel>()
    val root by shell.root.collectAsState()
    val upgrade by shell.upgrade.collectAsState()
    val all by shell.all.collectAsState()
    val lang = platform.language()
    val real = (root as? Root.In)?.s
    // An admin viewing as another role sees that role's screens; the account (and every API call) stays theirs.
    val session = real?.let { r ->
        val me = shell.viewAs?.let { r.me?.viewedAs(it) } ?: return@let r
        r.copy(me = me, profile = resolveProfile(me, r.settings?.values))
    }
    val choices = real?.me?.let { viewAsChoices(it) }.orEmpty()
    AppTheme(lang, child = session?.profile?.mode == Mode.CHILD) {
        when {
            upgrade -> UpdateScreen { platform.openUrl(shell.updateUrl) }
            root == Root.Boot -> LoadingState()
            else -> {
                val stack = remember { mutableStateListOf<Route>() }
                // Sign-in state decides the bottom of the stack; a new active account also lands on its home.
                LaunchedEffect(session?.account?.user_id, shell.viewAs) {
                    stack.clear()
                    stack.add(if (session == null) Route.SignIn else Route.Home)
                    auth.clearError()
                }
                if (stack.isEmpty()) return@AppTheme
                var accountsOpen by remember { mutableStateOf(false) }
                var viewAsOpen by remember { mutableStateOf(false) }
                val viewAsAction: (() -> Unit)? = if (choices.isEmpty()) null else ({ viewAsOpen = true })
                val viewingLabel = shell.viewAs?.let { viewAsLabel(it) }
                val pop: () -> Unit = { if (stack.size > 1) stack.removeAt(stack.lastIndex) }
                val go: (Dest) -> Unit = { stack.add(Route.Go(it)) }
                NavDisplay(backStack = stack, onBack = { pop() }, entryProvider = entryProvider {
                    entry<Route.SignIn> { SignInScreen(auth, lang, { stack.add(Route.Language) }, { auth.clearError(); stack.add(Route.Register) }, { auth.clearError(); stack.add(Route.Reset) }) }
                    entry<Route.AddAccount> { SignInScreen(auth, lang, { stack.add(Route.Language) }, { auth.clearError(); stack.add(Route.Register) }, { auth.clearError(); stack.add(Route.Reset) }) }
                    entry<Route.Register> { RegisterScreen(auth) { pop() } }
                    entry<Route.Reset> { ResetScreen(auth) { pop() } }
                    entry<Route.Language> { LanguageScreen(lang, { platform.setLanguage(it) }) { pop() } }
                    entry<Route.Go> { r -> session?.let { DestScreen(r.d, it.who(), go, pop) } }
                    entry<Route.Tile> { r ->
                        val s = session ?: return@entry
                        Page(stringResource(r.tab.label), pop) {
                            TabContent(r.tab, s, lang, ShellActions({ accountsOpen = true }, { stack.add(Route.Language) }, { shell.signOut(s.account.user_id) }, viewAsAction, viewingLabel, { shell.openChild(it) }), go)
                        }
                    }
                    entry<Route.Home> {
                        val s = session ?: return@entry
                        val actions = ShellActions(onAccounts = { shell.clearSwitchError(); accountsOpen = true }, onLanguage = { stack.add(Route.Language) },
                            onSignOut = { shell.signOut(s.account.user_id) }, onViewAs = viewAsAction, viewingAs = viewingLabel, onOpenChild = { shell.openChild(it) })
                        when {
                            s.account.signed_out == 1L -> EmptyState(stringResource(Res.string.app_signedOutLead, s.account.name),
                                title = stringResource(Res.string.app_signedOutTitle), action = stringResource(Res.string.app_signInAgain),
                                onAction = { auth.clearError(); stack.add(Route.AddAccount) })
                            s.profile == null -> shell.refreshError?.let { ErrorState(it, shell::refresh) } ?: LoadingState()
                            s.profile?.mode == Mode.CHILD -> ChildHome(s, shell.offline, if (shell.viewAs != null) ({ shell.viewAs = null }) else actions.onAccounts) { stack.add(Route.Tile(it)) }
                            else -> MainShell(s, lang, shell.offline, shell.acting, { shell.acting = it }, actions, go)
                        }
                    }
                })
                if (viewAsOpen) ViewAsDialog(choices, shell.viewAs, { shell.viewAs = it; viewAsOpen = false }) { viewAsOpen = false }
                if (accountsOpen && session != null) {
                    AccountsSheet(all, session.me?.children.orEmpty(), shell.switchError,
                        onDismiss = { accountsOpen = false },
                        onSwitch = { id, secret -> shell.switchTo(id, secret) },
                        onOpenChild = shell::openChild,
                        onAdd = { accountsOpen = false; auth.clearError(); stack.add(Route.AddAccount) },
                        onSignOut = { accountsOpen = false; shell.signOut(it) })
                }
            }
        }
    }
}
