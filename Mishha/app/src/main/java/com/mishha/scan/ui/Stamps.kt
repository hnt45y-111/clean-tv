package com.mishha.scan.ui

import android.content.Context
import android.graphics.*
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.res.ResourcesCompat
import com.mishha.scan.R
import com.mishha.scan.core.Storage
import com.mishha.scan.core.toArabicDigits
import com.mishha.scan.image.Imaging
import org.json.JSONObject
import java.io.File
import java.time.LocalDate
import kotlin.math.*

/** Rubber-stamp ink: soft edges, uneven pressure, worn specks. */
object Ink {
    const val BLUE = 0xFF1F3FA8.toInt()
    const val RED = 0xFFC4161C.toInt()
    const val PURPLE = 0xFF5B2A86.toInt()
    const val GREEN = 0xFF1E6B3A.toInt()
    const val BLACK = 0xFF1A1A1A.toInt()
    val COLORS = listOf(BLUE, RED, PURPLE, GREEN, BLACK)

    /** Paint for stamp ink: the edges bleed a little into the paper. */
    fun paint(color: Int, scale: Float = 1f) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        this.color = color
        maskFilter = BlurMaskFilter(1.3f * scale, BlurMaskFilter.Blur.NORMAL)
    }

    /**
     * Turns flat drawing into pressed ink: the alpha follows a soft random pressure field (one side of the
     * stamp a bit lighter, blotches of more and less ink) and tiny specks where the ink did not take.
     * [strength] 0 = clean, 1 = heavily worn.
     */
    fun press(bmp: Bitmap, seed: Long, strength: Float = 0.5f) {
        val w = bmp.width; val h = bmp.height
        val rnd = java.util.Random(seed)
        // coarse pressure grid, smoothly interpolated
        val gx = 14; val gy = 12
        val grid = Array(gy + 1) { FloatArray(gx + 1) { 1f - strength * 0.45f * rnd.nextFloat() } }
        val tilt = rnd.nextFloat() * 2 * PI
        val tx = cos(tilt).toFloat(); val ty = sin(tilt).toFloat()
        val px = IntArray(w * h); bmp.getPixels(px, 0, w, 0, 0, w, h)
        for (y in 0 until h) {
            val fy = y.toFloat() / h * gy; val iy = fy.toInt().coerceAtMost(gy - 1); val ry = fy - iy
            for (x in 0 until w) {
                val i = y * w + x
                val a = px[i] ushr 24
                if (a == 0) continue
                val fx = x.toFloat() / w * gx; val ix = fx.toInt().coerceAtMost(gx - 1); val rx = fx - ix
                val g = (grid[iy][ix] * (1 - rx) + grid[iy][ix + 1] * rx) * (1 - ry) + (grid[iy + 1][ix] * (1 - rx) + grid[iy + 1][ix + 1] * rx) * ry
                // pressure falls off towards one edge
                val side = 1f - strength * 0.18f * (0.5f + 0.5f * ((x.toFloat() / w - 0.5f) * tx + (y.toFloat() / h - 0.5f) * ty) * 2f).coerceIn(0f, 1f)
                val na = (a * g * side * 0.94f).toInt().coerceIn(0, 255)
                px[i] = (na shl 24) or (px[i] and 0xFFFFFF)
            }
        }
        bmp.setPixels(px, 0, w, 0, 0, w, h)
        // specks and small gaps
        val c = Canvas(bmp)
        val erase = Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_OUT) }
        val n = (w * h / 900f * strength).toInt()
        repeat(n) {
            erase.alpha = 60 + rnd.nextInt(170)
            c.drawCircle(rnd.nextFloat() * w, rnd.nextFloat() * h, 0.8f + rnd.nextFloat() * 2.6f * (w / 1000f), erase)
        }
        // a few short dry streaks
        erase.strokeCap = Paint.Cap.ROUND; erase.style = Paint.Style.STROKE
        repeat((6 * strength).roundToInt()) {
            erase.alpha = 70 + rnd.nextInt(80); erase.strokeWidth = 2f + rnd.nextFloat() * 5f
            val x0 = rnd.nextFloat() * w; val y0 = rnd.nextFloat() * h; val ang = rnd.nextFloat() * 2 * PI.toFloat(); val len = w * (0.04f + rnd.nextFloat() * 0.1f)
            c.drawLine(x0, y0, x0 + cos(ang) * len, y0 + sin(ang) * len, erase)
        }
    }
}

