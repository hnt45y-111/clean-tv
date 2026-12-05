package com.mishha.scan

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.mishha.scan.convert.Converter
import com.mishha.scan.core.Storage
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import kotlinx.coroutines.runBlocking
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import java.text.Normalizer

/** Word accuracy of PDF text extraction. PDF_BENCH=<dir> holding x.pdf and x.txt (the true text). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class PdfTextBench {
    @Test fun bench() {
        val dir = System.getenv("PDF_BENCH")?.let(::File)
        assumeTrue(dir != null && dir.isDirectory)
        val ctx: Context = ApplicationProvider.getApplicationContext()
        PDFBoxResourceLoader.init(ctx); Storage.init(ctx)
        val out = File(dir, "out").apply { mkdirs() }
        for (pdf in dir!!.listFiles { f -> f.extension == "pdf" }!!.sorted()) {
            val gt = File(dir, pdf.nameWithoutExtension + ".txt").takeIf { it.exists() }?.readText() ?: continue
            val layouts = runBlocking { Converter.pdfLayouts(ctx, pdf, ocrScans = System.getenv("PDF_OCR") != null) }
            val text = Converter.plainText(layouts)
            File(out, pdf.nameWithoutExtension + ".txt").writeText(text)
            val (acc, missing) = TextScore.wordAccuracy(gt, text)
            println("    %-14s words %5.1f%%   missing: %s".format(pdf.nameWithoutExtension, acc * 100, missing.take(14).joinToString(" ")))
        }
    }
}

object TextScore {
    fun words(s: String, harakat: Boolean = true): List<String> = Normalizer.normalize(s, Normalizer.Form.NFKC)
        .replace(Regex(if (harakat) "[\\u0640]" else "[\\u0640\\u064B-\\u0652\\u0670]"), "")
        .split(Regex("[\\s\\p{Punct}،؛؟«»]+")).filter { it.isNotBlank() }

    /** Share of the true words found in the extracted text (as a multiset), and the ones not found. */
    fun wordAccuracy(truth: String, got: String, harakat: Boolean = true): Pair<Double, List<String>> {
        val bag = HashMap<String, Int>(); for (w in words(got, harakat)) bag[w] = (bag[w] ?: 0) + 1
        val t = words(truth, harakat); val missing = ArrayList<String>()
        var ok = 0
        for (w in t) { val n = bag[w] ?: 0; if (n > 0) { ok++; bag[w] = n - 1 } else missing += w }
        return ok.toDouble() / t.size.coerceAtLeast(1) to missing
    }
}

/** PDF -> text on a Word-style (LibreOffice) PDF with harakat, shadda and lam-alef, and a Chrome PDF; every word must come back. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class PdfTextAccuracyTest {
    @Test fun everyWordInReadingOrder() {
        val ctx: Context = ApplicationProvider.getApplicationContext()
        PDFBoxResourceLoader.init(ctx); Storage.init(ctx)
        val dir = File("src/test/resources/pdftext")
        val expect = mapOf(
            "lo-noto" to listOf("الأداء", "يسرّنا أن نقدّم", "قدرها 12.5% عن", "(شارع الجزائر) بتاريخ 15/11/2026.",
                "Our new ERP system (version 4.2) went live on 3 November.", "وَقُلْ رَبِّ زِدْنِي عِلْمًا", "Router TP-Link"),
            "chrome" to listOf("١. الدفع نقداً", "٣. Delivery is free inside Baghdad for orders above 250,000 IQD.", "ورق طباعة A4"))
        for ((name, lines) in expect) {
            val text = Converter.plainText(runBlocking { Converter.pdfLayouts(ctx, File(dir, "$name.pdf"), ocrScans = false) })
            val (acc, missing) = TextScore.wordAccuracy(File(dir, "$name.txt").readText(), text)
            org.junit.Assert.assertTrue("$name: ${acc * 100}% missing $missing\n$text", acc == 1.0)
            for (line in lines) org.junit.Assert.assertTrue("$name: missing «$line» in\n$text", text.contains(line))
        }
    }
}
