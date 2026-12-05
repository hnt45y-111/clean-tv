package com.mishha.scan.image

import org.opencv.core.*
import org.opencv.imgproc.Imgproc
import kotlin.math.*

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
 * Finds the page in a photo.
 *
 * 1. Evidence: gradients of lightness and of colour (paper and table often differ more in colour than in
 *    brightness), after the text inside the page has been erased by a morphological closing.
 * 2. Candidates: quads built from the strongest straight lines (so a corner may be hidden by a finger or lie
 *    outside the frame), plus outlines of bright/uniform regions (rounded or torn paper).
 * 3. Each candidate is scored by how much of its four sides is backed by a real edge running in the right
 *    direction, and by the contrast across its border. A weak best score means "no page".
 * 4. The winner's sides are re-fitted on a sharper copy for exact corners.
 */
object DocDetector {

    private class Img(val w: Int, val h: Int, val gx: FloatArray, val gy: FloatArray, val mag: FloatArray,
                      val lab: Array<FloatArray>, val edges: Mat, val magScale: Float, val ink: BooleanArray)

    /**
     * @param src RGB (3 channels) or grayscale image of any size
     * @param refine re-fit the corners on a sharper copy (for captured photos, not for live preview)
     */
    fun detect(src: Mat, minAreaRatio: Double = 0.10, refine: Boolean = true): Quad? {
        val size = if (refine) 640.0 else 400.0
        val scale = min(1.0, size / max(src.cols(), src.rows()))
        val small = Mat()
        if (scale < 1) Imgproc.resize(src, small, Size(src.cols() * scale, src.rows() * scale), 0.0, 0.0, Imgproc.INTER_AREA) else src.copyTo(small)
        val img = evidence(small)
        val w = img.w.toDouble(); val h = img.h.toDouble()

        val cands = ArrayList<Array<Point>>()
        lineQuads(img, minAreaRatio, cands)
        regionQuads(small, img, minAreaRatio, cands)
        small.release()

        val scored = cands.map { it to score(img, it, minAreaRatio) }.sortedByDescending { it.second }
        img.edges.release()
        var best: Array<Point>? = scored.firstOrNull()?.first
        val bestScore = scored.firstOrNull()?.second ?: 0.0
        if (best == null || bestScore < 0.30) return null
        best = preferEnclosing(img, best, bestScore, scored)

        var pts = best
        if (refine) pts = refineCorners(src, pts, scale)
        val fw = if (refine) src.cols().toDouble() else w
        val fh = if (refine) src.rows().toDouble() else h
        val o = order(pts)
        return Quad(o.map { PointF2((it.x / fw).coerceIn(0.0, 1.0), (it.y / fh).coerceIn(0.0, 1.0)) })
    }

    /**
     * A table, photo or boxed area printed on the page is itself a strong rectangle. When a clearly larger candidate
     * that encloses the winner scores nearly as well, the winner is most likely something on the page, so take the page.
     */
    private fun preferEnclosing(img: Img, best: Array<Point>, bestScore: Double, scored: List<Pair<Array<Point>, Double>>): Array<Point> {
        val area = polyArea(best)
        val inner = MatOfPoint2f(*order(best).toTypedArray())
        var pick = best
        for ((q, s) in scored) {
            if (s < bestScore * 0.82) break
            if (q === best || polyArea(q) < area * 1.25) continue
            val qp = MatOfPoint2f(*order(q).toTypedArray())
            val encloses = best.all { Imgproc.pointPolygonTest(qp, it, true) >= -4.0 }
            qp.release()
            if (encloses && ringIsPaper(img, q, inner)) { pick = q; break }
        }
        inner.release()
        return pick
    }

