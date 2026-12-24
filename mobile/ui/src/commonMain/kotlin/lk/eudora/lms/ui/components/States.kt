package lk.eudora.lms.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.app_emptyTitle
import lk.eudora.lms.ui.res.app_errorTitle
import lk.eudora.lms.ui.res.app_loading
import lk.eudora.lms.ui.res.app_offlineBanner
import lk.eudora.lms.ui.res.app_retry
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.stringResource

/** Every data screen renders exactly one of these four, or its content (app-plan §9 "states"). */
sealed interface Load<out T> {
    data object Loading : Load<Nothing>
    data class Ready<T>(val value: T, val stale: Boolean = false) : Load<T>
    data object Empty : Load<Nothing>
    data class Failed(val error: Throwable) : Load<Nothing>
}

@Composable
fun LoadingState(modifier: Modifier = Modifier) {
    val label = stringResource(Res.string.app_loading)
    Box(modifier.fillMaxSize().semantics { contentDescription = label }, contentAlignment = Alignment.Center) {
        CircularProgressIndicator()
    }
}

@Composable
private fun Message(title: String, body: String?, action: String?, onAction: (() -> Unit)?, modifier: Modifier) {
    Box(modifier.fillMaxSize().padding(Space.xl), contentAlignment = Alignment.Center) {
        Column(Modifier.widthIn(max = 420.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Space.m)) {
            Text(title, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center, modifier = Modifier.semantics { heading() })
            body?.let { Text(it, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center) }
            if (action != null && onAction != null) Button(onClick = onAction, modifier = Modifier.padding(top = Space.s)) { Text(action) }
        }
    }
}

@Composable
fun EmptyState(body: String? = null, title: String = stringResource(Res.string.app_emptyTitle), action: String? = null, onAction: (() -> Unit)? = null, modifier: Modifier = Modifier) =
    Message(title, body, action, onAction, modifier)

@Composable
fun ErrorState(error: Throwable, onRetry: () -> Unit, modifier: Modifier = Modifier) =
    Message(stringResource(Res.string.app_errorTitle), errorText(error), stringResource(Res.string.app_retry), onRetry, modifier)

/** Thin bar above content when showing cached data without a connection. */
@Composable
fun OfflineBanner(visible: Boolean, modifier: Modifier = Modifier) {
    AnimatedVisibility(visible, modifier) {
        Surface(color = MaterialTheme.colorScheme.secondaryContainer, modifier = Modifier.fillMaxWidth()) {
            Row(Modifier.padding(horizontal = Space.l, vertical = Space.s).semantics { liveRegion = LiveRegionMode.Polite }, verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(8.dp))
                Text(stringResource(Res.string.app_offlineBanner), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSecondaryContainer)
            }
        }
    }
}

@Composable
fun <T> LoadView(state: Load<T>, onRetry: () -> Unit, empty: @Composable () -> Unit = { EmptyState() }, content: @Composable (T) -> Unit) {
    when (state) {
        Load.Loading -> LoadingState()
        Load.Empty -> empty()
        is Load.Failed -> ErrorState(state.error, onRetry)
        is Load.Ready -> content(state.value)
    }
}
