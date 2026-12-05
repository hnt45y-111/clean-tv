package com.mishha.scan

import com.mishha.scan.image.DocDetector
import com.mishha.scan.image.Filters
import org.junit.Assert.*
import org.junit.BeforeClass
import org.junit.Test
import org.opencv.core.*
import org.opencv.imgcodecs.Imgcodecs
import org.opencv.imgproc.Imgproc
import java.io.File
import java.util.Random
import kotlin.math.abs
import kotlin.math.hypot

/** Page detection, straightening and filters on generated photos (OpenCV desktop natives). */
class VisionTest {
    companion object { @BeforeClass @JvmStatic fun load() { nu.pattern.OpenCV.loadLocally() } }
    private val out = File("build/test-out/vision").apply { mkdirs() }
    private val doc: Mat by lazy { Mat().also { Imgproc.cvtColor(Imgcodecs.imread("src/test/resources/doc.png"), it, Imgproc.COLOR_BGR2RGB) } }

    private fun background(rnd: Random, w: Int, h: Int): Mat {
        val m = Mat(h, w, CvType.CV_8UC3)
        when (rnd.nextInt(4)) {
            0 -> { // wood-like stripes
                m.setTo(Scalar(205.0 + rnd.nextInt(30), 160.0 + rnd.nextInt(30), 110.0 + rnd.nextInt(30)))
                for (x in 0 until w step 6 + rnd.nextInt(10)) Imgproc.line(m, Point(x.toDouble(), 0.0), Point(x + rnd.nextInt(80) - 40.0, h.toDouble()), Scalar(170.0, 125.0, 80.0), 2 + rnd.nextInt(3))
            }
            1 -> m.setTo(Scalar(200.0 + rnd.nextInt(30), 205.0 + rnd.nextInt(30), 210.0 + rnd.nextInt(30)))   // light table
            2 -> m.setTo(Scalar(40.0 + rnd.nextInt(60), 40.0 + rnd.nextInt(60), 45.0 + rnd.nextInt(60)))      // dark
            else -> { // clutter
                m.setTo(Scalar(110.0, 110.0, 115.0))
                repeat(60) { Imgproc.line(m, Point(rnd.nextInt(w).toDouble(), rnd.nextInt(h).toDouble()), Point(rnd.nextInt(w).toDouble(), rnd.nextInt(h).toDouble()),
                    Scalar(rnd.nextInt(255).toDouble(), rnd.nextInt(255).toDouble(), rnd.nextInt(255).toDouble()), 2 + rnd.nextInt(8)) }
            }
        }
        val noise = Mat(h, w, CvType.CV_8UC3); Core.randn(noise, 0.0, 6.0); Core.add(m, noise, m); noise.release()
        return m
    }

    /** A random photo of the page; returns the photo and the true corners (pixels). */
    private fun photo(rnd: Random): Pair<Mat, List<Point>> {
        val w = 1200; val h = 1600
        val img = background(rnd, w, h)
        val cx = w / 2.0 + rnd.nextGaussian() * 60; val cy = h / 2.0 + rnd.nextGaussian() * 80
        val pw = 760.0 + rnd.nextInt(320); val ph = pw * 1.414
        val ang = Math.toRadians(rnd.nextGaussian() * 12)
        val base = listOf(Point(-pw / 2, -ph / 2), Point(pw / 2, -ph / 2), Point(pw / 2, ph / 2), Point(-pw / 2, ph / 2)).map { p ->
            // rotate, then a random perspective squeeze of each corner
            val x = p.x * kotlin.math.cos(ang) - p.y * kotlin.math.sin(ang); val y = p.x * kotlin.math.sin(ang) + p.y * kotlin.math.cos(ang)
            Point(cx + x + rnd.nextGaussian() * 45, cy + y + rnd.nextGaussian() * 45)
        }
        val m = Imgproc.getPerspectiveTransform(MatOfPoint2f(Point(0.0, 0.0), Point(doc.cols().toDouble(), 0.0), Point(doc.cols().toDouble(), doc.rows().toDouble()), Point(0.0, doc.rows().toDouble())), MatOfPoint2f(*base.toTypedArray()))
        val warped = Mat(); Imgproc.warpPerspective(doc, warped, m, Size(w.toDouble(), h.toDouble()))
        val mask = Mat.zeros(h, w, CvType.CV_8U); Imgproc.fillConvexPoly(mask, MatOfPoint(*base.map { Point(it.x, it.y) }.toTypedArray()), Scalar(255.0))
        warped.copyTo(img, mask)
        // a shadow (mostly neutral, slightly tinted like real light)
        val shade = Mat(h, w, CvType.CV_8UC3, Scalar(0.0, 0.0, 0.0))
        Imgproc.rectangle(shade, Point(0.0, 0.0), Point(rnd.nextInt(w).toDouble(), h.toDouble()), rnd.nextInt(70).toDouble().let { v -> Scalar(v, v * (0.9 + rnd.nextDouble() * 0.2), v * (0.9 + rnd.nextDouble() * 0.2)) }, -1)
        Imgproc.GaussianBlur(shade, shade, Size(201.0, 201.0), 0.0); Core.subtract(img, shade, img)
        // sometimes a finger over a corner
        if (rnd.nextInt(4) == 0) { val c = base[rnd.nextInt(4)]; Imgproc.ellipse(img, c, Size(70.0, 200.0), rnd.nextInt(180).toDouble(), 0.0, 360.0, Scalar(205.0, 150.0, 120.0), -1) }
        Imgproc.GaussianBlur(img, img, Size(0.0, 0.0), 1.0)
        return img to base
    }

