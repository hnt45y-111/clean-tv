package com.mishha.scan.pdf

import android.graphics.Bitmap
import com.tom_roush.pdfbox.contentstream.PDFStreamEngine
import com.tom_roush.pdfbox.contentstream.operator.DrawObject
import com.tom_roush.pdfbox.contentstream.operator.Operator
import com.tom_roush.pdfbox.contentstream.operator.state.Concatenate
import com.tom_roush.pdfbox.contentstream.operator.state.Restore
import com.tom_roush.pdfbox.contentstream.operator.state.Save
import com.tom_roush.pdfbox.contentstream.operator.state.SetGraphicsStateParameters
import com.tom_roush.pdfbox.contentstream.operator.state.SetMatrix
import com.tom_roush.pdfbox.cos.COSBase
import com.tom_roush.pdfbox.cos.COSName
import com.tom_roush.pdfbox.pdmodel.PDPage
import com.tom_roush.pdfbox.pdmodel.graphics.form.PDFormXObject
import com.tom_roush.pdfbox.pdmodel.graphics.image.PDImageXObject

/** An image drawn on a page, with its box in page points (top-left origin). */
class PlacedImage(val bitmap: Bitmap, val x0: Float, val y0: Float, val x1: Float, val y1: Float)

/** Finds the images on a page and where they are drawn. */
class PdfImages(private val maxSide: Int = 1600) : PDFStreamEngine() {
    private val found = ArrayList<PlacedImage>()
    private var pageH = 0f

    init {
        addOperator(Concatenate()); addOperator(DrawObject()); addOperator(SetGraphicsStateParameters())
        addOperator(Save()); addOperator(Restore()); addOperator(SetMatrix())
    }

    fun extract(page: PDPage): List<PlacedImage> {
        found.clear()
        pageH = (page.cropBox ?: page.mediaBox).height
        processPage(page)
        return found.toList()
    }

    override fun processOperator(operator: Operator, operands: MutableList<COSBase>) {
        if (operator.name == "Do" && operands.isNotEmpty()) {
            val name = operands[0] as? COSName ?: return
            val xobj = runCatching { resources.getXObject(name) }.getOrNull()
            when (xobj) {
                is PDImageXObject -> {
                    val ctm = graphicsState.currentTransformationMatrix
                    val w = ctm.scalingFactorX; val h = ctm.scalingFactorY
                    if (w < 12 || h < 12) return // skip tiny decorations
                    val bmp = runCatching { xobj.image }.getOrNull() ?: return
                    val scaled = if (maxOf(bmp.width, bmp.height) > maxSide) {
                        val s = maxSide.toFloat() / maxOf(bmp.width, bmp.height)
                        Bitmap.createScaledBitmap(bmp, (bmp.width * s).toInt().coerceAtLeast(1), (bmp.height * s).toInt().coerceAtLeast(1), true).also { if (it !== bmp) bmp.recycle() }
                    } else bmp
                    val x = ctm.translateX; val y = ctm.translateY
                    found += PlacedImage(scaled, x, pageH - (y + h), x + w, pageH - y)
                }
                is PDFormXObject -> showForm(xobj)
                else -> {}
            }
        } else super.processOperator(operator, operands)
    }
}
