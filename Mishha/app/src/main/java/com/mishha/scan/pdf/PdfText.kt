package com.mishha.scan.pdf

import com.mishha.scan.convert.TextItem
import com.mishha.scan.core.Text
import com.tom_roush.pdfbox.cos.COSDictionary
import com.tom_roush.pdfbox.cos.COSName
import com.tom_roush.pdfbox.cos.COSString
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import com.tom_roush.pdfbox.text.TextPosition
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import java.text.Normalizer

/** One glyph as placed on the page (top-left origin, points). [space] glyphs only mark word breaks. */
data class Glyph(val ch: String, val x: Float, val y: Float, val w: Float, val h: Float, val size: Float, val bold: Boolean, val space: Boolean = false)

/**
 * Reads the text of a PDF page as positioned words in logical order.
 * Glyphs are collected raw (no reliance on the extractor's own ordering), grouped into lines and words by
 * geometry, then right-to-left runs are turned back to logical order.
 */
class PdfText(private val doc: PDDocument) {

    private class Collector : PDFTextStripper() {
        val glyphs = ArrayList<Glyph>()
        /** Open marked-content spans; one with /ActualText replaces the glyphs drawn inside it (Word and LibreOffice
         *  put letters with harakat or shadda there, whose mark glyphs have no character of their own). */
        private val spans = ArrayList<Pair<String?, ArrayList<TextPosition>>>()
        init {
            sortByPosition = true; suppressDuplicateOverlappingText = true
            // the text stripper does not follow marked content on its own
            addOperator(com.tom_roush.pdfbox.contentstream.operator.markedcontent.BeginMarkedContentSequence())
            addOperator(com.tom_roush.pdfbox.contentstream.operator.markedcontent.BeginMarkedContentSequenceWithProperties())
            addOperator(com.tom_roush.pdfbox.contentstream.operator.markedcontent.EndMarkedContentSequence())
        }

        override fun beginMarkedContentSequence(tag: COSName?, properties: COSDictionary?) {
            val actual = (properties?.getDictionaryObject(COSName.ACTUAL_TEXT) as? COSString)?.string
            spans += actual to ArrayList()
            super.beginMarkedContentSequence(tag, properties)
        }

        override fun endMarkedContentSequence() {
            val span = spans.removeLastOrNull()
            if (span != null && span.first != null && span.second.isNotEmpty()) {
                val ps = span.second; val text = span.first!!
                val outer = spans.lastOrNull { it.first != null }
                if (outer != null) outer.second += ps   // nested: the outer text wins
                else {
                    val x0 = ps.minOf { it.xDirAdj }; val x1 = ps.maxOf { it.xDirAdj + it.widthDirAdj }
                    val base = ps.maxByOrNull { it.widthDirAdj }!!
                    val h = ps.maxOf { max(it.heightDir, it.fontSizeInPt * 0.7f) }
                    if (text.isBlank()) glyphs += Glyph(" ", x0, base.yDirAdj, x1 - x0, h, base.fontSizeInPt, false, space = true)
                    else glyphs += Glyph(text, x0, base.yDirAdj, x1 - x0, h, base.fontSizeInPt.takeIf { it > 0 } ?: h, isBold(base))
                }
            } else if (span != null && span.second.isNotEmpty()) {
                span.second.forEach { add(it) }
            }
            super.endMarkedContentSequence()
        }

        override fun processTextPosition(t: TextPosition) {
            val inActual = spans.lastOrNull { it.first != null }
            if (inActual != null) { inActual.second += t; return }
            add(t)
        }

        private fun isBold(t: TextPosition): Boolean {
            val fontName = t.font?.name.orEmpty()
            return fontName.contains("bold", true) || fontName.contains("black", true) || fontName.contains("heavy", true)
        }

