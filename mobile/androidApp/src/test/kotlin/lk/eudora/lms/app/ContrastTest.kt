package lk.eudora.lms.app

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import lk.eudora.lms.ui.theme.ChildDark
import lk.eudora.lms.ui.theme.ChildLight
import lk.eudora.lms.ui.theme.StaffDark
import lk.eudora.lms.ui.theme.StaffLight
import org.junit.Assert.assertTrue
import org.junit.Test

/** WCAG 2.2 AA: every text/background pair in every scheme reaches 4.5:1. */
class ContrastTest {
    private fun ratio(a: Color, b: Color): Float {
        val (hi, lo) = listOf(a.luminance() + 0.05f, b.luminance() + 0.05f).sortedDescending()
        return hi / lo
    }

    private fun pairs(c: ColorScheme) = mapOf(
        "primary" to (c.primary to c.onPrimary),
        "primaryContainer" to (c.primaryContainer to c.onPrimaryContainer),
        "secondary" to (c.secondary to c.onSecondary),
        "secondaryContainer" to (c.secondaryContainer to c.onSecondaryContainer),
        "tertiary" to (c.tertiary to c.onTertiary),
        "tertiaryContainer" to (c.tertiaryContainer to c.onTertiaryContainer),
        "background" to (c.background to c.onBackground),
        "surface" to (c.surface to c.onSurface),
        "surfaceVariant" to (c.surfaceVariant to c.onSurfaceVariant),
        "surfaceContainerHighest" to (c.surfaceContainerHighest to c.onSurfaceVariant),
        "error" to (c.error to c.onError),
        "errorContainer" to (c.errorContainer to c.onErrorContainer),
        "primary text on surface" to (c.surface to c.primary),
        "error text on surface" to (c.surface to c.error),
    )

    @Test
    fun allSchemesMeetAA() {
        val bad = mapOf("staffLight" to StaffLight, "staffDark" to StaffDark, "childLight" to ChildLight, "childDark" to ChildDark)
            .flatMap { (name, scheme) -> pairs(scheme).map { (k, p) -> "$name.$k" to ratio(p.first, p.second) } }
            .filter { it.second < 4.5f }
        assertTrue("below 4.5:1: $bad", bad.isEmpty())
    }
}
