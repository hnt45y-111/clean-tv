package com.mishha.scan.pdf

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import com.tom_roush.pdfbox.io.MemoryUsageSetting
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.rendering.PDFRenderer
import java.io.Closeable
import java.io.File

class PasswordRequired : Exception("password")

/**
 * Renders PDF pages. Uses Android's fast PdfRenderer; files it cannot open (some damaged or unusual PDFs)
 * fall back to PDFBox. Encrypted files must be opened through [PdfDocs.decrypted] first.
 */
class PdfRender(private val file: File) : Closeable {
    private var pfd: ParcelFileDescriptor? = null
    private var native: PdfRenderer? = null
    private var box: PDDocument? = null
    private var boxRenderer: PDFRenderer? = null
    private val lock = Any()
    val pageCount: Int

    init {
        var count = 0
        try {
            val fd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
            pfd = fd
            native = PdfRenderer(fd)
            count = native!!.pageCount
        } catch (e: SecurityException) {
            close(); throw PasswordRequired()
        } catch (e: Exception) {
            runCatching { pfd?.close() }; pfd = null; native = null
            val d = try { PDDocument.load(file, MemoryUsageSetting.setupTempFileOnly()) }
            catch (e2: com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException) { throw PasswordRequired() }
            box = d; boxRenderer = PDFRenderer(d); count = d.numberOfPages
        }
        pageCount = count
    }

    /** Page size in points (width, height). */
    fun size(index: Int): Pair<Int, Int> = synchronized(lock) {
        native?.let { r -> r.openPage(index).use { return it.width to it.height } }
        val p = box!!.getPage(index); val b = p.cropBox
        if (p.rotation % 180 != 0) b.height.toInt() to b.width.toInt() else b.width.toInt() to b.height.toInt()
    }

    /** Renders one page at [widthPx] pixels wide, on white. */
    fun render(index: Int, widthPx: Int): Bitmap = synchronized(lock) {
        native?.let { r ->
            r.openPage(index).use { page ->
                val w = widthPx.coerceIn(16, 4000)
                val h = (w.toFloat() * page.height / page.width).toInt().coerceIn(16, 6000)
                val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                bmp.eraseColor(Color.WHITE)
                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                return bmp
            }
        }
        val (pw, _) = size(index)
        val scale = widthPx.toFloat() / pw
        return boxRenderer!!.renderImage(index, scale)
    }

    override fun close() {
        synchronized(lock) {
            runCatching { native?.close() }; native = null
            runCatching { pfd?.close() }; pfd = null
            runCatching { box?.close() }; box = null
        }
    }
}
