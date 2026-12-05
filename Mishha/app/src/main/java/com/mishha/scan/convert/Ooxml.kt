package com.mishha.scan.convert

import java.io.OutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

internal fun esc(s: String): String {
    val sb = StringBuilder(s.length + 16)
    for (c in s) {
        when {
            c == '&' -> sb.append("&amp;")
            c == '<' -> sb.append("&lt;")
            c == '>' -> sb.append("&gt;")
            c == '"' -> sb.append("&quot;")
            c == '\t' || c == '\n' || c == '\r' -> sb.append(' ')
            c.code < 0x20 || c == '￾' || c == '￿' -> {}
            else -> sb.append(c)
        }
    }
    return sb.toString()
}

internal class Zip(out: OutputStream) : AutoCloseable {
    private val z = ZipOutputStream(out)
    fun text(name: String, content: String) = bytes(name, content.toByteArray(Charsets.UTF_8))
    fun bytes(name: String, data: ByteArray) {
        z.putNextEntry(ZipEntry(name)); z.write(data); z.closeEntry()
    }
    override fun close() = z.close()
}

internal const val XML_HEAD = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n"
internal const val NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
internal const val NS_PKG_R = "http://schemas.openxmlformats.org/package/2006/relationships"
internal const val NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main"
internal const val REL_IMAGE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"

internal fun coreProps(title: String) = XML_HEAD +
    "<cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" " +
    "xmlns:dcterms=\"http://purl.org/dc/terms/\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\">" +
    "<dc:title>${esc(title)}</dc:title><dc:creator>Mishha Scan</dc:creator></cp:coreProperties>"

/** Microsoft Word document with headings, RTL paragraphs, real tables and images, one PDF page per section of text. */
object DocxWriter {
    private const val FONT = "Arial"

