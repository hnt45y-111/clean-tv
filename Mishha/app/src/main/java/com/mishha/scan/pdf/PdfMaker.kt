package com.mishha.scan.pdf

import android.content.Context
import com.mishha.scan.core.Text
import com.mishha.scan.image.Imaging
import com.tom_roush.pdfbox.io.MemoryUsageSetting
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.PDPage
import com.tom_roush.pdfbox.pdmodel.PDPageContentStream
import com.tom_roush.pdfbox.pdmodel.common.PDRectangle
import com.tom_roush.pdfbox.pdmodel.encryption.AccessPermission
import com.tom_roush.pdfbox.pdmodel.encryption.StandardProtectionPolicy
import com.tom_roush.pdfbox.pdmodel.font.PDFont
import com.tom_roush.pdfbox.pdmodel.graphics.image.JPEGFactory
import com.tom_roush.pdfbox.pdmodel.graphics.image.LosslessFactory
import com.tom_roush.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState
import com.tom_roush.pdfbox.pdmodel.graphics.state.RenderingMode
import com.tom_roush.pdfbox.util.Matrix
import java.io.File
import java.io.FileInputStream

/** One OCR word stored next to a page image (pixel box in that image). */
data class Word(val l: Int, val t: Int, val r: Int, val b: Int, val line: Int, val text: String)

object Words {
    fun fileFor(image: File) = File(image.path + ".words")
    fun save(image: File, words: List<Word>) {
        fileFor(image).writeText(words.joinToString("\n") { "${it.l}\t${it.t}\t${it.r}\t${it.b}\t${it.line}\t${it.text.replace('\t', ' ').replace('\n', ' ')}" })
    }
    fun load(image: File): List<Word> {
        val f = fileFor(image); if (!f.exists()) return emptyList()
        return f.readLines().mapNotNull { l ->
            val p = l.split('\t', limit = 6)
            if (p.size < 6) null else runCatching { Word(p[0].toInt(), p[1].toInt(), p[2].toInt(), p[3].toInt(), p[4].toInt(), p[5]) }.getOrNull()
        }
    }
}

data class ExportOptions(
    val password: String? = null,
    val watermarkText: String? = null,
    val brandMark: Boolean = false,
    val searchable: Boolean = true,
    /** page size: "fit" (A4 width, image aspect) or "a4" (image centred on A4) */
    val pageSize: String = "fit"
)

/** Builds PDFs from page images: JPEG kept as is, an invisible OCR text layer, optional watermark and password. */
object PdfMaker {
    private const val A4_W = 595.28f
    private const val A4_H = 841.89f

    fun fromImages(context: Context, images: List<File>, out: File, opt: ExportOptions = ExportOptions()) {
        PDDocument(MemoryUsageSetting.setupTempFileOnly()).use { doc ->
            var font: PDFont? = null
            fun f(): PDFont = font ?: ArabicPdf.font(context, doc).also { font = it }
            for (imgFile in images) {
                val (iw, ih) = Imaging.decodeBounds(imgFile)
                if (iw <= 0 || ih <= 0) continue
                val isJpeg = imgFile.extension.lowercase() in setOf("jpg", "jpeg")
                val pdImage = if (isJpeg) FileInputStream(imgFile).use { JPEGFactory.createFromStream(doc, it) } else {
                    val bmp = Imaging.load(imgFile) ?: continue
                    LosslessFactory.createFromImage(doc, bmp).also { bmp.recycle() }
                }
                val landscape = iw > ih
                val (pw, ph) = when (opt.pageSize) {
                    "a4" -> if (landscape) A4_H to A4_W else A4_W to A4_H
                    else -> if (landscape) A4_H to A4_H * ih / iw else A4_W to A4_W * ih / iw
                }
                val page = PDPage(PDRectangle(pw, ph))
                doc.addPage(page)
                val scale = minOf(pw / iw, ph / ih)
                val dw = iw * scale; val dh = ih * scale
                val ox = (pw - dw) / 2; val oy = (ph - dh) / 2
                PDPageContentStream(doc, page).use { cs ->
                    cs.drawImage(pdImage, ox, oy, dw, dh)
                    if (opt.searchable) {
                        val words = Words.load(imgFile)
                        if (words.isNotEmpty()) textLayer(cs, f(), words, scale, ox, oy + dh)
                    }
                    opt.watermarkText?.takeIf { it.isNotBlank() }?.let { watermark(cs, f(), it, pw, ph) }
                    if (opt.brandMark) brand(cs, f(), pw)
                }
            }
            if (doc.numberOfPages == 0) doc.addPage(PDPage(PDRectangle.A4))
            protect(doc, opt.password)
            doc.save(out)
        }
    }

