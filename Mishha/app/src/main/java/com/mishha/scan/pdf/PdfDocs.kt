package com.mishha.scan.pdf

import android.graphics.Bitmap
import com.mishha.scan.core.Storage
import com.tom_roush.pdfbox.io.MemoryUsageSetting
import com.tom_roush.pdfbox.multipdf.PDFMergerUtility
import com.tom_roush.pdfbox.multipdf.Splitter
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.PDPage
import com.tom_roush.pdfbox.pdmodel.graphics.image.JPEGFactory
import com.tom_roush.pdfbox.pdmodel.graphics.image.PDImageXObject
import com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException
import java.io.File
import kotlin.math.max

/** Page-level PDF tools: merge, split, delete, reorder, rotate, compress, protect and unlock. */
object PdfDocs {
    fun mem(): MemoryUsageSetting = MemoryUsageSetting.setupMixed(48L * 1024 * 1024)

    fun open(file: File, password: String? = null): PDDocument = try {
        if (password == null) PDDocument.load(file, mem()) else PDDocument.load(file, password, mem())
    } catch (e: InvalidPasswordException) { throw PasswordRequired() }

    fun isEncrypted(file: File): Boolean = try { PDDocument.load(file, mem()).use { it.isEncrypted } } catch (e: InvalidPasswordException) { true } catch (e: Exception) { false }

    fun pageCount(file: File, password: String? = null): Int = open(file, password).use { it.numberOfPages }

    /** A temporary copy without encryption (for rendering and editing). */
    fun decrypted(file: File, password: String): File {
        val out = Storage.newTmp("pdf")
        open(file, password).use { d -> d.isAllSecurityToBeRemoved = true; d.save(out) }
        return out
    }

    fun merge(inputs: List<File>, out: File) {
        val m = PDFMergerUtility()
        inputs.forEach { m.addSource(it) }
        m.destinationFileName = out.absolutePath
        m.mergeDocuments(mem())
    }

    /** Splits into the given page ranges (1-based, inclusive); returns one file per range. */
    fun split(input: File, ranges: List<IntRange>, outDir: File, baseName: String): List<File> {
        val result = ArrayList<File>()
        open(input).use { src ->
            for ((i, r) in ranges.withIndex()) {
                PDDocument(mem()).use { dst ->
                    for (p in r) if (p in 1..src.numberOfPages) dst.importPage(src.getPage(p - 1))
                    val f = File(outDir, "$baseName-${i + 1}.pdf"); dst.save(f); result += f
                }
            }
        }
        return result
    }

    fun splitEvery(input: File, outDir: File, baseName: String): List<File> {
        val result = ArrayList<File>()
        open(input).use { src ->
            val s = Splitter(); s.setSplitAtPage(1); s.setMemoryUsageSetting(mem())
            for ((i, d) in s.split(src).withIndex()) d.use { val f = File(outDir, "$baseName-${i + 1}.pdf"); it.save(f); result += f }
        }
        return result
    }

    /** Keeps the pages in [order] (0-based indices, in that order), applying extra rotation per page. */
    fun rearrange(input: File, out: File, order: List<Int>, rotations: Map<Int, Int> = emptyMap(), password: String? = null) {
        open(input, password).use { src ->
            PDDocument(mem()).use { dst ->
                for (i in order) {
                    val page: PDPage = dst.importPage(src.getPage(i))
                    val extra = rotations[i] ?: 0
                    if (extra != 0) page.rotation = ((page.rotation + extra) % 360 + 360) % 360
                }
                dst.save(out)
            }
        }
    }

    /**
     * Re-encodes the images inside the PDF (text and vector content are kept).
     * @param maxSide longest side of images, in pixels; @param quality JPEG quality 0..1
     */
    fun compress(input: File, out: File, maxSide: Int, quality: Float, password: String? = null) {
        open(input, password).use { doc ->
            val done = HashSet<Any>()
            for (page in doc.pages) {
                val res = page.resources ?: continue
                for (name in res.xObjectNames.toList()) {
                    val x = runCatching { res.getXObject(name) }.getOrNull() as? PDImageXObject ?: continue
                    val key = x.cosObject
                    if (!done.add(key)) continue
                    if (x.width * x.height < 160 * 160) continue
                    if (x.cosObject.containsKey(com.tom_roush.pdfbox.cos.COSName.SMASK) || x.isStencil) continue
                    val bmp = runCatching { x.image }.getOrNull() ?: continue
                    val long = max(bmp.width, bmp.height)
                    val scaled = if (long > maxSide) {
                        val s = maxSide.toFloat() / long
                        Bitmap.createScaledBitmap(bmp, (bmp.width * s).toInt().coerceAtLeast(1), (bmp.height * s).toInt().coerceAtLeast(1), true)
                    } else bmp
                    val opaque = if (scaled.hasAlpha()) scaled.copy(Bitmap.Config.RGB_565, false) else scaled
                    val jpeg = JPEGFactory.createFromImage(doc, opaque, quality)
                    res.put(name, jpeg)
                    if (opaque !== scaled) opaque.recycle()
                    if (scaled !== bmp) scaled.recycle()
                    bmp.recycle()
                }
            }
            doc.save(out)
        }
    }

    fun protect(input: File, out: File, password: String, currentPassword: String? = null) {
        open(input, currentPassword).use { d ->
            if (d.isEncrypted) d.isAllSecurityToBeRemoved = true
            PdfMaker.protect(d, password); d.save(out)
        }
    }

    fun unlock(input: File, out: File, password: String) {
        open(input, password).use { d -> d.isAllSecurityToBeRemoved = true; d.save(out) }
    }
}