    /**
     * The band between [inner] and [outer] must look like one sheet of paper, and the outer outline must stand out
     * from what lies beyond it; otherwise the larger outline has run onto the desk or the background.
     */
    private fun ringIsPaper(img: Img, outer: Array<Point>, inner: MatOfPoint2f): Boolean {
        val w = img.w; val h = img.h; val nl = img.lab.size
        fun at(x: Double, y: Double): FloatArray? {
            val xi = x.roundToInt(); val yi = y.roundToInt()
            if (xi !in 0 until w || yi !in 0 until h) return null
            return FloatArray(nl) { img.lab[it][yi * w + xi] }
        }
        fun de(a: FloatArray, b: FloatArray): Double { var d = 0.0; for (c in a.indices) { val v = (a[c] - b[c]).toDouble() * (if (c == 0) 1.0 else 1.8); d += v * v }; return sqrt(d) }
        fun median(v: List<FloatArray>) = FloatArray(nl) { c -> v.map { it[c] }.sorted()[v.size / 2] }
        val o = order(outer)
        val ring = ArrayList<FloatArray>()
        val g = 24
        for (gyI in 1 until g) for (gxI in 1 until g) {
            val u = gxI.toDouble() / g; val t = gyI.toDouble() / g
            val x = (1 - t) * ((1 - u) * o[0].x + u * o[1].x) + t * ((1 - u) * o[3].x + u * o[2].x)
            val y = (1 - t) * ((1 - u) * o[0].y + u * o[1].y) + t * ((1 - u) * o[3].y + u * o[2].y)
            if (Imgproc.pointPolygonTest(inner, Point(x, y), true) > -3.0) continue
            at(x, y)?.let { ring += it }
        }
        if (ring.size < 12) return false
        val paper = median(ring)
        // a page carries print around a table or a picture; a bare desk or background does not
        var inkN = 0; var allN = 0
        val gi = 64
        for (gyI in 1 until gi) for (gxI in 1 until gi) {
            val u = gxI.toDouble() / gi; val t = gyI.toDouble() / gi
            val x = (1 - t) * ((1 - u) * o[0].x + u * o[1].x) + t * ((1 - u) * o[3].x + u * o[2].x)
            val y = (1 - t) * ((1 - u) * o[0].y + u * o[1].y) + t * ((1 - u) * o[3].y + u * o[2].y)
            val xi = x.roundToInt(); val yi = y.roundToInt()
            if (xi !in 0 until w || yi !in 0 until h) continue
            if (Imgproc.pointPolygonTest(inner, Point(x, y), true) > -3.0) continue
            allN++; if (img.ink[yi * w + xi]) inkN++
        }
        val inkFrac = if (allN == 0) 0.0 else inkN.toDouble() / allN
        if (System.getenv("SCAN_DEBUG") != null) println("      ring ink=%.3f".format(inkFrac))
        if (inkFrac < 0.015) return false
        if (ring.count { de(it, paper) < 22 } < ring.size * 0.6) return false
        // across the outer outline: paper inside, something else outside (sides on the frame border are skipped)
        val cx = o.sumOf { it.x } / 4; val cy = o.sumOf { it.y } / 4
        val off = max(4.0, min(w, h) / 60.0)
        val outside = ArrayList<FloatArray>()
        for (i in 0..3) {
            val a = o[i]; val b = o[(i + 1) % 4]
            val len = dist(a, b); var nx = -(b.y - a.y) / len; var ny = (b.x - a.x) / len
            if ((cx - (a.x + b.x) / 2) * nx + (cy - (a.y + b.y) / 2) * ny > 0) { nx = -nx; ny = -ny }
            for (k in 1 until 24) {
                val f = k / 24.0
                val px = a.x + (b.x - a.x) * f; val py = a.y + (b.y - a.y) * f
                at(px + nx * off, py + ny * off)?.let { outside += it }
            }
        }
        if (outside.size < 10) return false
        val beyond = median(outside)
        if (System.getenv("SCAN_DEBUG") != null) println("      ring/beyond dE=%.1f".format(de(paper, beyond)))
        return de(paper, beyond) > 16 && paper[0] >= beyond[0] - 5
    }

    /** For tests: every candidate with its score, best first (coordinates of the analysed copy, its size). */
    internal fun debugCandidates(src: Mat): Triple<List<Pair<Array<Point>, Double>>, Int, Int> {
        val scale = min(1.0, 640.0 / max(src.cols(), src.rows()))
        val small = Mat(); Imgproc.resize(src, small, Size(src.cols() * scale, src.rows() * scale), 0.0, 0.0, Imgproc.INTER_AREA)
        val img = evidence(small)
        val c = ArrayList<Array<Point>>(); lineQuads(img, 0.10, c); val nLine = c.size; regionQuads(small, img, 0.10, c)
        return Triple(c.map { it to score(img, it, 0.10) }.sortedByDescending { it.second }, img.w, nLine)
    }

