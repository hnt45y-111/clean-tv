package com.mishha.scan

import androidx.test.core.app.ApplicationProvider
import android.content.Context
import com.mishha.scan.convert.*
import com.mishha.scan.core.Storage
import com.mishha.scan.pdf.*
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** PDF engine on Android classes (Robolectric): searchable Arabic PDF, password, merge/split/reorder, compress, edit, Office -> PDF. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class PdfTest {
    private lateinit var ctx: Context
    private val out = File("build/test-out/pdf").apply { mkdirs() }

    @Before fun setUp() {
        ctx = ApplicationProvider.getApplicationContext()
        PDFBoxResourceLoader.init(ctx)
        Storage.init(ctx)
    }

    private fun page(): File {
        val img = File(out, "page.jpg"); File("src/test/resources/page.jpg").copyTo(img, true)
        // the OCR words of the first line, right to left as Tesseract gives them (logical order)
        Words.save(img, listOf(
            Word(1640, 60, 1840, 125, 0, "فاتورة"), Word(1540, 60, 1630, 125, 0, "رقم"),
            Word(1460, 60, 1530, 125, 0, "١٢٣"), Word(1330, 60, 1450, 125, 0, "بتاريخ"),
            Word(1280, 270, 1840, 330, 2, "Invoice total 500000 IQD")
        ))
        return img
    }

    @Test fun searchableEncryptedPdf_andPageTools() {
        val img = page()
        val pdf = File(out, "scan.pdf")
        PdfMaker.fromImages(ctx, listOf(img, img), pdf, ExportOptions(password = "1234", watermarkText = "سري", brandMark = true))
        assertTrue(PdfDocs.isEncrypted(pdf))
        try { PdfDocs.open(pdf).close(); fail("opened without password") } catch (e: PasswordRequired) {}
        PdfDocs.open(pdf, "1234").use { d ->
            assertEquals(2, d.numberOfPages)
            val text = PdfText(d).plainText(0)
            println(text)
            for (w in listOf("فاتورة", "رقم", "بتاريخ", "Invoice total 500000 IQD", "Scanned with Mishha Scan")) assertTrue("missing $w in $text", text.contains(w))
            // the watermark is drawn rotated, so text extraction breaks it over lines
            assertTrue(text, text.filter { !it.isWhitespace() }.contains("سري"))
            // words must come out in logical (reading) order
            assertTrue(text, text.indexOf("فاتورة") < text.indexOf("بتاريخ"))
        }
        // the invisible OCR layer must not leave "invisible" on for the watermark and the mark drawn after it
        PdfDocs.open(pdf, "1234").use { d ->
            val ops = com.tom_roush.pdfbox.pdfparser.PDFStreamParser(d.getPage(0)).apply { parse() }.tokens
            var invisible = false; var depth = 0; var invisibleDepth = -1; var visibleText = 0
            for ((i, t) in ops.withIndex()) if (t is com.tom_roush.pdfbox.contentstream.operator.Operator) when (t.name) {
                "q" -> depth++
                "Q" -> { if (depth == invisibleDepth) { invisible = false; invisibleDepth = -1 }; depth-- }
                "Tr" -> { val mode = (ops[i - 1] as com.tom_roush.pdfbox.cos.COSNumber).intValue(); invisible = mode == 3; if (invisible) invisibleDepth = depth }
                "Tj", "TJ" -> if (!invisible) visibleText++
            }
            assertTrue("watermark and mark are drawn invisible", visibleText >= 2)
        }
        val open = File(out, "open.pdf"); PdfDocs.unlock(pdf, open, "1234")
        assertFalse(PdfDocs.isEncrypted(open))

        val merged = File(out, "merged.pdf"); PdfDocs.merge(listOf(open, open), merged)
        assertEquals(4, PdfDocs.pageCount(merged))
        val parts = PdfDocs.split(merged, listOf(1..1, 2..4), out, "part")
        assertEquals(listOf(1, 3), parts.map { PdfDocs.pageCount(it) })
        val re = File(out, "reordered.pdf"); PdfDocs.rearrange(merged, re, listOf(3, 0), mapOf(3 to 90))
        PdfDocs.open(re).use { assertEquals(2, it.numberOfPages); assertEquals(90, it.getPage(0).rotation) }
        val small = File(out, "small.pdf"); PdfDocs.compress(merged, small, 1000, 0.5f)
        println("compress ${merged.length()} -> ${small.length()}")
        assertTrue(small.length() < merged.length())
    }

    @Test fun editPdf_addsArabicTextAndWhiteout() {
        val src = File(out, "plain.pdf"); PdfMaker.fromImages(ctx, listOf(page()), src)
        val edited = File(out, "edited.pdf")
        PdfEdit.applyToPdf(ctx, src, edited, mapOf(0 to listOf(
            Overlay.WhiteoutO(0.1f, 0.5f, 0.3f, 0.06f),
            Overlay.TextO("تم التوقيع بتاريخ ٢٠٢٦/١٢/٠٥", 0.1f, 0.5f, 0.5f, 0.06f),
            Overlay.HighlightO(0.5f, 0.1f, 0.4f, 0.08f),
            Overlay.NoteO("راجع المبلغ", 0.8f, 0.3f)
        )))
        PdfDocs.open(edited).use { d ->
            val t = PdfText(d).plainText(0)
            println(t)
            assertTrue(t, t.contains("تم التوقيع بتاريخ"))
            assertEquals(1, d.getPage(0).annotations.size)
        }
    }

    /** Word/Excel -> PDF: the readers are checked here; the drawing step uses android.graphics.pdf.PdfDocument, which Robolectric does not implement. */
    @Test fun wordAndExcelReaders() {
        OfficeTest().writeOfficeFiles()
        val d = DocxReader.read(File("build/test-out/invoice.docx"))
        assertTrue(d.rtl)
        assertEquals("فاتورة ضريبية", (d.blocks.first() as Block.Heading).text)
        val t = d.blocks.filterIsInstance<Block.Table>().first()
        assertEquals(listOf("حبر", "3", "15000"), t.rows[2])
        val x = XlsxReader.read(File("build/test-out/invoice.xlsx"))
        val xt = x.blocks.filterIsInstance<Block.Table>().first()
        assertEquals(listOf("المادة", "الكمية", "السعر"), xt.rows[0])
        assertEquals("2500", xt.rows[1][2])
    }
}