    fun write(pages: List<PageLayout>, title: String, out: OutputStream) {
        val media = ArrayList<Pair<String, Block.Image>>()
        val body = StringBuilder()
        val firstW = pages.firstOrNull()?.width ?: 595f
        val firstH = pages.firstOrNull()?.height ?: 842f
        val margin = 56f
        val usable = (firstW - 2 * margin).coerceAtLeast(200f)
        var docPrId = 1
        for ((pi, page) in pages.withIndex()) {
            if (pi > 0) body.append("<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>")
            for (b in page.blocks) when (b) {
                is Block.Heading -> body.append(para(b.text, b.rtl, b.align, style = "Heading${b.level}", size = null, bold = false))
                is Block.Para -> body.append(para(b.text, b.rtl, b.align, style = if (b.list) "ListParagraph" else null,
                    size = b.size.takeIf { it in 6f..40f }, bold = b.bold))
                is Block.Table -> body.append(table(b, usable))
                is Block.Image -> {
                    media += "rIdImg${media.size + 1}" to b
                    val rid = media.last().first
                    var w = b.wPt; var h = b.hPt
                    if (w > usable) { h *= usable / w; w = usable }
                    val cx = (w * 12700).toLong(); val cy = (h * 12700).toLong()
                    val id = docPrId++
                    body.append("<w:p><w:pPr><w:jc w:val=\"center\"/></w:pPr><w:r><w:drawing><wp:inline distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\">")
                        .append("<wp:extent cx=\"$cx\" cy=\"$cy\"/><wp:docPr id=\"$id\" name=\"Picture $id\"/>")
                        .append("<a:graphic xmlns:a=\"$NS_A\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\">")
                        .append("<pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"$id\" name=\"image$id.${b.ext}\"/><pic:cNvPicPr/></pic:nvPicPr>")
                        .append("<pic:blipFill><a:blip r:embed=\"$rid\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>")
                        .append("<pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"$cx\" cy=\"$cy\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>")
                        .append("</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>")
                }
            }
        }
        val rtlDoc = pages.count { it.rtl } * 2 >= pages.size && pages.isNotEmpty()
        body.append("<w:p/>")
        body.append("<w:sectPr><w:pgSz w:w=\"${(firstW * 20).toInt()}\" w:h=\"${(firstH * 20).toInt()}\"/>")
            .append("<w:pgMar w:top=\"1134\" w:right=\"${(margin * 20).toInt()}\" w:bottom=\"1134\" w:left=\"${(margin * 20).toInt()}\" w:header=\"708\" w:footer=\"708\" w:gutter=\"0\"/>")
            .append(if (rtlDoc) "<w:bidi/>" else "").append("</w:sectPr>")

        Zip(out).use { z ->
            val types = StringBuilder(XML_HEAD + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
                "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>" +
                "<Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
                "<Default Extension=\"png\" ContentType=\"image/png\"/><Default Extension=\"jpg\" ContentType=\"image/jpeg\"/>" +
                "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>" +
                "<Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/>" +
                "<Override PartName=\"/word/settings.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml\"/>" +
                "<Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/>" +
                "</Types>")
            z.text("[Content_Types].xml", types.toString())
            z.text("_rels/.rels", XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>" +
                "<Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\" Target=\"docProps/core.xml\"/>" +
                "</Relationships>")
            z.text("docProps/core.xml", coreProps(title))
            val rels = StringBuilder(XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                "<Relationship Id=\"rIdStyles\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>" +
                "<Relationship Id=\"rIdSettings\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings\" Target=\"settings.xml\"/>")
            for ((k, m) in media.withIndex()) {
                val name = "image${k + 1}.${m.second.ext}"
                rels.append("<Relationship Id=\"${m.first}\" Type=\"$REL_IMAGE\" Target=\"media/$name\"/>")
                z.bytes("word/media/$name", m.second.bytes)
            }
            rels.append("</Relationships>")
            z.text("word/_rels/document.xml.rels", rels.toString())
            z.text("word/styles.xml", styles(rtlDoc))
            z.text("word/settings.xml", XML_HEAD + "<w:settings xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:defaultTabStop w:val=\"720\"/><w:compat><w:compatSetting w:name=\"compatibilityMode\" w:uri=\"http://schemas.microsoft.com/office/word\" w:val=\"15\"/></w:compat></w:settings>")
            z.text("word/document.xml", XML_HEAD +
                "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"$NS_R\" " +
                "xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\"><w:body>" + body + "</w:body></w:document>")
        }
    }

    private fun runProps(rtl: Boolean, size: Float?, bold: Boolean): String {
        val sb = StringBuilder("<w:rPr><w:rFonts w:ascii=\"$FONT\" w:hAnsi=\"$FONT\" w:cs=\"$FONT\"/>")
        if (bold) sb.append("<w:b/><w:bCs/>")
        if (size != null) { val hp = (size * 2).toInt(); sb.append("<w:sz w:val=\"$hp\"/><w:szCs w:val=\"$hp\"/>") }
        if (rtl) sb.append("<w:rtl/><w:lang w:bidi=\"ar-IQ\"/>")
        return sb.append("</w:rPr>").toString()
    }

    private fun para(text: String, rtl: Boolean, align: Align, style: String?, size: Float?, bold: Boolean, spacingAfter: Int? = null): String {
        val sb = StringBuilder("<w:p><w:pPr>")
        if (style != null) sb.append("<w:pStyle w:val=\"$style\"/>")
        if (rtl) sb.append("<w:bidi/>")
        if (spacingAfter != null) sb.append("<w:spacing w:after=\"$spacingAfter\"/>")
        when (align) {
            Align.CENTER -> sb.append("<w:jc w:val=\"center\"/>")
            Align.JUSTIFY -> sb.append("<w:jc w:val=\"both\"/>")
            Align.START -> {}
        }
        sb.append("</w:pPr>")
        // one run per direction change keeps numbers and Latin words in place inside Arabic text
        for ((chunk, chunkRtl) in directionRuns(text, rtl)) {
            sb.append("<w:r>").append(runProps(chunkRtl, size, bold)).append("<w:t xml:space=\"preserve\">").append(esc(chunk)).append("</w:t></w:r>")
        }
        return sb.append("</w:p>").toString()
    }

