package com.mishha.scan.image

import org.opencv.core.*
import org.opencv.imgproc.Imgproc
import kotlin.math.*

/** Page filters and geometry on OpenCV matrices (3-channel RGB in, 3-channel RGB out). */
object Filters {
    val ALL = listOf("enhanced", "original", "noshadow", "gray", "bw")

    /** Manual adjustments, -100..100 (sharpness 0..100), stored after the filter name: "enhanced;b=10;c=20;s=0;k=30". */
    data class Adjust(val brightness: Int = 0, val contrast: Int = 0, val saturation: Int = 0, val sharpness: Int = 0) {
        val isNeutral get() = brightness == 0 && contrast == 0 && saturation == 0 && sharpness == 0
    }

    fun base(filter: String): String = filter.substringBefore(';').ifBlank { "enhanced" }

    fun adjustOf(filter: String): Adjust {
        val m = filter.split(';').drop(1).mapNotNull { p -> p.split('=').takeIf { it.size == 2 }?.let { it[0] to (it[1].toIntOrNull() ?: 0) } }.toMap()
        return Adjust(m["b"] ?: 0, m["c"] ?: 0, m["s"] ?: 0, m["k"] ?: 0)
    }

    fun encode(base: String, a: Adjust): String =
        if (a.isNeutral) base else "$base;b=${a.brightness};c=${a.contrast};s=${a.saturation};k=${a.sharpness}"

    /** Perspective correction: the quad (normalised) becomes an upright rectangle. */
    fun warp(src: Mat, quad: Quad): Mat {
        val p = quad.scaled(src.cols().toDouble(), src.rows().toDouble())
        val wTop = hypot(p[1].x - p[0].x, p[1].y - p[0].y)
        val wBot = hypot(p[2].x - p[3].x, p[2].y - p[3].y)
        val hL = hypot(p[3].x - p[0].x, p[3].y - p[0].y)
        val hR = hypot(p[2].x - p[1].x, p[2].y - p[1].y)
        val w = max(wTop, wBot).roundToInt().coerceAtLeast(10)
        val h = max(hL, hR).roundToInt().coerceAtLeast(10)
        if (quad == Quad.FULL) return src.clone()
        val from = MatOfPoint2f(*p.toTypedArray())
        val to = MatOfPoint2f(Point(0.0, 0.0), Point(w - 1.0, 0.0), Point(w - 1.0, h - 1.0), Point(0.0, h - 1.0))
        val m = Imgproc.getPerspectiveTransform(from, to)
        val out = Mat()
        Imgproc.warpPerspective(src, out, m, Size(w.toDouble(), h.toDouble()), Imgproc.INTER_CUBIC, Core.BORDER_REPLICATE)
        m.release(); from.release(); to.release()
        return out
    }

    fun rotate(src: Mat, degrees: Int): Mat {
        val out = Mat()
        when (((degrees % 360) + 360) % 360) {
            90 -> Core.rotate(src, out, Core.ROTATE_90_CLOCKWISE)
            180 -> Core.rotate(src, out, Core.ROTATE_180)
            270 -> Core.rotate(src, out, Core.ROTATE_90_COUNTERCLOCKWISE)
            else -> src.copyTo(out)
        }
        return out
    }

    fun apply(src: Mat, filter: String): Mat {
        val clean = descreen(src)
        val out = when (base(filter)) {
            "enhanced" -> magic(clean)
            "noshadow" -> noShadow(clean)
            "gray" -> gray(clean)
            "bw" -> blackWhite(clean)
            else -> clean.clone()
        }
        if (clean !== src) clean.release()
        val a = adjustOf(filter)
        if (!a.isNeutral) adjust(out, a, base(filter) == "bw")
        return out
    }

    private fun longSide(m: Mat) = max(m.cols(), m.rows()).toDouble()

    // ------------------------------------------------------------ moire (photos of screens)