/** Arabic fonts offered for stamps (all under the SIL Open Font Licence, see assets/licenses). */
object StampFonts {
    data class F(val key: String, val ar: String, val en: String, val res: Int)
    const val DEFAULT = "plex"
    val ALL = listOf(
        F("plex", "بلكس", "Plex", R.font.plex_bold),
        F("amiri", "أميري", "Amiri", R.font.amiri),
        F("ruqaa", "رقعة", "Ruqaa", R.font.ruqaa),
        F("tajawal", "تجوال", "Tajawal", R.font.tajawal),
        F("almarai", "المراعي", "Almarai", R.font.almarai),
        F("scheherazade", "شهرزاد", "Scheherazade", R.font.scheherazade),
        F("lateef", "لطيف", "Lateef", R.font.lateef),
        F("harmattan", "هرمتان", "Harmattan", R.font.harmattan),
        F("mirza", "ميرزا", "Mirza", R.font.mirza),
        F("lalezar", "لاله‌زار", "Lalezar", R.font.lalezar),
        F("rakkas", "رقّاص", "Rakkas", R.font.rakkas),
        F("katibeh", "كاتبة", "Katibeh", R.font.katibeh),
        F("jomhuria", "جمهورية", "Jomhuria", R.font.jomhuria),
    )
    fun of(key: String) = ALL.firstOrNull { it.key == key } ?: ALL[0]
    fun typeface(context: Context, key: String): Typeface =
        runCatching { ResourcesCompat.getFont(context, of(key).res) }.getOrNull() ?: Typeface.DEFAULT_BOLD

    /** The font last chosen for the ready-made stamps. */
    fun last(context: Context): String = context.getSharedPreferences("mishha", Context.MODE_PRIVATE).getString("stampFont", DEFAULT) ?: DEFAULT
    fun remember(context: Context, key: String) { context.getSharedPreferences("mishha", Context.MODE_PRIVATE).edit().putString("stampFont", key).apply() }
}

/** The "incoming mail" stamp: department name, the date it was stamped (red) and the incoming number. */
data class InboxStamp(
    val id: String,
    val name: String,
    val color: Int = Ink.BLUE,
    val dateColor: Int = Ink.RED,
    val arabicDigits: Boolean = true,
    val label: String = "وارد",
    val lastNumber: String = "",
    val font: String = StampFonts.DEFAULT
) {
    fun toJson(): String = JSONObject().apply {
        put("name", name); put("color", color); put("dateColor", dateColor); put("arabicDigits", arabicDigits); put("label", label); put("lastNumber", lastNumber); put("font", font)
    }.toString()

    /** The number to suggest next time: one more than the last one used, when it was a number. */
    fun nextNumber(): String {
        val latin = lastNumber.map { if (it in '٠'..'٩') '0' + (it - '٠') else it }.joinToString("")
        val m = Regex("(\\d+)(?!.*\\d)").find(latin) ?: return ""
        val n = (m.value.toLongOrNull() ?: return "") + 1
        return latin.replaceRange(m.range, n.toString().padStart(m.value.length, '0'))
    }

    companion object {
        fun fromJson(id: String, s: String): InboxStamp? = runCatching {
            val o = JSONObject(s)
            InboxStamp(id, o.getString("name"), o.optInt("color", Ink.BLUE), o.optInt("dateColor", Ink.RED),
                o.optBoolean("arabicDigits", true), o.optString("label", "وارد"), o.optString("lastNumber", ""), o.optString("font", StampFonts.DEFAULT))
        }.getOrNull()
    }
}

