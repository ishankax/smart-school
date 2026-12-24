package lk.eudora.lms.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import lk.eudora.lms.ui.res.Res
import lk.eudora.lms.ui.res.baloo2
import lk.eudora.lms.ui.res.baloo_thambi2
import lk.eudora.lms.ui.res.notosanssinhala_bold
import lk.eudora.lms.ui.res.notosanssinhala_medium
import lk.eudora.lms.ui.res.notosanssinhala_regular
import lk.eudora.lms.ui.res.notosanstamil_bold
import lk.eudora.lms.ui.res.notosanstamil_medium
import lk.eudora.lms.ui.res.notosanstamil_regular
import lk.eudora.lms.ui.res.nunito
import org.jetbrains.compose.resources.Font
import org.jetbrains.compose.resources.FontResource

/** 4-point spacing scale. */
object Space {
    val xs: Dp = 4.dp
    val s: Dp = 8.dp
    val m: Dp = 12.dp
    val l: Dp = 16.dp
    val xl: Dp = 24.dp
    val xxl: Dp = 32.dp

    /** Minimum touch target (Android 48dp). */
    val touch: Dp = 48.dp
}

data class AppLook(val child: Boolean, val lang: String)

val LocalLook = staticCompositionLocalOf { AppLook(child = false, lang = "en") }

@Composable
private fun variable(res: FontResource, vararg weights: Int): FontFamily =
    FontFamily(weights.map { w -> Font(res, FontWeight(w), variationSettings = FontVariation.Settings(FontVariation.weight(w))) })

@Composable
private fun static(regular: FontResource, medium: FontResource, bold: FontResource): FontFamily = FontFamily(
    Font(regular, FontWeight.Normal), Font(medium, FontWeight.Medium), Font(bold, FontWeight.SemiBold), Font(bold, FontWeight.Bold),
)

// Static Noto builds for Sinhala and Tamil: the variable ones (with a width axis) shaped with gaps between clusters.
/** Script font for the language; glyphs it lacks (Latin inside Sinhala text) fall back to the system font. */
@Composable
fun fontFor(lang: String, child: Boolean): FontFamily = when {
    lang == "si" -> static(Res.font.notosanssinhala_regular, Res.font.notosanssinhala_medium, Res.font.notosanssinhala_bold)
    lang == "ta" && child -> variable(Res.font.baloo_thambi2, 400, 500, 600, 700)
    lang == "ta" -> static(Res.font.notosanstamil_regular, Res.font.notosanstamil_medium, Res.font.notosanstamil_bold)
    child -> variable(Res.font.baloo2, 400, 500, 600, 700)
    else -> variable(Res.font.nunito, 400, 500, 600, 700)
}

/**
 * Material 3 scale with the script font. Sinhala and Tamil stack vowel signs above and below the line, so every
 * style gets at least 1.5x line height there (Latin keeps Material's). Child mode is one step larger.
 */
fun typography(family: FontFamily, lang: String, child: Boolean): Typography {
    val base = Typography()
    val tall = lang == "si" || lang == "ta"
    fun TextStyle.fit(): TextStyle {
        val size = if (child) fontSize * 1.125f else fontSize
        val lh = if (tall) maxOf(lineHeight.value / fontSize.value, 1.5f).em else lineHeight
        // Latin tracking pulls Sinhala and Tamil letter clusters apart; those scripts get none.
        return copy(fontFamily = family, fontSize = size, lineHeight = lh, letterSpacing = if (tall) 0.sp else letterSpacing)
    }
    return Typography(
        displayLarge = base.displayLarge.fit(), displayMedium = base.displayMedium.fit(), displaySmall = base.displaySmall.fit(),
        headlineLarge = base.headlineLarge.fit(), headlineMedium = base.headlineMedium.fit(), headlineSmall = base.headlineSmall.fit(),
        titleLarge = base.titleLarge.fit(), titleMedium = base.titleMedium.fit(), titleSmall = base.titleSmall.fit(),
        bodyLarge = base.bodyLarge.fit(), bodyMedium = base.bodyMedium.fit(), bodySmall = base.bodySmall.fit(),
        labelLarge = base.labelLarge.fit(), labelMedium = base.labelMedium.fit(), labelSmall = base.labelSmall.fit(),
    )
}

private val StaffShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp), small = RoundedCornerShape(8.dp), medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp), extraLarge = RoundedCornerShape(28.dp),
)
private val ChildShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(28.dp), extraLarge = RoundedCornerShape(36.dp),
)

fun schemeFor(child: Boolean, dark: Boolean) = when {
    child && dark -> ChildDark
    child -> ChildLight
    dark -> StaffDark
    else -> StaffLight
}

@Composable
fun AppTheme(lang: String, child: Boolean = false, dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalLook provides AppLook(child, lang)) {
        MaterialTheme(
            colorScheme = schemeFor(child, dark),
            typography = typography(fontFor(lang, child), lang, child),
            shapes = if (child) ChildShapes else StaffShapes,
            content = content,
        )
    }
}
