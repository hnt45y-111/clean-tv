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
import kotlin.math.abs

/** Edge detection and filters on synthetic photos (OpenCV desktop natives). */
class VisionTest {
    companion object { @BeforeClass @JvmStatic fun load() { nu.pattern.OpenCV.loadLocally() } }
    private val out = File("build/test-out").apply { mkdirs() }

    /** A white page with text lines, in perspective on a wood-coloured table with a shadow. */
    private fun photo(): Pair<Mat, List<Point>> {
        val w = 1200; val h = 1600
        val img = Mat(h, w, CvType.CV_8UC3, Scalar(70.0, 110.0, 150.0))
        Core.randn(img, 110.0, 18.0)
        Imgproc.GaussianBlur(img, img, Size(5.0, 5.0), 0.0)
        val corners = listOf(Point(230.0, 210.0), Point(980.0, 260.0), Point(1050.0, 1380.0), Point(160.0, 1330.0))
        val page = Mat(1123, 794, CvType.CV_8UC3, Scalar(245.0, 245.0, 242.0))
        for (i in 0 until 30) Imgproc.line(page, Point(80.0, 120.0 + i * 30), Point(700.0 - (i % 3) * 90, 120.0 + i * 30), Scalar(40.0, 40.0, 40.0), 6)
        val src = MatOfPoint2f(Point(0.0, 0.0), Point(794.0, 0.0), Point(794.0, 1123.0), Point(0.0, 1123.0))
        val m = Imgproc.getPerspectiveTransform(src, MatOfPoint2f(*corners.toTypedArray()))
        val warped = Mat(); Imgproc.warpPerspective(page, warped, m, Size(w.toDouble(), h.toDouble()))
        val mask = Mat.zeros(h, w, CvType.CV_8U); Imgproc.fillConvexPoly(mask, MatOfPoint(*corners.toTypedArray()), Scalar(255.0))
        warped.copyTo(img, mask)
        // soft shadow over the left part
        val shade = Mat(h, w, CvType.CV_8UC3, Scalar(0.0, 0.0, 0.0))
        Imgproc.rectangle(shade, Point(0.0, 0.0), Point(500.0, h.toDouble()), Scalar(70.0, 70.0, 70.0), -1)
        Imgproc.GaussianBlur(shade, shade, Size(301.0, 301.0), 0.0)
        Core.subtract(img, shade, img)
        return img to corners
    }

    @Test fun detectsPageCornersAndFlattens() {
        val (img, corners) = photo()
        Imgcodecs.imwrite(File(out, "photo.jpg").path, img)
        val gray = Mat(); Imgproc.cvtColor(img, gray, Imgproc.COLOR_BGR2GRAY)
        val q = DocDetector.detect(gray)
        assertNotNull("no page found", q)
        val pts = q!!.scaled(img.cols().toDouble(), img.rows().toDouble())
        for ((a, b) in pts.zip(corners)) assertTrue("corner $a vs $b", abs(a.x - b.x) < 25 && abs(a.y - b.y) < 25)
        val flat = Filters.warp(img, q)
        assertTrue(flat.rows() > flat.cols())
        for (f in listOf("original", "enhanced", "noshadow", "gray", "bw")) {
            val r = Filters.apply(flat, f)
            Imgcodecs.imwrite(File(out, "filter-$f.jpg").path, r)
            assertFalse(r.empty())
        }
        val bw = Filters.apply(flat, "bw")
        val g = if (bw.channels() == 1) bw else Mat().also { Imgproc.cvtColor(bw, it, Imgproc.COLOR_BGR2GRAY) }
        // background (also under the shadow) must come out white
        val corner = g.submat(20, 60, 20, 60)
        assertTrue("shadow not removed: ${Core.mean(corner).`val`[0]}", Core.mean(corner).`val`[0] > 200)
        val card = Filters.idCardPage(flat, flat)
        assertEquals(2480, card.cols()); assertEquals(3508, card.rows())
    }
}