    /**
     * Photos of a monitor or phone screen carry a fine pixel-grid pattern (moire) and colour fringes.
     * Measured as fine texture in the flat, light parts of the page; when present it is smoothed away
     * before anything else (the later sharpening brings the text edges back).
     */
    fun moireLevel(src: Mat): Double {
        val g = Mat(); Imgproc.cvtColor(src, g, Imgproc.COLOR_RGB2GRAY)
        val s = 1000.0 / longSide(g)
        if (s < 1) Imgproc.resize(g, g, Size(), s, s, Imgproc.INTER_AREA)
        val blur = Mat(); Imgproc.GaussianBlur(g, blur, Size(0.0, 0.0), 2.0)
        val hp = Mat(); Core.absdiff(g, blur, hp)
        // flat light areas: no ink nearby
        val bg = Mat(); Imgproc.erode(g, bg, Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(9.0, 9.0)))
        val mask = Mat(); Imgproc.threshold(bg, mask, Core.mean(g).`val`[0] * 0.85, 255.0, Imgproc.THRESH_BINARY)
        mask.convertTo(mask, CvType.CV_8U)
        val level = if (Core.countNonZero(mask) < mask.total() * 0.05) 0.0 else Core.mean(hp, mask).`val`[0]
        listOf(g, blur, hp, bg, mask).forEach { it.release() }
        return level
    }

    private fun descreen(src: Mat): Mat {
        val level = moireLevel(src)
        if (level < 2.2) return src
        val out = Mat()
        // remove the pixel grid: a small median kills the dots, a gentle blur the beat pattern
        Imgproc.medianBlur(src, out, 3)
        val sigma = max(1.0, longSide(src) / 1400.0) * (if (level > 5) 1.6 else 1.1)
        Imgproc.GaussianBlur(out, out, Size(0.0, 0.0), sigma)
        return out
    }

    // ------------------------------------------------------------ illumination

    /**
     * Illumination of one channel: the page without its ink. A max-filter removes dark strokes, a median
     * smooths what is left. Computed on a reduced copy for speed and scaled back.
     */
    private fun background(ch: Mat): Mat {
        val f = 0.25
        val small = Mat()
        Imgproc.resize(ch, small, Size(max(8.0, ch.cols() * f), max(8.0, ch.rows() * f)), 0.0, 0.0, Imgproc.INTER_AREA)
        val k = max(3, (max(small.cols(), small.rows()) / 50)) or 1
        Imgproc.dilate(small, small, Imgproc.getStructuringElement(Imgproc.MORPH_ELLIPSE, Size(k.toDouble(), k.toDouble())))
        val mk = max(5, (max(small.cols(), small.rows()) / 25)) or 1
        Imgproc.medianBlur(small, small, mk.coerceAtMost(255))
        Imgproc.GaussianBlur(small, small, Size(0.0, 0.0), k / 2.0)
        val bg = Mat()
        Imgproc.resize(small, bg, ch.size(), 0.0, 0.0, Imgproc.INTER_LINEAR)
        small.release()
        return bg
    }

    /** Each channel divided by its own illumination: no shadows or folds, and white paper is neutral white. */
    private fun normalised(src: Mat): Mat {
        val chans = ArrayList<Mat>(); Core.split(src, chans)
        val out = ArrayList<Mat>()
        for (c in chans) {
            val bg = background(c)
            val n = Mat(); Core.divide(c, bg, n, 255.0)
            bg.release(); out += n
        }
        val merged = Mat(); Core.merge(out, merged)
        (chans + out).forEach { it.release() }
        return merged
    }

    /** Shadows and wrinkles removed, colours and tone otherwise kept. */
    fun noShadow(src: Mat): Mat {
        val n = normalised(src)
        // keep a hint of the paper tone so it does not look like a different document
        Core.addWeighted(n, 0.92, src, 0.08, 0.0, n)
        return n
    }

    /**
     * The default "magic" look: white paper, deep black text, vivid colours, crisp edges.
     */
    fun magic(src: Mat): Mat {
        val n = normalised(src)
        // tone: paper above ~92% becomes pure white, ink is pulled down to black
        val black = percentileGray(n, 0.004).coerceAtMost(150.0)
        val white = 236.0
        val lut = Mat(1, 256, CvType.CV_8U)
        val table = ByteArray(256) { i ->
            val t = ((i - black) / (white - black)).coerceIn(0.0, 1.0)
            // darker mid-tones: text gets weight, paper stays white
            (255.0 * Math.pow(t, 1.35)).roundToInt().coerceIn(0, 255).toByte()
        }
        lut.put(0, 0, table)
        Core.LUT(n, lut, n); lut.release()
        saturate(n, 1.45)
        sharpen(n, 0.7, max(1.0, longSide(n) / 1600.0))
        return n
    }

    fun gray(src: Mat): Mat {
        val g = Mat()
        Imgproc.cvtColor(src, g, Imgproc.COLOR_RGB2GRAY)
        val bg = background(g)
        Core.divide(g, bg, g, 255.0); bg.release()
        stretch(g, 0.005, 0.92)
        val out = Mat(); Imgproc.cvtColor(g, out, Imgproc.COLOR_GRAY2RGB); g.release()
        sharpen(out, 0.5, max(1.0, longSide(out) / 1600.0))
        return out
    }

    fun blackWhite(src: Mat): Mat {
        val g = Mat()
        Imgproc.cvtColor(src, g, Imgproc.COLOR_RGB2GRAY)
        val bg = background(g)
        Core.divide(g, bg, g, 255.0); bg.release()
        val block = (max(15, max(g.cols(), g.rows()) / 45)) or 1
        val bw = Mat()
        Imgproc.adaptiveThreshold(g, bw, 255.0, Imgproc.ADAPTIVE_THRESH_GAUSSIAN_C, Imgproc.THRESH_BINARY, block, 14.0)
        // keep the paper white where the page was already clean (adaptive threshold speckles in flat areas)
        val clean = Mat()
        Imgproc.threshold(g, clean, 225.0, 255.0, Imgproc.THRESH_BINARY)
        Core.bitwise_or(bw, clean, bw)
        Imgproc.medianBlur(bw, bw, 3)
        val out = Mat(); Imgproc.cvtColor(bw, out, Imgproc.COLOR_GRAY2RGB)
        listOf(g, bw, clean).forEach { it.release() }
        return out
    }

    // ------------------------------------------------------------ manual adjustments

    fun adjust(m: Mat, a: Adjust, binary: Boolean = false) {
        if (a.contrast != 0 || a.brightness != 0) {
            val c = if (a.contrast >= 0) 1.0 + a.contrast / 60.0 else 1.0 + a.contrast / 130.0
            // contrast pivots on mid-grey; brightness shifts the whole range
            m.convertTo(m, -1, c, 128 * (1 - c) + a.brightness * 1.1)
        }
        if (a.saturation != 0 && !binary) saturate(m, (1.0 + a.saturation / 100.0).coerceAtLeast(0.0))
        if (a.sharpness > 0 && !binary) sharpen(m, a.sharpness / 45.0, max(1.0, longSide(m) / 1500.0))
    }

    private fun saturate(m: Mat, factor: Double) {
        if (m.channels() < 3 || factor == 1.0) return
        val hsv = Mat()
        Imgproc.cvtColor(m, hsv, Imgproc.COLOR_RGB2HSV)
        val parts = ArrayList<Mat>(); Core.split(hsv, parts)
        Core.multiply(parts[1], Scalar(factor), parts[1])
        Core.merge(parts, hsv); parts.forEach { it.release() }
        Imgproc.cvtColor(hsv, m, Imgproc.COLOR_HSV2RGB); hsv.release()
    }

    private fun sharpen(m: Mat, amount: Double, sigma: Double) {
        if (amount <= 0) return
        val blur = Mat()
        Imgproc.GaussianBlur(m, blur, Size(0.0, 0.0), sigma)
        Core.addWeighted(m, 1 + amount, blur, -amount, 0.0, m)
        blur.release()
    }

    private fun percentileGray(m: Mat, p: Double): Double {
        val g = Mat()
        if (m.channels() == 3) Imgproc.cvtColor(m, g, Imgproc.COLOR_RGB2GRAY) else m.copyTo(g)
        val data = ByteArray(g.total().toInt()); g.get(0, 0, data); g.release()
        val hist = IntArray(256); for (b in data) hist[b.toInt() and 0xFF]++
        var acc = 0L
        for (i in 0..255) { acc += hist[i]; if (acc >= data.size * p) return i.toDouble() }
        return 0.0
    }

    /** Linear contrast stretch between two percentiles (per image, all channels together). */
    private fun stretch(m: Mat, lowP: Double, highP: Double) {
        val g = Mat()
        if (m.channels() == 3) Imgproc.cvtColor(m, g, Imgproc.COLOR_RGB2GRAY) else m.copyTo(g)
        val data = ByteArray((g.total()).toInt()); g.get(0, 0, data); g.release()
        val hist = IntArray(256); for (b in data) hist[b.toInt() and 0xFF]++
        val n = data.size
        var acc = 0; var lo = 0; var hi = 255
        for (i in 0..255) { acc += hist[i]; if (acc >= n * lowP) { lo = i; break } }
        acc = 0
        for (i in 255 downTo 0) { acc += hist[i]; if (acc >= n * (1 - highP)) { hi = i; break } }
        if (hi - lo < 20) return
        val alpha = 255.0 / (hi - lo)
        m.convertTo(m, -1, alpha, -lo * alpha)
    }

    // ------------------------------------------------------------ straightening without a page outline

    /**
     * Angle of the text lines in degrees (positive: lines fall to the right), or null when the image has no
     * clear lines of text. Projection profile: the rotation that makes the rows of ink sharpest.
     */
    fun textAngle(src: Mat): Double? {
        val g = Mat()
        if (src.channels() == 3) Imgproc.cvtColor(src, g, Imgproc.COLOR_RGB2GRAY) else src.copyTo(g)
        val s = 1000.0 / longSide(g)
        if (s < 1) Imgproc.resize(g, g, Size(), s, s, Imgproc.INTER_AREA)
        val bin = Mat()
        Imgproc.adaptiveThreshold(g, bin, 255.0, Imgproc.ADAPTIVE_THRESH_MEAN_C, Imgproc.THRESH_BINARY_INV, 25, 15.0)
        val w = bin.cols(); val h = bin.rows()
        val data = ByteArray(w * h); bin.get(0, 0, data)
        g.release(); bin.release()
        val xs = ArrayList<Int>(); val ys = ArrayList<Int>()
        // ignore the outer 4% (table edges, shadows)
        val mx = w / 25; val my = h / 25
        var step = 1
        val total = data.count { it.toInt() != 0 }
        if (total < w * h * 0.005) return null
        if (total > 120_000) step = (total / 120_000) + 1
        var c = 0
        for (y in my until h - my) for (x in mx until w - mx) if (data[y * w + x].toInt() != 0) { if (c++ % step == 0) { xs += x; ys += y } }
        if (xs.size < 500) return null
        val cx = w / 2.0; val cy = h / 2.0
        val bins = (h * 1.5).toInt() + 2
        fun sharpness(deg: Double): Double {
            val t = Math.toRadians(deg); val sn = sin(t); val cs = cos(t)
            val hist = IntArray(bins)
            for (i in xs.indices) {
                val y2 = -(xs[i] - cx) * sn + (ys[i] - cy) * cs + bins / 2
                val b = y2.toInt(); if (b in 0 until bins) hist[b]++
            }
            var sum = 0.0; for (v in hist) sum += v.toDouble() * v
            return sum
        }
        var best = 0.0; var bestS = -1.0
        var a = -20.0
        while (a <= 20.0) { val sc = sharpness(a); if (sc > bestS) { bestS = sc; best = a }; a += 1.0 }
        var fine = best; var fineS = bestS
        a = best - 1.0
        while (a <= best + 1.0) { val sc = sharpness(a); if (sc > fineS) { fineS = sc; fine = a }; a += 0.1 }
        val flat = sharpness(0.0)
        // must be a clear improvement over "as is", and a visible tilt
        if (abs(fine) < 0.4 || fineS < flat * 1.08) return null
        return fine
    }

    /** Rotates by [degrees] (counter-clockwise on screen), growing the canvas; new corners are filled with the edge colour. */
    fun rotateFree(src: Mat, degrees: Double): Mat {
        val w = src.cols().toDouble(); val h = src.rows().toDouble()
        val t = Math.toRadians(abs(degrees))
        val nw = w * cos(t) + h * sin(t); val nh = w * sin(t) + h * cos(t)
        val m = Imgproc.getRotationMatrix2D(Point(w / 2, h / 2), degrees, 1.0)
        m.put(0, 2, m.get(0, 2)[0] + (nw - w) / 2); m.put(1, 2, m.get(1, 2)[0] + (nh - h) / 2)
        val out = Mat()
        Imgproc.warpAffine(src, out, m, Size(nw, nh), Imgproc.INTER_CUBIC, Core.BORDER_REPLICATE)
        m.release()
        return out
    }

    /**
     * ID card mode: both sides at true size (85.6 x 54 mm) on one A4 page at 300 dpi.
     */
    fun idCardPage(front: Mat, back: Mat?): Mat {
        val dpi = 300.0
        val mm = dpi / 25.4
        val pageW = (210 * mm).roundToInt(); val pageH = (297 * mm).roundToInt()
        val page = Mat(pageH, pageW, CvType.CV_8UC3, Scalar(255.0, 255.0, 255.0))
        val cardW = (85.6 * mm).roundToInt(); val cardH = (54 * mm).roundToInt()
        fun place(card: Mat, top: Int) {
            val c = if (card.cols() < card.rows()) rotate(card, 90) else card
            val r = Mat(); Imgproc.resize(c, r, Size(cardW.toDouble(), cardH.toDouble()), 0.0, 0.0, Imgproc.INTER_AREA)
            val x = (pageW - cardW) / 2
            r.copyTo(page.submat(Rect(x, top, cardW, cardH)))
            Imgproc.rectangle(page, Point(x - 1.0, top - 1.0), Point(x + cardW + 0.0, top + cardH + 0.0), Scalar(210.0, 214.0, 220.0), 2)
            r.release(); if (c !== card) c.release()
        }
        if (back == null) place(front, (pageH - cardH) / 2)
        else {
            val gap = (25 * mm).roundToInt()
            val top = (pageH - (2 * cardH + gap)) / 2
            place(front, top); place(back, top + cardH + gap)
        }
        return page
    }
}
