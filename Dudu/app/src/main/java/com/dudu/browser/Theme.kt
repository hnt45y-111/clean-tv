package com.dudu.browser

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.sp

@Immutable
data class Dudu(
    val bg: Color,
    val s1: Color,
    val s2: Color,
    val bd: Color,
    val tx: Color,
    val mu: Color,
    val acc: Color,
    val acc2: Color,
    val mint: Color,
    val red: Color,
    val light: Boolean,
    val amoled: Boolean,
) {
    val accSoft get() = acc.copy(alpha = if (light) 0.14f else 0.22f)
    val mintSoft get() = mint.copy(alpha = 0.16f)
}

data class Accent(val name: String, val a: Color, val b: Color)

val ACCENTS = listOf(
    Accent(tr("بنفسجي"), Color(0xFF7B61FF), Color(0xFF4C7DFF)),
    Accent(tr("أزرق"), Color(0xFF4C7DFF), Color(0xFF2E9BFF)),
    Accent(tr("نعناعي"), Color(0xFF1FCB9E), Color(0xFF18A9B9)),
    Accent(tr("برتقالي"), Color(0xFFFF7A3D), Color(0xFFFF9F5A)),
    Accent(tr("وردي"), Color(0xFFFF5C8A), Color(0xFFFF8A5C)),
    Accent(tr("ذهبي"), Color(0xFFF5A623), Color(0xFFFFC145)),
    Accent(tr("أرجواني"), Color(0xFFB05CFF), Color(0xFF7B61FF)),
    Accent(tr("سماوي"), Color(0xFF22C7E8), Color(0xFF4C7DFF)),
)

val Plex = FontFamily(
    Font(R.font.plex_regular, FontWeight.Normal),
    Font(R.font.plex_medium, FontWeight.Medium),
    Font(R.font.plex_semibold, FontWeight.SemiBold),
    Font(R.font.plex_bold, FontWeight.Bold),
)

val LocalDudu = staticCompositionLocalOf { palette(0, 0, true) }

fun palette(mode: Int, accent: Int, systemDark: Boolean): Dudu {
    val a = ACCENTS[accent.coerceIn(0, ACCENTS.lastIndex)]
    val light = mode == 1 || (mode == 3 && !systemDark)
    val amoled = mode == 2
    return when {
        light -> Dudu(
            bg = Color(0xFFF3F4F9), s1 = Color(0xFFFFFFFF), s2 = Color(0xFFECEEF5), bd = Color(0xFFE0E3EE),
            tx = Color(0xFF151826), mu = Color(0xFF697088), acc = a.a, acc2 = a.b,
            mint = Color(0xFF0FA67F), red = Color(0xFFE0446A), light = true, amoled = false,
        )
        amoled -> Dudu(
            bg = Color(0xFF000000), s1 = Color(0xFF0C0D11), s2 = Color(0xFF16171D), bd = Color(0xFF22242C),
            tx = Color(0xFFF3F5FB), mu = Color(0xFF8D94AB), acc = a.a, acc2 = a.b,
            mint = Color(0xFF2DE3B3), red = Color(0xFFFF6B87), light = false, amoled = true,
        )
        else -> Dudu(
            bg = Color(0xFF0A0C12), s1 = Color(0xFF12151F), s2 = Color(0xFF1A1E2B), bd = Color(0xFF262B3D),
            tx = Color(0xFFF3F5FB), mu = Color(0xFF8D94AB), acc = a.a, acc2 = a.b,
            mint = Color(0xFF2DE3B3), red = Color(0xFFFF6B87), light = false, amoled = false,
        )
    }
}

private fun typography(): Typography {
    val base = Typography()
    fun TextStyle.p() = copy(fontFamily = Plex)
    return Typography(
        displayLarge = base.displayLarge.p(), displayMedium = base.displayMedium.p(), displaySmall = base.displaySmall.p(),
        headlineLarge = base.headlineLarge.p(), headlineMedium = base.headlineMedium.p(), headlineSmall = base.headlineSmall.p(),
        titleLarge = base.titleLarge.p(), titleMedium = base.titleMedium.p(), titleSmall = base.titleSmall.p(),
        bodyLarge = base.bodyLarge.p(), bodyMedium = base.bodyMedium.p(), bodySmall = base.bodySmall.p(),
        labelLarge = base.labelLarge.p(), labelMedium = base.labelMedium.p(), labelSmall = base.labelSmall.p(),
    )
}

private val TYPO by lazy { typography() }

@Composable
fun DuduTheme(content: @Composable () -> Unit) {
    val d = palette(S.themeMode, S.accent, isSystemInDarkTheme())
    val scheme = if (d.light) lightColorScheme(
        primary = d.acc, onPrimary = Color.White, secondary = d.mint, background = d.bg, surface = d.s1,
        surfaceContainer = d.s1, surfaceContainerHigh = d.s2, surfaceContainerLow = d.s1, surfaceVariant = d.s2,
        onBackground = d.tx, onSurface = d.tx, onSurfaceVariant = d.mu, outline = d.bd, outlineVariant = d.bd, error = d.red,
    ) else darkColorScheme(
        primary = d.acc, onPrimary = Color.White, secondary = d.mint, background = d.bg, surface = d.s1,
        surfaceContainer = d.s1, surfaceContainerHigh = d.s2, surfaceContainerLow = d.s1, surfaceVariant = d.s2,
        onBackground = d.tx, onSurface = d.tx, onSurfaceVariant = d.mu, outline = d.bd, outlineVariant = d.bd, error = d.red,
    )
    MaterialTheme(colorScheme = scheme, typography = TYPO) {
        CompositionLocalProvider(
            LocalDudu provides d,
            LocalLayoutDirection provides if (L.rtl) LayoutDirection.Rtl else LayoutDirection.Ltr,
            content = content,
        )
    }
}

/** Text style helper: size in sp and weight. */
fun ts(size: Int, w: FontWeight = FontWeight.Normal, c: Color = Color.Unspecified) =
    TextStyle(fontFamily = Plex, fontSize = size.sp, fontWeight = w, color = c)

val canBlur get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
