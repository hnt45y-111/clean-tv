package com.familya.core

import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.AlignmentLine
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.LastBaseline
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import kotlin.math.roundToInt

/** Mixes two colours the way the identity does: straight between the two RGB values. */
fun mix(a: Color, b: Color, t: Float) = Color(a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t)

/** The five tones of one person: orange = supervisor, blue = boy, pink = girl. */
@Immutable
class Hue(tint: Long, light: Long, main: Long, deep: Long, text: Long) {
    val tint = Color(tint)
    val light = Color(light)
    val main = Color(main)
    val deep = Color(deep)
    val text = Color(text)

    /** The part of a time gauge that has run out. */
    val empty = mix(this.tint, this.light, .45f)
}

val Orange = Hue(0xFFFFF2E8, 0xFFFFA24C, 0xFFF3813C, 0xFFE8602C, 0xFFB84312)
val Blue = Hue(0xFFEBF5FF, 0xFF6CB8FF, 0xFF4B93F4, 0xFF2A6FEA, 0xFF1C55BF)
val Pink = Hue(0xFFFFEFF6, 0xFFFF97C4, 0xFFF36DA7, 0xFFE6438A, 0xFFAE1F60)

fun hueOf(gender: String) = if (gender == "girl") Pink else Blue

object Tone {
    val ink = Color(0xFF22203A)
    val ink2 = Color(0xFF5D5B75)
    val line = Color(0xFFDAD9E4)
    val soft = Color(0xFFF5F5F9)
    val ok = Color(0xFF12805A)
    val wait = Color(0xFFFFC629)
    val stop = Color(0xFFC8202E)
    val white = Color.White
}

val LocalHue = staticCompositionLocalOf { Orange }

/** One millimetre of the approved drawings. The drawn screen is 68 mm (428 dp) wide; narrower phones shrink everything together. */
val LocalMm = staticCompositionLocalOf { 6.2992.dp }
val Number.mm: Dp @Composable @ReadOnlyComposable get() = LocalMm.current * toFloat()

val Baloo = FontFamily(Font(R.font.baloo_500, FontWeight.Medium), Font(R.font.baloo_700, FontWeight.Bold), Font(R.font.baloo_800, FontWeight.ExtraBold))

/** The five letter sizes of the identity, in millimetres. */
enum class Size(val mm: Float, val weight: FontWeight) {
    Num(11f, FontWeight.ExtraBold),
    Title(4.8f, FontWeight.ExtraBold),
    Card(3.4f, FontWeight.Bold),
    Text(2.9f, FontWeight.Medium),
    Min(2.4f, FontWeight.Medium),
}

@Composable
fun Look(hue: Hue, content: @Composable () -> Unit) {
    val width = LocalConfiguration.current.screenWidthDp
    val d = LocalDensity.current
    CompositionLocalProvider(
        LocalHue provides hue,
        LocalMm provides 6.2992.dp * (width / 428f).coerceIn(.72f, 1f),
        LocalDensity provides Density(d.density, d.fontScale.coerceIn(.9f, 1.3f)),
        content = content,
    )
}

@Composable
fun style(size: Float, weight: FontWeight, color: Color, align: TextAlign = TextAlign.Start, line: Float = 1.4f) = TextStyle(
    color = color, fontSize = (LocalMm.current.value * size).sp, fontWeight = weight, fontFamily = Baloo, textAlign = align, lineHeight = line.em, platformStyle = PlatformTextStyle(includeFontPadding = false),
)

/**
 * Places a text as in the drawings: a line is [line] letters high and its baseline stands .32 of a letter below the middle, so words sit in the
 * middle of a button. Fonts and Android versions add their own air above and below; this leaves it out of the measure.
 */
@Composable
fun Modifier.snug(size: Float, line: Float = 1.4f): Modifier {
    val letter = LocalMm.current.value * size
    return layout { text, limits ->
        val em = letter.sp.toPx()
        // that air must not cost a line either: a window that fits exactly around the text gives its own height back as the limit
        val p = text.measure(if (limits.hasBoundedHeight) limits.copy(maxHeight = limits.maxHeight + em.roundToInt()) else limits)
        val first = p[FirstBaseline]
        if (first == AlignmentLine.Unspecified) return@layout layout(p.width, p.height) { p.place(0, 0) }
        layout(p.width, (p[LastBaseline] - first + line * em).roundToInt()) { p.place(0, ((line / 2 + .32f) * em - first).roundToInt()) }
    }
}

@Composable
fun Txt(
    text: String, size: Size = Size.Text, color: Color = Tone.ink, modifier: Modifier = Modifier, weight: FontWeight = size.weight,
    align: TextAlign = TextAlign.Start, lines: Int = Int.MAX_VALUE, line: Float = 1.4f, spacing: TextUnit = TextUnit.Unspecified,
) = BasicText(text, modifier.snug(size.mm, line), style(size.mm, weight, color, align, line).copy(letterSpacing = spacing), overflow = TextOverflow.Ellipsis, maxLines = lines)

/** A word on a button: it keeps its size when there is room and gets smaller, but never broken, when there is not. */
@Composable
fun Word(text: String, color: Color, lines: Int = if (' ' in text) 2 else 1) {
    val letter = LocalMm.current.value * Size.Card.mm
    BasicText(
        text, Modifier.snug(Size.Card.mm), style(Size.Card.mm, Size.Card.weight, color, TextAlign.Center), overflow = TextOverflow.Ellipsis, maxLines = lines,
        autoSize = TextAutoSize.StepBased((letter * .6f).sp, letter.sp, .5.sp),
    )
}

@Composable
fun Txt(text: AnnotatedString, size: Size = Size.Text, color: Color = Tone.ink, modifier: Modifier = Modifier, align: TextAlign = TextAlign.Start, line: Float = 1.4f) =
    BasicText(text, modifier.snug(size.mm, line), style(size.mm, size.weight, color, align, line))
