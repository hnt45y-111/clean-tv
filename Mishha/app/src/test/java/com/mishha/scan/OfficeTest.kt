package com.mishha.scan

import com.mishha.scan.convert.*
import org.junit.Assert.*
import org.junit.Test
import java.io.File

/** Builds a synthetic Arabic invoice page and writes Word/Excel/PowerPoint files; files are checked by python tools afterwards. */
class OfficeTest {
    private val out = File("build/test-out").apply { mkdirs() }

    private fun word(t: String, x1: Float, y: Float, size: Float = 11f, bold: Boolean = false, line: Int): TextItem {
        val w = t.length * size * 0.5f
        return TextItem(t, x1 - w, y, x1, y + size, size, bold, line)
    }

    /** Right-aligned RTL page: a title, a paragraph, a 3-column table, a numbered list. */
    fun invoicePage(): PageLayout {
        val items = ArrayList<TextItem>()
        var line = 0
        fun rtlLine(words: List<String>, right: Float, y: Float, size: Float = 11f, bold: Boolean = false) {
            var x = right
            for (w in words) { val it = word(w, x, y, size, bold, line); items += it; x = it.x0 - size * 0.3f }
            line++
        }
        rtlLine(listOf("فاتورة", "ضريبية"), 540f, 60f, 22f, true)
        rtlLine(listOf("شركة", "النور", "للتجارة", "العامة", "في", "بغداد", "وتقدم", "خدمات", "التوريد"), 540f, 110f)
        rtlLine(listOf("والتركيب", "لجميع", "المحافظات", "بأسعار", "مناسبة"), 540f, 124f)
        val rows = listOf(listOf("المادة", "الكمية", "السعر"), listOf("ورق", "10", "2500"), listOf("حبر", "3", "15000"), listOf("دفتر", "7", "1250"))
        rows.forEachIndexed { r, row ->
            val y = 170f + r * 22f
            listOf(540f, 380f, 220f).zip(row).forEach { (x, t) -> items += word(t, x, y, 11f, r == 0, line) }
            line++
        }
        rtlLine(listOf("1.", "الدفع", "نقداً", "عند", "الاستلام"), 540f, 290f)
        rtlLine(listOf("2.", "الضمان", "سنة", "واحدة"), 540f, 306f)
        return LayoutAnalyzer.analyze(items, 595f, 842f)
    }

    @Test fun analyze_findsHeadingTableAndList() {
        val p = invoicePage()
        assertTrue(p.rtl)
        val kinds = p.blocks.map { it::class.simpleName }
        println(p.blocks.joinToString("\n"))
        assertTrue(kinds.toString(), p.blocks.first() is Block.Heading)
        val table = p.blocks.filterIsInstance<Block.Table>().single()
        assertEquals(4, table.rows.size)
        assertEquals(listOf("المادة", "الكمية", "السعر"), table.rows[0])
        assertEquals(listOf("حبر", "3", "15000"), table.rows[2])
        assertTrue(p.blocks.filterIsInstance<Block.Para>().any { it.list })
    }

    @Test fun writeOfficeFiles() {
        val pages = listOf(invoicePage(), invoicePage())
        File(out, "invoice.docx").outputStream().use { DocxWriter.write(pages, "فاتورة", it) }
        File(out, "invoice.xlsx").outputStream().use { XlsxWriter.write(pages, "فاتورة", it) }
        File(out, "invoice.pptx").outputStream().use { PptxWriter.write(pages, "فاتورة", it) }
        assertTrue(File(out, "invoice.docx").length() > 1000)
    }
}
