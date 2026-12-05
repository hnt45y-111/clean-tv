package com.mishha.scan.convert

import java.io.OutputStream

/**
 * PowerPoint: one slide per page, slide size = page size, every block placed where it was on the page
 * (text boxes, real tables, pictures).
 */
object PptxWriter {
    private const val EMU = 12700L
    private const val NS_P = "http://schemas.openxmlformats.org/presentationml/2006/main"

    fun write(pages: List<PageLayout>, title: String, out: OutputStream) {
        val w = ((pages.firstOrNull()?.width ?: 720f) * EMU).toLong()
        val h = ((pages.firstOrNull()?.height ?: 540f) * EMU).toLong()
        Zip(out).use { z ->
            val n = pages.size.coerceAtLeast(1)
            z.text("[Content_Types].xml", XML_HEAD + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
                "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
                "<Default Extension=\"png\" ContentType=\"image/png\"/><Default Extension=\"jpg\" ContentType=\"image/jpeg\"/>" +
                "<Override PartName=\"/ppt/presentation.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml\"/>" +
                "<Override PartName=\"/ppt/slideMasters/slideMaster1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml\"/>" +
                "<Override PartName=\"/ppt/slideLayouts/slideLayout1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml\"/>" +
                "<Override PartName=\"/ppt/theme/theme1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.theme+xml\"/>" +
                (1..n).joinToString("") { "<Override PartName=\"/ppt/slides/slide$it.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.presentationml.slide+xml\"/>" } +
                "<Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/></Types>")
            z.text("_rels/.rels", XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"ppt/presentation.xml\"/>" +
                "<Relationship Id=\"rId2\" Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\" Target=\"docProps/core.xml\"/></Relationships>")
            z.text("docProps/core.xml", coreProps(title))
            z.text("ppt/presentation.xml", XML_HEAD + "<p:presentation xmlns:a=\"$NS_A\" xmlns:r=\"$NS_R\" xmlns:p=\"$NS_P\">" +
                "<p:sldMasterIdLst><p:sldMasterId id=\"2147483648\" r:id=\"rIdM\"/></p:sldMasterIdLst><p:sldIdLst>" +
                (1..n).joinToString("") { "<p:sldId id=\"${255 + it}\" r:id=\"rIdS$it\"/>" } +
                "</p:sldIdLst><p:sldSz cx=\"$w\" cy=\"$h\"/><p:notesSz cx=\"$h\" cy=\"$w\"/></p:presentation>")
            z.text("ppt/_rels/presentation.xml.rels", XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                "<Relationship Id=\"rIdM\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster\" Target=\"slideMasters/slideMaster1.xml\"/>" +
                "<Relationship Id=\"rIdT\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme\" Target=\"theme/theme1.xml\"/>" +
                (1..n).joinToString("") { "<Relationship Id=\"rIdS$it\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide\" Target=\"slides/slide$it.xml\"/>" } +
                "</Relationships>")
            z.text("ppt/slideMasters/slideMaster1.xml", XML_HEAD + "<p:sldMaster xmlns:a=\"$NS_A\" xmlns:r=\"$NS_R\" xmlns:p=\"$NS_P\"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val=\"FFFFFF\"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>" + emptyTree() + "</p:cSld>" +
                "<p:clrMap bg1=\"lt1\" tx1=\"dk1\" bg2=\"lt2\" tx2=\"dk2\" accent1=\"accent1\" accent2=\"accent2\" accent3=\"accent3\" accent4=\"accent4\" accent5=\"accent5\" accent6=\"accent6\" hlink=\"hlink\" folHlink=\"folHlink\"/>" +
                "<p:sldLayoutIdLst><p:sldLayoutId id=\"2147483649\" r:id=\"rIdL\"/></p:sldLayoutIdLst></p:sldMaster>")
            z.text("ppt/slideMasters/_rels/slideMaster1.xml.rels", XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                "<Relationship Id=\"rIdL\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout\" Target=\"../slideLayouts/slideLayout1.xml\"/>" +
                "<Relationship Id=\"rIdT\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme\" Target=\"../theme/theme1.xml\"/></Relationships>")
            z.text("ppt/slideLayouts/slideLayout1.xml", XML_HEAD + "<p:sldLayout xmlns:a=\"$NS_A\" xmlns:r=\"$NS_R\" xmlns:p=\"$NS_P\" type=\"blank\" preserve=\"1\"><p:cSld name=\"Blank\">" + emptyTree() + "</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>")
            z.text("ppt/slideLayouts/_rels/slideLayout1.xml.rels", XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                "<Relationship Id=\"rIdM\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster\" Target=\"../slideMasters/slideMaster1.xml\"/></Relationships>")
            z.text("ppt/theme/theme1.xml", THEME)

            var mediaNo = 0
            for (i in 0 until n) {
                val page = pages.getOrNull(i)
                val rels = StringBuilder(XML_HEAD + "<Relationships xmlns=\"$NS_PKG_R\">" +
                    "<Relationship Id=\"rIdL\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout\" Target=\"../slideLayouts/slideLayout1.xml\"/>")
                val shapes = StringBuilder()
                var id = 2
                if (page != null) {
                    val sx = w.toFloat() / (page.width * EMU); val sy = h.toFloat() / (page.height * EMU)
                    for (b in page.blocks) {
                        val x = (b.x0 * EMU * sx).toLong(); val y = (b.y0 * EMU * sy).toLong()
                        val cx = ((b.x1 - b.x0).coerceAtLeast(8f) * EMU * sx).toLong(); val cy = ((b.y1 - b.y0).coerceAtLeast(8f) * EMU * sy).toLong()
                        when (b) {
                            is Block.Heading -> shapes.append(textBox(id++, x, y, cx, cy, b.text, b.rtl, b.align, (b.size.takeIf { it > 0 } ?: 20f), true))
                            is Block.Para -> shapes.append(textBox(id++, x, y, cx, cy, b.text, b.rtl, b.align, b.size, b.bold))
                            is Block.Table -> shapes.append(table(id++, x, y, cx, cy, b))
                            is Block.Image -> {
                                mediaNo++
                                val name = "image$mediaNo.${b.ext}"
                                z.bytes("ppt/media/$name", b.bytes)
                                rels.append("<Relationship Id=\"rIdI$mediaNo\" Type=\"$REL_IMAGE\" Target=\"../media/$name\"/>")
                                shapes.append("<p:pic><p:nvPicPr><p:cNvPr id=\"${id++}\" name=\"$name\"/><p:cNvPicPr><a:picLocks noChangeAspect=\"1\"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>" +
                                    "<p:blipFill><a:blip r:embed=\"rIdI$mediaNo\"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>" +
                                    "<p:spPr><a:xfrm><a:off x=\"$x\" y=\"$y\"/><a:ext cx=\"$cx\" cy=\"$cy\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></p:spPr></p:pic>")
                            }
                        }
                    }
                }
                rels.append("</Relationships>")
                z.text("ppt/slides/_rels/slide${i + 1}.xml.rels", rels.toString())
                z.text("ppt/slides/slide${i + 1}.xml", XML_HEAD + "<p:sld xmlns:a=\"$NS_A\" xmlns:r=\"$NS_R\" xmlns:p=\"$NS_P\"><p:cSld><p:spTree>" +
                    "<p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"0\" cy=\"0\"/><a:chOff x=\"0\" y=\"0\"/><a:chExt cx=\"0\" cy=\"0\"/></a:xfrm></p:grpSpPr>" +
                    shapes + "</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>")
            }
        }
    }

