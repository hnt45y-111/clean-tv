package com.mishha.scan.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mishha.scan.R
import com.mishha.scan.core.Lang
import com.mishha.scan.core.Prefs
import com.mishha.scan.core.ThemeMode

object Brand {
    val Navy = Color(0xFF0B1F3A)
    val NavySoft = Color(0xFF16315A)
    val Teal = Color(0xFF00C2A8)
    val ScanLine = Color(0xFF2DF0D2)
    val Gold = Color(0xFFF5B841)
    val Light = Color(0xFFF3F6FA)
    val Dark = Color(0xFF07111F)
    val DarkSurface = Color(0xFF0F2440)
    val Muted = Color(0xFF8A99AD)
    val Danger = Color(0xFFE25C5C)
}

val Plex = FontFamily(
    Font(R.font.plex_regular, FontWeight.Normal),
    Font(R.font.plex_medium, FontWeight.Medium),
    Font(R.font.plex_semibold, FontWeight.SemiBold),
    Font(R.font.plex_bold, FontWeight.Bold)
)

private val lightColors = lightColorScheme(
    primary = Brand.Navy, onPrimary = Color.White,
    primaryContainer = Color(0xFFDCE6F4), onPrimaryContainer = Brand.Navy,
    secondary = Brand.Teal, onSecondary = Color.White,
    secondaryContainer = Color(0xFFCCF4EE), onSecondaryContainer = Color(0xFF00382F),
    tertiary = Brand.Gold, onTertiary = Brand.Navy,
    background = Brand.Light, onBackground = Color(0xFF0E1B2C),
    surface = Color.White, onSurface = Color(0xFF0E1B2C),
    surfaceVariant = Color(0xFFE8EEF5), onSurfaceVariant = Color(0xFF4A5A70),
    surfaceContainer = Color.White, surfaceContainerHigh = Color.White, surfaceContainerHighest = Color(0xFFF7F9FC),
    surfaceContainerLow = Color(0xFFF8FAFC), surfaceContainerLowest = Color.White,
    outline = Color(0xFFC6D1DE), outlineVariant = Color(0xFFE1E7EF),
    error = Brand.Danger
)

private val darkColors = darkColorScheme(
    primary = Brand.Teal, onPrimary = Brand.Dark,
    primaryContainer = Color(0xFF123A55), onPrimaryContainer = Color(0xFFCFF7F1),
    secondary = Brand.Teal, onSecondary = Brand.Dark,
    secondaryContainer = Color(0xFF0E3B3A), onSecondaryContainer = Color(0xFFBDF3EA),
    tertiary = Brand.Gold, onTertiary = Brand.Navy,
    background = Brand.Dark, onBackground = Color(0xFFE6EDF6),
    surface = Brand.DarkSurface, onSurface = Color(0xFFE6EDF6),
    surfaceVariant = Color(0xFF1A3052), onSurfaceVariant = Color(0xFFA9B8CC),
    surfaceContainer = Brand.DarkSurface, surfaceContainerHigh = Color(0xFF132B4C), surfaceContainerHighest = Color(0xFF1A3359),
    surfaceContainerLow = Color(0xFF0C1C33), surfaceContainerLowest = Brand.Dark,
    outline = Color(0xFF2E4668), outlineVariant = Color(0xFF213756),
    error = Brand.Danger
)

private fun typography(): Typography {
    val base = Typography()
    fun TextStyle.p(w: FontWeight? = null) = copy(fontFamily = Plex, fontWeight = w ?: fontWeight)
    return Typography(
        displayLarge = base.displayLarge.p(), displayMedium = base.displayMedium.p(), displaySmall = base.displaySmall.p(),
        headlineLarge = base.headlineLarge.p(FontWeight.Bold), headlineMedium = base.headlineMedium.p(FontWeight.Bold),
        headlineSmall = base.headlineSmall.p(FontWeight.Bold),
        titleLarge = base.titleLarge.p(FontWeight.Bold), titleMedium = base.titleMedium.p(FontWeight.SemiBold),
        titleSmall = base.titleSmall.p(FontWeight.SemiBold),
        bodyLarge = base.bodyLarge.p(), bodyMedium = base.bodyMedium.p(), bodySmall = base.bodySmall.p(),
        labelLarge = base.labelLarge.p(FontWeight.SemiBold), labelMedium = base.labelMedium.p(FontWeight.Medium),
        labelSmall = base.labelSmall.p(FontWeight.Medium).copy(fontSize = 11.sp)
    )
}

private val shapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp), extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun isDark(): Boolean = when (Prefs.theme) { ThemeMode.DARK -> true; ThemeMode.LIGHT -> false; ThemeMode.SYSTEM -> isSystemInDarkTheme() }

@Composable
fun MishhaTheme(content: @Composable () -> Unit) {
    val dark = isDark()
    MaterialTheme(colorScheme = if (dark) darkColors else lightColors, typography = typography(), shapes = shapes) {
        CompositionLocalProvider(LocalLayoutDirection provides if (Lang.arabic) LayoutDirection.Rtl else LayoutDirection.Ltr) {
            content()
        }
    }
}
