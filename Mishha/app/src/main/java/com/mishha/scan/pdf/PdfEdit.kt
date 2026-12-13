package com.mishha.scan.pdf

import android.content.Context
import android.graphics.*
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.res.ResourcesCompat
import com.mishha.scan.R
import com.mishha.scan.core.Text
import com.mishha.scan.image.Imaging
import com.tom_roush.pdfbox.pdmodel.PDPageContentStream
import com.tom_roush.pdfbox.pdmodel.common.PDRectangle
import com.tom_roush.pdfbox.pdmodel.font.PDFont
import com.tom_roush.pdfbox.pdmodel.graphics.blend.BlendMode
import com.tom_roush.pdfbox.pdmodel.graphics.image.LosslessFactory
import com.tom_roush.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState
import com.tom_roush.pdfbox.pdmodel.interactive.annotation.PDAnnotationText
import com.tom_roush.pdfbox.pdmodel.graphics.color.PDColor
import com.tom_roush.pdfbox.pdmodel.graphics.color.PDDeviceRGB
import com.tom_roush.pdfbox.util.Matrix
import java.io.File

/**
 * Something placed on a page. Coordinates are fractions of the page as displayed (0..1, top-left origin);
 * text size is a fraction of the page width.
 */
sealed class Overlay {
    abstract val x: Float; abstract val y: Float; abstract val w: Float; abstract val h: Float
    abstract fun moved(x: Float, y: Float, w: Float = this.w, h: Float = this.h): Overlay

    data class TextO(val text: String, override val x: Float, override val y: Float, override val w: Float, override val h: Float,
                     val size: Float = 0.03f, val color: Int = 0xFF0B1F3A.toInt(), val bold: Boolean = false, val background: Boolean = false) : Overlay() {
        override fun moved(x: Float, y: Float, w: Float, h: Float) = copy(x = x, y = y, w = w, h = h)
    }
    /** A picture; [rotation] in degrees clockwise about its centre; [ink] blends it like ink (stamps, signatures). */
    data class ImageO(val file: File, override val x: Float, override val y: Float, override val w: Float, override val h: Float,
                      val rotation: Float = 0f, val ink: Boolean = false, val tag: String = "") : Overlay() {
        override fun moved(x: Float, y: Float, w: Float, h: Float) = copy(x = x, y = y, w = w, h = h)
    }
    data class HighlightO(override val x: Float, override val y: Float, override val w: Float, override val h: Float, val color: Int = 0xFFFFE34D.toInt()) : Overlay() {
        override fun moved(x: Float, y: Float, w: Float, h: Float) = copy(x = x, y = y, w = w, h = h)
    }
    data class WhiteoutO(override val x: Float, override val y: Float, override val w: Float, override val h: Float) : Overlay() {
        override fun moved(x: Float, y: Float, w: Float, h: Float) = copy(x = x, y = y, w = w, h = h)
    }
    /** Diagonal text across the whole page. */
    data class WatermarkO(val text: String, override val x: Float = 0f, override val y: Float = 0f, override val w: Float = 1f, override val h: Float = 1f) : Overlay() {
        override fun moved(x: Float, y: Float, w: Float, h: Float) = this
    }
    data class NoteO(val text: String, override val x: Float, override val y: Float, override val w: Float = 0.06f, override val h: Float = 0.04f) : Overlay() {
        override fun moved(x: Float, y: Float, w: Float, h: Float) = copy(x = x, y = y, w = w, h = h)
    }
}

/** Writes overlays into a PDF (vector text, images, highlights, notes) or bakes them into a page image. */
object PdfEdit {

