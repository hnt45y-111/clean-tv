package com.familya.core

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size as Area
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Matrix
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.LayoutDirection

// Everything here is copied number by number from the identity (Familya/brand/lib/geo.cjs and icons.cjs).

private val parsed = HashMap<String, Path>()
private fun path(d: String): Path = synchronized(parsed) { parsed.getOrPut(d) { PathParser().parsePathString(d).toPath() } }
private fun round(w: Float) = Stroke(w, cap = StrokeCap.Round, join = StrokeJoin.Round)

/**
 * The same shape moved by ([x], [y]) and then [k] times as large. The shape grows, not the canvas under it: Android 8 draws a shape in its own size
 * and blows that picture up.
 */
fun Path.grown(k: Float, x: Float = 0f, y: Float = 0f): Path = Path().also {
    it.addPath(this)
    it.transform(Matrix().apply { scale(k, k); translate(x, y) })
}

/** Icons on a 24 × 24 grid, stroke 2, round ends. The ones after [Book] follow the same drawing rules for the app's own needs. */
enum class Ico(internal val d: String, internal val turns: Boolean = false) {
    Screen("M8.9 2.5H15.1A3.4 3.4 0 0 1 18.5 5.9V18.1A3.4 3.4 0 0 1 15.1 21.5H8.9A3.4 3.4 0 0 1 5.5 18.1V5.9A3.4 3.4 0 0 1 8.9 2.5ZM12 8.4V12.4L14.6 14.2"),
    Sleep("M20.3 14.3A8.6 8.6 0 1 1 9.7 3.7A6.9 6.9 0 0 0 20.3 14.3Z"),
    Apps("M5.5 3.2H8.3A2.3 2.3 0 0 1 10.6 5.5V8.3A2.3 2.3 0 0 1 8.3 10.6H5.5A2.3 2.3 0 0 1 3.2 8.3V5.5A2.3 2.3 0 0 1 5.5 3.2ZM15.7 3.2H18.5A2.3 2.3 0 0 1 20.8 5.5V8.3A2.3 2.3 0 0 1 18.5 10.6H15.7A2.3 2.3 0 0 1 13.4 8.3V5.5A2.3 2.3 0 0 1 15.7 3.2ZM5.5 13.4H8.3A2.3 2.3 0 0 1 10.6 15.7V18.5A2.3 2.3 0 0 1 8.3 20.8H5.5A2.3 2.3 0 0 1 3.2 18.5V15.7A2.3 2.3 0 0 1 5.5 13.4ZM14.4 14.4L19.8 19.8M19.8 14.4L14.4 19.8"),
    Approve("M7.6 9.2L11 12.6L17 5.4M3.5 14.8V17A3.5 3.5 0 0 0 7 20.5H17A3.5 3.5 0 0 0 20.5 17V14.8"),
    Lock("M7.6 10.4H16.4A3.4 3.4 0 0 1 19.8 13.8V17.8A3.4 3.4 0 0 1 16.4 21.2H7.6A3.4 3.4 0 0 1 4.2 17.8V13.8A3.4 3.4 0 0 1 7.6 10.4ZM7.8 10.4V7.2A4.2 4.2 0 0 1 16.2 7.2V10.4M12 14.6V17"),
    Place("M12 21.4C16.8 17.2 19.2 13.6 19.2 9.9A7.2 7.2 0 1 0 4.8 9.9C4.8 13.6 7.2 17.2 12 21.4ZM9.5 9.9A2.5 2.5 0 1 1 14.5 9.9A2.5 2.5 0 1 1 9.5 9.9Z"),
    Report("M5 20V15.6M12 20V9.6M19 20V4"),
    More("M12 3.6A8.6 8.6 0 1 0 20.6 12.2M12 7.8V12.4L15 14.4M18.4 2.6V8.6M15.4 5.6H21.4"),
    Web("M6.6 3.8H17.4A3.8 3.8 0 0 1 21.2 7.6V16.4A3.8 3.8 0 0 1 17.4 20.2H6.6A3.8 3.8 0 0 1 2.8 16.4V7.6A3.8 3.8 0 0 1 6.6 3.8ZM2.8 8.9H21.2M9.7 12.2L14.3 16.8M14.3 12.2L9.7 16.8"),
    Plus("M12 5V19M5 12H19"),
    Check("M5 12.6L9.8 17.4L19 6.8"),
    Cross("M6.4 6.4L17.6 17.6M17.6 6.4L6.4 17.6"),
    Home("M3.4 11.6L12 4.4L20.6 11.6M6.4 13.6V17.4A2.8 2.8 0 0 0 9.2 20.2H14.8A2.8 2.8 0 0 0 17.6 17.4V13.6"),
    Bell("M5.6 16.6V11A6.4 6.4 0 0 1 18.4 11V16.6M3.6 16.8H20.4M10.4 20.6H13.6"),
    Gear("M8.8 12A3.2 3.2 0 1 1 15.2 12A3.2 3.2 0 1 1 8.8 12ZM12 3V5.4M12 18.6V21M3 12H5.4M18.6 12H21M5.6 5.6L7.3 7.3M16.7 16.7L18.4 18.4M5.6 18.4L7.3 16.7M16.7 7.3L18.4 5.6"),
    Book("M12 6.6C9.8 5 7 4.4 3.6 4.6V18C7 17.8 9.8 18.4 12 20C14.2 18.4 17 17.8 20.4 18V4.6C17 4.4 14.2 5 12 6.6ZM12 6.6V20"),
    Back("M15 5L8 12L15 19", true),
    Next("M9.5 6L15.5 12L9.5 18", true),
    Minus("M5 12H19"),
    Phone("M6 3.6H8.8L10.6 8L8.3 9.8A12.4 12.4 0 0 0 14.2 15.7L16 13.4L20.4 15.2V18A2.4 2.4 0 0 1 17.8 20.4A15.8 15.8 0 0 1 3.6 6.2A2.4 2.4 0 0 1 6 3.6Z"),
    Find("M4.2 10.8A6.6 6.6 0 1 1 17.4 10.8A6.6 6.6 0 1 1 4.2 10.8ZM15.7 15.7L20.4 20.4"),
    Edit("M4.2 19.8L5.2 15.4L15.7 4.9A2.4 2.4 0 0 1 19.1 8.3L8.6 18.8ZM13.4 7.2L16.8 10.6"),
    Trash("M4.4 6.6H19.6M9.4 6.4V4.6A1.6 1.6 0 0 1 11 3H13A1.6 1.6 0 0 1 14.6 4.6V6.4M6.4 6.8L7.2 18.2A2.8 2.8 0 0 0 10 20.8H14A2.8 2.8 0 0 0 16.8 18.2L17.6 6.8"),
    Globe("M3.2 12A8.8 8.8 0 1 1 20.8 12A8.8 8.8 0 1 1 3.2 12ZM3.4 12H20.6M12 3.2C8.2 7.6 8.2 16.4 12 20.8C15.8 16.4 15.8 7.6 12 3.2Z"),
    People("M5.8 7.4A3.2 3.2 0 1 1 12.2 7.4A3.2 3.2 0 1 1 5.8 7.4ZM3.4 20V18.6A5.6 5.6 0 0 1 14.6 18.6V20ZM15.6 10.8A2.3 2.3 0 1 1 20.2 10.8A2.3 2.3 0 1 1 15.6 10.8ZM18 16A3.4 3.4 0 0 1 21 19.4V20"),
    Copy("M11 8H17.4A3 3 0 0 1 20.4 11V17.4A3 3 0 0 1 17.4 20.4H11A3 3 0 0 1 8 17.4V11A3 3 0 0 1 11 8ZM15.6 4.8A2.8 2.8 0 0 0 13.2 3.6H6.6A3 3 0 0 0 3.6 6.6V13.2A2.8 2.8 0 0 0 4.8 15.6"),
    Warn("M12 3.8L21.2 19.6H2.8ZM12 10V13.8M12 16.6V16.7"),
    Refresh("M19.8 12A7.8 7.8 0 1 1 17.2 6.2M17.4 2.8V6.6H13.6"),
    Clock("M3.4 12A8.6 8.6 0 1 1 20.6 12A8.6 8.6 0 1 1 3.4 12ZM12 7.4V12.2L15 14.2"),
    Key("M3.6 15.8A4.4 4.4 0 1 1 12.4 15.8A4.4 4.4 0 1 1 3.6 15.8ZM11.2 12.6L19.8 4M16.2 7.6L19.2 10.6"),
    Eye("M2.8 12C5 7.8 8.3 5.8 12 5.8C15.7 5.8 19 7.8 21.2 12C19 16.2 15.7 18.2 12 18.2C8.3 18.2 5 16.2 2.8 12ZM9.4 12A2.6 2.6 0 1 1 14.6 12A2.6 2.6 0 1 1 9.4 12Z"),
    Out("M13.4 4H7.2A3.2 3.2 0 0 0 4 7.2V16.8A3.2 3.2 0 0 0 7.2 20H13.4M10.4 12H20.4M16.6 8.2L20.4 12L16.6 15.8", true),
    Info("M3.4 12A8.6 8.6 0 1 1 20.6 12A8.6 8.6 0 1 1 3.4 12ZM12 11.4V16.2M12 7.9V8"),
    Share("M12 14.6V3.8M8 7.6L12 3.6L16 7.6M5 12.4V17.4A3.2 3.2 0 0 0 8.2 20.6H15.8A3.2 3.2 0 0 0 19 17.4V12.4"),
    Battery("M5.2 7.2H16.2A2.6 2.6 0 0 1 18.8 9.8V14.2A2.6 2.6 0 0 1 16.2 16.8H5.2A2.6 2.6 0 0 1 2.6 14.2V9.8A2.6 2.6 0 0 1 5.2 7.2ZM21.4 10.8V13.2"),
    Load("M12 3.4V14.6M7.8 10.6L12 14.8L16.2 10.6M4 15.4V17A3.5 3.5 0 0 0 7.5 20.5H16.5A3.5 3.5 0 0 0 20 17V15.4"),
    Finger("M4.6 13.4V11A7.4 7.4 0 0 1 19.4 11V13M8.4 18.8C8.4 16.6 8.2 14.6 8.2 11A3.8 3.8 0 0 1 15.8 11C15.8 14 15.6 16.4 14.8 18.8M12 11C12 14.6 12 17.6 11.4 20.6"),
    Erase("M9 5.2H18.2A2.8 2.8 0 0 1 21 8V16A2.8 2.8 0 0 1 18.2 18.8H9L2.8 12ZM11.4 9.4L16.6 14.6M16.6 9.4L11.4 14.6"),
    Video("M8.9 2.5H15.1A3.4 3.4 0 0 1 18.5 5.9V18.1A3.4 3.4 0 0 1 15.1 21.5H8.9A3.4 3.4 0 0 1 5.5 18.1V5.9A3.4 3.4 0 0 1 8.9 2.5ZM10.4 9L14.8 12L10.4 15Z"),
    Shield("M12 2.4L20 5.2V11.8C20 16.5 16.7 19.8 12 21.6C7.3 19.8 4 16.5 4 11.8V5.2ZM8.4 12.2L11 14.8L15.8 9.4"),
}

