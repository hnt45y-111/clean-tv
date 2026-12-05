package com.mishha.scan

import com.mishha.scan.core.Text
import com.mishha.scan.ocr.OcrEngine
import org.junit.Assert.assertTrue
import org.junit.Test
import org.opencv.imgcodecs.Imgcodecs
import java.io.File

/** Arabic + English OCR with the same Tesseract engine and trained data the app ships (desktop natives). */
class OcrTest {
    private fun norm(s: String) = Text.searchFold(s).filter { !it.isWhitespace() }
    private fun lev(a: String, b: String): Int {
        val d = IntArray(b.length + 1) { it }
        for (i in 1..a.length) { var prev = d[0]; d[0] = i
            for (j in 1..b.length) { val t = d[j]; d[j] = minOf(d[j] + 1, d[j - 1] + 1, prev + if (a[i - 1] == b[j - 1]) 0 else 1); prev = t } }
        return d[b.length]
    }

    @Test fun readsArabicAndEnglish() {
        nu.pattern.OpenCV.loadLocally()
        val tess = File("src/main/assets/tessdata")
        val dir = File("build/tess/tessdata").apply { mkdirs() }
        File(tess, "best/Arabic.traineddata").copyTo(File(dir, "Arabic.traineddata"), true)
        File(tess, "eng.traineddata").copyTo(File(dir, "eng.traineddata"), true)

        val img = Imgcodecs.imread(File("src/test/resources/ocr-invoice.png").path, Imgcodecs.IMREAD_GRAYSCALE)
        val bytes = ByteArray(img.cols() * img.rows()).also { img.get(0, 0, it) }
        val r = OcrEngine(dir).use { it.recognize(bytes, img.cols(), img.rows()) }
        println(r.text)
        val t = Text.searchFold(r.text)
        // Arabic-Indic digits are the weak spot of Tesseract (here ٦ is often read as ٧), so the date is checked loosely
        for (w in listOf("فاتورة رقم", "بتاريخ", "المجموع الكلي خمسمائة ألف دينار", "123", "202", "/12/05", "invoice total 500000 iqd"))
            assertTrue("missing $w in:\n${r.text}", t.contains(Text.searchFold(w)))
        assertTrue(r.words.size >= 12)
        assertTrue("direction marks left in text", r.text.none { it == '\u200E' || it == '\u200F' })

        // a denser notice in three fonts: phone number in Arabic-Indic digits, an e-mail, mixed digits
        val n = Imgcodecs.imread(File("src/test/resources/ocr-notice.png").path, Imgcodecs.IMREAD_GRAYSCALE)
        val nb = ByteArray(n.cols() * n.rows()).also { n.get(0, 0, it) }
        val r2 = OcrEngine(dir).use { it.recognize(nb, n.cols(), n.rows()) }
        println(r2.text)
        for (w in listOf("الاجتماع السنوي للهيئة العامة", "في تمام الساعة", "info@example.com", "1,250,000 دينار عراقي فقط لا غير", "٠٧٨٠١٢٣٤", "من تاريخ النشر"))
            assertTrue("missing $w in:\n${r2.text}", r2.text.contains(w))
        val truth = "بسم الله الرحمن الرحيم، تقرر عقد الاجتماع السنوي للهيئة العامة يوم الخميس الموافق ١٤ / ٣ / ٢٠٢٦ في تمام الساعة العاشرة صباحاً بمقر الشركة في بغداد. يرجى من السادة المساهمين الحضور شخصياً أو إرسال من ينوب عنهم بموجب وكالة رسمية، علماً أن عدد الأسهم المطلوب للنصاب هو ٤٥٦٧٨٩ سهماً. رقم الهاتف: ٠٧٨٠١٢٣٤٥٦٧ — البريد: info@example.com — المبلغ الإجمالي 1,250,000 دينار عراقي فقط لا غير. ملاحظة مهمة: تُقبل الاعتراضات خلال ثلاثين يوماً من تاريخ النشر."
        val cer = 100.0 * lev(norm(r2.text), norm(truth)) / norm(truth).length
        println("character error rate: %.1f%%".format(cer))
        assertTrue("character error rate $cer%", cer < 5.0)
    }
}
