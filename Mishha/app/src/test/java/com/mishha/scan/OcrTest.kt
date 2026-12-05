package com.mishha.scan

import com.mishha.scan.core.Text
import com.mishha.scan.ocr.OcrEngine
import org.junit.Assert.assertTrue
import org.junit.Test
import java.awt.Color
import java.awt.Font
import java.awt.RenderingHints
import java.awt.font.TextAttribute
import java.awt.image.BufferedImage
import java.io.File
import javax.imageio.ImageIO

/** Arabic + English OCR with the same Tesseract engine and trained data the app ships (desktop natives). */
class OcrTest {
    @Test fun readsArabicAndEnglish() {
        val tess = File("src/main/assets/tessdata")
        val dir = File("build/tess/tessdata").apply { mkdirs() }
        File(tess, "best/ara.traineddata").copyTo(File(dir, "ara.traineddata"), true)
        File(tess, "eng.traineddata").copyTo(File(dir, "eng.traineddata"), true)

        val lines = listOf("فاتورة رقم ١٢٣ بتاريخ ٢٠٢٦/١٢/٠٥", "المجموع الكلي خمسمائة ألف دينار", "Invoice total 500000 IQD")
        val font = Font.createFont(Font.TRUETYPE_FONT, File("src/main/res/font/plex_regular.ttf")).deriveFont(54f)
        val img = BufferedImage(1900, 420, BufferedImage.TYPE_BYTE_GRAY)
        val g = img.createGraphics()
        g.color = Color.WHITE; g.fillRect(0, 0, img.width, img.height)
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON)
        g.color = Color.BLACK; g.font = font.deriveFont(mapOf(TextAttribute.RUN_DIRECTION to TextAttribute.RUN_DIRECTION_RTL))
        lines.forEachIndexed { i, s -> val w = g.fontMetrics.stringWidth(s); g.drawString(s, img.width - 60 - w, 100 + i * 120) }
        g.dispose()
        ImageIO.write(img, "png", File("build/test-out/ocr-input.png").apply { parentFile.mkdirs() })

        val bytes = (img.raster.dataBuffer as java.awt.image.DataBufferByte).data
        val r = OcrEngine(dir).use { it.recognize(bytes, img.width, img.height) }
        println(r.text)
        val t = Text.searchFold(r.text)
        for (w in listOf("فاتورة", "المجموع", "دينار", "123", "2026", "Invoice", "500000"))
            assertTrue("missing $w in:\n${r.text}", t.contains(Text.searchFold(w)))
        assertTrue(r.words.size >= 12)
    }
}