@Composable
fun Icon(icon: Ico, size: Float = 6f, color: Color = LocalHue.current.deep, modifier: Modifier = Modifier, label: String? = null, stroke: Float = 2f) {
    val flip = icon.turns && LocalLayoutDirection.current == LayoutDirection.Rtl
    Spacer(modifier.size(size.mm).then(if (label == null) Modifier else Modifier.semantics { contentDescription = label }).drawWithCache {
        val k = this.size.width / 24f
        val p = path(icon.d).grown(k)
        onDrawBehind { scale(if (flip) -1f else 1f, 1f) { drawPath(p, color, style = round(stroke * k)) } }
    })
}

// ---- signs: a state is always a colour, a sign and a word -------------------------------------------
enum class Sign(internal val d: String, val back: Color, internal val front: Color) {
    Ok("M-4.6 .4l3.2 3.2 6.2-6.6", Tone.ok, Color.White),
    Wait("M0-4.8v5l3.2 2.4", Tone.wait, Tone.ink),
    Stop("M-3.6-3.6l7.2 7.2M3.6-3.6l-7.2 7.2", Tone.stop, Color.White),
}

@Composable
fun SignMark(sign: Sign, size: Float = 5f, modifier: Modifier = Modifier) = Spacer(modifier.size(size.mm).drawWithCache {
    val k = this.size.width / 21f
    val p = path(sign.d).grown(k, 10.5f, 10.5f)
    onDrawBehind {
        drawCircle(sign.back)
        drawPath(p, sign.front, style = round(1.9f * k))
    }
})