object Stamps {
    private fun dir() = Storage.sigDir.apply { mkdirs() }

    // -------- saved incoming-mail stamps (templates: the date and number are filled in when stamping)

    fun inboxList(): List<InboxStamp> = (dir().listFiles()?.filter { it.name.startsWith("inbox_") && it.name.endsWith(".json") } ?: emptyList())
        .sortedByDescending { it.lastModified() }
        .mapNotNull { f -> InboxStamp.fromJson(f.nameWithoutExtension, f.readText()) }

    fun saveInbox(t: InboxStamp): InboxStamp {
        val id = t.id.ifBlank { "inbox_" + System.currentTimeMillis() }
        val s = t.copy(id = id)
        File(dir(), "$id.json").writeText(s.toJson())
        previewFile(s).delete()
        return s
    }

    fun deleteInbox(t: InboxStamp) { File(dir(), "${t.id}.json").delete(); previewFile(t).delete() }

    private fun previewFile(t: InboxStamp) = File(dir(), ".preview_${t.id}_${t.toJson().hashCode()}.png")

    /** A picture of the template for lists (today's date, no number). */
    fun inboxPreview(context: Context, t: InboxStamp): File {
        val f = previewFile(t)
        if (!f.exists()) renderInbox(context, t, LocalDate.now(), "", f, seed = 7)
        return f
    }

    /** The stamp as pressed on [date] with incoming number [number]; a new file each time. */
    fun pressInbox(context: Context, t: InboxStamp, date: LocalDate, number: String): File {
        val out = File(File(dir(), "placed").apply { mkdirs() }, "inbox_${System.currentTimeMillis()}.png")
        renderInbox(context, t, date, number, out, seed = System.nanoTime())
        if (number.isNotBlank()) saveInbox(t.copy(lastNumber = number))
        return out
    }

    fun renderInbox(context: Context, t: InboxStamp, date: LocalDate, number: String, out: File, seed: Long) {
        val tf = StampFonts.typeface(context, t.font)
        val W = 1000; val H = 820
        val bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        fun digits(s: String) = if (t.arabicDigits) toArabicDigits(s) else s

        // one plain frame; inside, the three lines simply sit one under the other
        val line = Ink.paint(t.color).apply { style = Paint.Style.STROKE; strokeWidth = 16f }
        c.drawRoundRect(RectF(14f, 14f, W - 14f, H - 14f), 20f, 20f, line)
        val inL = 70f; val inR = W - 70f

        // 1. department name (up to two lines)
        val nameP = Ink.paint(t.color).apply { typeface = tf }
        fitName(c, t.name.ifBlank { "اسم الدائرة" }, nameP, RectF(inL, 60f, inR, 320f))

        // 2. the day of stamping, in red: 13 / 12 / 2026
        val d = digits("%02d / %02d / %d".format(date.dayOfMonth, date.monthValue, date.year))
        fitLine(c, d, Ink.paint(t.dateColor).apply { typeface = tf }, W / 2f, 470f, inR - inL, 120f)

        // 3. incoming number (a dotted space to write by hand when not given)
        val numP = Ink.paint(t.color).apply { typeface = tf }
        val lbl = "رقم ال${t.label}:"
        val rowY = 660f
        if (number.isBlank()) {
            val w = fitLine(c, "$lbl                ", numP, W / 2f, rowY, inR - inL, 96f)
            val dots = Ink.paint(t.color).apply { style = Paint.Style.STROKE; strokeWidth = 6f; pathEffect = DashPathEffect(floatArrayOf(4f, 15f), 0f); strokeCap = Paint.Cap.ROUND }
            c.drawLine(W / 2f - w / 2f, rowY + 46f, W / 2f - w / 2f + w * 0.52f, rowY + 46f, dots)
        } else fitLine(c, "$lbl ${digits(number)}", numP, W / 2f, rowY, inR - inL, 108f)

        Ink.press(bmp, seed, 0.55f)
        Imaging.savePng(bmp, out); bmp.recycle()
    }