    fun applyToPdf(context: Context, input: File, out: File, overlays: Map<Int, List<Overlay>>, password: String? = null) {
        PdfDocs.open(input, password).use { doc ->
            if (doc.isEncrypted) doc.isAllSecurityToBeRemoved = true
            var font: PDFont? = null
            for ((index, list) in overlays) {
                if (list.isEmpty() || index !in 0 until doc.numberOfPages) continue
                val page = doc.getPage(index)
                val box: PDRectangle = page.cropBox ?: page.mediaBox
                val rot = ((page.rotation % 360) + 360) % 360
                val dw = if (rot % 180 == 0) box.width else box.height
                val dh = if (rot % 180 == 0) box.height else box.width
                val m = when (rot) {
                    90 -> Matrix(0f, 1f, -1f, 0f, box.lowerLeftX + dh, box.lowerLeftY)
                    180 -> Matrix(-1f, 0f, 0f, -1f, box.lowerLeftX + dw, box.lowerLeftY + dh)
                    270 -> Matrix(0f, -1f, 1f, 0f, box.lowerLeftX, box.lowerLeftY + dw)
                    else -> Matrix(1f, 0f, 0f, 1f, box.lowerLeftX, box.lowerLeftY)
                }
                PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true).use { cs ->
                    cs.saveGraphicsState()
                    cs.transform(m)
                    // white-outs first, so replacement text lands on top of them
                    for (o in list.sortedBy { if (it is Overlay.WhiteoutO) 0 else 1 }) {
                        val x = o.x * dw; val yTop = dh - o.y * dh; val w = o.w * dw; val h = o.h * dh
                        when (o) {
                            is Overlay.WhiteoutO -> { cs.setNonStrokingColor(1f, 1f, 1f); cs.addRect(x, yTop - h, w, h); cs.fill() }
                            is Overlay.HighlightO -> {
                                cs.saveGraphicsState()
                                cs.setGraphicsStateParameters(PDExtendedGraphicsState().apply { nonStrokingAlphaConstant = 0.4f; blendMode = BlendMode.MULTIPLY })
                                cs.setNonStrokingColor(Color.red(o.color) / 255f, Color.green(o.color) / 255f, Color.blue(o.color) / 255f)
                                cs.addRect(x, yTop - h, w, h); cs.fill()
                                cs.restoreGraphicsState()
                            }
                            is Overlay.ImageO -> {
                                val bmp = Imaging.load(o.file, 1800) ?: continue
                                val img = LosslessFactory.createFromImage(doc, bmp); bmp.recycle()
                                cs.saveGraphicsState()
                                // ink darkens the paper and lets the print under it show through
                                if (o.ink) cs.setGraphicsStateParameters(PDExtendedGraphicsState().apply { blendMode = BlendMode.MULTIPLY })
                                // about the centre; the page's y axis points up, so a clockwise turn on screen is negative here
                                cs.transform(Matrix.getTranslateInstance(x + w / 2, yTop - h / 2))
                                if (o.rotation != 0f) cs.transform(Matrix.getRotateInstance(Math.toRadians(-o.rotation.toDouble()), 0f, 0f))
                                cs.drawImage(img, -w / 2, -h / 2, w, h)
                                cs.restoreGraphicsState()
                            }
                            is Overlay.TextO -> {
                                val f = font ?: ArabicPdf.font(context, doc).also { font = it }
                                val size = o.size * dw
                                if (o.background) { cs.setNonStrokingColor(1f, 1f, 1f); cs.addRect(x, yTop - h, w, h); cs.fill() }
                                cs.setNonStrokingColor(Color.red(o.color) / 255f, Color.green(o.color) / 255f, Color.blue(o.color) / 255f)
                                var baseline = yTop - size * 0.95f
                                for (line in o.text.split('\n')) {
                                    val s = ArabicPdf.prepare(f, line)
                                    val lw = ArabicPdf.width(f, s, size)
                                    val lx = if (Text.isRtl(line)) x + (w - lw).coerceAtLeast(0f) else x
                                    cs.beginText(); cs.setFont(f, size); cs.newLineAtOffset(lx, baseline)
                                    runCatching { cs.showText(s) }
                                    cs.endText()
                                    if (o.bold) { // simple faux bold: draw again slightly shifted
                                        cs.beginText(); cs.setFont(f, size); cs.newLineAtOffset(lx + size * 0.03f, baseline); runCatching { cs.showText(s) }; cs.endText()
                                    }
                                    baseline -= size * 1.3f
                                }
                            }
                            is Overlay.WatermarkO -> {
                                val f = font ?: ArabicPdf.font(context, doc).also { font = it }
                                PdfMaker.watermark(cs, f, o.text, dw, dh)
                            }
                            is Overlay.NoteO -> {
                                // small visible marker in the page, plus a real comment annotation
                                cs.setNonStrokingColor(0.96f, 0.72f, 0.25f)
                                cs.addRect(x, yTop - h, w, h); cs.fill()
                                val pts = floatArrayOf(x, yTop - h, x + w, yTop)
                                val p1 = m.transformPoint(pts[0], pts[1]); val p2 = m.transformPoint(pts[2], pts[3])
                                val ann = PDAnnotationText()
                                ann.contents = o.text
                                ann.rectangle = PDRectangle(minOf(p1.x, p2.x), minOf(p1.y, p2.y), kotlin.math.abs(p2.x - p1.x), kotlin.math.abs(p2.y - p1.y))
                                ann.color = PDColor(floatArrayOf(0.96f, 0.72f, 0.25f), PDDeviceRGB.INSTANCE)
                                ann.titlePopup = "Mishha"
                                ann.name = PDAnnotationText.NAME_COMMENT
                                page.annotations.add(ann)
                            }
                        }
                    }
                    cs.restoreGraphicsState()
                }
            }
            doc.save(out)
        }
    }

    /** For scanned pages: draws the overlays into the image itself. */
    fun bakeIntoImage(context: Context, image: File, overlays: List<Overlay>, out: File) {
        val src = Imaging.load(image) ?: return
        val bmp = src.copy(Bitmap.Config.ARGB_8888, true); src.recycle()
        val c = Canvas(bmp)
        val W = bmp.width.toFloat(); val H = bmp.height.toFloat()
        val typeface = ResourcesCompat.getFont(context, R.font.plex_medium) ?: Typeface.DEFAULT
        for (o in overlays.sortedBy { if (it is Overlay.WhiteoutO) 0 else 1 }) {
            val r = RectF(o.x * W, o.y * H, (o.x + o.w) * W, (o.y + o.h) * H)
            when (o) {
                is Overlay.WhiteoutO -> c.drawRect(r, Paint().apply { color = Color.WHITE })
                is Overlay.HighlightO -> c.drawRect(r, Paint().apply { color = o.color; alpha = 110; xfermode = PorterDuffXfermode(PorterDuff.Mode.MULTIPLY) })
                is Overlay.ImageO -> Imaging.load(o.file, 1800)?.let { drawImage(bmp, it, r, o.rotation, o.ink); it.recycle() }
                is Overlay.TextO -> {
                    if (o.background) c.drawRect(r, Paint().apply { color = Color.WHITE })
                    drawText(c, o.text, r, o.size * W, o.color, if (o.bold) Typeface.create(typeface, Typeface.BOLD) else typeface)
                }
                is Overlay.WatermarkO -> {
                        val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x290B1F3A; textSize = minOf(W, H) / 9f; this.typeface = Typeface.create(typeface, Typeface.BOLD) }
                        val tw = p.measureText(o.text)
                        c.save(); c.rotate(-35f, W / 2, H / 2)
                        c.drawText(o.text, W / 2 - tw / 2, H / 2 + p.textSize / 3, p)
                        c.restore()
                    }
                is Overlay.NoteO -> {
                    c.drawRoundRect(r, 6f, 6f, Paint().apply { color = 0xFFF5B841.toInt() })
                    drawText(c, o.text, RectF(r.left, r.bottom + 4, r.left + W * 0.4f, r.bottom + H * 0.2f), W * 0.018f, 0xFF0B1F3A.toInt(), typeface)
                }
            }
        }
        Imaging.saveJpeg(bmp, out, 90); bmp.recycle()
    }

    /**
     * Draws [img] into [dst] filling [r] (page pixels), turned by [rotation] degrees about its centre.
     * With [ink] the picture multiplies the page (dark ink over print), as a real stamp or pen would.
     */
    fun drawImage(dst: Bitmap, img: Bitmap, r: RectF, rotation: Float, ink: Boolean) {
        val m = android.graphics.Matrix().apply {
            postScale(r.width() / img.width, r.height() / img.height)
            postTranslate(-r.width() / 2, -r.height() / 2)
            postRotate(rotation)
            postTranslate(r.centerX(), r.centerY())
        }
        if (!ink) { Canvas(dst).drawBitmap(img, m, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)); return }
        // render the turned picture on its own layer, then multiply it into the page pixel by pixel
        val b = RectF(0f, 0f, img.width.toFloat(), img.height.toFloat()).also { m.mapRect(it) }
        val left = b.left.toInt().coerceAtLeast(0); val top = b.top.toInt().coerceAtLeast(0)
        val right = kotlin.math.ceil(b.right).toInt().coerceAtMost(dst.width); val bottom = kotlin.math.ceil(b.bottom).toInt().coerceAtMost(dst.height)
        if (right <= left || bottom <= top) return
        val lw = right - left; val lh = bottom - top
        val layer = Bitmap.createBitmap(lw, lh, Bitmap.Config.ARGB_8888)
        Canvas(layer).drawBitmap(img, android.graphics.Matrix(m).apply { postTranslate(-left.toFloat(), -top.toFloat()) }, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG))
        val src = IntArray(lw * lh); layer.getPixels(src, 0, lw, 0, 0, lw, lh); layer.recycle()
        val px = IntArray(lw * lh); dst.getPixels(px, 0, lw, left, top, lw, lh)
        for (i in px.indices) {
            val s = src[i]; val a = s ushr 24
            if (a == 0) continue
            val d = px[i]
            fun ch(sh: Int): Int {
                val dc = (d shr sh) and 0xFF; val sc = (s shr sh) and 0xFF
                return (dc * (255 * 255 - a * (255 - sc)) / (255 * 255)).coerceIn(0, 255)
            }
            px[i] = (0xFF shl 24) or (ch(16) shl 16) or (ch(8) shl 8) or ch(0)
        }
        dst.setPixels(px, 0, lw, left, top, lw, lh)
    }

    fun drawText(c: Canvas, text: String, r: RectF, size: Float, color: Int, tf: Typeface) {
        val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; textSize = size; typeface = tf }
        val width = r.width().toInt().coerceAtLeast(10)
        val layout = StaticLayout.Builder.obtain(text, 0, text.length, p, width)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL).build()
        c.save(); c.translate(r.left, r.top); layout.draw(c); c.restore()
    }
}