    /** For tests: the edge map with the strongest lines drawn on it. */
    internal fun debugEdges(src: Mat): Mat {
        val scale = min(1.0, 640.0 / max(src.cols(), src.rows()))
        val small = Mat(); Imgproc.resize(src, small, Size(src.cols() * scale, src.rows() * scale), 0.0, 0.0, Imgproc.INTER_AREA)
        val img = evidence(small)
        val out = Mat(); Imgproc.cvtColor(img.edges, out, Imgproc.COLOR_GRAY2BGR)
        for (l in strongLines(img)) {
            val c = cos(l.t); val s = sin(l.t); val x0 = c * l.r; val y0 = s * l.r
            Imgproc.line(out, Point(x0 - 2000 * s, y0 + 2000 * c), Point(x0 + 2000 * s, y0 - 2000 * c), Scalar(0.0, 0.0, 255.0), 1)
        }
        return out
    }

    // ---------------------------------------------------------------- evidence

    private fun evidence(small: Mat): Img {
        val w = small.cols(); val h = small.rows()
        val chans = ArrayList<Mat>()
        if (small.channels() >= 3) {
            val lab = Mat(); Imgproc.cvtColor(small, lab, Imgproc.COLOR_RGB2Lab)
            Core.split(lab, chans); lab.release()
        } else chans += small.clone()

        val n = w * h
        val gx = FloatArray(n); val gy = FloatArray(n); val mag = FloatArray(n)
        val labArr = Array(chans.size) { FloatArray(n) }
        val edges = Mat.zeros(h, w, CvType.CV_8U)
        val ink = BooleanArray(n)
        val k = max(5, max(w, h) / 70) or 1
        for ((ci, c) in chans.withIndex()) {
            val s = Mat()
            Imgproc.medianBlur(c, s, 5)
            if (ci == 0) {
                // erase dark ink on light paper (and wood grain): the page becomes one flat area
                Imgproc.morphologyEx(s, s, Imgproc.MORPH_CLOSE, Imgproc.getStructuringElement(Imgproc.MORPH_ELLIPSE, Size(k.toDouble(), k.toDouble())))
                Imgproc.morphologyEx(s, s, Imgproc.MORPH_OPEN, Imgproc.getStructuringElement(Imgproc.MORPH_ELLIPSE, Size(5.0, 5.0)))
                // what the closing erased is ink (print, handwriting, lines)
                val raw = ByteArray(n); c.get(0, 0, raw); val cl = ByteArray(n); s.get(0, 0, cl)
                for (i in 0 until n) ink[i] = (cl[i].toInt() and 0xFF) - (raw[i].toInt() and 0xFF) > 28
            }
            Imgproc.GaussianBlur(s, s, Size(3.0, 3.0), 0.0)
            val sx = Mat(); val sy = Mat()
            Imgproc.Sobel(s, sx, CvType.CV_32F, 1, 0, 3); Imgproc.Sobel(s, sy, CvType.CV_32F, 0, 1, 3)
            val ax = FloatArray(n); val ay = FloatArray(n); sx.get(0, 0, ax); sy.get(0, 0, ay)
            val b = ByteArray(n); s.get(0, 0, b)
            for (i in 0 until n) labArr[ci][i] = (b[i].toInt() and 0xFF).toFloat()
            // colour channels carry less contrast for the same visual difference
            val weight = if (ci == 0) 1f else 2.2f
            for (i in 0 until n) {
                val m = sqrt(ax[i] * ax[i] + ay[i] * ay[i]) * weight
                if (m > mag[i]) { mag[i] = m; gx[i] = ax[i] * weight; gy[i] = ay[i] * weight }
            }
            // binary edges of this channel, thresholds from its own gradient distribution
            val mm = FloatArray(n) { sqrt(ax[it] * ax[it] + ay[it] * ay[it]) }
            val hi = percentile(mm, 0.92).coerceAtLeast(if (ci == 0) 30f else 16f)
            val e = Mat()
            Imgproc.Canny(s, e, hi * 0.4, hi.toDouble(), 3, true)
            Core.bitwise_or(edges, e, edges)
            listOf(s, sx, sy, e).forEach { it.release() }
        }
        chans.forEach { it.release() }
        val magScale = percentile(mag, 0.97).coerceAtLeast(40f)
        return Img(w, h, gx, gy, mag, labArr, edges, magScale, ink)
    }