    /**
     * One line of text centred on ([cx], [cy]); its letters (not the font's line box) are made as tall
     * as [maxH] or as wide as [maxW], whichever comes first, so every font looks the same size.
     * Returns the drawn width.
     */
    private fun fitLine(c: Canvas, text: String, p: TextPaint, cx: Float, cy: Float, maxW: Float, maxH: Float): Float {
        p.textAlign = Paint.Align.LEFT
        p.textSize = 100f
        val b = Rect(); p.getTextBounds(text, 0, text.length, b)
        val w0 = p.measureText(text).coerceAtLeast(1f)
        val h0 = b.height().coerceAtLeast(1).toFloat()
        val k = min(maxW / w0, maxH / h0)
        p.textSize = 100f * k
        p.getTextBounds(text, 0, text.length, b)
        val w = p.measureText(text)
        c.drawText(text, cx - w / 2f, cy - b.exactCenterY(), p)
        return w
    }

    /**
     * The name on one line, or on two balanced lines when one would be too small. Sized by the letters
     * themselves, so tall-spaced fonts are not shrunk.
     */
    private fun fitName(c: Canvas, text: String, p: TextPaint, r: RectF) {
        p.textAlign = Paint.Align.LEFT; p.textSize = 100f
        val b = Rect()
        fun scale(lines: List<String>, maxH: Float) = lines.minOf { l ->
            p.getTextBounds(l, 0, l.length, b)
            min(r.width() / p.measureText(l).coerceAtLeast(1f), maxH / b.height().coerceAtLeast(1))
        }
        val words = text.trim().split(Regex("\\s+"))
        val one = listOf(text.trim())
        var best = one; var bestK = scale(one, r.height() * 0.58f)
        if (words.size > 1 && bestK * 100f < 100f) {
            val splits = (1 until words.size).map { i -> listOf(words.take(i).joinToString(" "), words.drop(i).joinToString(" ")) }
            // the most even split reads naturally
            val two = splits.minBy { abs(p.measureText(it[0]) - p.measureText(it[1])) }
            val k = scale(two, r.height() * 0.46f)
            if (k > bestK) { best = two; bestK = k }
        }
        p.textSize = 100f * bestK
        val slot = r.height() / best.size
        for ((i, l) in best.withIndex()) {
            p.getTextBounds(l, 0, l.length, b)
            val w = p.measureText(l)
            c.drawText(l, r.centerX() - w / 2f, r.top + slot * (i + 0.5f) - b.exactCenterY(), p)
        }
    }

    /** Text centred in [r] on up to [maxLines] lines, shrunk until it fits. */
    private fun fitCentered(c: Canvas, text: String, p: TextPaint, r: RectF, maxLines: Int, startSize: Float) {
        p.textAlign = Paint.Align.LEFT
        var size = startSize
        var layout: StaticLayout
        while (true) {
            p.textSize = size
            layout = StaticLayout.Builder.obtain(text, 0, text.length, p, r.width().toInt())
                .setAlignment(Layout.Alignment.ALIGN_CENTER).setLineSpacing(0f, 0.92f).setIncludePad(false).build()
            if ((layout.lineCount <= maxLines && layout.height <= r.height()) || size < 26f) break
            size -= 4f
        }
        c.save(); c.translate(r.left, r.top + (r.height() - layout.height) / 2); layout.draw(c); c.restore()
    }

    // -------- ready-made stamps

    private fun placed(prefix: String) = File(File(dir(), "placed").apply { mkdirs() }, "${prefix}_${System.currentTimeMillis()}.png")