// ---- the family ---------------------------------------------------------------------------------------
private class Shape(val r: Float, val w: Float, val h: Float, val gap: Float) {
    val tall = h + gap + 2 * r
}
private val Elder = Shape(26f, 38f, 66f, 8f)
private val Kid = Shape(19f, 26f, 38f, 8f)

private fun DrawScope.person(s: Shape, cx: Float, base: Float, k: Float, full: Color, empty: Color?, level: Float, head: Color = full) {
    val top = base - s.h * k
    drawCircle(head, s.r * k, Offset(cx, top - (s.gap + s.r) * k))
    val body = Path().apply {
        moveTo(cx - s.w * k, base)
        lineTo(cx - s.w * k, top + s.w * k)
        arcTo(androidx.compose.ui.geometry.Rect(cx - s.w * k, top, cx + s.w * k, top + 2 * s.w * k), 180f, 180f, false)
        lineTo(cx + s.w * k, base)
        close()
    }
    if (empty == null || level >= 1f) return drawPath(body, full)
    drawPath(body, empty)
    if (level > 0f) clipPath(body) { drawRect(full, Offset(cx - s.w * k, base - s.h * k * level), Area(2 * s.w * k, s.h * k * level)) }
}

/** A person of the identity. With [level] the body is a gauge: it empties as the time runs out. */
@Composable
fun Figure(height: Float, full: Color, empty: Color? = null, level: Float = 1f, kid: Boolean = true, modifier: Modifier = Modifier) {
    val s = if (kid) Kid else Elder
    Canvas(modifier.height(height.mm).width((height / s.tall * 2 * maxOf(s.w, s.r)).mm)) { person(s, center.x, size.height, size.height / s.tall, full, empty, level) }
}