    private fun emptyTree() = "<p:spTree><p:nvGrpSpPr><p:cNvPr id=\"1\" name=\"\"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree>"

    private fun runXml(text: String, rtl: Boolean, size: Float, bold: Boolean): String {
        val sz = (size.coerceIn(6f, 96f) * 100).toInt()
        return "<a:r><a:rPr lang=\"${if (rtl) "ar-IQ" else "en-US"}\" sz=\"$sz\"" + (if (bold) " b=\"1\"" else "") + " dirty=\"0\">" +
            "<a:solidFill><a:srgbClr val=\"0B1F3A\"/></a:solidFill><a:latin typeface=\"Arial\"/><a:cs typeface=\"Arial\"/></a:rPr><a:t>${esc(text)}</a:t></a:r>"
    }

    private fun algn(rtl: Boolean, a: Align) = when (a) { Align.CENTER -> "ctr"; Align.JUSTIFY -> "just"; Align.START -> if (rtl) "r" else "l" }

    private fun textBox(id: Int, x: Long, y: Long, cx: Long, cy: Long, text: String, rtl: Boolean, a: Align, size: Float, bold: Boolean): String =
        "<p:sp><p:nvSpPr><p:cNvPr id=\"$id\" name=\"Text $id\"/><p:cNvSpPr txBox=\"1\"/><p:nvPr/></p:nvSpPr>" +
            "<p:spPr><a:xfrm><a:off x=\"$x\" y=\"$y\"/><a:ext cx=\"$cx\" cy=\"$cy\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>" +
            "<p:txBody><a:bodyPr wrap=\"square\" lIns=\"0\" tIns=\"0\" rIns=\"0\" bIns=\"0\" rtlCol=\"${if (rtl) 1 else 0}\"><a:normAutofit/></a:bodyPr><a:lstStyle/>" +
            "<a:p><a:pPr algn=\"${algn(rtl, a)}\" rtl=\"${if (rtl) 1 else 0}\"/>" + runXml(text, rtl, size, bold) + "</a:p></p:txBody></p:sp>"

