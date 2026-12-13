package com.mishha.scan

import com.mishha.scan.convert.*
import org.junit.Assert.*
import org.junit.Test
import java.io.File

/** Opens Word, Excel and PowerPoint files made by other programs, edits them and reads them back. */
class OfficeEditTest {
    private val out = File("build/test-out/office").apply { mkdirs() }
    private fun res(name: String) = File(out, "in-$name").also { f -> javaClass.getResourceAsStream("/office/$name")!!.use { i -> f.outputStream().use { i.copyTo(it) } } }

    @Test fun word() {
        val d = DocxDoc(res("sample.docx"))
        val ps = d.paragraphs()
        assertEquals("تقرير الشهر", ps[0].text)
        assertTrue(ps[0].heading)
        val body = ps.indexOfFirst { it.text == "هذا نص عريض في الفقرة." }
        assertTrue(body > 0)
        val cell = ps.first { it.text == "250" }
        assertEquals("1|2|2", cell.where)

        d.setText(body, "فقرة معدّلة من مسحة")
        d.setText(cell.index, "300")
        d.insertAfter(body, "فقرة جديدة")
        d.delete(d.paragraphs().indexOfFirst { it.text == "Second paragraph in English." })
        val saved = File(out, "edited.docx"); d.save(saved)

        val back = DocxDoc(saved).paragraphs().map { it.text }
        assertTrue(back.contains("فقرة معدّلة من مسحة"))
        assertEquals(back.indexOf("فقرة معدّلة من مسحة") + 1, back.indexOf("فقرة جديدة"))
        assertTrue(back.contains("300")); assertFalse(back.contains("250"))
        assertFalse(back.contains("Second paragraph in English."))
    }

    @Test fun excel() {
        val x = XlsxDoc(res("sample.xlsx"))
        assertEquals(listOf("المبيعات", "ملاحظات"), x.sheets.map { it.name })
        val g = x.grid(0)
        assertEquals(listOf("المنتج", "الكمية", "السعر"), g[0].take(3))
        assertEquals("3", g[1][1]); assertEquals("1.5", g[1][2])
        assertTrue(x.isFormula(0, 1, 3))
        x.set(0, 1, 1, "5")            // number
        x.set(0, 2, 0, "دفتر كبير")     // text
        x.set(0, 6, 4, "جديد")          // a new row and cell
        x.set(1, 0, 0, "")              // cleared
        val saved = File(out, "edited.xlsx"); x.save(saved)

        val y = XlsxDoc(saved)
        val g2 = y.grid(0)
        assertEquals("5", g2[1][1]); assertEquals("دفتر كبير", g2[2][0]); assertEquals("جديد", g2[6][4])
        assertTrue(y.isFormula(0, 1, 3))
        assertTrue(y.grid(1).flatten().all { it.isEmpty() })
    }

    @Test fun powerpoint() {
        val p = PptxDoc(res("sample.pptx"))
        assertEquals(2, p.slides.size)
        val title = p.slides[0].shapes.first { it.title }
        assertEquals(listOf("عرض تجريبي"), title.paragraphs)
        val bullets = p.slides[1].shapes.first { it.paragraphs == listOf("أولاً", "ثانياً") }
        assertTrue(p.slides[1].shapes.any { it.paragraphs == listOf("Free text box") && it.y > 0.7f })
        p.setText(0, title.index, listOf("عنوان جديد"))
        p.setText(1, bullets.index, listOf("واحد", "اثنان", "ثلاثة"))
        val saved = File(out, "edited.pptx"); p.save(saved)

        val q = PptxDoc(saved)
        assertEquals(listOf("عنوان جديد"), q.slides[0].shapes.first { it.title }.paragraphs)
        assertTrue(q.slides[1].shapes.any { it.paragraphs == listOf("واحد", "اثنان", "ثلاثة") })
    }
}
