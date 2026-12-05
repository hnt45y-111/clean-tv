package com.mishha.scan.convert

import com.mishha.scan.core.Text
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** A positioned word (points, top-left origin), text in logical order. */
data class TextItem(
    val text: String,
    val x0: Float, val y0: Float, val x1: Float, val y1: Float,
    val size: Float, val bold: Boolean, val line: Int
)

enum class Align { START, CENTER, JUSTIFY }

sealed class Block {
    abstract val x0: Float; abstract val y0: Float; abstract val x1: Float; abstract val y1: Float

    data class Heading(val text: String, val level: Int, val rtl: Boolean, val align: Align,
                       override val x0: Float, override val y0: Float, override val x1: Float, override val y1: Float, val size: Float = 0f) : Block()

    data class Para(val text: String, val rtl: Boolean, val align: Align, val size: Float, val bold: Boolean, val list: Boolean,
                    override val x0: Float, override val y0: Float, override val x1: Float, override val y1: Float) : Block()

    data class Table(val rows: List<List<String>>, val rtl: Boolean, val colWidths: List<Float>,
                     override val x0: Float, override val y0: Float, override val x1: Float, override val y1: Float) : Block()

    /** [bytes] are a PNG or JPEG file, [ext] "png" or "jpg"; size in points. */
    class Image(val bytes: ByteArray, val ext: String, val wPt: Float, val hPt: Float,
                override val x0: Float, override val y0: Float, override val x1: Float, override val y1: Float) : Block()
}

data class PageLayout(val width: Float, val height: Float, val blocks: List<Block>, val rtl: Boolean)

/**
 * Turns positioned words into document structure: headings, paragraphs, list items and tables, in reading order.
 * Pure geometry, the same for text PDFs and OCR results.
 */
object LayoutAnalyzer {

    private class Seg(val items: List<TextItem>, val rtl: Boolean) {
        val x0 = items.minOf { it.x0 }; val x1 = items.maxOf { it.x1 }
        val y0 = items.minOf { it.y0 }; val y1 = items.maxOf { it.y1 }
        val text: String get() = Text.joinWords(Text.readingOrder(items, rtl, { it.x0 }, { it.text }).map { it.text })
    }

    private class Line(val items: List<TextItem>) {
        val rtl = Text.isRtl(items.joinToString("") { it.text }) || items.minByOrNull { it.x0 }?.text?.all { it in ".،:؛!?%" } == true
        val x0 = items.minOf { it.x0 }; val x1 = items.maxOf { it.x1 }
        val y0 = items.minOf { it.y0 }; val y1 = items.maxOf { it.y1 }
        val size: Float = run {
            var s = 0f; var n = 0
            for (i in items) { s += i.size * i.text.length; n += i.text.length }
            if (n == 0) 10f else s / n
        }
        val bold = items.sumOf { if (it.bold) it.text.length else 0 } * 2 > items.sumOf { it.text.length }
        val text: String get() = segs.joinToString("  ") { it.text }
        var segs: List<Seg> = emptyList()
    }

    private val listStart = Regex("^\\s*([•·▪●○■◦\\-–—*]|[0-9٠-٩]{1,3}\\s*[.)\\-:]|[a-zA-Zأ-ي]\\s*[.)])\\s*")