    private fun percentile(a: FloatArray, p: Double): Float {
        var mx = 0f; for (v in a) if (v > mx) mx = v
        if (mx <= 0f) return 0f
        val bins = IntArray(1024)
        for (v in a) bins[((v / mx) * 1023).toInt().coerceIn(0, 1023)]++
        val target = (a.size * p).toLong(); var acc = 0L
        for (i in 0 until 1024) { acc += bins[i]; if (acc >= target) return i / 1023f * mx }
        return mx
    }

    // ---------------------------------------------------------------- candidates

    /** A straight line in normal form: x*cos(t) + y*sin(t) = r, with the length of edge backing it. */
    private class Ln(val t: Double, val r: Double, var support: Double)

    private fun strongLines(img: Img): List<Ln> {
        val w = img.w; val h = img.h
        val diag = hypot(w.toDouble(), h.toDouble())
        val segs = Mat()
        Imgproc.HoughLinesP(img.edges, segs, 1.0, PI / 180, 30, min(w, h) * 0.10, diag * 0.02)
        val lines = ArrayList<Ln>()
        val raw = ArrayList<DoubleArray>()
        for (i in 0 until segs.rows()) raw += segs.get(i, 0)
        segs.release()
        raw.sortByDescending { hypot(it[2] - it[0], it[3] - it[1]) }
        for (s in raw.take(300)) {
            val dx = s[2] - s[0]; val dy = s[3] - s[1]
            val len = hypot(dx, dy)
            var t = atan2(dx, -dy)            // normal direction
            var r = s[0] * cos(t) + s[1] * sin(t)
            if (r < 0) { r = -r; t += PI }
            t = (t + 2 * PI) % (2 * PI)
            val same = lines.firstOrNull { l ->
                val dt = abs(((l.t - t + 3 * PI) % (2 * PI)) - PI)
                dt < 0.05 && abs(l.r - r) < diag * 0.012
            }
            if (same != null) same.support += len else lines += Ln(t, r, len)
        }
        return lines.sortedByDescending { it.support }.take(18)
    }

    private fun lineQuads(img: Img, minAreaRatio: Double, out: MutableList<Array<Point>>) {
        val w = img.w; val h = img.h
        // the frame's own borders close a page that runs out of the picture on one or two sides
        val top = strongLines(img) + listOf(Ln(0.0, 1.0, 0.0), Ln(0.0, w - 2.0, 0.0), Ln(PI / 2, 1.0, 0.0), Ln(PI / 2, h - 2.0, 0.0))
        if (top.size < 2) return

        fun dir(l: Ln) = ((l.t % PI) + PI) % PI
        fun angDiff(a: Ln, b: Ln): Double { val d = abs(dir(a) - dir(b)); return min(d, PI - d) }
        // opposite sides: roughly parallel and far apart
        val pairs = ArrayList<Pair<Ln, Ln>>()
        for (i in top.indices) for (j in i + 1 until top.size) {
            val a = top[i]; val b = top[j]
            if (angDiff(a, b) > 0.6) continue
            // distance between the lines at the image centre
            val cx = w / 2.0; val cy = h / 2.0
            val da = cx * cos(a.t) + cy * sin(a.t) - a.r
            val db = cx * cos(b.t) + cy * sin(b.t) - b.r
            // normals pointing the same way: signed distances subtract; opposite: they add
            val sep = if (cos(a.t - b.t) > 0) abs(da - db) else abs(da + db)
            if (sep < min(w, h) * 0.2) continue
            pairs += a to b
        }
        val imgArea = w.toDouble() * h
        for (i in pairs.indices) for (j in i + 1 until pairs.size) {
            val (a, b) = pairs[i]; val (c, d) = pairs[j]
            if (a === c || a === d || b === c || b === d) continue
            if (angDiff(a, c) < 0.75 || angDiff(b, d) < 0.75) continue
            val p1 = cross(a, c) ?: continue; val p2 = cross(c, b) ?: continue
            val p3 = cross(b, d) ?: continue; val p4 = cross(d, a) ?: continue
            val q = arrayOf(p1, p2, p3, p4)
            // corners may lie a little outside the frame
            if (q.any { it.x < -0.25 * w || it.x > 1.25 * w || it.y < -0.25 * h || it.y > 1.25 * h }) continue
            val o = order(q).toTypedArray()
            if (!convex(o)) continue
            val area = polyArea(o)
            if (area < imgArea * minAreaRatio || area > imgArea * 1.6) continue
            out += o
        }
    }

