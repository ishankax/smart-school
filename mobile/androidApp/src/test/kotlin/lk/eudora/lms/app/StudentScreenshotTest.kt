package lk.eudora.lms.app

import androidx.compose.runtime.Composable
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.cash.sqldelight.driver.android.AndroidSqliteDriver
import com.github.takahirom.roborazzi.captureRoboImage
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.data.SessionState
import lk.eudora.lms.core.db.Account
import lk.eudora.lms.core.db.AppDatabase
import lk.eudora.lms.core.domain.resolveProfile
import lk.eudora.lms.core.learn.Learn
import lk.eudora.lms.core.learn.parseTasks
import lk.eudora.lms.core.model.Me
import lk.eudora.lms.core.model.Membership
import lk.eudora.lms.core.model.User
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.AuthApi
import lk.eudora.lms.core.net.ClientInfo
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.core.platform.SecureStore
import lk.eudora.lms.core.sync.ApiCache
import lk.eudora.lms.core.sync.Outbox
import lk.eudora.lms.ui.AppPlatform
import lk.eudora.lms.ui.learn.ActivityRunner
import lk.eudora.lms.ui.learn.Dest
import lk.eudora.lms.ui.learn.DestScreen
import lk.eudora.lms.ui.learn.who
import lk.eudora.lms.ui.shell.MainShell
import lk.eudora.lms.ui.shell.ShellActions
import lk.eudora.lms.ui.shell.Tab
import lk.eudora.lms.ui.shell.TabContent
import lk.eudora.lms.ui.theme.AppTheme
import org.junit.After
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.koin.core.context.startKoin
import org.koin.core.context.stopKoin
import org.koin.dsl.module
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.util.Locale