    private fun table(id: Int, x: Long, y: Long, cx: Long, cy: Long, t: Block.Table): String {
        val cols = t.rows.maxOfOrNull { it.size } ?: 1
        val total = t.colWidths.sum().takeIf { it > 0 } ?: 1f
        val colW = (0 until cols).map { k -> ((t.colWidths.getOrNull(k) ?: (total / cols)) / total * cx).toLong().coerceAtLeast(100000) }
        val rowH = (cy / t.rows.size.coerceAtLeast(1)).coerceAtLeast(180000)
        val sb = StringBuilder("<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id=\"$id\" name=\"Table $id\"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp=\"1\"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>" +
            "<p:xfrm><a:off x=\"$x\" y=\"$y\"/><a:ext cx=\"${colW.sum()}\" cy=\"${rowH * t.rows.size}\"/></p:xfrm><a:graphic><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/table\">" +
            "<a:tbl><a:tblPr firstRow=\"1\"" + (if (t.rtl) " rtl=\"1\"" else "") + "/><a:tblGrid>")
        colW.forEach { sb.append("<a:gridCol w=\"$it\"/>") }
        sb.append("</a:tblGrid>")
        val border = "<a:solidFill><a:srgbClr val=\"8A99AD\"/></a:solidFill>"
        for ((ri, row) in t.rows.withIndex()) {
            sb.append("<a:tr h=\"$rowH\">")
            for (k in 0 until cols) {
                val cell = row.getOrNull(k).orEmpty()
                val rtl = com.mishha.scan.core.Text.isRtl(cell) || t.rtl
                sb.append("<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:pPr algn=\"${if (rtl) "r" else "l"}\" rtl=\"${if (rtl) 1 else 0}\"/>")
                if (cell.isNotEmpty()) sb.append(runXml(cell, rtl, 11f, ri == 0)) else sb.append("<a:endParaRPr lang=\"en-US\" sz=\"1100\"/>")
                sb.append("</a:p></a:txBody><a:tcPr marL=\"45720\" marR=\"45720\">")
                for (e in listOf("lnL", "lnR", "lnT", "lnB")) sb.append("<a:$e w=\"6350\">$border</a:$e>")
                sb.append(if (ri == 0) "<a:solidFill><a:srgbClr val=\"E6EEF7\"/></a:solidFill>" else "<a:noFill/>")
                sb.append("</a:tcPr></a:tc>")
            }
            sb.append("</a:tr>")
        }
        return sb.append("</a:tbl></a:graphicData></a:graphic></p:graphicFrame>").toString()
    }

    private val THEME = XML_HEAD + "<a:theme xmlns:a=\"$NS_A\" name=\"Mishha\"><a:themeElements><a:clrScheme name=\"Mishha\">" +
        "<a:dk1><a:srgbClr val=\"0B1F3A\"/></a:dk1><a:lt1><a:srgbClr val=\"FFFFFF\"/></a:lt1><a:dk2><a:srgbClr val=\"0B1F3A\"/></a:dk2><a:lt2><a:srgbClr val=\"F3F6FA\"/></a:lt2>" +
        "<a:accent1><a:srgbClr val=\"00C2A8\"/></a:accent1><a:accent2><a:srgbClr val=\"2DF0D2\"/></a:accent2><a:accent3><a:srgbClr val=\"F5B841\"/></a:accent3>" +
        "<a:accent4><a:srgbClr val=\"5B7AA6\"/></a:accent4><a:accent5><a:srgbClr val=\"8A99AD\"/></a:accent5><a:accent6><a:srgbClr val=\"E25C5C\"/></a:accent6>" +
        "<a:hlink><a:srgbClr val=\"0563C1\"/></a:hlink><a:folHlink><a:srgbClr val=\"954F72\"/></a:folHlink></a:clrScheme>" +
        "<a:fontScheme name=\"Mishha\"><a:majorFont><a:latin typeface=\"Arial\"/><a:ea typeface=\"\"/><a:cs typeface=\"Arial\"/></a:majorFont>" +
        "<a:minorFont><a:latin typeface=\"Arial\"/><a:ea typeface=\"\"/><a:cs typeface=\"Arial\"/></a:minorFont></a:fontScheme>" +
        "<a:fmtScheme name=\"Mishha\"><a:fillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:fillStyleLst>" +
        "<a:lnStyleLst><a:ln w=\"6350\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:ln><a:ln w=\"12700\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:ln><a:ln w=\"19050\"><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:ln></a:lnStyleLst>" +
        "<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>" +
        "<a:bgFillStyleLst><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill><a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill></a:bgFillStyleLst>" +
        "</a:fmtScheme></a:themeElements></a:theme>"
}