    /** Splits text into runs: Arabic runs are marked rtl, Latin/number runs are not. */
    internal fun directionRuns(text: String, paraRtl: Boolean): List<Pair<String, Boolean>> {
        if (!paraRtl) return listOf(text to false)
        val out = ArrayList<Pair<String, Boolean>>()
        val cur = StringBuilder(); var curRtl = true
        for (c in text) {
            val r = when {
                com.mishha.scan.core.Text.isRtlLetter(c) -> true
                c.isLetter() -> false
                else -> curRtl // neutral: stays with the current run
            }
            if (cur.isNotEmpty() && r != curRtl) { out += cur.toString() to curRtl; cur.setLength(0) }
            curRtl = r; cur.append(c)
        }
        if (cur.isNotEmpty()) out += cur.toString() to curRtl
        return out
    }

    private fun table(t: Block.Table, usable: Float): String {
        val cols = t.rows.maxOfOrNull { it.size } ?: 0
        if (cols == 0) return ""
        val total = t.colWidths.sum().takeIf { it > 0 } ?: 1f
        val widths = (0 until cols).map { k -> ((t.colWidths.getOrNull(k) ?: (total / cols)) / total * usable * 20).toInt().coerceAtLeast(400) }
        val sb = StringBuilder("<w:tbl><w:tblPr>")
        if (t.rtl) sb.append("<w:bidiVisual/>")
        sb.append("<w:tblStyle w:val=\"TableGrid\"/><w:tblW w:w=\"${widths.sum()}\" w:type=\"dxa\"/><w:tblLayout w:type=\"fixed\"/>")
        sb.append("<w:tblBorders>")
        for (e in listOf("top", "left", "bottom", "right", "insideH", "insideV")) sb.append("<w:$e w:val=\"single\" w:sz=\"4\" w:space=\"0\" w:color=\"8A99AD\"/>")
        sb.append("</w:tblBorders><w:tblCellMar><w:left w:w=\"80\" w:type=\"dxa\"/><w:right w:w=\"80\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr><w:tblGrid>")
        widths.forEach { sb.append("<w:gridCol w:w=\"$it\"/>") }
        sb.append("</w:tblGrid>")
        for ((ri, row) in t.rows.withIndex()) {
            sb.append("<w:tr>")
            for (k in 0 until cols) {
                val cell = row.getOrNull(k).orEmpty()
                sb.append("<w:tc><w:tcPr><w:tcW w:w=\"${widths[k]}\" w:type=\"dxa\"/>")
                if (ri == 0) sb.append("<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"E6EEF7\"/>")
                sb.append("</w:tcPr>")
                val cellRtl = com.mishha.scan.core.Text.isRtl(cell) || (t.rtl && cell.none { it.isLetter() })
                sb.append(para(cell, cellRtl, Align.START, null, null, ri == 0, spacingAfter = 0))
                sb.append("</w:tc>")
            }
            sb.append("</w:tr>")
        }
        return sb.append("</w:tbl><w:p><w:pPr><w:spacing w:after=\"0\"/></w:pPr></w:p>").toString()
    }

