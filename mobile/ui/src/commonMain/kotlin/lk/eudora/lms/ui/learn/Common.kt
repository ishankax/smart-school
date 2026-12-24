package lk.eudora.lms.ui.learn

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import io.ktor.http.encodeURLParameter
import kotlinx.coroutines.launch
import kotlinx.serialization.DeserializationStrategy
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import lk.eudora.lms.core.net.ApiJson
import lk.eudora.lms.core.net.AppException
import lk.eudora.lms.core.sync.ApiCache
import lk.eudora.lms.ui.components.Load
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.allStringResources
import lk.eudora.lms.ui.res.app_back
import lk.eudora.lms.ui.res.ic_back
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.ExperimentalResourceApi
import org.jetbrains.compose.resources.painterResource
import org.jetbrains.compose.resources.stringResource
import org.koin.compose.koinInject

/**
 * A cached GET for one account: the stored copy shows at once, then the server revalidates it (ETag) on entry and
 * on retry. When offline with a copy, the copy stays and is marked stale; with no copy, the error shows.
 */
class Cached<T>(val state: Load<T>, val retry: () -> Unit)

@Composable
fun <T> rememberCached(accountId: Long, path: String, decoder: DeserializationStrategy<T>, isEmpty: (T) -> Boolean = { false }): Cached<T> {
    val cache = koinInject<ApiCache>()
    val row by remember(accountId, path) { cache.observe(accountId, path, decoder) }.collectAsState(null)
    var error by remember(accountId, path) { mutableStateOf<AppException?>(null) }
    var settled by remember(accountId, path) { mutableStateOf(false) }
    var tick by remember(accountId, path) { mutableIntStateOf(0) }
    LaunchedEffect(accountId, path, tick) {
        error = try { cache.refresh(accountId, path); null } catch (e: AppException) { e }
        settled = true
    }
    val value = row?.value
    val state = when {
        value != null -> if (isEmpty(value)) Load.Empty else Load.Ready(value, stale = error != null)
        error != null -> Load.Failed(error!!)
        // Fetched but nothing decodable stored: show it as empty rather than spin forever.
        settled -> Load.Empty
        else -> Load.Loading
    }
    return Cached(state) { tick++ }
}

/** A detail screen pushed on the root stack: title bar with back, then content. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Page(title: String, onBack: () -> Unit, busy: Boolean = false, content: @Composable () -> Unit) {
    Scaffold(topBar = {
        TopAppBar(
            title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.semantics { heading() }) },
            navigationIcon = { IconButton(onClick = onBack) { Icon(painterResource(Res.drawable.ic_back), stringResource(Res.string.app_back)) } },
        )
    }) { pad ->
        Column(Modifier.fillMaxSize().padding(pad)) {
            if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            Box(Modifier.weight(1f)) { content() }
        }
    }
}

/** A web string by key ("subject.mathematics"), or the fallback when the key is unknown. */
@OptIn(ExperimentalResourceApi::class)
@Composable
fun keyed(key: String, fallback: String): String =
    Res.allStringResources[key.replace(Regex("[^A-Za-z0-9_]"), "_")]?.let { stringResource(it) } ?: fallback

/** A ported web string with placeholders; args go in the order the placeholders appear in the English text. */
@Composable
fun keyedF(key: String, fallback: String, vararg args: Any): String =
    Res.allStringResources[key.replace(Regex("[^A-Za-z0-9_]"), "_")]?.let { stringResource(it, *args) } ?: fallback

@Composable
fun subjectName(subject: String) = keyed("subject.$subject", subject.replace('-', ' ').replaceFirstChar { it.uppercase() })

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier) =
    Text(text, style = MaterialTheme.typography.titleMedium, modifier = modifier.padding(horizontal = Space.l, vertical = Space.s).semantics { heading() })

/** A tappable card row with a title, an optional line under it, and an optional 0..1 progress bar. */
@Composable
fun RowCard(title: String, sub: String? = null, progress: Float? = null, onClick: () -> Unit) {
    Card(onClick = onClick, modifier = Modifier.fillMaxWidth().padding(horizontal = Space.l, vertical = Space.xs)) {
        Column(Modifier.padding(Space.l)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            sub?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            progress?.let { LinearProgressIndicator(progress = { it.coerceIn(0f, 1f) }, modifier = Modifier.fillMaxWidth().padding(top = Space.s)) }
        }
    }
}

/** Picture of the activity picture index (composeResources/files/pictures.json, written by i18n-port.mjs). */
data class Pic(val k: String, val img: String, val w: Int, val h: Int, val en: String, val si: String, val ta: String) {
    fun name(lang: String) = when (lang) { "si" -> si; "ta" -> ta; else -> en }
    val url get() = "$PICS$img"
}

const val PICS = "https://files.eschool.edu.lk/pics/"

@Composable
fun rememberPics(): Map<String, Pic> = produceState(emptyMap<String, Pic>()) {
    value = runCatching {
        ApiJson.parseToJsonElement(Res.readBytes("files/pictures.json").decodeToString()).jsonArray.map { e ->
            val o = e.jsonObject
            fun s(k: String) = o.getValue(k).jsonPrimitive.content
            Pic(s("k"), s("img"), s("w").toInt(), s("h").toInt(), s("en"), s("si"), s("ta"))
        }.associateBy { it.k }
    }.getOrDefault(emptyMap())
}.value

/**
 * Backend B6 paging: the rows after the cached first page. `next` is the first page's nextCursor; `more` loads the
 * page after the last one loaded (null when there is none). Resets when the first page changes.
 */
class Pager<T>(val rows: List<T>, val busy: Boolean, val failed: Boolean, val more: (() -> Unit)?)

@Composable
fun <P, T> rememberPager(accountId: Long, path: String, next: String?, decoder: DeserializationStrategy<P>,
                         rows: (P) -> List<T>, cursor: (P) -> String?): Pager<T> {
    val learn = koinInject<lk.eudora.lms.core.learn.Learn>()
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    var got by remember(accountId, path, next) { mutableStateOf(emptyList<T>()) }
    var after by remember(accountId, path, next) { mutableStateOf(next) }
    var busy by remember(accountId, path, next) { mutableStateOf(false) }
    var failed by remember(accountId, path, next) { mutableStateOf(false) }
    val c = after
    val more = if (c == null || busy) null else ({
        busy = true
        scope.launch {
            try {
                val sep = if ('?' in path) '&' else '?'
                val page = lk.eudora.lms.core.net.ApiJson.decodeFromString(decoder,
                    learn.send(accountId, io.ktor.http.HttpMethod.Get, "$path${sep}cursor=${c.encodeURLParameter()}"))
                got = got + rows(page); after = cursor(page); failed = false
            } catch (_: AppException) { failed = true } finally { busy = false }
        }
        Unit
    })
    return Pager(got, busy, failed, more)
}

/** The "Show more" button under a paged list; a failed page offers the same button again. */
@Composable
fun MoreButton(p: Pager<*>, label: String = keyed("list.more", "Show more")) {
    if (p.more == null && !p.busy) return
    Column(Modifier.fillMaxWidth().padding(Space.l)) {
        if (p.failed) Text(keyed("list.moreFailed", "Could not load more. Try again."), color = MaterialTheme.colorScheme.error)
        androidx.compose.material3.OutlinedButton(onClick = { p.more?.invoke() }, enabled = p.more != null) { Text(label) }
    }
}
