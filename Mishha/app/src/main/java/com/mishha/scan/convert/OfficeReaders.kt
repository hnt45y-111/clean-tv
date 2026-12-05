package com.mishha.scan.convert

import com.mishha.scan.core.Text
import org.xmlpull.v1.XmlPullParser
import org.xmlpull.v1.XmlPullParserFactory
import java.io.File
import java.util.zip.ZipFile

/** A document read from Word or Excel, ready to be laid out as PDF. */
data class FlowDoc(val blocks: List<Block>, val rtl: Boolean, val landscape: Boolean = false)

private fun parser(xml: ByteArray): XmlPullParser = XmlPullParserFactory.newInstance().apply { isNamespaceAware = true }
    .newPullParser().apply { setInput(xml.inputStream(), "UTF-8") }

private fun ZipFile.bytes(name: String): ByteArray? = getEntry(name)?.let { e -> getInputStream(e).use { it.readBytes() } }

private fun rels(zip: ZipFile, path: String): Map<String, String> {
    val xml = zip.bytes(path) ?: return emptyMap()
    val p = parser(xml); val out = HashMap<String, String>()
    while (p.next() != XmlPullParser.END_DOCUMENT) {
        if (p.eventType == XmlPullParser.START_TAG && p.name == "Relationship") {
            out[p.getAttributeValue(null, "Id") ?: continue] = p.getAttributeValue(null, "Target") ?: continue
        }
    }
    return out
}

private fun resolve(base: String, target: String): String {
    if (target.startsWith("/")) return target.removePrefix("/")
    val parts = base.split('/').dropLast(1).toMutableList()
    for (seg in target.split('/')) when (seg) { ".." -> if (parts.isNotEmpty()) parts.removeAt(parts.size - 1); "." -> {}; else -> parts += seg }
    return parts.joinToString("/")
}

object DocxReader {
    private const val W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"