    private fun cross(a: Ln, b: Ln): Point? {
        val det = cos(a.t) * sin(b.t) - sin(a.t) * cos(b.t)
        if (abs(det) < 1e-6) return null
        val x = (a.r * sin(b.t) - b.r * sin(a.t)) / det
        val y = (b.r * cos(a.t) - a.r * cos(b.t)) / det
        return Point(x, y)
    }

    /** Outlines of uniform bright regions (paper) and of closed edge contours. */
    private fun regionQuads(small: Mat, img: Img, minAreaRatio: Double, out: MutableList<Array<Point>>) {
        val w = img.w; val h = img.h; val n = w * h
        val maps = ArrayList<Mat>()
        // paper-ness: light and colourless
        val paper = ByteArray(n)
        val L = img.lab[0]
        val hasColour = img.lab.size == 3
        for (i in 0 until n) {
            val chroma = if (hasColour) hypot(img.lab[1][i] - 128f, img.lab[2][i] - 128f) else 0f
            paper[i] = (L[i] - 1.6f * chroma).coerceIn(0f, 255f).toInt().toByte()
        }
        val pm = Mat(h, w, CvType.CV_8U); pm.put(0, 0, paper)
        val bin = Mat(); Imgproc.threshold(pm, bin, 0.0, 255.0, Imgproc.THRESH_BINARY + Imgproc.THRESH_OTSU)
        maps += bin
        val closedEdges = Mat()
        Imgproc.morphologyEx(img.edges, closedEdges, Imgproc.MORPH_CLOSE, Imgproc.getStructuringElement(Imgproc.MORPH_RECT, Size(5.0, 5.0)))
        maps += closedEdges
        pm.release()
        val imgArea = w.toDouble() * h
        for (m in maps) {
            val contours = ArrayList<MatOfPoint>()
            val hier = Mat()
            Imgproc.findContours(m, contours, hier, Imgproc.RETR_LIST, Imgproc.CHAIN_APPROX_SIMPLE)
            hier.release()
            for (c in contours.sortedByDescending { Imgproc.contourArea(it) }.take(6)) {
                if (Imgproc.contourArea(c) < imgArea * minAreaRatio) break
                val hullIdx = MatOfInt(); Imgproc.convexHull(c, hullIdx)
                val pts = c.toArray(); val hull = MatOfPoint2f(*hullIdx.toArray().map { pts[it] }.toTypedArray())
                val peri = Imgproc.arcLength(hull, true)
                for (eps in doubleArrayOf(0.01, 0.02, 0.035, 0.05, 0.08)) {
                    val approx = MatOfPoint2f(); Imgproc.approxPolyDP(hull, approx, eps * peri, true)
                    if (approx.total() == 4L) { out += order(approx.toArray()).toTypedArray(); break }
                    if (approx.total() < 4) break
                }
                // also the minimum-area rectangle (torn or rounded corners)
                val rr = Imgproc.minAreaRect(hull); val box = arrayOfNulls<Point>(4); rr.points(box)
                out += order(box.requireNoNulls()).toTypedArray()
            }
            m.release()
        }
    }

    // ---------------------------------------------------------------- scoring