    /** Small rectangular stamp with one word, e.g. «أرشفت». */
    fun pressWord(context: Context, word: String, color: Int, font: String = StampFonts.DEFAULT, out: File = placed("word"), seed: Long = System.nanoTime()): File {
        val W = 760; val H = 300
        val bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val line = Ink.paint(color).apply { style = Paint.Style.STROKE; strokeWidth = 14f }
        c.drawRoundRect(RectF(12f, 12f, W - 12f, H - 12f), 16f, 16f, line)
        fitLine(c, word, Ink.paint(color).apply { typeface = StampFonts.typeface(context, font) }, W / 2f, H / 2f, W - 150f, 150f)
        Ink.press(bmp, seed, 0.5f)
        Imaging.savePng(bmp, out); bmp.recycle()
        return out
    }

    /** Round stamp with only the letter's number in it. */
    fun pressNumber(context: Context, number: String, color: Int, arabicDigits: Boolean, font: String = StampFonts.DEFAULT,
                    out: File = placed("number"), seed: Long = System.nanoTime()): File {
        val W = 800; val cx = W / 2f
        val bmp = Bitmap.createBitmap(W, W, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val line = Ink.paint(color).apply { style = Paint.Style.STROKE; strokeWidth = 16f }
        c.drawCircle(cx, cx, 384f, line)
        val n = if (arabicDigits) toArabicDigits(number) else number
        if (n.isBlank()) {
            val dots = Ink.paint(color).apply { style = Paint.Style.STROKE; strokeWidth = 6f; pathEffect = DashPathEffect(floatArrayOf(4f, 16f), 0f); strokeCap = Paint.Cap.ROUND }
            c.drawLine(cx - 200f, cx + 60f, cx + 200f, cx + 60f, dots)
        } else fitLine(c, n, Ink.paint(color).apply { typeface = StampFonts.typeface(context, font) }, cx, cx, 540f, 260f)
        Ink.press(bmp, seed, 0.5f)
        Imaging.savePng(bmp, out); bmp.recycle()
        return out
    }

    // -------- classic stamps (fixed text, saved as a picture)

    /**
     * Round: the name runs around the ring, a second line and the date in the middle.
     * Rectangle: double frame with the lines centred.
     */
    fun makeClassic(context: Context, lines: List<String>, round: Boolean, color: Int, withDate: Boolean, arabicDigits: Boolean, out: File,
                    seed: Long = lines.hashCode().toLong(), font: String = StampFonts.DEFAULT) {
        val tf = StampFonts.typeface(context, font)
        val W = 1000; val H = if (round) 1000 else 600
        val bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val stroke = Ink.paint(color).apply { style = Paint.Style.STROKE }
        val text = Ink.paint(color).apply { typeface = tf; textAlign = Paint.Align.CENTER }
        val date = if (withDate) LocalDate.now().let { "%02d/%02d/%d".format(it.dayOfMonth, it.monthValue, it.year) }.let { if (arabicDigits) toArabicDigits(it) else it } else null
        val first = lines.getOrNull(0).orEmpty(); val second = lines.drop(1).filter { it.isNotBlank() }
        if (round) {
            val cx = W / 2f; val cy = H / 2f
            stroke.strokeWidth = 18f; c.drawCircle(cx, cy, 480f, stroke)
            stroke.strokeWidth = 6f; c.drawCircle(cx, cy, 448f, stroke)
            stroke.strokeWidth = 6f; c.drawCircle(cx, cy, 300f, stroke)
            // the name around the ring, centred on the top
            text.textSize = 92f
            val ringR = 340f
            val path = Path().apply { addCircle(cx, cy, ringR, Path.Direction.CW) }
            val circ = (2 * PI * ringR).toFloat()
            while (text.measureText(first) > circ * 0.72f && text.textSize > 30) text.textSize -= 3
            text.textAlign = Paint.Align.LEFT
            val tw = text.measureText(first)
            // path starts at 3 o'clock going clockwise; the top centre is at 3/4 of the way round
            c.drawTextOnPath(first, path, circ * 0.75f - tw / 2, text.textSize * 0.34f, text)
            // stars on both sides at the bottom
            text.textAlign = Paint.Align.CENTER; text.textSize = 70f
            c.drawText("★", cx - 230f, cy + 268f, text); c.drawText("★", cx + 230f, cy + 268f, text)
            val mid = second + listOfNotNull(date)
            var y = cy - (mid.size - 1) * 60f
            for (l in mid) {
                text.textSize = 96f
                while (text.measureText(l) > 500f && text.textSize > 26) text.textSize -= 3
                c.drawText(l, cx, y + text.textSize / 3, text); y += 120f
            }
            if (mid.isEmpty()) { text.textSize = 140f; c.drawText("✓", cx, cy + 48f, text) }
        } else {
            stroke.strokeWidth = 16f; c.drawRoundRect(RectF(14f, 14f, W - 14f, H - 14f), 22f, 22f, stroke)
            val all = listOf(first).filter { it.isNotBlank() } + second + listOfNotNull(date)
            val lineH = 440f / all.size.coerceAtLeast(1)
            var y = H / 2f - lineH * (all.size - 1) / 2f
            for ((i, l) in all.withIndex()) {
                text.textSize = (if (i == 0) 130f else 90f).coerceAtMost(lineH * 0.82f)
                if (l == date) text.color = Ink.RED.takeIf { color == Ink.BLUE } ?: color else text.color = color
                while (text.measureText(l) > W * 0.84f && text.textSize > 24) text.textSize -= 4
                c.drawText(l, W / 2f, y + text.textSize / 3f, text)
                y += lineH
            }
        }
        Ink.press(bmp, seed, 0.5f)
        Imaging.savePng(bmp, out); bmp.recycle()
    }

    // -------- signatures

    /**
     * Strokes (view pixels) to a transparent PNG cropped to the ink. The line is smoothed through the
     * mid-points and gets thinner where the pen moved fast, like a real pen.
     */
    fun saveSignature(strokes: List<List<androidx.compose.ui.geometry.Offset>>, color: Int, width: Float, out: File): Boolean {
        val pts = strokes.flatten(); if (pts.isEmpty()) return false
        val pad = width * 2
        val minX = pts.minOf { it.x } - pad; val minY = pts.minOf { it.y } - pad
        val maxX = pts.maxOf { it.x } + pad; val maxY = pts.maxOf { it.y } + pad
        val scale = 2.5f
        val bmp = Bitmap.createBitmap(((maxX - minX) * scale).toInt().coerceAtLeast(4), ((maxY - minY) * scale).toInt().coerceAtLeast(4), Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
        for (s in strokes) {
            val q = s.map { androidx.compose.ui.geometry.Offset((it.x - minX) * scale, (it.y - minY) * scale) }
            for (seg in penSegments(q, width * scale)) { p.strokeWidth = seg.width; c.drawPath(seg.path, p) }
        }
        Imaging.savePng(bmp, out); bmp.recycle(); return true
    }

    class Seg(val path: Path, val width: Float)

    /** Smooth pieces of one stroke, each with the pen width for its speed. */
    fun penSegments(q: List<androidx.compose.ui.geometry.Offset>, base: Float): List<Seg> {
        if (q.isEmpty()) return emptyList()
        if (q.size == 1) return listOf(Seg(Path().apply { moveTo(q[0].x, q[0].y); lineTo(q[0].x + 0.1f, q[0].y) }, base))
        val out = ArrayList<Seg>()
        var w = base
        var start = q[0]
        for (i in 1 until q.size) {
            val prev = q[i - 1]; val cur = q[i]
            val mid = androidx.compose.ui.geometry.Offset((prev.x + cur.x) / 2, (prev.y + cur.y) / 2)
            val speed = hypot(cur.x - prev.x, cur.y - prev.y) / base
            val target = base * (1.25f - 0.09f * speed).coerceIn(0.45f, 1.25f)
            w += (target - w) * 0.35f
            val path = Path().apply {
                moveTo(start.x, start.y)
                if (i == q.size - 1) quadTo(prev.x, prev.y, cur.x, cur.y) else quadTo(prev.x, prev.y, mid.x, mid.y)
            }
            out += Seg(path, w)
            start = mid
        }
        return out
    }
}