    /** Invisible text over each line, so the PDF can be searched and copied. */
    private fun textLayer(cs: PDPageContentStream, font: PDFont, words: List<Word>, scale: Float, ox: Float, top: Float) {
        // the rendering mode is graphics state: keep it inside save/restore or later text is invisible too
        cs.saveGraphicsState()
        cs.beginText()
        cs.setRenderingMode(RenderingMode.NEITHER)
        for ((_, lineWords) in words.groupBy { it.line }) {
            val rtl = Text.isRtl(lineWords.joinToString("") { it.text })
            val ordered = if (rtl) lineWords.sortedByDescending { it.l } else lineWords.sortedBy { it.l }
            val logical = ordered.joinToString(" ") { it.text }
            val l = lineWords.minOf { it.l }; val r = lineWords.maxOf { it.r }
            val t = lineWords.minOf { it.t }; val b = lineWords.maxOf { it.b }
            val size = ((b - t) * scale).coerceIn(2f, 80f)
            val text = ArabicPdf.prepare(font, logical)
            if (text.isBlank()) continue
            val natural = ArabicPdf.width(font, text, size)
            val target = (r - l) * scale
            val hScale = if (natural > 0) (target / natural * 100f).coerceIn(10f, 500f) else 100f
            cs.setFont(font, size)
            cs.setHorizontalScaling(hScale)
            cs.setTextMatrix(Matrix.getTranslateInstance(ox + l * scale, top - b * scale + size * 0.2f))
            runCatching { cs.showText(text) }
        }
        cs.setHorizontalScaling(100f)
        cs.endText()
        cs.restoreGraphicsState()
    }

    fun watermark(cs: PDPageContentStream, font: PDFont, text: String, pw: Float, ph: Float) {
        val gs = PDExtendedGraphicsState().apply { nonStrokingAlphaConstant = 0.16f }
        cs.saveGraphicsState()
        cs.setGraphicsStateParameters(gs)
        cs.setNonStrokingColor(0.04f, 0.12f, 0.23f)
        val s = ArabicPdf.prepare(font, text)
        val size = (minOf(pw, ph) / 9f).coerceIn(18f, 72f)
        val w = ArabicPdf.width(font, s, size)
        val angle = Math.toRadians(35.0)
        cs.beginText()
        cs.setRenderingMode(RenderingMode.FILL)
        cs.setFont(font, size)
        val cx = pw / 2; val cy = ph / 2
        val m = Matrix.getRotateInstance(angle, cx - (w / 2) * Math.cos(angle).toFloat(), cy - (w / 2) * Math.sin(angle).toFloat())
        cs.setTextMatrix(m)
        runCatching { cs.showText(s) }
        cs.endText()
        cs.restoreGraphicsState()
    }

    /** Small mark of the free version. */
    fun brand(cs: PDPageContentStream, font: PDFont, pw: Float) {
        val gs = PDExtendedGraphicsState().apply { nonStrokingAlphaConstant = 0.55f }
        cs.saveGraphicsState()
        cs.setGraphicsStateParameters(gs)
        cs.setNonStrokingColor(0f, 0.76f, 0.66f)
        val s = "Scanned with Mishha Scan"
        val size = 7f
        val w = ArabicPdf.width(font, s, size)
        cs.beginText(); cs.setRenderingMode(RenderingMode.FILL); cs.setFont(font, size)
        cs.newLineAtOffset(pw - w - 10f, 8f)
        runCatching { cs.showText(s) }
        cs.endText()
        cs.restoreGraphicsState()
    }

    fun protect(doc: PDDocument, password: String?) {
        if (password.isNullOrEmpty()) return
        val policy = StandardProtectionPolicy(password + "#owner", password, AccessPermission())
        policy.encryptionKeyLength = 256
        doc.protect(policy)
    }
}