/** The roof over a child: [half] is half its width, [w] its thickness. */
@Composable
fun Roof(half: Float, w: Float, color: Color, modifier: Modifier = Modifier) = Canvas(modifier.width((2 * half + w).mm).height((half * 78 / 92 + w).mm)) {
    val k = size.width / (2 * half + w)
    drawPath(Path().apply {
        moveTo(w / 2 * k, (w / 2 + half * 78 / 92) * k)
        lineTo(center.x, w / 2 * k)
        lineTo(size.width - w / 2 * k, (w / 2 + half * 78 / 92) * k)
    }, color, style = round(w * k))
}

@Composable
fun Avatar(hue: Hue, size: Float = 12f, kid: Boolean = true, modifier: Modifier = Modifier) = Canvas(modifier.size(size.mm)) {
    val k = this.size.width / 12f
    val circle = Path().apply { addOval(androidx.compose.ui.geometry.Rect(Offset.Zero, this@Canvas.size)) }
    drawPath(circle, hue.empty)
    clipPath(circle) { person(if (kid) Kid else Elder, center.x, (if (kid) 14f else 16f) * k, (if (kid) .142f else .112f) * k, hue.deep, null, 1f) }
}

// ---- the mark and the name ----------------------------------------------------------------------------
private const val SHIELD = "M256 76L404 128V254C404 346 342 408 256 440C170 408 108 346 108 254V128Z"
private const val ROOF = "M164 244L256 166L348 244"
private const val PEOPLE = "M202 264A26 26 0 1 1 254 264A26 26 0 1 1 202 264ZM190 364V336A38 38 0 0 1 266 336V364ZM281 296A19 19 0 1 1 319 296A19 19 0 1 1 281 296ZM274 364V352A26 26 0 0 1 326 352V364Z"

/** The shield with the roof and the family, in one colour. */
@Composable
fun Mark(height: Float, color: Color, modifier: Modifier = Modifier) = Spacer(modifier.height(height.mm).width((height * 324 / 393.8f).mm).drawWithCache {
    val k = size.height / 393.8f
    val lines = listOf(SHIELD, ROOF).map { path(it).grown(k, -94f, -61.3f) }
    val people = path(PEOPLE).grown(k, -94f, -61.3f)
    onDrawBehind {
        for (p in lines) drawPath(p, color, style = round(28f * k))
        drawPath(people, color)
    }
})

private const val LATIN = "M74 -38H12V88M12 26H52M160 50A38 38 0 1 0 84 50A38 38 0 1 0 160 50M160 12V88M209 12V88M209 39a27 27 0 0 1 54 0V88M263 39a27 27 0 0 1 54 0V88M366 12V88M415 -38V88M464 12V57a31 31 0 0 0 62 0M526 12V110A29 29 0 0 1 474.148 127.854M644 50A38 38 0 1 0 568 50A38 38 0 1 0 644 50M644 12V88"
private const val ARABIC = "M-12 26A24 24 0 1 0 -60 26A24 24 0 1 0 -12 26V58a30 30 0 0 1 -30 30H-82a28 28 0 0 1 -28 -28V-38M-159 63A25 25 0 1 0 -209 63A25 25 0 1 0 -159 63M-184 88H-388a28 28 0 0 1 -28 -28V-38M-257 38V88M-310 -38V88M-363 38V88"

/** The drawn name. [color] alone gives the one-colour version; without it the dots carry the three family colours. */
@Composable
fun Wordmark(width: Float, arabic: Boolean, color: Color? = null, modifier: Modifier = Modifier) {
    val w = if (arabic) 428f else 656f
    val h = if (arabic) 198.5f else 201f
    val left = if (arabic) 428f else 0f
    Spacer(modifier.width(width.mm).height((width * h / w).mm).drawWithCache {
        val k = size.width / w
        val name = path(if (arabic) ARABIC else LATIN).grown(k, left, 50f)
        val dots = if (arabic) listOf(-36f to -34.5f, -237f to 133f, -277f to 133f, -343f to 133f, -383f to 133f) else listOf(366f to -34.5f)
        onDrawBehind {
            drawPath(name, color ?: Tone.ink, style = round(24f * k))
            dots.forEachIndexed { i, (x, y) -> drawCircle(color ?: if (i == 0) Orange.main else if (i % 2 == 1) Blue.main else Pink.main, 15.5f * k, Offset((x + left) * k, (y + 50f) * k)) }
        }
    })
}