    private fun styles(rtl: Boolean): String {
        fun heading(level: Int, size: Int) =
            "<w:style w:type=\"paragraph\" w:styleId=\"Heading$level\"><w:name w:val=\"heading $level\"/><w:basedOn w:val=\"Normal\"/><w:next w:val=\"Normal\"/><w:qFormat/>" +
                "<w:pPr><w:keepNext/><w:spacing w:before=\"240\" w:after=\"120\"/><w:outlineLvl w:val=\"${level - 1}\"/></w:pPr>" +
                "<w:rPr><w:b/><w:bCs/><w:color w:val=\"0B1F3A\"/><w:sz w:val=\"$size\"/><w:szCs w:val=\"$size\"/></w:rPr></w:style>"
        return XML_HEAD + "<w:styles xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">" +
            "<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii=\"$FONT\" w:hAnsi=\"$FONT\" w:cs=\"$FONT\" w:eastAsia=\"$FONT\"/><w:sz w:val=\"22\"/><w:szCs w:val=\"22\"/>" +
            "<w:lang w:val=\"en-US\" w:bidi=\"ar-IQ\"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after=\"120\" w:line=\"276\" w:lineRule=\"auto\"/>" +
            (if (rtl) "<w:bidi/>" else "") + "</w:pPr></w:pPrDefault></w:docDefaults>" +
            "<w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/><w:qFormat/></w:style>" +
            heading(1, 36) + heading(2, 30) + heading(3, 26) +
            "<w:style w:type=\"paragraph\" w:styleId=\"ListParagraph\"><w:name w:val=\"List Paragraph\"/><w:basedOn w:val=\"Normal\"/><w:pPr><w:ind w:start=\"360\"/></w:pPr></w:style>" +
            "<w:style w:type=\"table\" w:default=\"1\" w:styleId=\"TableNormal\"><w:name w:val=\"Normal Table\"/><w:tblPr><w:tblInd w:w=\"0\" w:type=\"dxa\"/>" +
            "<w:tblCellMar><w:top w:w=\"0\" w:type=\"dxa\"/><w:left w:w=\"108\" w:type=\"dxa\"/><w:bottom w:w=\"0\" w:type=\"dxa\"/><w:right w:w=\"108\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr></w:style>" +
            "<w:style w:type=\"table\" w:styleId=\"TableGrid\"><w:name w:val=\"Table Grid\"/><w:basedOn w:val=\"TableNormal\"/></w:style>" +
            "</w:styles>"
    }
}

/** Excel workbook: every table on its own sheet (numbers as numbers), plus the remaining text. */
object XlsxWriter {
    private val numberRe = Regex("^[-+]?(\\d{1,3}(,\\d{3})+|\\d+)(\\.\\d+)?%?$")

    fun write(pages: List<PageLayout>, title: String, out: OutputStream, arabicNames: Boolean = true) {
        val sheets = ArrayList<Pair<String, List<List<String>>>>()
        val rtl = pages.count { it.rtl } * 2 >= pages.size && pages.isNotEmpty()
        var tableNo = 0
        val text = ArrayList<List<String>>()
        for (p in pages) for (b in p.blocks) when (b) {
            is Block.Table -> { tableNo++; sheets += ((if (arabicNames) "جدول " else "Table ") + tableNo) to b.rows }
            is Block.Heading -> text += listOf(b.text)
            is Block.Para -> text += listOf(b.text)
            else -> {}
        }
        if (text.isNotEmpty() || sheets.isEmpty()) sheets += (if (arabicNames) "النص" else "Text") to text
        Zip(out).use { z ->
            z.text("[Content_Types].xml", XML_HEAD + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
                "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
                "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>" +
                "<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>" +
                sheets.indices.joinToString("") { "<Override PartName=\"/xl/worksheets/sheet${it + 1}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>" } +
                "<Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/></Types>")
            z.text("_rels/.rels", XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>" +
                "<Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\" Target=\"docProps/core.xml\"/></Relationships>")
            z.text("docProps/core.xml", coreProps(title))
            z.text("xl/workbook.xml", XML_HEAD + "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"$NS_R\"><bookViews><workbookView/></bookViews><sheets>" +
                sheets.withIndex().joinToString("") { (i, s) -> "<sheet name=\"${esc(sheetName(s.first))}\" sheetId=\"${i + 1}\" r:id=\"rId${i + 1}\"/>" } +
                "</sheets></workbook>")
            z.text("xl/_rels/workbook.xml.rels", XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                sheets.indices.joinToString("") { "<Relationship Id=\"rId${it + 1}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet${it + 1}.xml\"/>" } +
                "<Relationship Id=\"rIdS\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>")
            z.text("xl/styles.xml", XML_HEAD + "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">" +
                "<fonts count=\"2\"><font><sz val=\"11\"/><name val=\"Arial\"/></font><font><b/><sz val=\"11\"/><color rgb=\"FF0B1F3A\"/><name val=\"Arial\"/></font></fonts>" +
                "<fills count=\"3\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFE6EEF7\"/><bgColor indexed=\"64\"/></patternFill></fill></fills>" +
                "<borders count=\"2\"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style=\"thin\"><color rgb=\"FF8A99AD\"/></left><right style=\"thin\"><color rgb=\"FF8A99AD\"/></right><top style=\"thin\"><color rgb=\"FF8A99AD\"/></top><bottom style=\"thin\"><color rgb=\"FF8A99AD\"/></bottom><diagonal/></border></borders>" +
                "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>" +
                "<cellXfs count=\"4\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>" +
                "<xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"center\" wrapText=\"1\"/></xf>" +
                "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyBorder=\"1\" applyAlignment=\"1\"><alignment vertical=\"top\" wrapText=\"1\"/></xf>" +
                "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyAlignment=\"1\"><alignment wrapText=\"1\"/></xf></cellXfs>" +
                "<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>")
            for ((i, s) in sheets.withIndex()) z.text("xl/worksheets/sheet${i + 1}.xml", sheet(s.second, rtl, isTable = i < tableNo))
        }
    }

