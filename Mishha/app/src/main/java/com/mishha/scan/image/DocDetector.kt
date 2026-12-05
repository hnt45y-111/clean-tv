package com.mishha.scan.image

import org.opencv.core.*
import org.opencv.imgproc.Imgproc
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

/** Four corners, normalised to 0..1, in order: top-left, top-right, bottom-right, bottom-left. */
data class Quad(val pts: List<PointF2>) {
    init { require(pts.size == 4) }
    fun toCsv() = pts.joinToString(",") { "${it.x},${it.y}" }
    fun scaled(w: Double, h: Double) = pts.map { Point(it.x * w, it.y * h) }

    companion object {
        val FULL = Quad(listOf(PointF2(0.0, 0.0), PointF2(1.0, 0.0), PointF2(1.0, 1.0), PointF2(0.0, 1.0)))
        fun fromCsv(s: String?): Quad? {
            val v = s?.split(",")?.mapNotNull { it.toDoubleOrNull() } ?: return null
            if (v.size != 8) return null
            return Quad(List(4) { PointF2(v[it * 2], v[it * 2 + 1]) })
        }
    }
}

data class PointF2(val x: Double, val y: Double)

/**
 * Finds the document in a photo: Canny edges and brightness segmentation, the largest convex four-sided
 * contour wins. Works on a small grayscale copy, so it is fast enough for every camera frame.
 */
object DocDetector {

    /** @param gray 8-bit single channel image of any size */
    fun detect(gray: Mat, minAreaRatio: Double = 0.12): Quad? {
        val scale = 420.0 / max(gray.cols(), gray.rows())
        val small = Mat()
        if (scale < 1) Imgproc.resize(gray, small, Size(gray.cols() * scale, gray.rows() * scale), 0.0, 0.0, Imgproc.INTER_AREA)
        else gray.copyTo(small)
        val w = small.cols().toDouble(); val h = small.rows().toDouble()
        val imgArea = w * h

        val blur = Mat()
        Imgproc.GaussianBlur(small, blur, Size(5.0, 5.0), 0.0)

        val candidates = ArrayList<Pair<MatOfPoint2f, Double>>()

        // 1) edges
        val med = median(blur)
        val edges = Mat()
        Imgproc.Canny(blur, edges, max(10.0, 0.66 * med), min(255.0, max(40.0, 1.33 * med)))
        val k = Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(3.0, 3.0))
        Imgproc.dilate(edges, edges, k)
        Imgproc.morphologyEx(edges, edges, Imgproc.MORPH_CLOSE, k)
        collect(edges, imgArea, minAreaRatio, candidates)

        // 2) bright paper on a darker background
        val bin = Mat()
        Imgproc.threshold(blur, bin, 0.0, 255.0, Imgproc.THRESH_BINARY + Imgproc.THRESH_OTSU)
        Imgproc.morphologyEx(bin, bin, Imgproc.MORPH_OPEN, Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(5.0, 5.0)))
        collect(bin, imgArea, minAreaRatio, candidates)

        listOf(blur, edges, bin, k).forEach { it.release() }
        if (small !== gray) small.release()

        // prefer a large quad that does not touch the whole frame border (that is usually the background)
        val best = candidates.maxByOrNull { (q, area) ->
            val pts = q.toArray()
            val touching = pts.count { it.x < 2 || it.y < 2 || it.x > w - 3 || it.y > h - 3 }
            area * (if (touching >= 4) 0.55 else 1.0)
        } ?: return null
        val pts = order(best.first.toArray())
        return Quad(pts.map { PointF2((it.x / w).coerceIn(0.0, 1.0), (it.y / h).coerceIn(0.0, 1.0)) })
    }

    private fun collect(bin: Mat, imgArea: Double, minAreaRatio: Double, out: MutableList<Pair<MatOfPoint2f, Double>>) {
        val contours = ArrayList<MatOfPoint>()
        val hierarchy = Mat()
        Imgproc.findContours(bin, contours, hierarchy, Imgproc.RETR_LIST, Imgproc.CHAIN_APPROX_SIMPLE)
        hierarchy.release()
        val sorted = contours.sortedByDescending { Imgproc.contourArea(it) }.take(8)
        for (c in sorted) {
            val area = Imgproc.contourArea(c)
            if (area < imgArea * minAreaRatio) break
            val c2f = MatOfPoint2f(*c.toArray())
            val peri = Imgproc.arcLength(c2f, true)
            var quad: MatOfPoint2f? = null
            // try increasing tolerance until the outline has four corners
            for (eps in doubleArrayOf(0.015, 0.02, 0.03, 0.045, 0.06)) {
                val approx = MatOfPoint2f()
                Imgproc.approxPolyDP(c2f, approx, eps * peri, true)
                if (approx.total() == 4L && Imgproc.isContourConvex(MatOfPoint(*approx.toArray()))) { quad = approx; break }
                if (approx.total() < 4) break
            }
            if (quad == null) {
                // fall back to the convex hull, simplified
                val hullIdx = MatOfInt()
                Imgproc.convexHull(c, hullIdx)
                val pts = c.toArray(); val hull = hullIdx.toArray().map { pts[it] }
                val h2f = MatOfPoint2f(*hull.toTypedArray())
                val hp = Imgproc.arcLength(h2f, true)
                for (eps in doubleArrayOf(0.02, 0.04, 0.06)) {
                    val approx = MatOfPoint2f()
                    Imgproc.approxPolyDP(h2f, approx, eps * hp, true)
                    if (approx.total() == 4L) { quad = approx; break }
                }
            }
            if (quad != null) {
                val qa = Imgproc.contourArea(quad)
                if (qa >= imgArea * minAreaRatio && reasonable(quad.toArray())) out += quad to qa
            }
        }
    }

    /** Rejects slivers and very skewed shapes. */
    private fun reasonable(p: Array<Point>): Boolean {
        val o = order(p)
        val top = dist(o[0], o[1]); val bottom = dist(o[3], o[2])
        val left = dist(o[0], o[3]); val right = dist(o[1], o[2])
        if (min(top, bottom) / max(top, bottom) < 0.45) return false
        if (min(left, right) / max(left, right) < 0.45) return false
        val ratio = max(top, bottom) / max(left, right)
        return ratio in 0.2..5.0
    }

    fun order(p: Array<Point>): List<Point> {
        val sum = p.sortedBy { it.x + it.y }
        val diff = p.sortedBy { it.y - it.x }
        val tl = sum.first(); val br = sum.last()
        val tr = diff.first(); val bl = diff.last()
        return if (setOf(tl, tr, br, bl).size == 4) listOf(tl, tr, br, bl) else {
            // degenerate: order by angle around the centre
            val cx = p.sumOf { it.x } / 4; val cy = p.sumOf { it.y } / 4
            val byAngle = p.sortedBy { kotlin.math.atan2(it.y - cy, it.x - cx) } // starts at left, clockwise in screen coords
            val start = byAngle.indices.minByOrNull { byAngle[it].x + byAngle[it].y }!!
            List(4) { byAngle[(start + it) % 4] }
        }
    }

    private fun dist(a: Point, b: Point) = hypot(a.x - b.x, a.y - b.y)

    private fun median(m: Mat): Double {
        val hist = IntArray(256)
        val data = ByteArray((m.total() * m.channels()).toInt())
        m.get(0, 0, data)
        for (b in data) hist[b.toInt() and 0xFF]++
        var acc = 0; val half = data.size / 2
        for (i in 0..255) { acc += hist[i]; if (acc >= half) return i.toDouble() }
        return 127.0
    }
}