    fun analyze(items: List<TextItem>, pageW: Float, pageH: Float, images: List<Block.Image> = emptyList()): PageLayout {
        val clean = items.filter { it.text.isNotBlank() }
        if (clean.isEmpty()) return PageLayout(pageW, pageH, images.sortedBy { it.y0 }, false)

        val lines = buildLines(clean)
        val bodySize = median(lines.flatMap { l -> List(l.items.sumOf { it.text.length }.coerceAtMost(200)) { l.size } }) ?: 11f
        for (l in lines) l.segs = segments(l, bodySize)

        val pageRtl = Text.isRtl(clean.joinToString("") { it.text })
        val left = lines.minOf { it.x0 }; val right = lines.maxOf { it.x1 }
        val textW = max(1f, right - left)
        val center = (left + right) / 2

        val blocks = ArrayList<Block>()
        var i = 0
        while (i < lines.size) {
            // table: a run of lines with two or more aligned segments
            val tableEnd = tableRun(lines, i, bodySize)
            if (tableEnd > i) {
                blocks += buildTable(lines.subList(i, tableEnd), pageRtl)
                i = tableEnd; continue
            }
            val l = lines[i]
            val ratio = l.size / bodySize
            val words = l.text.split(' ').count { it.isNotBlank() }
            val alignOf = { ln: Line -> if (abs((ln.x0 + ln.x1) / 2 - center) < textW * 0.06f && (ln.x1 - ln.x0) < textW * 0.75f) Align.CENTER else Align.START }
            val isHeading = (ratio >= 1.25f && words <= 20) || (l.bold && words <= 10 && !l.text.trimEnd().endsWith(".") && ratio >= 0.95f &&
                (i + 1 >= lines.size || !lines[i + 1].bold || lines[i + 1].size < l.size * 0.9f))
            if (isHeading) {
                // a heading may wrap over two lines of the same size
                var j = i + 1
                val parts = arrayListOf(l)
                while (j < lines.size && abs(lines[j].size - l.size) < l.size * 0.08f && lines[j].bold == l.bold &&
                    lines[j].y0 - parts.last().y1 < l.size * 0.6f && tableRun(lines, j, bodySize) == j && parts.size < 3) { parts += lines[j]; j++ }
                val level = when { ratio >= 1.75f -> 1; ratio >= 1.35f -> 2; else -> 3 }
                blocks += Block.Heading(parts.joinToString(" ") { it.text }, level, l.rtl, alignOf(l),
                    parts.minOf { it.x0 }, l.y0, parts.maxOf { it.x1 }, parts.last().y1, l.size)
                i = j; continue
            }
            // paragraph: following lines of similar size, close below, not a new list item
            val isList = listStart.containsMatchIn(l.text)
            val parts = arrayListOf(l)
            var j = i + 1
            while (j < lines.size) {
                val n = lines[j]
                val gap = n.y0 - parts.last().y1
                if (gap > max(n.size, l.size) * 0.85f) break
                if (abs(n.size - l.size) > l.size * 0.15f || n.bold != l.bold) break
                if (listStart.containsMatchIn(n.text)) break
                if (tableRun(lines, j, bodySize) > j) break
                // a short previous line ends a paragraph (last line)
                if ((parts.last().x1 - parts.last().x0) < textW * 0.6f && parts.size >= 1 && alignOf(parts.last()) != Align.CENTER) break
                parts += n; j++
            }
            val text = joinLines(parts.map { it.text })
            val align = if (parts.size == 1) alignOf(l) else if (parts.all { alignOf(it) == Align.CENTER }) Align.CENTER else Align.JUSTIFY
            blocks += Block.Para(text, Text.isRtl(text), align, l.size, l.bold, isList,
                parts.minOf { it.x0 }, l.y0, parts.maxOf { it.x1 }, parts.last().y1)
            i = j
        }
        val all = (blocks + images).sortedBy { it.y0 }
        return PageLayout(pageW, pageH, all, pageRtl)
    }

    private fun joinLines(lines: List<String>): String = buildString {
        for ((k, s) in lines.withIndex()) {
            if (k > 0) {
                if (endsWith("-") && length > 1 && this[length - 2].isLetter() && !Text.isRtl(s)) setLength(length - 1) else append(' ')
            }
            append(s.trim())
        }
    }

