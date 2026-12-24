package lk.eudora.lms.core.learn

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import lk.eudora.lms.core.net.ApiJson

/**
 * The on-screen activity of a unit (lesson kind "activity"). Same rules as public/activities/logic.js and
 * lms_core::activity::valid; ActivityTest runs the cases of test/activities.test.js. Bad tasks are skipped.
 * The num (typed number) and fill (missing word) types are web only for now; taskOf skips them here.
 */
sealed interface Task {
    val q: String
    val pic: String?

    data class Choose(override val q: String, override val pic: String?, val opts: List<String>, val a: Int) : Task
    data class TrueFalse(override val q: String, override val pic: String?, val a: Boolean) : Task
    /** items: (label, group index). */
    data class Sort(override val q: String, override val pic: String?, val groups: List<String>, val items: List<Pair<String, Int>>) : Task
    data class Match(override val q: String, override val pic: String?, val pairs: List<Pair<String, String>>) : Task
    data class Order(override val q: String, override val pic: String?, val steps: List<String>) : Task
    data class Count(override val q: String, override val pic: String?, val n: Int) : Task
}

private fun JsonElement?.str(): String? {
    val p = this as? JsonPrimitive ?: return null
    if (!p.isString) return null
    val s = p.content
    val chars = s.length - s.count { it.isLowSurrogate() }
    return s.takeIf { it.isNotBlank() && chars <= 300 }
}

private fun JsonElement?.int(): Int? {
    val p = this as? JsonPrimitive ?: return null
    if (p.isString) return null
    val d = p.doubleOrNull ?: return null
    return d.toInt().takeIf { it.toDouble() == d }
}

private fun JsonElement?.arr(min: Int, max: Int): JsonArray? = (this as? JsonArray)?.takeIf { it.size in min..max }

private fun <T> JsonArray.all(f: (JsonElement) -> T?): List<T>? = map { f(it) ?: return null }

/** One task from its JSON, or null when it breaks a rule. */
fun taskOf(x: JsonElement): Task? {
    val o = x as? JsonObject ?: return null
    val q = o["q"].str() ?: return null
    val pic = (o["pic"] as? JsonPrimitive)?.takeIf { it.isString }?.content
    return when ((o["t"] as? JsonPrimitive)?.content) {
        "choose" -> {
            val opts = o["opts"].arr(2, 4)?.all { it.str() } ?: return null
            val a = o["a"].int()?.takeIf { it in opts.indices } ?: return null
            Task.Choose(q, pic, opts, a)
        }
        "tf" -> (o["a"] as? JsonPrimitive)?.takeIf { !it.isString }?.booleanOrNull?.let { Task.TrueFalse(q, pic, it) }
        "sort" -> {
            val groups = o["groups"].arr(2, 3)?.all { it.str() } ?: return null
            val items = o["items"].arr(2, 8)?.all { p ->
                val pair = p as? JsonArray ?: return@all null
                val label = pair.getOrNull(0).str() ?: return@all null
                val g = pair.getOrNull(1).int()?.takeIf { it in groups.indices } ?: return@all null
                label to g
            } ?: return null
            Task.Sort(q, pic, groups, items)
        }
        "match" -> o["pairs"].arr(2, 6)?.all { p ->
            val pair = p as? JsonArray ?: return@all null
            val l = pair.getOrNull(0).str() ?: return@all null
            val r = pair.getOrNull(1).str() ?: return@all null
            l to r
        }?.let { Task.Match(q, pic, it) }
        "order" -> o["steps"].arr(2, 6)?.all { it.str() }?.let { Task.Order(q, pic, it) }
        "count" -> o["n"].int()?.takeIf { it in 1..20 }?.let { Task.Count(q, pic, it) }
        else -> null
    }
}

/** The good tasks of an activity body (JSON text); empty for anything unreadable. */
fun parseTasks(body: String?): List<Task> {
    val root = runCatching { ApiJson.parseToJsonElement(body ?: "") }.getOrNull() as? JsonObject ?: return emptyList()
    return (root["tasks"] as? JsonArray)?.mapNotNull(::taskOf).orEmpty()
}

fun Task.Choose.check(i: Int) = i == a
fun Task.TrueFalse.check(b: Boolean) = b == a
/** Group index picked for each item, in item order. */
fun Task.Sort.check(picked: List<Int>) = picked == items.map { it.second }
/** For each left side, the index (in pairs order) of the right side picked. */
fun Task.Match.check(picked: List<Int>) = picked == pairs.indices.toList()
/** Original step indexes in the order tapped. */
fun Task.Order.check(picked: List<Int>) = picked == steps.indices.toList()
fun Task.Count.check(k: Int) = k == n

/** A shuffled copy (Fisher-Yates); when it comes out unchanged and can change, the first two swap. */
fun <T> shuffled(a: List<T>, rand: () -> Double = { kotlin.random.Random.nextDouble() }): List<T> {
    val b = a.toMutableList()
    for (j in b.lastIndex downTo 1) {
        val k = (rand() * (j + 1)).toInt()
        b[j] = b[k].also { b[k] = b[j] }
    }
    if (b.size > 1 && b == a) b[0] = b[1].also { b[1] = b[0] }
    return b
}

/** Full lesson text split at "# " headings into steps of paragraphs; text without headings is one step. */
fun splitSteps(body: String?): List<List<String>> {
    val parts = (body ?: "").split(Regex("\\n\\s*\\n")).map { it.trim() }.filter { it.isNotEmpty() }
    val steps = mutableListOf<MutableList<String>>()
    for (p in parts) {
        if (Regex("^#\\s").containsMatchIn(p) || steps.isEmpty()) steps.add(mutableListOf(p)) else steps.last().add(p)
    }
    return steps
}

/** "pic:<key>" to its key, or null for plain text. */
fun picKey(s: String): String? = if (s.startsWith("pic:")) s.removePrefix("pic:") else null
