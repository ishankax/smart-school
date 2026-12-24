package lk.eudora.lms.app

import androidx.compose.runtime.Composable
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.cash.sqldelight.driver.android.AndroidSqliteDriver
import com.github.takahirom.roborazzi.captureRoboImage
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.http.HttpStatusCode
import lk.eudora.lms.core.auth.Accounts
import lk.eudora.lms.core.data.SessionState
import lk.eudora.lms.core.db.Account
import lk.eudora.lms.core.db.AppDatabase
import lk.eudora.lms.core.domain.resolveProfile
import lk.eudora.lms.core.model.Me
import lk.eudora.lms.core.model.Membership
import lk.eudora.lms.core.model.User
import lk.eudora.lms.core.net.ApiClient
import lk.eudora.lms.core.net.AuthApi
import lk.eudora.lms.core.net.ClientInfo
import lk.eudora.lms.core.net.NetworkException
import lk.eudora.lms.core.platform.Clock
import lk.eudora.lms.core.platform.SecureStore
import lk.eudora.lms.ui.auth.AuthViewModel
import lk.eudora.lms.ui.auth.LanguageScreen
import lk.eudora.lms.ui.auth.RegisterScreen
import lk.eudora.lms.ui.auth.SignInScreen
import lk.eudora.lms.ui.components.ErrorState
import lk.eudora.lms.ui.shell.ChildHome
import lk.eudora.lms.ui.shell.MainShell
import lk.eudora.lms.ui.shell.ShellActions
import lk.eudora.lms.ui.shell.UpdateScreen
import lk.eudora.lms.ui.theme.AppTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.util.Locale

/**
 * JVM screenshots (Robolectric native graphics) of the phase 2 screens in all three scripts, light and dark.
 * Record: ./gradlew :androidApp:recordRoborazziPlayDebug   Verify: ./gradlew :androidApp:verifyRoborazziPlayDebug
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class ScreenshotTest {
    @get:Rule val rule = createComposeRule()

    private fun authVm(): AuthViewModel {
        val ctx = ApplicationProvider.getApplicationContext<android.content.Context>()
        val db = AppDatabase(AndroidSqliteDriver(AppDatabase.Schema, ctx, null))
        val store = object : SecureStore {
            val m = mutableMapOf<String, String>()
            override fun get(key: String) = m[key]
            override fun put(key: String, value: String) { m[key] = value }
            override fun remove(key: String) { m.remove(key) }
        }
        val api = ApiClient(MockEngine { respond("{}", HttpStatusCode.OK) }, "https://x", ClientInfo("android", "0", 0, "t"), { "0".repeat(32) })
        val auth = AuthApi(api)
        return AuthViewModel(Accounts(db, store, auth, Clock { 0 }), auth) { "en" }
    }

    private fun shot(name: String, lang: String, dark: Boolean = false, child: Boolean = false, content: @Composable () -> Unit) {
        Locale.setDefault(Locale.forLanguageTag(lang))
        rule.setContent { AppTheme(lang, child, dark) { content() } }
        rule.onRoot().captureRoboImage("src/test/screenshots/$name.png")
    }

    private fun session(child: Boolean, roles: List<String>) = run {
        val u = User(7, if (child) "Nimali" else "Kasun Perera", "kasun", "kasun@example.lk", null, "si", if (child) 2 else null, if (child) "pin" else "password")
        val me = Me(u, roles.mapIndexed { i, r -> Membership(i.toLong(), 12, r, "own", "active", "Royal Primary") })
        SessionState(Account(7, u.name, if (child) 1 else 0, u.grade?.toLong(), "si", 0, 0, 1, null, 0), me, null, resolveProfile(me, null))
    }

    private val noop = ShellActions({}, {}, {})

    @Test fun signInEnglish() = shot("sign_in_en", "en") { SignInScreen(authVm(), "en", {}, {}, {}) }
    @Test fun signInSinhala() = shot("sign_in_si", "si") { SignInScreen(authVm(), "si", {}, {}, {}) }
    @Test fun signInTamilDark() = shot("sign_in_ta_dark", "ta", dark = true) { SignInScreen(authVm(), "ta", {}, {}, {}) }
    @Test fun registerSinhala() = shot("register_si", "si") { RegisterScreen(authVm()) {} }
    @Test fun language() = shot("language_en", "en") { LanguageScreen("si", {}, {}) }
    @Test fun parentMoreDark() = shot("shell_parent_en_dark", "en", dark = true) { MainShell(session(false, listOf("parent")), "en", false, 0, {}, noop) }
    @Test fun childHome() = shot("child_home_si", "si", child = true) { ChildHome(session(true, listOf("student")), false, onGrownUps = {}) }
    @Test fun childHomeTamilDark() = shot("child_home_ta_dark", "ta", dark = true, child = true) { ChildHome(session(true, listOf("student")), false, onGrownUps = {}) }
    @Test fun errorOffline() = shot("error_offline_si", "si") { ErrorState(NetworkException(null), {}) }
    @Test fun update() = shot("update_ta", "ta") { UpdateScreen {} }
}
