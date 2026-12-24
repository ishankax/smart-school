package lk.eudora.lms.ui.shell

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import lk.eudora.lms.core.data.SessionState
import lk.eudora.lms.core.domain.Home
import lk.eudora.lms.core.domain.Mode
import lk.eudora.lms.ui.auth.langName
import lk.eudora.lms.ui.learn.Dest
import lk.eudora.lms.ui.learn.HomeTab
import lk.eudora.lms.ui.learn.LearnTab
import lk.eudora.lms.ui.learn.LibraryTab
import lk.eudora.lms.ui.learn.PracticeTab
import lk.eudora.lms.ui.learn.StarsPane
import lk.eudora.lms.ui.learn.who
import lk.eudora.lms.ui.family.ChildrenPane
import lk.eudora.lms.ui.learn.PlayTab
import lk.eudora.lms.ui.family.ParentHome
import lk.eudora.lms.ui.family.ParentMessages
import lk.eudora.lms.ui.family.ParentPlans
import lk.eudora.lms.ui.family.ParentReports
import lk.eudora.lms.ui.staff.StaffTab
import lk.eudora.lms.ui.learn.keyed
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.RadioButton
import androidx.compose.foundation.verticalScroll
import lk.eudora.lms.ui.components.EmptyState
import lk.eudora.lms.ui.components.OfflineBanner
import lk.eudora.lms.ui.res.*
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.painterResource
import org.jetbrains.compose.resources.stringResource

class ShellActions(
    val onAccounts: () -> Unit,
    val onLanguage: () -> Unit,
    val onSignOut: () -> Unit,
    /** Opens the admin "View as" picker; null when the account is not an admin. */
    val onViewAs: (() -> Unit)? = null,
    /** Label of the role being viewed, when an admin is viewing as someone else. */
    val viewingAs: String? = null,
    /** Opens a linked child's own account on this device (instant switch). */
    val onOpenChild: ((Long) -> Unit)? = null,
)

/** Adult and student shell: bottom bar on phones, rail from 600dp (tablets, landscape, foldables). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainShell(s: SessionState, lang: String, offline: Boolean, acting: Int, onActing: (Int) -> Unit, actions: ShellActions, go: (Dest) -> Unit = {}) {
    val profile = s.profile ?: return
    val home = profile.homes.getOrNull(acting) ?: profile.homes.firstOrNull()
    val tabs = tabsFor(profile.mode, home)
    var current by rememberSaveable(home, profile.mode) { mutableStateOf(0) }
    val tab = tabs[current.coerceIn(tabs.indices)]
    BoxWithConstraints(Modifier.fillMaxSize()) {
        val wide = maxWidth >= 600.dp
        Scaffold(
            topBar = { TopAppBar(title = { Text(stringResource(tab.label), modifier = Modifier.semantics { heading() }) }, actions = {
                TextButton(onClick = actions.onAccounts) { Text(s.account.name) }
            }) },
            bottomBar = {
                if (!wide) NavigationBar {
                    tabs.forEachIndexed { i, t ->
                        NavigationBarItem(selected = i == current, onClick = { current = i },
                            icon = { Icon(painterResource(t.icon), null) }, label = { Text(stringResource(t.label), maxLines = 1) })
                    }
                }
            },
        ) { pad ->
            Row(Modifier.fillMaxSize().padding(pad)) {
                if (wide) NavigationRail {
                    tabs.forEachIndexed { i, t ->
                        NavigationRailItem(selected = i == current, onClick = { current = i },
                            icon = { Icon(painterResource(t.icon), null) }, label = { Text(stringResource(t.label)) })
                    }
                }
                Column(Modifier.fillMaxSize()) {
                    OfflineBanner(offline)
                    if (profile.homes.size > 1) ActingAs(profile.homes, acting, onActing)
                    TabContent(tab, s, lang, actions, go, home)
                }
            }
        }
    }
}

@Composable
private fun ActingAs(homes: List<Home>, acting: Int, onActing: (Int) -> Unit) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = Space.l, vertical = Space.s),
        horizontalArrangement = Arrangement.spacedBy(Space.s), verticalAlignment = Alignment.CenterVertically) {
        Text(stringResource(Res.string.app_actingAs), style = MaterialTheme.typography.labelLarge)
        homes.forEachIndexed { i, h -> FilterChip(selected = i == acting, onClick = { onActing(i) }, label = { Text(stringResource(homeLabel(h))) }) }
    }
}

@Composable
fun MorePane(s: SessionState, lang: String, actions: ShellActions) {
    Column(Modifier.fillMaxWidth()) {
        ListItem(supportingContent = s.me?.user?.let { u -> (u.email ?: u.phone ?: u.username)?.let { { Text(it) } } },
            leadingContent = { Icon(painterResource(Res.drawable.ic_person), null) }) { Text(s.account.name, style = MaterialTheme.typography.titleMedium) }
        ListItem(leadingContent = { Icon(painterResource(Res.drawable.ic_group), null) },
            modifier = Modifier.clickable(role = Role.Button, onClick = actions.onAccounts)) { Text(stringResource(Res.string.app_accounts)) }
        actions.onViewAs?.let { open ->
            ListItem(supportingContent = { Text(actions.viewingAs ?: stringResource(Res.string.viewAs_me)) },
                leadingContent = { Icon(painterResource(Res.drawable.ic_person), null) },
                modifier = Modifier.clickable(role = Role.Button, onClick = open)) { Text(stringResource(Res.string.viewAs_label)) }
        }
        ListItem(supportingContent = { Text(stringResource(langName(lang))) },
            modifier = Modifier.clickable(role = Role.Button, onClick = actions.onLanguage)) { Text(stringResource(Res.string.app_language)) }
        ListItem(modifier = Modifier.clickable(role = Role.Button, onClick = actions.onSignOut)) { Text(stringResource(Res.string.app_signOutThis), color = MaterialTheme.colorScheme.error) }
        // Password accounts only, and never while an admin is viewing as someone else.
        if (s.me?.user?.secretKind == "password" && actions.viewingAs == null) {
            var deleting by rememberSaveable { mutableStateOf(false) }
            ListItem(modifier = Modifier.clickable(role = Role.Button) { deleting = true }) { Text(keyed("del.title", "Delete my account"), color = MaterialTheme.colorScheme.error) }
            if (deleting) DeleteAccountDialog(s.account.user_id) { deleting = false }
        }
    }
}

/** Grades 1-2: five big picture tiles, no tab bar, and a Grown-ups door back to the parent. */
@Composable
fun ChildHome(s: SessionState, offline: Boolean, onGrownUps: () -> Unit, onOpen: (Tab) -> Unit = {}) {
    val tiles = tabsFor(Mode.CHILD, null)
    val colors = listOf(MaterialTheme.colorScheme.primaryContainer, MaterialTheme.colorScheme.secondaryContainer,
        MaterialTheme.colorScheme.tertiaryContainer, MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.primaryContainer)
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(Modifier.fillMaxSize().safeDrawingPadding()) {
            OfflineBanner(offline)
            Row(Modifier.fillMaxWidth().padding(Space.l), verticalAlignment = Alignment.CenterVertically) {
                Text(s.account.name, style = MaterialTheme.typography.headlineMedium, modifier = Modifier.weight(1f).semantics { heading() })
                OutlinedButton(onClick = onGrownUps) { Text(stringResource(Res.string.app_grownUps)) }
            }
            run {
                LazyVerticalGrid(GridCells.Adaptive(150.dp), Modifier.weight(1f).padding(horizontal = Space.l),
                    horizontalArrangement = Arrangement.spacedBy(Space.l), verticalArrangement = Arrangement.spacedBy(Space.l)) {
                    items(tiles.size) { i ->
                        val tile = tiles[i]
                        Card(onClick = { onOpen(tile) }, colors = CardDefaults.cardColors(containerColor = colors[i]),
                            elevation = CardDefaults.cardElevation(defaultElevation = 4.dp), modifier = Modifier.aspectRatio(1f)) {
                            Column(Modifier.fillMaxSize().padding(Space.l), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(painterResource(tile.icon), null, Modifier.size(56.dp))
                                Spacer(Modifier.height(Space.m))
                                Text(stringResource(tile.label), style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
                            }
                        }
                    }
                }
            }
        }
    }
}

