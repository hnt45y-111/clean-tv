package com.mishha.scan

import com.mishha.scan.ocr.OcrEngine
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.opencv.imgcodecs.Imgcodecs
import java.io.File

/** OCR word accuracy on rendered scans. SCANPDF_BENCH=<dir> with name-<dpi>.png and scan-name.txt. */
class ScanPdfBench {
    @Test fun bench() {
        val dir = System.getenv("SCANPDF_BENCH")?.let(::File); assumeTrue(dir != null)
        nu.pattern.OpenCV.loadLocally()
        val tess = File("src/main/assets/tessdata")
        val td = File("build/tess/tessdata").apply { mkdirs() }
        File(tess, "best/Arabic.traineddata").copyTo(File(td, "Arabic.traineddata"), true)
        File(tess, "eng.traineddata").copyTo(File(td, "eng.traineddata"), true)
        OcrEngine(td).use { eng ->
            for (png in dir!!.listFiles { f -> f.extension == "png" }!!.sorted()) {
                val name = png.nameWithoutExtension.substringBeforeLast('-'); val dpi = png.nameWithoutExtension.substringAfterLast('-').toInt()
                val gt = File(dir, "scan-$name.txt").readText()
                val img = Imgcodecs.imread(png.path, Imgcodecs.IMREAD_GRAYSCALE)
                val b = ByteArray(img.cols() * img.rows()).also { img.get(0, 0, it) }
                for (claimed in listOf(dpi)) {
                    val t0 = System.currentTimeMillis()
                    val r = eng.recognize(b, img.cols(), img.rows(), claimed)
                    val (acc, miss) = TextScore.wordAccuracy(gt, r.text, harakat = false)
                    File(dir, "out-$name-$dpi.txt").writeText(r.text)
                    println("    %-8s render %d dpi, told %d: words %5.1f%%  %5d ms  missing: %s".format(name, dpi, claimed, acc * 100, System.currentTimeMillis() - t0, miss.take(12).joinToString(" ")))
                }
            }
        }
    }
}
