package com.mishha.scan.ocr

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import com.mishha.scan.core.Prefs
import com.mishha.scan.core.Storage
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.File
import kotlin.math.max

/** OCR service: unpacks the language data once, keeps one engine, one page at a time. */
object Ocr {
    private val mutex = Mutex()
    private var engine: OcrEngine? = null
    private var engineKey: String? = null

    private fun ensureData(context: Context) {
        val am = context.assets
        fun copy(asset: String, dest: File) {
            if (dest.exists() && dest.length() > 0) return
            dest.parentFile?.mkdirs()
            val tmp = File(dest.path + ".part")
            am.open(asset).use { i -> tmp.outputStream().use { i.copyTo(it, 1 shl 16) } }
            tmp.renameTo(dest)
        }
        // only the selected accuracy is unpacked
        for (mode in listOf(if (Prefs.ocrAccurate) "best" else "fast")) {
            copy("tessdata/$mode/Arabic.traineddata", File(Storage.tessDir, "$mode/Arabic.traineddata"))
            copy("tessdata/eng.traineddata", File(Storage.tessDir, "$mode/eng.traineddata"))
        }
    }

    private fun engine(context: Context): OcrEngine {
        val mode = if (Prefs.ocrAccurate) "best" else "fast"
        engine?.let { if (engineKey == mode) return it; it.close() }
        ensureData(context)
        return OcrEngine(File(Storage.tessDir, mode)).also { engine = it; engineKey = mode }
    }

    suspend fun recognize(context: Context, bitmap: Bitmap): OcrResult = mutex.withLock {
        val (gray, w, h, scale) = toGray(bitmap)
        val r = engine(context).recognize(gray, w, h)
        if (scale == 1f) r else r.copy(
            words = r.words.map {
                it.copy(left = (it.left / scale).toInt(), top = (it.top / scale).toInt(), right = (it.right / scale).toInt(), bottom = (it.bottom / scale).toInt())
            }, width = bitmap.width, height = bitmap.height
        )
    }

    fun release() {
        engine?.close(); engine = null; engineKey = null
    }

    private data class Gray(val px: ByteArray, val w: Int, val h: Int, val scale: Float)

    /** Grayscale at a size Tesseract likes: small pages are enlarged, huge ones reduced. */
    private fun toGray(src: Bitmap): Gray {
        val long = max(src.width, src.height)
        val scale = when {
            long < 1400 -> 2f
            long > 3600 -> 3600f / long
            else -> 1f
        }
        val w = (src.width * scale).toInt().coerceAtLeast(1); val h = (src.height * scale).toInt().coerceAtLeast(1)
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        c.scale(scale, scale)
        c.drawColor(android.graphics.Color.WHITE)
        c.drawBitmap(src, 0f, 0f, Paint(Paint.FILTER_BITMAP_FLAG).apply { colorFilter = ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(0f) }) })
        val px = IntArray(w * h); bmp.getPixels(px, 0, w, 0, 0, w, h); bmp.recycle()
        val out = ByteArray(w * h)
        for (i in px.indices) out[i] = (px[i] and 0xFF).toByte()
        return Gray(out, w, h, scale)
    }
}