    private fun score(img: Img, q: Array<Point>, minAreaRatio: Double): Double {
        val w = img.w; val h = img.h
        val area = polyArea(q); val imgArea = w.toDouble() * h
        if (area < imgArea * minAreaRatio) return 0.0
        // corner angles must be plausible for a photographed rectangle
        for (i in 0..3) {
            val a = q[(i + 3) % 4]; val b = q[i]; val c = q[(i + 1) % 4]
            val v1x = a.x - b.x; val v1y = a.y - b.y; val v2x = c.x - b.x; val v2y = c.y - b.y
            val cosA = (v1x * v2x + v1y * v2y) / (hypot(v1x, v1y) * hypot(v2x, v2y) + 1e-9)
            if (abs(cosA) > 0.62) return 0.0   // outside ~52..128 degrees
        }
        // opposite sides must not differ wildly in length
        val s0 = dist(q[0], q[1]); val s1 = dist(q[1], q[2]); val s2 = dist(q[2], q[3]); val s3 = dist(q[3], q[0])
        if (min(s0, s2) / max(s0, s2) < 0.4 || min(s1, s3) / max(s1, s3) < 0.4) return 0.0

        val cx = q.sumOf { it.x } / 4; val cy = q.sumOf { it.y } / 4
        val off = max(3.0, min(w, h) / 90.0)
        val nl = img.lab.size
        // per sample: side, state (0 miss, 1 hit, 2 frame border, -1 outside), colour inside and outside
        val samples = 48
        val state = Array(4) { IntArray(samples) { -1 } }
        val inC = Array(4) { Array(samples) { FloatArray(nl) } }
        val outC = Array(4) { Array(samples) { FloatArray(nl) } }
        val hasC = Array(4) { BooleanArray(samples) }
        val farC = Array(4) { Array(samples) { FloatArray(nl) } }
        val hasFar = Array(4) { BooleanArray(samples) }
        var contrastSum = 0.0; var contrastN = 0; var brighterIn = 0; var brightN = 0
        val ref = FloatArray(nl); var refN = 0
        for (i in 0..3) {
            val a = q[i]; val b = q[(i + 1) % 4]
            val len = dist(a, b)
            val tx = (b.x - a.x) / len; val ty = (b.y - a.y) / len
            var nx = -ty; var ny = tx
            val mx = (a.x + b.x) / 2; val my = (a.y + b.y) / 2
            if ((cx - mx) * nx + (cy - my) * ny > 0) { nx = -nx; ny = -ny }   // n points outwards
            for (k in 1 until samples) {
                val f = k.toDouble() / samples
                val px = a.x + (b.x - a.x) * f; val py = a.y + (b.y - a.y) * f
                if (px < 1 || py < 1 || px > w - 2 || py > h - 2) continue
                if (px < 4 || py < 4 || px > w - 5 || py > h - 5) { state[i][k] = 2; continue }
                // strongest edge along the normal, near the side, running in the side's direction
                var hit = false
                for (t in -2..2) {
                    val x = (px + nx * t).roundToInt(); val y = (py + ny * t).roundToInt()
                    if (x !in 0 until w || y !in 0 until h) continue
                    val idx = y * w + x
                    val m = img.mag[idx]
                    if (m < img.magScale * 0.18f) continue
                    val along = abs(img.gx[idx] * nx + img.gy[idx] * ny) / (m + 1e-6)
                    if (along > 0.8) { hit = true; break }
                }
                state[i][k] = if (hit) 1 else 0
                val ix = (px - nx * off).roundToInt(); val iy = (py - ny * off).roundToInt()
                val ox = (px + nx * off).roundToInt(); val oy = (py + ny * off).roundToInt()
                if (ix in 0 until w && iy in 0 until h && ox in 0 until w && oy in 0 until h) {
                    val ii = iy * w + ix; val oo = oy * w + ox
                    for (ci in 0 until nl) { inC[i][k][ci] = img.lab[ci][ii]; outC[i][k][ci] = img.lab[ci][oo] }
                    hasC[i][k] = true
                    val fx = (px + nx * off * 4).roundToInt(); val fy = (py + ny * off * 4).roundToInt()
                    if (fx in 0 until w && fy in 0 until h) { for (ci in 0 until nl) farC[i][k][ci] = img.lab[ci][fy * w + fx]; hasFar[i][k] = true }
                    if (hit) { for (ci in 0 until nl) ref[ci] += img.lab[ci][ii]; refN++ }
                }
            }
        }
        if (refN > 0) for (ci in 0 until nl) ref[ci] /= refN
        fun de(x: FloatArray, y: FloatArray): Double { var d = 0.0; for (ci in x.indices) { val v = (x[ci] - y[ci]).toDouble() * (if (ci == 0) 1.0 else 1.8); d += v * v }; return sqrt(d) }
        val supports = DoubleArray(4)
        var realSides = 0
        for (i in 0..3) {
            var valid = 0; var score = 0.0; var border = 0
            var sideC = 0.0; var sideN = 0; var paperOut = 0; var outN = 0
            for (k in 1 until samples) {
                val st = state[i][k]
                if (st < 0) continue
                valid++
                if (st == 2) { border++; continue }
                if (hasC[i][k]) {
                    val d = de(inC[i][k], outC[i][k])
                    contrastSum += d; contrastN++
                    if (st == 1) { sideC += d; sideN++ }
                    if (refN > 10 && hasFar[i][k]) { outN++; if (de(outC[i][k], ref) < 12 && de(farC[i][k], ref) < 12) paperOut++ }
                    if (inC[i][k][0] > outC[i][k][0] + 4) brighterIn++
                    brightN++
                }
                score += when {
                    st == 1 -> 1.0
                    // something lies over the border (a finger, a clip): same colour on both sides, not paper
                    refN > 10 && hasC[i][k] && de(inC[i][k], outC[i][k]) < 14 && de(inC[i][k], ref) > 28 -> 0.6
                    else -> 0.0
                }
            }
            // a page edge separates the page from what lies around it; a ruled line or a table border
            // inside the page has the same paper on both sides
            val sideContrast = if (sideN == 0) 0.0 else sideC / sideN
            supports[i] = when {
                valid < samples * 0.25 -> 0.45                      // side mostly outside the frame
                border > valid * 0.7 -> 0.5                          // page fills the frame on this side
                else -> score / (valid - border).coerceAtLeast(1) * (sideContrast / 12.0).coerceIn(0.25, 1.0) *
                    // paper on the outside too: a line drawn inside the page, not its edge
                    (1.0 - 0.8 * (if (outN == 0) 0.0 else paperOut.toDouble() / outN))
            }
            if (valid >= samples * 0.25 && border <= valid * 0.7 && supports[i] >= 0.5) realSides++
        }
        // at least two sides must be real, visible edges (not the frame, not a guess)
        if (realSides < 2) return 0.0
        val mean = supports.average(); val minS = supports.min()
        val edgeScore = 0.55 * mean + 0.45 * minS
        val contrast = if (contrastN == 0) 0.0 else min(1.0, contrastSum / contrastN / 45.0)
        val bright = if (brightN == 0) 0.5 else brighterIn.toDouble() / brightN
        // how much of the inside looks like the page itself (ink is erased in the evidence): a quad that
        // swallows part of the table loses here
        var coverage = 1.0
        if (refN > 10) {
            var inside = 0; var same = 0
            val g = 14
            val v = FloatArray(nl)
            for (gyI in 1 until g) for (gxI in 1 until g) {
                // bilinear point inside the quad
                val u = gxI.toDouble() / g; val t = gyI.toDouble() / g
                val x = (1 - t) * ((1 - u) * q[0].x + u * q[1].x) + t * ((1 - u) * q[3].x + u * q[2].x)
                val y = (1 - t) * ((1 - u) * q[0].y + u * q[1].y) + t * ((1 - u) * q[3].y + u * q[2].y)
                val xi = x.roundToInt(); val yi = y.roundToInt()
                if (xi !in 0 until w || yi !in 0 until h) continue
                inside++
                for (ci in 0 until nl) v[ci] = img.lab[ci][yi * w + xi]
                if (de(v, ref) < 30) same++
            }
            if (inside > 0) coverage = same.toDouble() / inside
        }
        val ratio = area / imgArea
        return (0.55 + 0.45 * coverage) * edgeScore * (0.55 + 0.45 * contrast) * (0.85 + 0.15 * bright) * (0.75 + 0.25 * sqrt(min(1.0, ratio / 0.6)))
    }

