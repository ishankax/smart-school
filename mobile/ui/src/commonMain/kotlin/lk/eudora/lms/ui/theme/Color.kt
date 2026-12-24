package lk.eudora.lms.ui.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color

// Staff: confident blue, warm amber, school green (app-plan §9). Tertiary text uses a darker green than the brand
// #1F9D6B so it keeps 4.5:1 on light surfaces (ContrastTest checks every on/container pair).
val StaffLight: ColorScheme = lightColorScheme(
    primary = Color(0xFF1D5FBF), onPrimary = Color.White,
    primaryContainer = Color(0xFFD8E2FF), onPrimaryContainer = Color(0xFF001A41),
    secondary = Color(0xFF7A5400), onSecondary = Color.White,
    secondaryContainer = Color(0xFFFFDEA6), onSecondaryContainer = Color(0xFF271900),
    tertiary = Color(0xFF13774F), onTertiary = Color.White,
    tertiaryContainer = Color(0xFFA6F2C9), onTertiaryContainer = Color(0xFF002113),
    background = Color(0xFFF8F9FF), onBackground = Color(0xFF191C20),
    surface = Color(0xFFF8F9FF), onSurface = Color(0xFF191C20),
    surfaceVariant = Color(0xFFE0E2EC), onSurfaceVariant = Color(0xFF44474E),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color(0xFFF2F3FA),
    surfaceContainer = Color(0xFFECEEF4), surfaceContainerHigh = Color(0xFFE6E8EE),
    surfaceContainerHighest = Color(0xFFE1E2E9),
    outline = Color(0xFF74777F), outlineVariant = Color(0xFFC4C6D0),
    error = Color(0xFFBA1A1A), onError = Color.White,
    errorContainer = Color(0xFFFFDAD6), onErrorContainer = Color(0xFF410002),
)

val StaffDark: ColorScheme = darkColorScheme(
    primary = Color(0xFFADC6FF), onPrimary = Color(0xFF002E69),
    primaryContainer = Color(0xFF004494), onPrimaryContainer = Color(0xFFD8E2FF),
    secondary = Color(0xFFFFBA3B), onSecondary = Color(0xFF412D00),
    secondaryContainer = Color(0xFF5D4100), onSecondaryContainer = Color(0xFFFFDEA6),
    tertiary = Color(0xFF8AD6AE), onTertiary = Color(0xFF003822),
    tertiaryContainer = Color(0xFF005234), onTertiaryContainer = Color(0xFFA6F2C9),
    background = Color(0xFF111318), onBackground = Color(0xFFE2E2E9),
    surface = Color(0xFF111318), onSurface = Color(0xFFE2E2E9),
    surfaceVariant = Color(0xFF44474E), onSurfaceVariant = Color(0xFFC4C6D0),
    surfaceContainerLowest = Color(0xFF0C0E13), surfaceContainerLow = Color(0xFF191C20),
    surfaceContainer = Color(0xFF1D2024), surfaceContainerHigh = Color(0xFF282A2F),
    surfaceContainerHighest = Color(0xFF33353A),
    outline = Color(0xFF8E9099), outlineVariant = Color(0xFF44474E),
    error = Color(0xFFFFB4AB), onError = Color(0xFF690005),
    errorContainer = Color(0xFF93000A), onErrorContainer = Color(0xFFFFDAD6),
)

// Child mode (Grades 1-2): violet, orange, leaf green on a warm paper background.
val ChildLight: ColorScheme = lightColorScheme(
    primary = Color(0xFF5B3FD9), onPrimary = Color.White,
    primaryContainer = Color(0xFFE6DEFF), onPrimaryContainer = Color(0xFF1A0063),
    secondary = Color(0xFF9A4A00), onSecondary = Color.White,
    secondaryContainer = Color(0xFFFFDCC2), onSecondaryContainer = Color(0xFF2E1500),
    tertiary = Color(0xFF13773F), onTertiary = Color.White,
    tertiaryContainer = Color(0xFFB4F2CC), onTertiaryContainer = Color(0xFF00210F),
    background = Color(0xFFFFF8F0), onBackground = Color(0xFF1E1B16),
    surface = Color(0xFFFFF8F0), onSurface = Color(0xFF1E1B16),
    surfaceVariant = Color(0xFFEDE1D4), onSurfaceVariant = Color(0xFF4D4639),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color(0xFFFFF1E2),
    surfaceContainer = Color(0xFFFBEBDA), surfaceContainerHigh = Color(0xFFF5E5D4),
    surfaceContainerHighest = Color(0xFFEFDFCE),
    outline = Color(0xFF7F7667), outlineVariant = Color(0xFFD0C5B4),
    error = Color(0xFFBA1A1A), onError = Color.White,
    errorContainer = Color(0xFFFFDAD6), onErrorContainer = Color(0xFF410002),
)

val ChildDark: ColorScheme = darkColorScheme(
    primary = Color(0xFFCABEFF), onPrimary = Color(0xFF2E009C),
    primaryContainer = Color(0xFF4325C0), onPrimaryContainer = Color(0xFFE6DEFF),
    secondary = Color(0xFFFFB77C), onSecondary = Color(0xFF4D2600),
    secondaryContainer = Color(0xFF6E3800), onSecondaryContainer = Color(0xFFFFDCC2),
    tertiary = Color(0xFF7FD9A3), onTertiary = Color(0xFF00391D),
    tertiaryContainer = Color(0xFF00522C), onTertiaryContainer = Color(0xFFB4F2CC),
    background = Color(0xFF16130F), onBackground = Color(0xFFEAE1D6),
    surface = Color(0xFF16130F), onSurface = Color(0xFFEAE1D6),
    surfaceVariant = Color(0xFF4D4639), onSurfaceVariant = Color(0xFFD0C5B4),
    surfaceContainerLowest = Color(0xFF110E0A), surfaceContainerLow = Color(0xFF1E1B16),
    surfaceContainer = Color(0xFF231F1A), surfaceContainerHigh = Color(0xFF2D2A24),
    surfaceContainerHighest = Color(0xFF38342E),
    outline = Color(0xFF999080), outlineVariant = Color(0xFF4D4639),
    error = Color(0xFFFFB4AB), onError = Color(0xFF690005),
    errorContainer = Color(0xFF93000A), onErrorContainer = Color(0xFFFFDAD6),
)

/** Brand colours kept for illustration and accents only (never text on white). */
object Brand {
    val amber = Color(0xFFE8A317)
    val green = Color(0xFF1F9D6B)
    val orange = Color(0xFFFF8A00)
    val leaf = Color(0xFF23B26D)
}