/** Phase 3 student screens, fed by a mock server with the Worker's response shapes. */
@OptIn(ExperimentalTestApi::class)
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class StudentScreenshotTest {
    @get:Rule val rule = createComposeRule()

    private val replies = mapOf(
        "users/7/progress" to """{"next":{"id":"u3","title":"සංඛ්‍යා 1 සිට 100 දක්වා","subject":"mathematics","syllabusId":"s1","docId":"d1","fromPage":12},"done":4,"doneIds":[],"doneThisWeek":2,"pagesThisWeek":9,"days":[true,false,true,false,false,false,false],"badges":["first-page","first-lesson"],"streak":2}""",
        "practice/me" to """{"today":6,"goal":10,"streak":3,"weakest":"mathematics"}""",
        "curriculum" to """{"grade":3,"lang":"si","framework":"2018","requested":"2018","syllabi":[{"id":"s1","subject":"mathematics","status":"current","guideDocId":null,"units":[
            {"id":"u1","syllabusId":"s1","term":1,"ord":1,"title":"සංඛ්‍යා","titleEn":"Numbers","periods":8,"review":"approved","docId":"d1","fromPage":1,"toPage":11},
            {"id":"u2","syllabusId":"s1","term":1,"ord":2,"title":"එකතු කිරීම","titleEn":"Addition","periods":6,"review":"approved","docId":"d1","fromPage":12,"toPage":20},
            {"id":"u3","syllabusId":"s1","term":2,"ord":3,"title":"කාලය","titleEn":"Time","periods":5,"review":"draft","docId":null,"fromPage":null,"toPage":null}]},
            {"id":"s2","subject":"environment","status":"current","units":[]}]}""",
        "practice" to """{"subjects":[{"subject":"mathematics","total":120,"done":30,"mastered":22},{"subject":"environment","total":60,"done":0,"mastered":0}]}""",
        "users/9/progress" to """{"next":{"id":"u2","title":"Addition","subject":"mathematics"},"done":4,"doneIds":[],"doneThisWeek":3,"pagesThisWeek":12,"days":[]}""",
        "users/9/attendance" to """{"since":"2026-10-13","marks":[{"day":"2026-12-10","status":"present","className":"3A"},{"day":"2026-12-09","status":"late","className":"3A"},{"day":"2026-12-08","status":"absent","className":"3A"}]}""",
        "users/9/board" to """{"canMessage":true,"classes":[{"id":5,"name":"3A","grade":3,"teacher":"Mrs Perera","unread":2,"notices":[{"id":1,"title":"Sports meet","body":"Friday, bring white clothes.","day":"2026-12-19","createdAt":0}]}]}""",
        "users/9/report" to """{"report":{"class":{"id":5,"org_id":12,"grade":3,"name":"3A","lang":"si","teacher_id":4},"term":3,"start":"2026-09-01","end":"2026-12-20","info":{"child":"Nimal","teacher":"Mrs Perera","org":"Royal Primary"},"attendance":{"present":52,"late":3,"absent":2},"subjects":["mathematics","sinhala"],"marks":[{"subject":"mathematics","mark":78},{"subject":"sinhala","mark":85}],"comment":"Works hard and helps friends.","competencies":[]}}""",
        "users/9/profile" to """{"profile":null,"measures":[{"day":"2026-11-01","heightCm":124.5,"weightKg":23}],"canEdit":true}""",
        "classes" to """{"classes":[{"id":5,"orgId":12,"grade":3,"name":"3A","lang":"si","teacherId":4,"orgName":"Royal Primary","students":2}]}""",
        "classes/5" to """{"class":{"id":5,"orgId":12,"grade":3,"name":"3A","lang":"si"},"students":[{"id":9,"name":"Nimal Fernando","username":"nimal","grade":3},{"id":7,"name":"Sanduni Silva","username":"sanduni","grade":3}]}""",
        "classes/5/attendance" to """{"day":"2026-12-12","today":"2026-12-12","markable":true,"marks":[{"userId":9,"status":"present"}]}""",
        "classes/5/notices" to """{"notices":[{"id":1,"title":"Sports meet","body":"Friday, bring white clothes.","day":"2026-12-19","createdAt":0}]}""",
        "mock" to """{"grade":3,"lang":"si","papers":[{"id":"p1","title":"2024 තුන්වන වාරය","subject":"mathematics","questions":25,"minutes":50}],"subjects":[{"subject":"mathematics","questions":120}],"mixed":20,"mixedMinutes":40,"history":[]}""",
    )

    private fun session(): SessionState {
        val u = User(7, "Sanduni Silva", "sanduni", null, null, "si", 3, "pin")
        val me = Me(u, listOf(Membership(1, 12, "student", "own", "active", "Royal Primary")))
        return SessionState(Account(7, u.name, 1, 3, "si", 0, 0, 1, null, 0), me, null, resolveProfile(me, null))
    }

    private fun adult(id: Long, name: String, role: String): SessionState {
        val u = User(id, name, null, "p@x.lk", null, "en", null, "password")
        val kid = User(9, "Nimal Fernando", "nimal", null, null, "si", 3, "pin")
        val me = Me(u, listOf(Membership(2, 12, role, "own", "active", "Royal Primary")), if (role == "parent") listOf(kid) else emptyList())
        return SessionState(Account(id, name, 0, null, "en", 0, 0, 1, null, 0), me, null, resolveProfile(me, null))
    }

    private fun start() {
        val ctx = ApplicationProvider.getApplicationContext<android.content.Context>()
        val db = AppDatabase(AndroidSqliteDriver(AppDatabase.Schema, ctx, null))
        val store = object : SecureStore {
            val m = mutableMapOf("token.7" to "t", "token.3" to "t", "token.4" to "t")
            override fun get(key: String) = m[key]
            override fun put(key: String, value: String) { m[key] = value }
            override fun remove(key: String) { m.remove(key) }
        }
        val engine = MockEngine { req ->
            val path = req.url.encodedPath.removePrefix("/api/v1/")
            val body = replies[path] ?: replies[path.substringBefore('?')]
            if (body == null) respond("""{"error":"not_found"}""", HttpStatusCode.NotFound)
            else respond(body, HttpStatusCode.OK, headersOf("etag", "W/\"1\""))
        }
        val api = ApiClient(engine, "https://x", ClientInfo("android", "0", 0, "t"), { "0".repeat(32) })
        val accounts = Accounts(db, store, AuthApi(api), Clock { 0 })
        val outbox = Outbox(db, api, accounts, Clock { 0 })
        val platform = object : AppPlatform {
            override val versionCode = 1
            override val directPayments = true
            override fun language() = "si"
            override fun setLanguage(lang: String) {}
            override fun openUrl(url: String) {}
        }
        startKoin { modules(module { single { ApiCache(db, api, accounts, Clock { 0 }) }; single { Learn(api, accounts, outbox) }; single { outbox }; single<AppPlatform> { platform } }) }
    }

    @After fun stop() = stopKoin()

    private fun shot(name: String, lang: String, wait: String?, content: @Composable () -> Unit) {
        Locale.setDefault(Locale.forLanguageTag(lang))
        rule.setContent { AppTheme(lang, false, false) { content() } }
        if (wait != null) rule.waitUntilAtLeastOneExists(hasText(wait, substring = true), 5_000)
        rule.onRoot().captureRoboImage("src/test/screenshots/$name.png")
    }

    private val noop = ShellActions({}, {}, {})

    @Test fun studentHome() { start(); shot("student_home_si", "si", "100") { MainShell(session(), "si", false, 0, {}, noop) } }
    @Test fun studentLearn() { start(); shot("student_learn_en", "en", "එකතු කිරීම") { TabContent(Tab.LEARN, session(), "en", noop, {}) } }
    @Test fun studentPractice() { start(); shot("student_practice_ta", "ta", "2024") { TabContent(Tab.PRACTICE, session(), "ta", noop, {}) } }

    @Test fun parentHome() { start(); shot("parent_home_en", "en", "Sports meet") { MainShell(adult(3, "Kamala Fernando", "parent"), "en", false, 0, {}, noop) } }
    @Test fun parentReport() { start(); shot("parent_report_si", "si", "78") { TabContent(Tab.REPORTS, adult(3, "Kamala Fernando", "parent"), "si", noop, {}) } }
    @Test fun teacherClass() { start(); shot("teacher_class_ta", "ta", "Nimal") { DestScreen(Dest.Klass(5, "3A"), adult(4, "Mrs Perera", "teacher").who(), {}, {}) } }

    @Test fun activitySort() = shot("activity_sort_si", "si", null) {
        ActivityRunner(parseTasks("""{"tasks":[{"t":"sort","q":"සජීවී ද?","groups":["සජීවී","අජීවී"],"items":[["Tree",0],["Stone",1],["Cat",0]]}]}"""), "si", kotlin.random.Random(1))
    }
    @Test fun activityChoose() = shot("activity_choose_en", "en", null) {
        ActivityRunner(parseTasks("""{"tasks":[{"t":"choose","q":"Which is a fruit?","opts":["Mango","Stone","Chair"],"a":0},{"t":"tf","q":"Fish swim.","a":true}]}"""), "en", kotlin.random.Random(1))
    }
}