    // ---------------------------------------------------------------- refinement

    /**
     * Re-fits each side on a sharper copy (long side ~1600 px): for points along the side, the strongest
     * gradient across it; a robust line fit through them; corners are the intersections.
     */
    private fun refineCorners(src: Mat, smallPts: Array<Point>, smallScale: Double): Array<Point> {
        val target = 1600.0
        val s2 = min(1.0, target / max(src.cols(), src.rows()))
        val gray = Mat()
        val tmp = Mat()
        if (s2 < 1) Imgproc.resize(src, tmp, Size(src.cols() * s2, src.rows() * s2), 0.0, 0.0, Imgproc.INTER_AREA) else src.copyTo(tmp)
        if (tmp.channels() >= 3) Imgproc.cvtColor(tmp, gray, Imgproc.COLOR_RGB2GRAY) else tmp.copyTo(gray)
        tmp.release()
        Imgproc.GaussianBlur(gray, gray, Size(5.0, 5.0), 0.0)
        val w = gray.cols(); val h = gray.rows()
        val g = ByteArray(w * h); gray.get(0, 0, g); gray.release()
        fun px(x: Int, y: Int) = (g[y.coerceIn(0, h - 1) * w + x.coerceIn(0, w - 1)].toInt() and 0xFF).toDouble()

        // small-image coordinates -> refine-image coordinates
        val k = s2 / smallScale
        val q = smallPts.map { Point(it.x * k, it.y * k) }.toTypedArray()
        val cx = q.sumOf { it.x } / 4; val cy = q.sumOf { it.y } / 4
        val diag = hypot(w.toDouble(), h.toDouble())
        val band = (diag * 0.012).roundToInt().coerceAtLeast(4)
        val fitted = arrayOfNulls<DoubleArray>(4)   // vx, vy, x0, y0
        for (i in 0..3) {
            val a = q[i]; val b = q[(i + 1) % 4]
            val len = dist(a, b)
            val tx = (b.x - a.x) / len; val ty = (b.y - a.y) / len
            var nx = -ty; var ny = tx
            val mx = (a.x + b.x) / 2; val my = (a.y + b.y) / 2
            if ((cx - mx) * nx + (cy - my) * ny > 0) { nx = -nx; ny = -ny }
            val pts = ArrayList<Point>()
            val n = 60
            for (j in 4 until n - 4) {   // keep away from the corners (fingers, rounded corners)
                val f = j.toDouble() / n
                val sx = a.x + (b.x - a.x) * f; val sy = a.y + (b.y - a.y) * f
                if (sx < 3 || sy < 3 || sx > w - 4 || sy > h - 4) continue
                var bestT = 0; var bestG = 0.0
                for (t in -band..band) {
                    val x = sx + nx * t; val y = sy + ny * t
                    if (x < 2 || y < 2 || x > w - 3 || y > h - 3) continue
                    val d = abs(px((x + nx * 1.5).roundToInt(), (y + ny * 1.5).roundToInt()) - px((x - nx * 1.5).roundToInt(), (y - ny * 1.5).roundToInt()))
                    if (d > bestG) { bestG = d; bestT = t }
                }
                if (bestG > 12) pts += Point(sx + nx * bestT, sy + ny * bestT)
            }
            if (pts.size >= 12) {
                val line = Mat()
                Imgproc.fitLine(MatOfPoint2f(*pts.toTypedArray()), line, Imgproc.DIST_HUBER, 0.0, 0.01, 0.01)
                val v = DoubleArray(4); for (r in 0..3) v[r] = line.get(r, 0)[0]
                fitted[i] = v; line.release()
            }
        }
        val res = Array(4) { i ->
            val l1 = fitted[(i + 3) % 4]; val l2 = fitted[i]
            val orig = q[i]
            if (l1 == null || l2 == null) orig else {
                val p = intersect(l1, l2)
                if (p == null || dist(p, orig) > diag * 0.03) orig else p
            }
        }
        // back to source coordinates
        return res.map { Point(it.x / s2, it.y / s2) }.toTypedArray()
    }