    private fun sheetName(n: String) = n.replace(Regex("[\\[\\]:*?/\\\\]"), " ").take(31)

    fun colName(i: Int): String { var n = i + 1; val sb = StringBuilder(); while (n > 0) { val r = (n - 1) % 26; sb.insert(0, ('A' + r)); n = (n - 1) / 26 }; return sb.toString() }

    private fun sheet(rows: List<List<String>>, rtl: Boolean, isTable: Boolean): String {
        val cols = rows.maxOfOrNull { it.size } ?: 1
        val widths = (0 until cols).map { k -> (rows.maxOfOrNull { it.getOrNull(k)?.length ?: 0 } ?: 8).coerceIn(8, if (isTable) 45 else 100) + 2 }
        val sb = StringBuilder(XML_HEAD + "<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"$NS_R\">")
        sb.append("<sheetViews><sheetView workbookViewId=\"0\"" + (if (rtl) " rightToLeft=\"1\"" else "") + "/></sheetViews>")
        sb.append("<sheetFormatPr defaultRowHeight=\"15\"/><cols>")
        widths.forEachIndexed { k, w -> sb.append("<col min=\"${k + 1}\" max=\"${k + 1}\" width=\"$w\" customWidth=\"1\"/>") }
        sb.append("</cols><sheetData>")
        for ((ri, row) in rows.withIndex()) {
            sb.append("<row r=\"${ri + 1}\">")
            for ((ci, raw) in row.withIndex()) {
                val v = raw.trim(); if (v.isEmpty()) continue
                val ref = colName(ci) + (ri + 1)
                val style = if (!isTable) 3 else if (ri == 0) 1 else 2
                val n = com.mishha.scan.core.Text.toLatinDigits(v).replace("٫", ".").replace("٬", ",")
                if (isTable && ri > 0 && numberRe.matches(n)) {
                    val pct = n.endsWith("%")
                    val num = n.removeSuffix("%").replace(",", "").toDoubleOrNull()
                    if (num != null) { sb.append("<c r=\"$ref\" s=\"$style\"><v>${(if (pct) num / 100 else num).toBigDecimal().stripTrailingZeros().toPlainString()}</v></c>"); continue }
                }
                sb.append("<c r=\"$ref\" s=\"$style\" t=\"inlineStr\"><is><t xml:space=\"preserve\">${esc(v)}</t></is></c>")
            }
            sb.append("</row>")
        }
        return sb.append("</sheetData></worksheet>").toString()
    }
}
