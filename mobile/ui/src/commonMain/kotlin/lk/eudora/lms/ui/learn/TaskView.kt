package lk.eudora.lms.ui.learn

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import lk.eudora.lms.core.learn.Task
import lk.eudora.lms.core.learn.check
import lk.eudora.lms.core.learn.picKey
import lk.eudora.lms.core.learn.shuffled
import kotlin.random.Random
import lk.eudora.lms.ui.components.PrimaryButton
import lk.eudora.lms.ui.res.*
import lk.eudora.lms.ui.theme.Space
import org.jetbrains.compose.resources.stringResource

/**
 * One activity task, drawn natively. A wrong answer says "try again" and marks the task as missed; once right,
 * Next moves on and reports whether it was right the first time.
 */
@Composable
fun TaskView(t: Task, pics: Map<String, Pic>, lang: String, key: Int, rand: Random = Random.Default, onDone: (firstTry: Boolean) -> Unit) {
    var missed by remember(key) { mutableStateOf(false) }
    var solved by remember(key) { mutableStateOf(false) }
    var wrongNow by remember(key) { mutableStateOf(false) }
    val answer: (Boolean) -> Unit = { ok -> if (ok) solved = true else missed = true; wrongNow = !ok }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Space.m)) {
        Text(t.q, style = MaterialTheme.typography.titleLarge)
        if (t !is Task.Count) t.pic?.let { Label("pic:${picKey(it) ?: it}", pics, lang, big = true) }
        when (t) {
            is Task.Choose -> {
                val order = remember(key) { shuffled(t.opts.indices.toList()) { rand.nextDouble() } }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                    order.forEach { k -> OutlinedButton(onClick = { answer(t.check(k)) }, enabled = !solved) { Label(t.opts[k], pics, lang) } }
                }
            }
            is Task.TrueFalse -> FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                OutlinedButton(onClick = { answer(t.check(true)) }, enabled = !solved) { Text(stringResource(Res.string.activity_true)) }
                OutlinedButton(onClick = { answer(t.check(false)) }, enabled = !solved) { Text(stringResource(Res.string.activity_false)) }
            }
            is Task.Sort -> {
                val picked = remember(key) { mutableStateMapOf<Int, Int>() }
                t.items.forEachIndexed { i, (label, _) ->
                    Label(label, pics, lang)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                        t.groups.forEachIndexed { g, name -> FilterChip(picked[i] == g, { picked[i] = g }, { Text(name) }, enabled = !solved) }
                    }
                }
                if (!solved) PrimaryButton(stringResource(Res.string.practice_check), { answer(t.check(t.items.indices.map { picked[it] ?: -1 })) },
                    enabled = picked.size == t.items.size)
            }
            is Task.Match -> {
                val rights = remember(key) { shuffled(t.pairs.indices.toList()) { rand.nextDouble() } }
                val picked = remember(key) { mutableStateMapOf<Int, Int>() }
                t.pairs.forEachIndexed { i, (left, _) ->
                    Label(left, pics, lang)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                        rights.forEach { r -> FilterChip(picked[i] == r, { picked[i] = r }, { Label(t.pairs[r].second, pics, lang) }, enabled = !solved) }
                    }
                }
                if (!solved) PrimaryButton(stringResource(Res.string.practice_check), { answer(t.check(t.pairs.indices.map { picked[it] ?: -1 })) },
                    enabled = picked.size == t.pairs.size)
            }
            is Task.Order -> {
                val order = remember(key) { shuffled(t.steps.indices.toList()) { rand.nextDouble() } }
                val tapped = remember(key) { mutableStateListOf<Int>() }
                Text(stringResource(Res.string.activity_tapOrder), style = MaterialTheme.typography.bodyMedium)
                tapped.forEachIndexed { n, k -> Text("${n + 1}. ${t.steps[k]}") }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                    order.filter { it !in tapped }.forEach { k ->
                        OutlinedButton(onClick = {
                            tapped.add(k)
                            if (tapped.size == t.steps.size) { val ok = t.check(tapped.toList()); answer(ok); if (!ok) tapped.clear() }
                        }, enabled = !solved) { Label(t.steps[k], pics, lang) }
                    }
                }
            }
            is Task.Count -> {
                val p = t.pic?.let { pics[picKey(it) ?: it] }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                    repeat(t.n) { if (p != null) AsyncImage(p.url, null, Modifier.size(64.dp)) else Text("●", style = MaterialTheme.typography.headlineMedium) }
                }
                val choices = remember(key) { shuffled((t.n - 2..t.n + 2).filter { it in 1..20 }) { rand.nextDouble() } }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(Space.s)) {
                    choices.forEach { k -> OutlinedButton(onClick = { answer(t.check(k)) }, enabled = !solved) { Text(k.toString()) } }
                }
            }
        }
        val msg = when { solved -> stringResource(Res.string.activity_right); wrongNow -> stringResource(Res.string.activity_again); else -> "" }
        Text(msg, Modifier.semantics { liveRegion = LiveRegionMode.Polite }, style = MaterialTheme.typography.titleMedium,
            color = if (solved) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error)
        if (solved) PrimaryButton(stringResource(Res.string.practice_next), { onDone(!missed) })
    }
}
