package com.mishha.scan.convert

import android.content.Context
import android.graphics.*
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import androidx.core.content.res.ResourcesCompat
import com.mishha.scan.R
import com.mishha.scan.core.Text
import java.io.File
import java.io.FileOutputStream

/**
 * Lays out a [FlowDoc] (from Word or Excel) on A4 pages with Android's text engine, which shapes Arabic
 * correctly and handles mixed directions. Tables are drawn as real grids and split across pages.
 */
class FlowPdf(context: Context) {
    private val regular = ResourcesCompat.getFont(context, R.font.plex_regular) ?: Typeface.DEFAULT
    private val bold = ResourcesCompat.getFont(context, R.font.plex_bold) ?: Typeface.DEFAULT_BOLD
    private val navy = 0xFF0B1F3A.toInt()

    private lateinit var pdf: PdfDocument
    private var page: PdfDocument.Page? = null
    private var pageNo = 0
    private var pw = 595; private var ph = 842
    private val margin = 42f
    private var y = 0f
    private val canvas get() = page!!.canvas
    private val contentW get() = pw - 2 * margin

    @Synchronized fun render(doc: FlowDoc, out: File) {
        // state is per document: reset everything left from the previous conversion
        page = null; pageNo = 0
        if (doc.landscape) { pw = 842; ph = 595 } else { pw = 595; ph = 842 }
        pdf = PdfDocument()
        newPage()
        for (b in doc.blocks) when (b) {
            is Block.Heading -> {
                val size = when (b.level) { 1 -> 20f; 2 -> 16f; else -> 13.5f }
                paragraph(b.text, b.rtl, b.align, size, true, navy, before = size * 0.6f, after = size * 0.4f)
            }
            is Block.Para -> paragraph(if (b.list && !b.text.trimStart().startsWith("•")) "• " + b.text else b.text, b.rtl, b.align,
                b.size.coerceIn(7f, 28f), b.bold, 0xFF1C2735.toInt(), 0f, 6f)
            is Block.Table -> table(b)
            is Block.Image -> image(b)
        }
        try {
            page?.let { pdf.finishPage(it) }
            page = null
            FileOutputStream(out).use { pdf.writeTo(it) }
        } finally { pdf.close() }
    }

    private fun newPage() {
        page?.let { pdf.finishPage(it) }
        pageNo++
        page = pdf.startPage(PdfDocument.PageInfo.Builder(pw, ph, pageNo).create())
        y = margin
    }

    private fun layout(text: String, rtl: Boolean, align: Align, size: Float, isBold: Boolean, color: Int, width: Int): StaticLayout {
        val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = size; typeface = if (isBold) bold else regular; this.color = color }
        val al = when (align) { Align.CENTER -> Layout.Alignment.ALIGN_CENTER; else -> Layout.Alignment.ALIGN_NORMAL }
        val b = StaticLayout.Builder.obtain(text, 0, text.length, p, width.coerceAtLeast(10))
            .setAlignment(al)
            .setTextDirection(if (rtl) TextDirectionHeuristics.RTL else TextDirectionHeuristics.FIRSTSTRONG_LTR)
            .setLineSpacing(0f, 1.15f)
        if (align == Align.JUSTIFY && android.os.Build.VERSION.SDK_INT >= 26) b.setJustificationMode(Layout.JUSTIFICATION_MODE_INTER_WORD)
        return b.build()
    }

    private fun paragraph(text: String, rtl: Boolean, align: Align, size: Float, isBold: Boolean, color: Int, before: Float, after: Float) {
        val l = layout(text, rtl, align, size, isBold, color, contentW.toInt())
        y += before
        var line = 0
        while (line < l.lineCount) {
            if (y + (l.getLineBottom(line) - l.getLineTop(line)) > ph - margin) newPage()
            // draw as many lines as fit on this page
            val startTop = l.getLineTop(line)
            var end = line
            while (end < l.lineCount && y + (l.getLineBottom(end) - startTop) <= ph - margin) end++
            if (end == line) end = line + 1
            canvas.save()
            canvas.clipRect(margin, y, pw - margin, y + (l.getLineBottom(end - 1) - startTop))
            canvas.translate(margin, y - startTop)
            l.draw(canvas)
            canvas.restore()
            y += l.getLineBottom(end - 1) - startTop
            line = end
            if (line < l.lineCount) newPage()
        }
        y += after
    }

    private fun table(t: Block.Table) {
        val cols = t.rows.maxOfOrNull { it.size } ?: return
        if (cols == 0) return
        val textSize = when { cols > 10 -> 6.5f; cols > 7 -> 7.5f; cols > 4 -> 8.5f; else -> 9.5f }
        // column widths from content, at least a minimum, fitted to the page
        val raw = (0 until cols).map { k ->
            val hint = t.colWidths.getOrNull(k) ?: 1f
            maxOf(hint, (t.rows.maxOfOrNull { it.getOrNull(k)?.length ?: 0 } ?: 1).coerceIn(3, 40).toFloat())
        }
        val total = raw.sum()
        val widths = raw.map { it / total * contentW }
        val pad = 4f
        val border = Paint().apply { style = Paint.Style.STROKE; strokeWidth = 0.6f; color = 0xFF8A99AD.toInt() }
        val headFill = Paint().apply { color = 0xFFE6EEF7.toInt() }
        y += 4f
        for ((ri, row) in t.rows.withIndex()) {
            val layouts = (0 until cols).map { k ->
                val s = row.getOrNull(k).orEmpty()
                val rtl = Text.isRtl(s) || (t.rtl && s.none { it.isLetter() })
                layout(s, rtl, Align.START, textSize, ri == 0, 0xFF1C2735.toInt(), (widths[k] - 2 * pad).toInt())
            }
            val h = (layouts.maxOf { it.height } + 2 * pad).coerceAtMost(ph - 2 * margin)
            if (y + h > ph - margin) newPage()
            var x = if (t.rtl) pw - margin else margin
            for (k in 0 until cols) {
                val w = widths[k]
                val left = if (t.rtl) x - w else x
                val r = RectF(left, y, left + w, y + h)
                if (ri == 0) canvas.drawRect(r, headFill)
                canvas.drawRect(r, border)
                canvas.save(); canvas.clipRect(r); canvas.translate(left + pad, y + pad); layouts[k].draw(canvas); canvas.restore()
                x = if (t.rtl) x - w else x + w
            }
            y += h
        }
        y += 10f
    }

    private fun image(b: Block.Image) {
        val bmp = BitmapFactory.decodeByteArray(b.bytes, 0, b.bytes.size) ?: return
        var w = b.wPt; var h = b.hPt
        if (w > contentW) { h *= contentW / w; w = contentW }
        val maxH = ph - 2 * margin
        if (h > maxH) { w *= maxH / h; h = maxH }
        if (y + h > ph - margin) newPage()
        val left = (pw - w) / 2
        canvas.drawBitmap(bmp, null, RectF(left, y, left + w, y + h), Paint(Paint.FILTER_BITMAP_FLAG))
        bmp.recycle()
        y += h + 8f
    }
}