        private fun add(t: TextPosition) {
            val u = t.unicode ?: return
            if (u.isEmpty()) return
            val h = max(t.heightDir, t.fontSizeInPt * 0.7f)
            if (u.isBlank()) { glyphs += Glyph(" ", t.xDirAdj, t.yDirAdj, t.widthDirAdj, h, t.fontSizeInPt, false, space = true); return }
            glyphs += Glyph(u, t.xDirAdj, t.yDirAdj, t.widthDirAdj, h, t.fontSizeInPt.takeIf { it > 0 } ?: h, isBold(t))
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
        fun toWords(all: List<Glyph>): List<TextItem> {
            val glyphs = all.filter { !it.space }
            if (glyphs.isEmpty()) return emptyList()
            val spaces = all.filter { it.space }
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
                val y = line.first().y; val lh = line.maxOf { it.h }
                val lineSpaces = spaces.filter { abs(it.y - y) <= lh * 0.45f }.map { it.x + it.w / 2 }
                val units = attachMarks(line).sortedBy { it.x }
                val avgW = units.map { it.w }.filter { it > 0 }.average().takeIf { !it.isNaN() }?.toFloat() ?: 4f
                // split into words on gaps, or where the PDF has a space between two glyphs
                val words = ArrayList<MutableList<Unit>>()
                for (g in units) {
                    val w = words.lastOrNull()
                    if (w != null) {
                        val prev = w.last()
                        val gap = g.x - (prev.x + prev.w)
                        val spaced = lineSpaces.any { it > prev.x + prev.w * 0.6f && it < g.x + g.w * 0.4f }
                        if (!spaced && gap < max(avgW * 0.28f, prev.size * 0.12f)) { w += g; continue }
                    }
                    words += mutableListOf(g)
                }
                // a right-to-left paragraph: Arabic, or a line whose final full stop sits at its left end
                val lineRtl = Text.isRtl(units.joinToString("") { it.text }) || units.first().text in TRAILING
                if (lineRtl && words.size > 0) {
                    // that full stop belongs to the end of the line, not to the first word drawn after it
                    val first = words.first()
                    val k = first.indexOfFirst { it.text !in TRAILING }
                    if (k > 0 && first.none { it.rtl }) { words[0] = first.subList(k, first.size).toMutableList(); words.add(0, first.subList(0, k).toMutableList()) }
                }
                for (w in words) {
                    val logical = Normalizer.normalize(logicalOrder(w, lineRtl).joinToString("") { it.text }, Normalizer.Form.NFC)
                    val x0 = w.first().x; val x1 = w.maxOf { it.x + it.w }
                    val top = w.minOf { it.y - it.h }; val bottom = w.maxOf { it.y }
                    out += TextItem(logical, x0, top, x1, bottom, w.map { it.size }.average().toFloat(), w.count { it.bold } * 2 > w.size, li)
                }
            }
            return out
        }

        /** A base glyph with the marks (harakat, shadda) drawn over it; text is in logical order, letters unshaped. */
        private class Unit(val text: String, val x: Float, val w: Float, val size: Float, val bold: Boolean, val y: Float, val h: Float) {
            val rtl = text.any { Text.isRtlLetter(it) }
            val ltr = !rtl && text.any { it.isLetterOrDigit() }   // Latin letters and all digits run left to right
        }

        private fun isMark(s: String) = s.all { Character.getType(it) == Character.NON_SPACING_MARK.toInt() || it == '\u0640' }

        private fun attachMarks(line: List<Glyph>): List<Unit> {
            val bases = ArrayList<Glyph>(); val marks = HashMap<Int, StringBuilder>()
            val norm = line.map { it to Text.unshape(it.ch) }
            for ((g, t) in norm) if (!isMark(t)) bases += g
            if (bases.isEmpty()) return emptyList()
            for ((g, t) in norm) {
                if (!isMark(t)) continue
                // the base whose box holds the mark's centre (else the nearest one)
                val c = g.x + g.w / 2
                val i = bases.indices.minByOrNull { k -> val b = bases[k]; if (c >= b.x && c <= b.x + b.w) 0f else min(abs(c - b.x), abs(c - b.x - b.w)) + 1f }!!
                marks.getOrPut(i) { StringBuilder() }.append(t)
            }
            return bases.mapIndexed { i, g -> Unit(Text.unshape(g.ch) + (marks[i] ?: ""), g.x, g.w, g.size, g.bold, g.y, g.h) }
        }

        /**
         * Visual (left to right) glyphs of one word to reading order: a word with Arabic letters reads right to left,
         * except runs of digits and Latin inside it; each glyph's own text (a ligature such as lam-alef) stays as it is.
         */
        private val TRAILING = setOf(".", ",", ":", ";", "!", "?", "،", "؛", "؟", "%", "٪")

        private fun logicalOrder(visual: List<Unit>, lineRtl: Boolean): List<Unit> {
            if (visual.none { it.rtl }) {
                if (!lineRtl) return visual
                // a number or a Latin word in right-to-left text: punctuation drawn on its left follows it
                val k = visual.indexOfFirst { it.text !in TRAILING }
                return if (k <= 0) visual else visual.subList(k, visual.size) + visual.subList(0, k).reversed()
            }
            val rev = visual.reversed()
            val out = ArrayList<Unit>(rev.size)
            var i = 0
            while (i < rev.size) {
                if (rev[i].ltr) {
                    var j = i + 1
                    while (j < rev.size && (rev[j].ltr || (!rev[j].rtl && rev[j].text in setOf(".", ",", ":", "/", "-", "٫", "٬", "%") && j + 1 < rev.size && rev[j + 1].ltr))) j++
                    out += rev.subList(i, j).reversed(); i = j
                } else { out += rev[i]; i++ }   // brackets: PDFs map the drawn glyph back to the logical character
            }
            return out
        }

        /** Plain text with lines in reading order (right-to-left lines read from the right). */
        fun linesToText(words: List<TextItem>): String = words.groupBy { it.line }.toSortedMap().values.joinToString("\n") { ws ->
            Text.joinWords(Text.readingOrder(ws, Text.isRtl(ws.joinToString("") { it.text }) || ws.minByOrNull { it.x0 }!!.text.all { it in ".،:؛!?%" }, { it.x0 }, { it.text }).map { it.text })
        }
    }
}