    @Test fun detectsPagesInRandomPhotos() {
        File(out, "bench").deleteRecursively()
        val rnd = Random(42)
        var ok = 0; val n = 30
        val errs = ArrayList<Double>()
        repeat(n) { i ->
            val (img, truth) = photo(rnd)
            val q = DocDetector.detect(img)
            val err = if (q == null) 100.0 else q.scaled(img.cols().toDouble(), img.rows().toDouble()).zip(truth).maxOf { (a, b) ->
                hypot(a.x - b.x.coerceIn(0.0, img.cols() - 1.0), a.y - b.y.coerceIn(0.0, img.rows() - 1.0)) } / hypot(img.cols().toDouble(), img.rows().toDouble()) * 100
            errs += err
            if (err < 1.5) ok++ else {
                // for the benchmark tool: the photo (BGR on disk) and its true corners
                val bench = File(out, "bench/synth").apply { mkdirs() }
                Imgcodecs.imwrite(File(bench, "miss$i.jpg").path, Mat().also { Imgproc.cvtColor(img, it, Imgproc.COLOR_RGB2BGR) })
                File(bench, "gt.json").appendText("\"miss$i\": [" + truth.joinToString(", ") { "[%.5f, %.5f]".format(it.x / img.cols(), it.y / img.rows()) } + "]]\n")
            }
        }
        println("page found within 1.5% of the diagonal: $ok / $n; errors " + errs.joinToString { "%.2f".format(it) })
        assertTrue("only $ok of $n pages found", ok >= n * 0.9)
    }

    @Test fun noPageInFlatScan() {
        // a flat scan of a page has no outline to find
        assertNull(DocDetector.detect(doc))
    }

    @Test fun straightensTiltedTextWithoutOutline() {
        for (deg in listOf(-9.0, -3.0, 5.0, 12.0)) {
            val tilted = Filters.rotateFree(doc, deg)
            val a = Filters.textAngle(tilted)
            assertNotNull("no angle for $deg", a)
            // the measured tilt undoes the rotation
            val back = Filters.rotateFree(tilted, a!!)
            val residual = Filters.textAngle(back) ?: 0.0
            println("rotated $deg -> measured $a, residual $residual")
            assertTrue("rotated $deg, measured $a", abs(a + deg) < 0.6)
        }
        assertNull(Filters.textAngle(doc))
    }

    @Test fun moireFoundOnScreenPhotoOnly() {
        // a screen: the page through an RGB sub-pixel grid, then resampled like a camera does
        val big = Mat(); Imgproc.resize(doc, big, Size(), 2.0, 2.0, Imgproc.INTER_NEAREST)
        val grid = Mat(big.size(), CvType.CV_8UC3)
        val row = ByteArray(big.cols() * 3) { i -> val px = i / 3; val ch = i % 3; if (px % 3 == ch) 255.toByte() else 90.toByte() }
        for (y in 0 until big.rows()) grid.put(y, 0, row)
        Core.multiply(big, grid, big, 1.0 / 255)
        val screen = Mat(); Imgproc.resize(big, screen, Size(), 0.43, 0.43, Imgproc.INTER_LINEAR)
        val lvScreen = Filters.moireLevel(screen); val lvPaper = Filters.moireLevel(doc)
        println("moire: screen $lvScreen, paper $lvPaper")
        assertTrue(lvScreen > 2.2 && lvPaper < 2.2)
        val cleaned = Filters.apply(screen, "enhanced")
        Imgcodecs.imwrite(File(out, "screen-before.png").path, screen.let { m -> Mat().also { Imgproc.cvtColor(m, it, Imgproc.COLOR_RGB2BGR) } })
        Imgcodecs.imwrite(File(out, "screen-after.png").path, cleaned.let { m -> Mat().also { Imgproc.cvtColor(m, it, Imgproc.COLOR_RGB2BGR) } })
        assertTrue(Filters.moireLevel(cleaned) < lvScreen)
    }

    @Test fun filtersAndAdjustments() {
        val (img, corners) = photo(Random(7))
        val q = DocDetector.detect(img)!!
        val flat = Filters.warp(img, q)
        for (f in Filters.ALL + listOf("enhanced;b=20;c=30;s=60;k=50", "bw;c=40")) {
            val r = Filters.apply(flat, f)
            Imgcodecs.imwrite(File(out, "filter-${f.replace(';', '_')}.jpg").path, Mat().also { Imgproc.cvtColor(r, it, Imgproc.COLOR_RGB2BGR) })
            assertFalse(r.empty())
        }
        // the magic filter makes paper white even under a shadow
        val g = Mat(); Imgproc.cvtColor(Filters.apply(flat, "enhanced"), g, Imgproc.COLOR_RGB2GRAY)
        val margin = g.submat(g.rows() / 2, g.rows() / 2 + 30, 10, 40)
        assertTrue("paper not white: ${Core.mean(margin).`val`[0]}", Core.mean(margin).`val`[0] > 235)
        assertEquals("enhanced;b=5;c=0;s=0;k=0", Filters.encode("enhanced", Filters.Adjust(brightness = 5)))
        assertEquals(Filters.Adjust(5, 0, 0, 0), Filters.adjustOf("enhanced;b=5;c=0;s=0;k=0"))
        assertEquals("bw", Filters.base("bw;c=40"))
        val card = Filters.idCardPage(flat, flat)
        assertEquals(2480, card.cols()); assertEquals(3508, card.rows())
        corners.size
    }
}