    fun read(file: File): FlowDoc = ZipFile(file).use { zip ->
        val xml = zip.bytes("word/document.xml") ?: error("not a Word document")
        val rel = rels(zip, "word/_rels/document.xml.rels")
        val p = parser(xml)
        val blocks = ArrayList<Block>()
        var landscape = false

        // paragraph state
        var inPara = false; val text = StringBuilder(); var style: String? = null; var jc: String? = null; var bidi = false
        var bold = false; var runBold = false; var size = 0f; var boldChars = 0
        // table state (nested tables are flattened into their cell text)
        var tableDepth = 0; var rows = ArrayList<List<String>>(); var row = ArrayList<String>(); val cell = StringBuilder(); var inCell = false
        var tblBidi = false
        var inRun = false; var inRPr = false; var inPPr = false
        val pendingImages = ArrayList<Block.Image>()
        var extentCx = 0L; var extentCy = 0L

        while (p.next() != XmlPullParser.END_DOCUMENT) {
            val ns = p.namespace
            when (p.eventType) {
                XmlPullParser.START_TAG -> when (p.name) {
                    "p" -> if (ns == W) { inPara = true; text.setLength(0); style = null; jc = null; bidi = false; bold = false; size = 0f; boldChars = 0 }
                    "pPr" -> if (ns == W) inPPr = true
                    "pStyle" -> if (ns == W && inPPr) style = p.getAttributeValue(W, "val")
                    "jc" -> if (ns == W && inPPr) jc = p.getAttributeValue(W, "val")
                    "bidi" -> if (ns == W && inPPr) bidi = p.getAttributeValue(W, "val") != "0"
                    "bidiVisual" -> if (ns == W) tblBidi = true
                    "r" -> if (ns == W) { inRun = true; runBold = false }
                    "rPr" -> if (ns == W) inRPr = true
                    "b" -> if (ns == W && inRPr && inRun) runBold = p.getAttributeValue(W, "val") !in setOf("0", "false")
                    "sz" -> if (ns == W && inRPr && inRun) p.getAttributeValue(W, "val")?.toFloatOrNull()?.let { if (size == 0f) size = it / 2 }
                    "t" -> if (ns == W) { val s = p.nextText(); if (inCell) cell.append(s) else { text.append(s); if (runBold) boldChars += s.length } }
                    "tab" -> if (ns == W && inRun) { if (inCell) cell.append(' ') else text.append('\t') }
                    "br", "cr" -> if (ns == W && inRun) { if (p.getAttributeValue(W, "type") == "page") {} else if (inCell) cell.append(' ') else text.append('\n') }
                    "tbl" -> if (ns == W) { tableDepth++; if (tableDepth == 1) { rows = ArrayList(); tblBidi = false } }
                    "tr" -> if (ns == W && tableDepth == 1) row = ArrayList()
                    "tc" -> if (ns == W && tableDepth == 1) { inCell = true; cell.setLength(0) }
                    "pgSz" -> if (ns == W) landscape = p.getAttributeValue(W, "orient") == "landscape"
                    "extent" -> { extentCx = p.getAttributeValue(null, "cx")?.toLongOrNull() ?: 0; extentCy = p.getAttributeValue(null, "cy")?.toLongOrNull() ?: 0 }
                    "blip" -> {
                        val id = p.getAttributeValue("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "embed")
                        val target = id?.let { rel[it] }
                        if (target != null) {
                            val path = resolve("word/document.xml", target)
                            val data = zip.bytes(path)
                            val ext = path.substringAfterLast('.').lowercase()
                            if (data != null && ext in setOf("png", "jpg", "jpeg")) {
                                val wPt = if (extentCx > 0) extentCx / 12700f else 200f
                                val hPt = if (extentCy > 0) extentCy / 12700f else 150f
                                pendingImages += Block.Image(data, if (ext == "png") "png" else "jpg", wPt, hPt, 0f, 0f, wPt, hPt)
                            }
                        }
                    }
                }
                XmlPullParser.END_TAG -> when (p.name) {
                    "pPr" -> if (ns == W) inPPr = false
                    "rPr" -> if (ns == W) inRPr = false
                    "r" -> if (ns == W) inRun = false
                    "p" -> if (ns == W) {
                        inPara = false
                        if (inCell) { if (cell.isNotEmpty() && !cell.endsWith(" ")) cell.append(' ') }
                        else {
                            val s = text.toString().trim()
                            if (s.isNotEmpty()) {
                                val rtl = bidi || Text.isRtl(s)
                                val align = when (jc) { "center" -> Align.CENTER; "both", "distribute" -> Align.JUSTIFY; else -> Align.START }
                                val st = style.orEmpty().lowercase()
                                val level = when {
                                    st == "title" -> 1
                                    st.startsWith("heading") -> st.removePrefix("heading").toIntOrNull()?.coerceIn(1, 3)
                                    else -> null
                                }
                                bold = boldChars * 2 > s.length
                                blocks += if (level != null) Block.Heading(s, level, rtl, align, 0f, 0f, 0f, 0f)
                                else Block.Para(s, rtl, align, if (size > 0) size else 11f, bold, st.contains("list"), 0f, 0f, 0f, 0f)
                            }
                            blocks.addAll(pendingImages)
                        }
                        if (inCell) blocks.addAll(pendingImages)
                        pendingImages.clear()
                    }
                    "tc" -> if (ns == W && tableDepth == 1) { row += cell.toString().trim(); inCell = false }
                    "tr" -> if (ns == W && tableDepth == 1) rows += row
                    "tbl" -> if (ns == W) {
                        if (tableDepth == 1 && rows.isNotEmpty()) {
                            val rtl = tblBidi || rows.flatten().joinToString(" ").let { Text.isRtl(it) }
                            // Word stores cells in logical order; keep them that way
                            val cols = rows.maxOf { it.size }
                            blocks += Block.Table(rows, rtl, List(cols) { 1f }, 0f, 0f, 0f, 0f)
                        }
                        tableDepth--
                    }
                }
            }
        }
        FlowDoc(blocks, blocks.count { (it as? Block.Para)?.rtl == true || (it as? Block.Heading)?.rtl == true } * 2 >= blocks.size.coerceAtLeast(1), landscape)
    }
}

object XlsxReader {
    private const val S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    private const val R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

