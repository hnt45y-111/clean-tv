package com.mishha.scan.convert

import android.content.Context
import android.graphics.Bitmap
import com.mishha.scan.core.Text
import com.mishha.scan.ocr.Ocr
import com.mishha.scan.pdf.PdfDocs
import com.mishha.scan.pdf.PdfImages
import com.mishha.scan.pdf.PdfRender
import com.mishha.scan.pdf.PdfText
import com.mishha.scan.pdf.Words
import com.mishha.scan.image.Imaging
import java.io.ByteArrayOutputStream
import java.io.File

/** Conversions between PDF, Office files, images and text. */
object Converter {

    enum class Target(val ext: String, val mime: String) {
        DOCX("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        XLSX("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
        PPTX("pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
        TXT("txt", "text/plain"),
        JPG("jpg", "image/jpeg"),
        PNG("png", "image/png"),
        PDF("pdf", "application/pdf")
    }

    /**
     * Reads every page of a PDF as structure. Pages without a text layer (scans) are rendered and read by OCR.
     * @param onProgress (done, total)
     */
    suspend fun pdfLayouts(context: Context, file: File, password: String? = null, ocrScans: Boolean = true,
                           onProgress: (Int, Int) -> Unit = { _, _ -> }): List<PageLayout> {
        val src = if (password != null) PdfDocs.decrypted(file, password) else file
        val out = ArrayList<PageLayout>()
        PdfDocs.open(src).use { doc ->
            val text = PdfText(doc)
            val images = PdfImages()
            var renderer: PdfRender? = null
            try {
                for (i in 0 until doc.numberOfPages) {
                    onProgress(i, doc.numberOfPages)
                    val (pw, ph) = text.pageSize(i)
                    var words = runCatching { text.words(i) }.getOrDefault(emptyList())
                    val placed = runCatching { images.extract(doc.getPage(i)) }.getOrDefault(emptyList())
                    val chars = words.sumOf { it.text.length }
                    var imageBlocks = placed.map { img ->
                        val bytes = ByteArrayOutputStream().also { img.bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it) }.toByteArray()
                        img.bitmap.recycle()
                        Block.Image(bytes, "jpg", img.x1 - img.x0, img.y1 - img.y0, img.x0, img.y0, img.x1, img.y1)
                    }
                    if (chars < 20 && ocrScans) {
                        // a scanned page: read it with OCR; drop the full-page scan picture itself
                        val r = renderer ?: PdfRender(src).also { renderer = it }
                        val scale = 2.8f
                        val bmp = r.render(i, (pw * scale).toInt())
                        val res = Ocr.recognize(context, bmp)
                        val sx = pw / bmp.width
                        bmp.recycle()
                        words = res.words.map { w ->
                            TextItem(w.text, w.left * sx, w.top * sx, w.right * sx, w.bottom * sx, (w.bottom - w.top) * sx * 0.85f, false, w.line)
                        }
                        imageBlocks = imageBlocks.filter { (it.x1 - it.x0) * (it.y1 - it.y0) < pw * ph * 0.6f }
                    }
                    out += LayoutAnalyzer.analyze(words, pw, ph, imageBlocks)
                }
                onProgress(doc.numberOfPages, doc.numberOfPages)
            } finally { renderer?.close() }
        }
        if (src !== file) src.delete()
        return out
    }

    /** Structure of scanned pages from their stored OCR words. */
    fun scanLayouts(images: List<File>): List<PageLayout> = images.map { img ->
        val (w, h) = Imaging.decodeBounds(img)
        val pw = 595f; val s = pw / w.coerceAtLeast(1)
        val words = Words.load(img).map { TextItem(it.text, it.l * s, it.t * s, it.r * s, it.b * s, (it.b - it.t) * s * 0.85f, false, it.line) }
        LayoutAnalyzer.analyze(words, pw, h * s)
    }

    fun write(target: Target, layouts: List<PageLayout>, title: String, out: File) {
        out.outputStream().buffered().use { os ->
            when (target) {
                Target.DOCX -> DocxWriter.write(layouts, title, os)
                Target.XLSX -> XlsxWriter.write(layouts, title, os, com.mishha.scan.core.Lang.arabic)
                Target.PPTX -> PptxWriter.write(layouts, title, os)
                Target.TXT -> os.write(plainText(layouts).toByteArray())
                else -> error("unsupported")
            }
        }
    }

    fun plainText(layouts: List<PageLayout>): String = layouts.joinToString("\n\n") { p ->
        p.blocks.mapNotNull { b ->
            when (b) {
                is Block.Heading -> b.text
                is Block.Para -> b.text
                is Block.Table -> b.rows.joinToString("\n") { it.joinToString("\t") }
                else -> null
            }
        }.joinToString("\n")
    }

    /** Renders each page to an image file; returns the files. */
    fun pdfToImages(file: File, outDir: File, base: String, format: Target, dpi: Int = 200, password: String? = null,
                    onProgress: (Int, Int) -> Unit = { _, _ -> }): List<File> {
        val src = if (password != null) PdfDocs.decrypted(file, password) else file
        val files = ArrayList<File>()
        PdfRender(src).use { r ->
            for (i in 0 until r.pageCount) {
                onProgress(i, r.pageCount)
                val (pw, _) = r.size(i)
                val bmp = r.render(i, (pw * dpi / 72f).toInt().coerceAtMost(3500))
                val f = File(outDir, "$base-${i + 1}.${format.ext}")
                if (format == Target.PNG) Imaging.savePng(bmp, f) else Imaging.saveJpeg(bmp, f, 90)
                bmp.recycle(); files += f
            }
        }
        if (src !== file) src.delete()
        return files
    }

    fun officeToPdf(context: Context, input: File, out: File) {
        val name = input.name.lowercase()
        val flow = when {
            name.endsWith(".docx") -> DocxReader.read(input)
            name.endsWith(".xlsx") -> XlsxReader.read(input, com.mishha.scan.core.Lang.arabic)
            else -> sniff(input)
        }
        FlowPdf(context).render(flow, out)
    }

    /** Word or Excel by content (files from other apps often have no extension). */
    private fun sniff(input: File): FlowDoc = java.util.zip.ZipFile(input).use { z ->
        when {
            z.getEntry("word/document.xml") != null -> null
            z.getEntry("xl/workbook.xml") != null -> null
            else -> error("unsupported file")
        }
    }.let {
        java.util.zip.ZipFile(input).use { z -> if (z.getEntry("word/document.xml") != null) DocxReader.read(input) else XlsxReader.read(input) }
    }

    fun isRtlText(s: String) = Text.isRtl(s)
}