    private fun buildLines(items: List<TextItem>): List<Line> {
        val byLine = items.groupBy { it.line }
        val raw = byLine.values.map { Line(it) }
        // lines given by the source can still be split columns of the same baseline; merge those that overlap vertically
        val sorted = raw.sortedBy { it.y0 }
        val merged = ArrayList<MutableList<TextItem>>()
        var last: Line? = null
        for (l in sorted) {
            val p = last
            if (p != null) {
                val overlap = min(p.y1, l.y1) - max(p.y0, l.y0)
                if (overlap > 0.6f * min(p.y1 - p.y0, l.y1 - l.y0)) {
                    merged.last().addAll(l.items); last = Line(merged.last()); continue
                }
            }
            merged += l.items.toMutableList(); last = l
        }
        return merged.map { Line(it) }.sortedBy { it.y0 }
    }

    /** Splits a line where the horizontal gap is wide (columns of a table, or tab stops). */
    private fun segments(l: Line, body: Float): List<Seg> {
        val sorted = l.items.sortedBy { it.x0 }
        val out = ArrayList<MutableList<TextItem>>()
        for (it in sorted) {
            val cur = out.lastOrNull()
            if (cur != null) {
                val gap = it.x0 - cur.maxOf { c -> c.x1 }
                if (gap < max(l.size, body) * 1.6f) { cur += it; continue }
            }
            out += mutableListOf(it)
        }
        return out.map { Seg(it, l.rtl) }
    }

    /** Returns the end index (exclusive) of a table starting at [start], or [start] when there is none. */
    private fun tableRun(lines: List<Line>, start: Int, body: Float): Int {
        if (lines[start].segs.size < 2) return start
        var end = start + 1
        while (end < lines.size) {
            val n = lines[end]; val p = lines[end - 1]
            if (n.segs.size < 2) break
            if (n.y0 - p.y1 > max(n.size, body) * 2.2f) break
            end++
        }
        if (end - start < 2) return start
        val cols = columns(lines.subList(start, end))
        if (cols.size < 2) return start
        // most rows must use at least two columns
        val good = lines.subList(start, end).count { l -> l.segs.map { s -> colOf(cols, s) }.toSet().size >= 2 }
        return if (good * 10 >= (end - start) * 7) end else start
    }

    private fun columns(lines: List<Line>): List<Pair<Float, Float>> {
        val iv = lines.flatMap { it.segs }.map { it.x0 to it.x1 }.sortedBy { it.first }
        val merged = ArrayList<Pair<Float, Float>>()
        for ((a, b) in iv) {
            val last = merged.lastOrNull()
            if (last != null && a <= last.second + 2f) merged[merged.size - 1] = last.first to max(last.second, b)
            else merged += a to b
        }
        return merged
    }

    private fun colOf(cols: List<Pair<Float, Float>>, s: Seg): Int {
        val c = (s.x0 + s.x1) / 2
        return cols.indexOfFirst { c >= it.first - 1 && c <= it.second + 1 }.let { if (it < 0) cols.indices.minByOrNull { k -> abs((cols[k].first + cols[k].second) / 2 - c) }!! else it }
    }

    private fun buildTable(lines: List<Line>, pageRtl: Boolean): Block.Table {
        val cols = columns(lines)
        val rtl = pageRtl || lines.count { it.rtl } * 2 > lines.size
        val rows = lines.map { l ->
            val cells = Array(cols.size) { StringBuilder() }
            for (s in l.segs) {
                val k = colOf(cols, s)
                if (cells[k].isNotEmpty()) cells[k].append(' ')
                cells[k].append(s.text)
            }
            val list = cells.map { it.toString() }
            if (rtl) list.reversed() else list
        }
        val widths = cols.map { it.second - it.first }.let { if (rtl) it.reversed() else it }
        return Block.Table(rows, rtl, widths, lines.minOf { it.x0 }, lines.first().y0, lines.maxOf { it.x1 }, lines.last().y1)
    }

    private fun median(v: List<Float>): Float? = if (v.isEmpty()) null else v.sorted()[v.size / 2]
}
