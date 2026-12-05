package com.mishha.scan.image

import org.opencv.core.*
import org.opencv.imgproc.Imgproc
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.roundToInt

/** Page filters and geometry on OpenCV matrices (3-channel RGB in, 3-channel RGB out). */
object Filters {
    val ALL = listOf("original", "enhanced", "noshadow", "gray", "bw")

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

    fun apply(src: Mat, filter: String): Mat = when (filter) {
        "enhanced" -> enhanced(src)
        "noshadow" -> noShadow(src)
        "gray" -> gray(src)
        "bw" -> blackWhite(src)
        else -> src.clone()
    }

    /**
     * Illumination of one channel: the page without its ink. Dilation removes thin dark strokes, a median blur
     * smooths what is left. Computed on a reduced copy for speed and scaled back.
     */
    private fun background(ch: Mat): Mat {
        val f = 0.25
        val small = Mat()
        Imgproc.resize(ch, small, Size(max(8.0, ch.cols() * f), max(8.0, ch.rows() * f)), 0.0, 0.0, Imgproc.INTER_AREA)
        val k = max(3, (max(small.cols(), small.rows()) / 60)) or 1
        Imgproc.dilate(small, small, Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(k.toDouble(), k.toDouble())))
        val mk = max(5, (max(small.cols(), small.rows()) / 25)) or 1
        Imgproc.medianBlur(small, small, mk.coerceAtMost(255))
        val bg = Mat()
        Imgproc.resize(small, bg, ch.size(), 0.0, 0.0, Imgproc.INTER_LINEAR)
        small.release()
        return bg
    }

    /** Divides each channel by its own illumination: removes shadows, folds and wrinkles, keeps colours. */
    fun noShadow(src: Mat): Mat {
        val chans = ArrayList<Mat>()
        Core.split(src, chans)
        val out = ArrayList<Mat>()
        for (c in chans) {
            val bg = background(c)
            val n = Mat()
            Core.divide(c, bg, n, 255.0)
            bg.release()
            out += n
        }
        val merged = Mat()
        Core.merge(out, merged)
        (chans + out).forEach { it.release() }
        return merged
    }

    /** Clean white paper, crisper text, livelier colours. */
    fun enhanced(src: Mat): Mat {
        val ns = noShadow(src)
        stretch(ns, 0.01, 0.995)
        // a little more saturation
        val hsv = Mat()
        Imgproc.cvtColor(ns, hsv, Imgproc.COLOR_RGB2HSV)
        val parts = ArrayList<Mat>(); Core.split(hsv, parts)
        Core.multiply(parts[1], Scalar(1.25), parts[1])
        Core.merge(parts, hsv); parts.forEach { it.release() }
        Imgproc.cvtColor(hsv, ns, Imgproc.COLOR_HSV2RGB); hsv.release()
        // unsharp mask
        val blur = Mat()
        Imgproc.GaussianBlur(ns, blur, Size(0.0, 0.0), 2.0)
        Core.addWeighted(ns, 1.5, blur, -0.5, 0.0, ns)
        blur.release()
        return ns
    }

    fun gray(src: Mat): Mat {
        val g = Mat()
        Imgproc.cvtColor(src, g, Imgproc.COLOR_RGB2GRAY)
        val bg = background(g)
        Core.divide(g, bg, g, 255.0); bg.release()
        stretch(g, 0.01, 0.995)
        val out = Mat(); Imgproc.cvtColor(g, out, Imgproc.COLOR_GRAY2RGB); g.release()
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
        Imgproc.threshold(g, clean, 235.0, 255.0, Imgproc.THRESH_BINARY)
        Core.bitwise_or(bw, clean, bw)
        Imgproc.medianBlur(bw, bw, 3)
        val out = Mat(); Imgproc.cvtColor(bw, out, Imgproc.COLOR_GRAY2RGB)
        listOf(g, bw, clean).forEach { it.release() }
        return out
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