/** What one tab (or child tile) shows. */
@Composable
fun TabContent(tab: Tab, s: SessionState, lang: String, actions: ShellActions, go: (Dest) -> Unit, home: Home? = null) {
    val who = s.who()
    val kids = s.me?.children.orEmpty()
    when (tab) {
        Tab.HOME -> if (s.profile?.mode == Mode.ADULT) ParentHome(who, kids, go) else HomeTab(who, go)
        Tab.MESSAGES -> if (home == Home.PARENT || home == null) ParentMessages(who, kids, go) else StaffTab(tab, home, s, who, go)
        Tab.REPORTS -> ParentReports(who, kids)
        Tab.PLANS -> ParentPlans(who, kids)
        Tab.MORE -> Column(Modifier.verticalScroll(rememberScrollState())) {
            if (home == Home.PARENT || home == null) ChildrenPane(who, go, actions.onOpenChild)
            MorePane(s, lang, actions)
        }
        Tab.LEARN -> LearnTab(who, go)
        Tab.PRACTICE -> PracticeTab(who, go)
        Tab.LIBRARY, Tab.BOOKS -> LibraryTab(who, go)
        Tab.STARS -> Column(Modifier.verticalScroll(rememberScrollState())) { StarsPane(who) }
        Tab.ME -> Column(Modifier.verticalScroll(rememberScrollState())) { StarsPane(who); MorePane(s, lang, actions) }
        Tab.TODAY, Tab.CLASSES, Tab.CONTENT, Tab.ORG, Tab.OVERVIEW, Tab.MEMBERS, Tab.LEARNERS, Tab.QUEUE, Tab.LESSONS -> StaffTab(tab, home, s, who, go)
        Tab.PLAY -> PlayTab(who, go)
    }
}

/** Label for a "View as" choice: "student:3" or a role key. */
@Composable
fun viewAsLabel(choice: String): String =
    if (choice.startsWith("student:")) stringResource(Res.string.viewAs_student, choice.substringAfter(':')) else keyed("role.$choice", choice)

/** The admin's "View as" list: their own screens first, then each role. */
@Composable
fun ViewAsDialog(choices: List<String>, current: String?, onPick: (String?) -> Unit, onDismiss: () -> Unit) {
    AlertDialog(onDismissRequest = onDismiss, title = { Text(stringResource(Res.string.viewAs_label)) }, confirmButton = {}, text = {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            (listOf<String?>(null) + choices).forEach { c ->
                ListItem(modifier = Modifier.clickable(role = Role.RadioButton) { onPick(c) },
                    leadingContent = { RadioButton(selected = c == current, onClick = null) }) { Text(c?.let { viewAsLabel(it) } ?: stringResource(Res.string.viewAs_me)) }
            }
        }
    })
}

@Composable
fun UpdateScreen(onUpdate: () -> Unit) {
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Box(Modifier.safeDrawingPadding()) {
            EmptyState(stringResource(Res.string.app_updateLead), title = stringResource(Res.string.app_updateTitle),
                action = stringResource(Res.string.app_updateButton), onAction = onUpdate)
        }
    }
}
