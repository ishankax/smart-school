package lk.eudora.lms.core

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import lk.eudora.lms.core.learn.Task
import lk.eudora.lms.core.learn.check
import lk.eudora.lms.core.learn.parseTasks
import lk.eudora.lms.core.learn.shuffled
import lk.eudora.lms.core.learn.splitSteps
import lk.eudora.lms.core.learn.taskOf
import lk.eudora.lms.core.net.ApiJson
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The cases of test/activities.test.js (web logic), so app and site agree on what a task is and what is right. */
class ActivityTest {
    private val t = mapOf(
        "choose" to """{"t":"choose","q":"Fruit?","opts":["Mango","Stone"],"a":0}""",
        "tf" to """{"t":"tf","q":"Fish swim.","a":true}""",
        "sort" to """{"t":"sort","q":"Living?","groups":["Living","Not"],"items":[["pic:elephant",0],["Stone",1]]}""",
        "match" to """{"t":"match","q":"Match","pairs":[["2+3","5"],["4+4","8"]]}""",
        "order" to """{"t":"order","q":"Grow","steps":["Seed","Sprout","Plant"]}""",
        "count" to """{"t":"count","q":"How many?","pic":"elephant","n":5}""",
    )

    private fun task(json: String) = taskOf(ApiJson.parseToJsonElement(json))
    private fun with(key: String, field: String, value: String): String {
        val o = ApiJson.parseToJsonElement(t.getValue(key)) as JsonObject
        return JsonObject(o + (field to ApiJson.parseToJsonElement(value))).toString()
    }

    @Test fun goodTasksPassBadOnesAreSkipped() {
        for ((k, v) in t) assertTrue(task(v) != null, k)
        assertNull(task(with("choose", "a", "2")))
        assertNull(task(with("sort", "items", """[["a",0],["b",5]]""")))
        assertNull(task(with("count", "n", "0")))
        assertNull(task("""{"t":"draw","q":"x"}"""))
        assertNull(task(with("tf", "q", "\"\"")))
        assertNull(task(with("tf", "q", JsonPrimitive("x".repeat(301)).toString())))
        assertEquals(listOf(task(t.getValue("tf"))), parseTasks("""{"tasks":[${t["tf"]},{"t":"choose","q":"x","opts":[],"a":0}]}"""))
        assertEquals(emptyList(), parseTasks("not json"))
        assertEquals(emptyList(), parseTasks(null))
    }

    @Test fun newWebOnlyTypesAreSkipped() {
        val num = """{"t":"num","q":"x","a":5}"""
        val fill = """{"t":"fill","q":"Fill the gap","text":"Plants make food by ___.","opts":["photosynthesis","digestion"],"a":0}"""
        assertNull(task(num))
        assertNull(task(fill))
        assertEquals(listOf(task(t.getValue("tf"))), parseTasks("""{"tasks":[${t["tf"]},$num,$fill]}"""))
    }
    @Test fun checkRightAndWrongAnswers() {
        val c = task(t.getValue("choose")) as Task.Choose
        assertTrue(c.check(0)); assertFalse(c.check(1))
        val tf = task(t.getValue("tf")) as Task.TrueFalse
        assertTrue(tf.check(true)); assertFalse(tf.check(false))
        val s = task(t.getValue("sort")) as Task.Sort
        assertTrue(s.check(listOf(0, 1))); assertFalse(s.check(listOf(1, 1))); assertFalse(s.check(listOf(0)))
        val m = task(t.getValue("match")) as Task.Match
        assertTrue(m.check(listOf(0, 1))); assertFalse(m.check(listOf(1, 0)))
        val o = task(t.getValue("order")) as Task.Order
        assertTrue(o.check(listOf(0, 1, 2))); assertFalse(o.check(listOf(0, 2, 1)))
        val n = task(t.getValue("count")) as Task.Count
        assertTrue(n.check(5)); assertFalse(n.check(4))
    }

    @Test fun shuffleKeepsItemsAndNeverReturnsTheSameOrder() {
        val a = listOf(1, 2, 3)
        val b = shuffled(a) { 0.999 }
        assertEquals(a, b.sorted())
        assertNotEquals(a, b)
        assertEquals(listOf(7), shuffled(listOf(7)))
    }

    @Test fun lessonStepsSplitAtHeadings() {
        assertEquals(listOf(listOf("# A\ntext", "more"), listOf("# B", "b")), splitSteps("# A\ntext\n\nmore\n\n# B\n\nb"))
        assertEquals(listOf(listOf("just text", "and more")), splitSteps("just text\n\nand more"))
        assertEquals(emptyList(), splitSteps(""))
    }

    @Test
    fun youtubeLinks() {
        listOf("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ?t=3", "https://m.youtube.com/watch?feature=x&v=dQw4w9WgXcQ",
            "https://www.youtube.com/shorts/dQw4w9WgXcQ").forEach { kotlin.test.assertEquals("dQw4w9WgXcQ", lk.eudora.lms.core.learn.youtubeId(it), it) }
        kotlin.test.assertEquals(null, lk.eudora.lms.core.learn.youtubeId("https://example.com/v=dQw4w9WgXcQ"))
    }
}
