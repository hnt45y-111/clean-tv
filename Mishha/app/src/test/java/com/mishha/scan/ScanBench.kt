package com.mishha.scan

import com.mishha.scan.image.DocDetector
import com.mishha.scan.image.Filters
import com.mishha.scan.image.Quad
import org.junit.Test
import org.opencv.core.*
import org.opencv.imgcodecs.Imgcodecs
import org.opencv.imgproc.Imgproc
import java.io.File
import kotlin.math.hypot

/** Benchmark on real and synthetic photos (run with SCAN_BENCH=<dir>): corner error and overlay pictures. */
class ScanBench {
    @Test fun bench() {
        val dir = File(System.getenv("SCAN_BENCH") ?: return)
        nu.pattern.OpenCV.loadLocally()
        val out = File(dir, "out").apply { deleteRecursively(); mkdirs() }
        val gt = File(dir, "synth/gt.json").takeIf { it.exists() }?.readText()?.let { parseGt(it) } ?: emptyMap()
        val files = (dir.listFiles()!!.toList() + File(dir, "synth").listFiles().orEmpty()).filter { it.extension.lowercase() in setOf("jpg", "jpeg", "png") }.sortedBy { it.name }
        val filter = System.getenv("SCAN_FILTER") ?: "enhanced"
        for (f in files) {
            val img = Imgcodecs.imread(f.path, Imgcodecs.IMREAD_COLOR)   // BGR, EXIF applied by imread
            val rgb = Mat(); Imgproc.cvtColor(img, rgb, Imgproc.COLOR_BGR2RGB)
            val gray = Mat(); Imgproc.cvtColor(img, gray, Imgproc.COLOR_BGR2GRAY)
            val t0 = System.nanoTime()
            val q = DocDetector.detect(rgb)
            val ms = (System.nanoTime() - t0) / 1_000_000
            val name = f.nameWithoutExtension
            var line = "%-20s %4dms ".format(name, ms) + if (q == null) "NONE" else "found"
            gt[name]?.let { g ->
                val diag = hypot(img.cols().toDouble(), img.rows().toDouble())
                val err = if (q == null) Double.NaN else q.pts.zip(g).maxOf { (a, b) -> hypot((a.x - b.first.coerceIn(0.0, 1.0)) * img.cols(), (a.y - b.second.coerceIn(0.0, 1.0)) * img.rows()) } / diag * 100
                line += "  err=%.2f%% of diagonal".format(err)
            }
            println(line)
            if (System.getenv("SCAN_DEBUG") == name) {
                val (cands, sw, _) = DocDetector.debugCandidates(rgb)
                val k = sw.toDouble() / img.cols()
                val dbg = img.clone()
                val colors = listOf(Scalar(0.0, 220.0, 0.0), Scalar(0.0, 0.0, 255.0), Scalar(255.0, 0.0, 0.0))
                cands.take(3).forEachIndexed { ci, (p, sc) ->
                    println("  #$ci score=%.3f ".format(sc) + p.joinToString(" ") { "(%.0f,%.0f)".format(it.x, it.y) })
                    for (i in 0..3) Imgproc.line(dbg, Point(p[i].x / k, p[i].y / k), Point(p[(i + 1) % 4].x / k, p[(i + 1) % 4].y / k), colors[ci], 8 - ci * 2)
                }
                Imgcodecs.imwrite(File(out, "$name-dbg.jpg").path, dbg)
                Imgcodecs.imwrite(File(out, "$name-edges.png").path, DocDetector.debugEdges(rgb))
            }
            if (System.getenv("SCAN_DEBUG") == name) gt[name]?.let { g ->
                Imgcodecs.imwrite(File(out, "$name-edges.png").path, DocDetector.debugEdges(rgb))
                val (cands, sw, nLine) = DocDetector.debugCandidates(rgb)
                val k = sw.toDouble() / img.cols()
                println("  ${cands.size} candidates ($nLine from lines)")
                fun e(p: Array<Point>) = DocDetector.order(p).zip(g).maxOf { (a, b) -> hypot(a.x / k / img.cols() - b.first.coerceIn(0.0, 1.0), a.y / k / img.rows() - b.second.coerceIn(0.0, 1.0)) } * 100
                cands.take(8).forEach { (p, sc) -> println("  score=%.3f err=%.2f".format(sc, e(p))) }
                val bestTrue = cands.minByOrNull { e(it.first) }
                bestTrue?.let { println("  closest to truth: score=%.3f err=%.2f rank=%d".format(it.second, e(it.first), cands.indexOf(it))) }
            }
            // overlay + result
            val ov = img.clone()
            q?.let { val p = it.scaled(img.cols().toDouble(), img.rows().toDouble()); for (i in 0..3) Imgproc.line(ov, p[i], p[(i + 1) % 4], Scalar(0.0, 220.0, 60.0), maxOf(4, img.cols() / 300)) }
            gt[name]?.let { g -> val p = g.map { Point(it.first * img.cols(), it.second * img.rows()) }; for (i in 0..3) Imgproc.line(ov, p[i], p[(i + 1) % 4], Scalar(255.0, 60.0, 0.0), maxOf(2, img.cols() / 600)) }
            val small = Mat(); Imgproc.resize(ov, small, Size(), 600.0 / maxOf(ov.cols(), ov.rows()), 600.0 / maxOf(ov.cols(), ov.rows()))
            Imgcodecs.imwrite(File(out, "$name-a.jpg").path, small)
            val warped = Filters.warp(rgb, q ?: Quad.FULL)
            val res = Filters.apply(warped, filter)
            val bgr = Mat(); Imgproc.cvtColor(res, bgr, Imgproc.COLOR_RGB2BGR)
            Imgcodecs.imwrite(File(out, "$name-b.jpg").path, bgr)
        }
    }

    private fun parseGt(s: String): Map<String, List<Pair<Double, Double>>> =
        Regex("\"(\\w+)\":\\s*\\[(.*?)\\]\\s*\\]", RegexOption.DOT_MATCHES_ALL).findAll(s).associate { m ->
            val nums = Regex("-?[0-9.]+(e-?[0-9]+)?").findAll(m.groupValues[2]).map { it.value.toDouble() }.toList()
            m.groupValues[1] to nums.chunked(2).map { it[0] to it[1] }
        }
}
