package com.mishha.scan.pdf

import com.mishha.scan.convert.TextItem
import com.mishha.scan.core.Text
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import com.tom_roush.pdfbox.text.TextPosition
import kotlin.math.abs
import kotlin.math.max

/** One glyph as placed on the page (top-left origin, points). */
data class Glyph(val ch: String, val x: Float, val y: Float, val w: Float, val h: Float, val size: Float, val bold: Boolean)

/**
 * Reads the text of a PDF page as positioned words in logical order.
 * Glyphs are collected raw (no reliance on the extractor's own ordering), grouped into lines and words by
 * geometry, then right-to-left runs are turned back to logical order.
 */
class PdfText(private val doc: PDDocument) {

    private class Collector : PDFTextStripper() {
        val glyphs = ArrayList<Glyph>()
        init { sortByPosition = true; suppressDuplicateOverlappingText = true }
        override fun processTextPosition(t: TextPosition) {
            val u = t.unicode ?: return
            if (u.isBlank()) return
            val fontName = t.font?.name.orEmpty()
            val bold = fontName.contains("bold", true) || fontName.contains("black", true) || fontName.contains("heavy", true)
            val h = max(t.heightDir, t.fontSizeInPt * 0.7f)
            glyphs += Glyph(u, t.xDirAdj, t.yDirAdj, t.widthDirAdj, h, t.fontSizeInPt.takeIf { it > 0 } ?: h, bold)
        }
    }

    fun pageSize(index: Int): Pair<Float, Float> {
        val p = doc.getPage(index)
        val box = p.cropBox ?: p.mediaBox
        return if (p.rotation % 180 != 0) box.height to box.width else box.width to box.height
    }

    fun glyphs(index: Int): List<Glyph> {
        val c = Collector()
        c.startPage = index + 1; c.endPage = index + 1
        c.getText(doc)
        return c.glyphs
    }

    fun words(index: Int): List<TextItem> = toWords(glyphs(index))

    fun plainText(index: Int): String = linesToText(words(index))

    companion object {
        fun toWords(glyphs: List<Glyph>): List<TextItem> {
            if (glyphs.isEmpty()) return emptyList()
            // group into lines by baseline
            val sorted = glyphs.sortedWith(compareBy<Glyph> { it.y }.thenBy { it.x })
            val lines = ArrayList<MutableList<Glyph>>()
            for (g in sorted) {
                val line = lines.lastOrNull()
                if (line != null) {
                    val ref = line.first()
                    if (abs(g.y - ref.y) <= max(ref.h, g.h) * 0.45f) { line += g; continue }
                }
                lines += mutableListOf(g)
            }
            val out = ArrayList<TextItem>()
            for ((li, line) in lines.withIndex()) {
                line.sortBy { it.x }
                val avgW = line.map { it.w }.filter { it > 0 }.average().takeIf { !it.isNaN() }?.toFloat() ?: 4f
                // split into words on gaps
                val words = ArrayList<MutableList<Glyph>>()
                for (g in line) {
                    val w = words.lastOrNull()
                    if (w != null) {
                        val prev = w.last()
                        val gap = g.x - (prev.x + prev.w)
                        if (gap < max(avgW * 0.28f, prev.size * 0.12f)) { w += g; continue }
                    }
                    words += mutableListOf(g)
                }
                for (w in words) {
                    val visual = w.joinToString("") { it.ch }
                    val logical = Text.visualToLogical(visual)
                    val x0 = w.first().x; val x1 = w.last().x + w.last().w
                    val top = w.minOf { it.y - it.h }; val bottom = w.maxOf { it.y }
                    out += TextItem(logical, x0, top, x1, bottom, w.map { it.size }.average().toFloat(), w.count { it.bold } * 2 > w.size, li)
                }
            }
            return out
        }

        /** Plain text with lines in reading order (right-to-left lines read from the right). */
        fun linesToText(words: List<TextItem>): String = words.groupBy { it.line }.toSortedMap().values.joinToString("\n") { ws ->
            val rtl = Text.isRtl(ws.joinToString("") { it.text })
            (if (rtl) ws.sortedByDescending { it.x0 } else ws.sortedBy { it.x0 }).joinToString(" ") { it.text }
        }
    }
}
