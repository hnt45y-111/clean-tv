package com.mishha.scan.image

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.mishha.scan.core.Storage
import org.opencv.android.Utils
import org.opencv.core.Mat
import org.opencv.core.Size
import org.opencv.imgproc.Imgproc
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max

/** Bitmap I/O and the bridge between Android bitmaps and OpenCV. Sizes are capped to stay safe on mid-range phones. */
object Imaging {
    const val MAX_SIDE = 3200

    fun decodeBounds(file: File): Pair<Int, Int> {
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, o)
        return o.outWidth to o.outHeight
    }

    /** Decodes a photo upright (EXIF applied) with its long side at most [maxSide]. */
    fun load(file: File, maxSide: Int = MAX_SIDE): Bitmap? {
        val (w, h) = decodeBounds(file)
        if (w <= 0 || h <= 0) return null
        var sample = 1
        while (max(w, h) / (sample * 2) >= maxSide) sample *= 2
        val opts = BitmapFactory.Options().apply { inSampleSize = sample; inPreferredConfig = Bitmap.Config.ARGB_8888 }
        var bmp = try { BitmapFactory.decodeFile(file.absolutePath, opts) } catch (e: OutOfMemoryError) {
            opts.inSampleSize = sample * 2; BitmapFactory.decodeFile(file.absolutePath, opts)
        } ?: return null
        val rot = runCatching {
            when (ExifInterface(file.absolutePath).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
                ExifInterface.ORIENTATION_ROTATE_90 -> 90
                ExifInterface.ORIENTATION_ROTATE_180 -> 180
                ExifInterface.ORIENTATION_ROTATE_270 -> 270
                else -> 0
            }
        }.getOrDefault(0)
        val longSide = max(bmp.width, bmp.height)
        val scale = if (longSide > maxSide) maxSide.toFloat() / longSide else 1f
        if (rot != 0 || scale < 1f) {
            val m = Matrix().apply { postScale(scale, scale); postRotate(rot.toFloat()) }
            val r = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, m, true)
            if (r !== bmp) bmp.recycle()
            bmp = r
        }
        return bmp
    }

    /** Copies any image the user picked into app storage (upright, size-capped JPEG). */
    fun importUri(context: Context, uri: Uri, dir: File): File? {
        val tmp = Storage.newTmp("img")
        context.contentResolver.openInputStream(uri)?.use { input -> tmp.outputStream().use { input.copyTo(it) } } ?: return null
        val bmp = load(tmp) ?: return null.also { tmp.delete() }
        val out = Storage.newIn(dir, "jpg")
        saveJpeg(bmp, out, 92); bmp.recycle(); tmp.delete()
        return out
    }

    fun saveJpeg(bmp: Bitmap, file: File, quality: Int = 90) {
        FileOutputStream(file).use { bmp.compress(Bitmap.CompressFormat.JPEG, quality, it) }
    }

    fun savePng(bmp: Bitmap, file: File) {
        FileOutputStream(file).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    fun toRgbMat(bmp: Bitmap): Mat {
        val rgba = Mat()
        val src = if (bmp.config != Bitmap.Config.ARGB_8888) bmp.copy(Bitmap.Config.ARGB_8888, false) else bmp
        Utils.bitmapToMat(src, rgba)
        val rgb = Mat(); Imgproc.cvtColor(rgba, rgb, Imgproc.COLOR_RGBA2RGB); rgba.release()
        if (src !== bmp) src.recycle()
        return rgb
    }

    fun toBitmap(rgb: Mat): Bitmap {
        val rgba = Mat()
        when (rgb.channels()) {
            1 -> Imgproc.cvtColor(rgb, rgba, Imgproc.COLOR_GRAY2RGBA)
            3 -> Imgproc.cvtColor(rgb, rgba, Imgproc.COLOR_RGB2RGBA)
            else -> rgb.copyTo(rgba)
        }
        val bmp = Bitmap.createBitmap(rgba.cols(), rgba.rows(), Bitmap.Config.ARGB_8888)
        Utils.matToBitmap(rgba, bmp); rgba.release()
        return bmp
    }

    /** Detects the page outline in a stored photo. */
    fun detect(file: File): Quad? {
        val bmp = load(file, 1600) ?: return null
        val rgb = toRgbMat(bmp); bmp.recycle()
        return DocDetector.detect(rgb, refine = true).also { rgb.release() }
    }

    /** original photo -> crop/perspective -> rotation -> filter -> saved page image */
    fun processPage(original: File, quad: Quad?, rotation: Int, filter: String, out: File): Boolean {
        val filtered = render(original, quad, rotation, filter, MAX_SIDE) ?: return false
        val res = toBitmap(filtered); filtered.release()
        saveJpeg(res, out, 88); res.recycle()
        return true
    }

    /** Crop, straighten, rotate and filter a page photo; [maxSide] limits the size of the result. */
    fun render(original: File, quad: Quad?, rotation: Int, filter: String, maxSide: Int): Mat? {
        val bmp = load(original) ?: return null
        val rgb = toRgbMat(bmp); bmp.recycle()
        var warped = Filters.warp(rgb, quad ?: Quad.FULL); rgb.release()
        if (quad == null) {
            // no page outline (a page filling the frame, a book, a screen): straighten by the text lines
            Filters.textAngle(warped)?.let { a -> val r = Filters.rotateFree(warped, a); warped.release(); warped = r }
        }
        val long = max(warped.cols(), warped.rows())
        if (long > maxSide) {
            val f = maxSide.toDouble() / long
            val small = Mat(); Imgproc.resize(warped, small, Size(warped.cols() * f, warped.rows() * f), 0.0, 0.0, Imgproc.INTER_AREA)
            warped.release(); warped = small
        }
        val rotated = Filters.rotate(warped, rotation); warped.release()
        val filtered = Filters.apply(rotated, filter); rotated.release()
        return filtered
    }

    /** A small copy of the page with only the base filter, for the live colour preview. */
    fun previewBase(original: File, quad: Quad?, rotation: Int, base: String, side: Int = 1100): Mat? =
        render(original, quad, rotation, base, side)

    /** The live preview: [base] with the colour adjustments applied. */
    fun previewAdjusted(base: Mat, a: Filters.Adjust, binary: Boolean): Bitmap {
        val m = base.clone()
        if (!a.isNeutral) Filters.adjust(m, a, binary)
        return toBitmap(m).also { m.release() }
    }

    fun thumbnail(src: File, out: File, side: Int = 360): Boolean {
        val bmp = load(src, side) ?: return false
        saveJpeg(bmp, out, 80); bmp.recycle(); return true
    }

    fun rotateFile(file: File, degrees: Int) {
        val bmp = load(file) ?: return
        val r = Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, Matrix().apply { postRotate(degrees.toFloat()) }, true)
        saveJpeg(r, file, 90); if (r !== bmp) r.recycle(); bmp.recycle()
    }
}