    private fun intersect(l1: DoubleArray, l2: DoubleArray): Point? {
        val (vx1, vy1, x1, y1) = l1.toList(); val (vx2, vy2, x2, y2) = l2.toList()
        val det = vx1 * vy2 - vy1 * vx2
        if (abs(det) < 1e-9) return null
        val t = ((x2 - x1) * vy2 - (y2 - y1) * vx2) / det
        return Point(x1 + vx1 * t, y1 + vy1 * t)
    }

    // ---------------------------------------------------------------- geometry

    private fun polyArea(p: Array<Point>): Double {
        var s = 0.0
        for (i in p.indices) { val a = p[i]; val b = p[(i + 1) % p.size]; s += a.x * b.y - b.x * a.y }
        return abs(s) / 2
    }

    private fun convex(p: Array<Point>): Boolean {
        var sign = 0
        for (i in 0..3) {
            val a = p[i]; val b = p[(i + 1) % 4]; val c = p[(i + 2) % 4]
            val z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
            val s = if (z > 0) 1 else if (z < 0) -1 else 0
            if (s == 0) return false
            if (sign == 0) sign = s else if (s != sign) return false
        }
        return true
    }

    fun order(p: Array<Point>): List<Point> {
        val cx = p.sumOf { it.x } / p.size; val cy = p.sumOf { it.y } / p.size
        // clockwise from the angle around the centre, starting at top-left
        val byAngle = p.sortedBy { atan2(it.y - cy, it.x - cx) }
        val start = byAngle.indices.minByOrNull { byAngle[it].x + byAngle[it].y }!!
        return List(4) { byAngle[(start + it) % 4] }
    }

    private fun dist(a: Point, b: Point) = hypot(a.x - b.x, a.y - b.y)
}