    fun read(file: File, arabic: Boolean = true): FlowDoc = ZipFile(file).use { zip ->
        val shared = ArrayList<String>()
        zip.bytes("xl/sharedStrings.xml")?.let { xml ->
            val p = parser(xml); val sb = StringBuilder(); var inSi = false
            while (p.next() != XmlPullParser.END_DOCUMENT) {
                if (p.eventType == XmlPullParser.START_TAG && p.name == "si") { inSi = true; sb.setLength(0) }
                else if (p.eventType == XmlPullParser.START_TAG && p.name == "t" && inSi) sb.append(p.nextText())
                else if (p.eventType == XmlPullParser.START_TAG && p.name == "rPh") skip(p)
                else if (p.eventType == XmlPullParser.END_TAG && p.name == "si") { inSi = false; shared += sb.toString() }
            }
        }
        val wbRels = rels(zip, "xl/_rels/workbook.xml.rels")
        val sheets = ArrayList<Pair<String, String>>()
        var anyRtl = false
        zip.bytes("xl/workbook.xml")?.let { xml ->
            val p = parser(xml)
            while (p.next() != XmlPullParser.END_DOCUMENT) {
                if (p.eventType == XmlPullParser.START_TAG && p.name == "sheet") {
                    val name = p.getAttributeValue(null, "name") ?: "Sheet"
                    val rid = p.getAttributeValue(R, "id")
                    val target = rid?.let { wbRels[it] } ?: continue
                    sheets += name to resolve("xl/workbook.xml", target)
                }
            }
        }
        val blocks = ArrayList<Block>()
        for ((name, path) in sheets) {
            val xml = zip.bytes(path) ?: continue
            val p = parser(xml)
            val cells = HashMap<Pair<Int, Int>, String>()
            var maxR = -1; var maxC = -1
            var ref: String? = null; var type: String? = null; var value: String? = null
            var autoRow = 0; var autoCol = 0
            var sheetRtl = false
            while (p.next() != XmlPullParser.END_DOCUMENT) {
                if (p.eventType == XmlPullParser.START_TAG) when (p.name) {
                    "sheetView" -> if (p.getAttributeValue(null, "rightToLeft") in setOf("1", "true")) sheetRtl = true
                    "row" -> { autoRow = (p.getAttributeValue(null, "r")?.toIntOrNull() ?: (autoRow + 1)); autoCol = 0 }
                    "c" -> { ref = p.getAttributeValue(null, "r"); type = p.getAttributeValue(null, "t"); value = null }
                    "v" -> value = p.nextText()
                    "is" -> { val sb = StringBuilder(); while (!(p.next() == XmlPullParser.END_TAG && p.name == "is")) { if (p.eventType == XmlPullParser.START_TAG && p.name == "t") sb.append(p.nextText()) }; value = sb.toString() }
                } else if (p.eventType == XmlPullParser.END_TAG && p.name == "c") {
                    val (r, c) = ref?.let { cellIndex(it) } ?: ((autoRow - 1) to autoCol)
                    autoCol = c + 1
                    val v = value
                    if (v != null) {
                        val s = when (type) {
                            "s" -> shared.getOrNull(v.toIntOrNull() ?: -1).orEmpty()
                            "b" -> if (v == "1") "TRUE" else "FALSE"
                            "inlineStr", "str", "e" -> v
                            else -> formatNumber(v)
                        }
                        if (s.isNotEmpty()) { cells[r to c] = s; maxR = maxOf(maxR, r); maxC = maxOf(maxC, c) }
                    }
                }
            }
            if (maxR < 0) continue
            val rows = (0..maxR).map { r -> (0..maxC).map { c -> cells[r to c].orEmpty() } }.filter { row -> row.any { it.isNotEmpty() } }
            val rtl = sheetRtl || Text.isRtl(rows.flatten().joinToString(" "))
            anyRtl = anyRtl || rtl
            val widths = (0..maxC).map { c -> rows.maxOf { it[c].length }.coerceIn(3, 40).toFloat() }
            blocks += Block.Heading(name, 2, Text.isRtl(name) || rtl, Align.START, 0f, 0f, 0f, 0f)
            blocks += Block.Table(rows, rtl, widths, 0f, 0f, 0f, 0f)
        }
        FlowDoc(blocks, anyRtl, landscape = blocks.filterIsInstance<Block.Table>().any { (it.rows.firstOrNull()?.size ?: 0) > 6 })
    }

    private fun skip(p: XmlPullParser) { var d = 1; while (d > 0) { when (p.next()) { XmlPullParser.START_TAG -> d++; XmlPullParser.END_TAG -> d-- } } }

    fun cellIndex(ref: String): Pair<Int, Int> {
        var c = 0; var i = 0
        while (i < ref.length && ref[i].isLetter()) { c = c * 26 + (ref[i].uppercaseChar() - 'A' + 1); i++ }
        val r = ref.substring(i).toIntOrNull() ?: 1
        return (r - 1) to (c - 1)
    }

    private fun formatNumber(v: String): String {
        val d = v.toDoubleOrNull() ?: return v
        return if (d == Math.floor(d) && kotlin.math.abs(d) < 1e15) d.toLong().toString() else "%.4f".format(java.util.Locale.US, d).trimEnd('0').trimEnd('.')
    }
}
