package com.mishha.scan.convert

import org.w3c.dom.Document
import org.w3c.dom.Element
import org.w3c.dom.Node
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipFile
import java.util.zip.ZipOutputStream
import javax.xml.parsers.DocumentBuilderFactory
import javax.xml.transform.OutputKeys
import javax.xml.transform.TransformerFactory
import javax.xml.transform.dom.DOMSource
import javax.xml.transform.stream.StreamResult

/**
 * In-place editing of Word, Excel and PowerPoint files. Only the text is changed: the XML of the file is
 * kept as it is (fonts, colours, layout, pictures), so the saved file opens the same in Office.
 */
object Ooxml2 {
    const val W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
    const val S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    const val A = "http://schemas.openxmlformats.org/drawingml/2006/main"
    const val P = "http://schemas.openxmlformats.org/presentationml/2006/main"
    const val R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    const val XML = "http://www.w3.org/XML/1998/namespace"

    fun parse(bytes: ByteArray): Document = DocumentBuilderFactory.newInstance().apply { isNamespaceAware = true }
        .newDocumentBuilder().parse(bytes.inputStream())

    fun serialize(d: Document): ByteArray {
        val out = ByteArrayOutputStream()
        TransformerFactory.newInstance().newTransformer().apply {
            setOutputProperty(OutputKeys.ENCODING, "UTF-8")
            setOutputProperty(OutputKeys.STANDALONE, "yes")
        }.transform(DOMSource(d), StreamResult(out))
        return out.toByteArray()
    }

    fun bytes(zip: ZipFile, name: String): ByteArray? = zip.getEntry(name)?.let { e -> zip.getInputStream(e).use { it.readBytes() } }

    /** Copies [src] to [dst] with some entries replaced. */
    fun rewrite(src: File, dst: File, replace: Map<String, ByteArray>) {
        val tmp = File(dst.parentFile, dst.name + ".part")
        ZipFile(src).use { zip ->
            ZipOutputStream(tmp.outputStream().buffered()).use { out ->
                for (e in zip.entries()) {
                    out.putNextEntry(ZipEntry(e.name))
                    val r = replace[e.name]
                    if (r != null) out.write(r) else zip.getInputStream(e).use { it.copyTo(out) }
                    out.closeEntry()
                }
            }
        }
        if (dst.exists()) dst.delete()
        if (!tmp.renameTo(dst)) { tmp.copyTo(dst, true); tmp.delete() }
    }

    fun rels(zip: ZipFile, path: String): Map<String, String> {
        val b = bytes(zip, path) ?: return emptyMap()
        val d = parse(b)
        val out = HashMap<String, String>()
        val l = d.getElementsByTagNameNS("*", "Relationship")
        for (i in 0 until l.length) { val e = l.item(i) as Element; out[e.getAttribute("Id")] = e.getAttribute("Target") }
        return out
    }

    fun resolve(base: String, target: String): String {
        if (target.startsWith("/")) return target.removePrefix("/")
        val parts = base.split('/').dropLast(1).toMutableList()
        for (seg in target.split('/')) when (seg) { ".." -> if (parts.isNotEmpty()) parts.removeAt(parts.size - 1); "." -> {}; else -> parts += seg }
        return parts.joinToString("/")
    }

    fun children(e: Node, ns: String, local: String): List<Element> {
        val out = ArrayList<Element>(); var c = e.firstChild
        while (c != null) { if (c is Element && c.namespaceURI == ns && c.localName == local) out += c; c = c.nextSibling }
        return out
    }
    fun child(e: Node, ns: String, local: String): Element? = children(e, ns, local).firstOrNull()
    fun descendants(e: Element, ns: String, local: String): List<Element> {
        val l = e.getElementsByTagNameNS(ns, local); return (0 until l.length).map { l.item(it) as Element }
    }

    /**
     * Puts [text] into a paragraph (Word w:p or DrawingML a:p): the first run keeps its formatting and
     * gets all the text, the other text runs are removed. Pictures and other non-text runs stay.
     */
    fun setParagraphText(p: Element, text: String, ns: String) {
        // every run of this paragraph (also inside links, fields and tracked insertions), not of nested ones
        val runs = descendants(p, ns, "r").filter { r ->
            var n: Node? = r.parentNode
            while (n != null && !(n is Element && n.namespaceURI == ns && n.localName == "p")) n = n.parentNode
            n === p
        }
        val textRuns = runs.filter { r -> child(r, ns, "t") != null || (ns == W && (child(r, W, "tab") != null || child(r, W, "br") != null)) }
        val first = textRuns.firstOrNull()
        for (r in textRuns.drop(1)) r.parentNode.removeChild(r)
        // Word: field results and line breaks in the kept run are dropped with its old text
        val run = first ?: p.ownerDocument.createElementNS(ns, prefixed(p, "r")).also { r ->
            // DrawingML wants a:r before a:endParaRPr
            val end = if (ns == A) child(p, A, "endParaRPr") else null
            if (end != null) p.insertBefore(r, end) else p.appendChild(r)
        }
        var c = run.firstChild
        while (c != null) {
            val n = c.nextSibling
            if (c is Element && c.namespaceURI == ns && c.localName in setOf("t", "tab", "br", "cr")) run.removeChild(c)
            c = n
        }
        if (text.isEmpty() && first == null) { run.parentNode.removeChild(run); return }
        val t = p.ownerDocument.createElementNS(ns, prefixed(p, "t"))
        if (ns == W) t.setAttributeNS(XML, "xml:space", "preserve")
        t.textContent = text
        run.appendChild(t)
    }

    fun paragraphText(p: Element, ns: String): String {
        val sb = StringBuilder()
        fun walk(n: Node) {
            var c = n.firstChild
            while (c != null) {
                if (c is Element && c.namespaceURI == ns) when (c.localName) {
                    "t" -> sb.append(c.textContent)
                    "tab" -> if (ns == W) sb.append('\t')
                    "br" -> if (ns == W) sb.append(' ')
                    "p", "txbxContent" -> {}           // nested paragraphs (text boxes) are their own items
                    "delText", "instrText" -> {}
                    else -> walk(c)
                } else if (c is Element) {
                    if (c.localName != "txbxContent" && c.localName != "Fallback") walk(c)
                }
                c = c.nextSibling
            }
        }
        walk(p)
        return sb.toString()
    }

    private fun prefixed(near: Element, local: String) = near.prefix?.let { "$it:$local" } ?: local
}

// ------------------------------------------------------------------ Word

class DocxDoc(val file: File) {
    data class Para(val index: Int, val text: String, val where: String?, val heading: Boolean, val bold: Boolean)

    private val doc: Document = ZipFile(file).use { Ooxml2.parse(Ooxml2.bytes(it, "word/document.xml") ?: error("not a Word document")) }
    private val body = Ooxml2.descendants(doc.documentElement, Ooxml2.W, "body").first()
    private var paras: List<Element> = collect()

    private fun collect(): List<Element> = Ooxml2.descendants(body, Ooxml2.W, "p").filter { p ->
        // skip the copies Word keeps for old readers (mc:Fallback)
        var n: Node? = p.parentNode; var ok = true
        while (n != null) { if (n.localName == "Fallback") { ok = false; break }; n = n.parentNode }
        ok
    }

    fun paragraphs(): List<Para> {
        val tables = Ooxml2.descendants(body, Ooxml2.W, "tbl")
        return paras.mapIndexed { i, p ->
            val tc = ancestor(p, "tc")
            val where = tc?.let {
                val tr = it.parentNode as Element; val tbl = tr.parentNode as Element
                val ti = tables.indexOf(tbl) + 1
                val ri = Ooxml2.children(tbl, Ooxml2.W, "tr").indexOf(tr) + 1
                val ci = Ooxml2.children(tr, Ooxml2.W, "tc").indexOf(it) + 1
                "$ti|$ri|$ci"
            }
            val style = Ooxml2.child(p, Ooxml2.W, "pPr")?.let { Ooxml2.child(it, Ooxml2.W, "pStyle") }?.getAttributeNS(Ooxml2.W, "val").orEmpty()
            val bold = Ooxml2.descendants(p, Ooxml2.W, "b").isNotEmpty()
            Para(i, Ooxml2.paragraphText(p, Ooxml2.W), where, style.lowercase().let { it.startsWith("heading") || it == "title" }, bold)
        }
    }

    private fun ancestor(e: Element, local: String): Element? {
        var n: Node? = e.parentNode
        while (n != null) { if (n is Element && n.namespaceURI == Ooxml2.W && n.localName == local) return n; n = n.parentNode }
        return null
    }

    fun setText(i: Int, text: String) { Ooxml2.setParagraphText(paras[i], text, Ooxml2.W) }

    /** A new paragraph after [i] with the same look. */
    fun insertAfter(i: Int, text: String) {
        val p = paras[i]
        val copy = p.cloneNode(true) as Element
        // no pictures or bookmarks in the copy
        for (tag in listOf("drawing", "pict", "bookmarkStart", "bookmarkEnd", "sectPr")) Ooxml2.descendants(copy, Ooxml2.W, tag).forEach { it.parentNode.removeChild(it) }
        p.parentNode.insertBefore(copy, p.nextSibling)
        Ooxml2.setParagraphText(copy, text, Ooxml2.W)
        paras = collect()
    }

    /** Removes paragraph [i] (a table cell keeps one empty paragraph, as Word requires). */
    fun delete(i: Int) {
        val p = paras[i]
        val parent = p.parentNode as Element
        val keepSect = Ooxml2.child(p, Ooxml2.W, "pPr")?.let { Ooxml2.child(it, Ooxml2.W, "sectPr") } != null
        if (keepSect || (parent.localName == "tc" && Ooxml2.children(parent, Ooxml2.W, "p").size == 1)) Ooxml2.setParagraphText(p, "", Ooxml2.W)
        else parent.removeChild(p)
        paras = collect()
    }

    fun save(to: File) = Ooxml2.rewrite(file, to, mapOf("word/document.xml" to Ooxml2.serialize(doc)))
}

// ------------------------------------------------------------------ Excel

class XlsxDoc(val file: File) {
    data class Sheet(val name: String, val path: String)

    val sheets: List<Sheet>
    private val shared = ArrayList<String>()
    private val docs = HashMap<String, Document>()
    private var workbook: Document
    private var touchedWorkbook = false

    init {
        ZipFile(file).use { zip ->
            workbook = Ooxml2.parse(Ooxml2.bytes(zip, "xl/workbook.xml") ?: error("not an Excel file"))
            val rel = Ooxml2.rels(zip, "xl/_rels/workbook.xml.rels")
            sheets = Ooxml2.descendants(workbook.documentElement, Ooxml2.S, "sheet").mapNotNull { s ->
                val id = s.getAttributeNS(Ooxml2.R, "id")
                val t = rel[id] ?: return@mapNotNull null
                Sheet(s.getAttribute("name"), Ooxml2.resolve("xl/workbook.xml", t))
            }
            Ooxml2.bytes(zip, "xl/sharedStrings.xml")?.let { b ->
                val d = Ooxml2.parse(b)
                for (si in Ooxml2.descendants(d.documentElement, Ooxml2.S, "si"))
                    shared += Ooxml2.descendants(si, Ooxml2.S, "t").filter { (it.parentNode as Element).localName != "rPh" }.joinToString("") { it.textContent }
            }
        }
    }

    private fun sheetDoc(i: Int): Document = docs.getOrPut(sheets[i].path) {
        ZipFile(file).use { Ooxml2.parse(Ooxml2.bytes(it, sheets[i].path) ?: error("missing sheet")) }
    }

    /** Cell values of sheet [i] as rows × columns (shared strings resolved, formulas show their last value). */
    fun grid(i: Int): List<List<String>> {
        val d = sheetDoc(i)
        val cells = HashMap<Pair<Int, Int>, String>()
        var maxR = 0; var maxC = 0
        for (c in Ooxml2.descendants(d.documentElement, Ooxml2.S, "c")) {
            val (r, col) = XlsxReader.cellIndex(c.getAttribute("r").takeIf { it.isNotEmpty() } ?: continue)
            val v = valueOf(c)
            if (v.isEmpty()) continue
            cells[r to col] = v; maxR = maxOf(maxR, r + 1); maxC = maxOf(maxC, col + 1)
        }
        return (0 until maxR).map { r -> (0 until maxC).map { c -> cells[r to c].orEmpty() } }
    }

    private fun valueOf(c: Element): String {
        val t = c.getAttribute("t")
        val v = Ooxml2.child(c, Ooxml2.S, "v")?.textContent.orEmpty()
        return when (t) {
            "s" -> v.toIntOrNull()?.let { shared.getOrNull(it) }.orEmpty()
            "inlineStr" -> Ooxml2.child(c, Ooxml2.S, "is")?.let { Ooxml2.descendants(it, Ooxml2.S, "t").joinToString("") { e -> e.textContent } }.orEmpty()
            "b" -> if (v == "1") "TRUE" else "FALSE"
            else -> v.toDoubleOrNull()?.let { d -> if (d == Math.rint(d) && kotlin.math.abs(d) < 1e15) d.toLong().toString() else d.toString() } ?: v
        }
    }

    fun isFormula(i: Int, row: Int, col: Int): Boolean = find(sheetDoc(i), row, col)?.let { Ooxml2.child(it, Ooxml2.S, "f") != null } ?: false

    private fun ref(row: Int, col: Int): String {
        var n = col + 1; val sb = StringBuilder()
        while (n > 0) { val m = (n - 1) % 26; sb.insert(0, ('A' + m)); n = (n - 1) / 26 }
        return "$sb${row + 1}"
    }

    private fun find(d: Document, row: Int, col: Int): Element? {
        val r = ref(row, col)
        return Ooxml2.descendants(d.documentElement, Ooxml2.S, "c").firstOrNull { it.getAttribute("r") == r }
    }

    /** Sets a cell: numbers are stored as numbers, anything else as text. A formula in the cell is replaced. */
    fun set(i: Int, row: Int, col: Int, value: String) {
        val d = sheetDoc(i)
        val data = Ooxml2.descendants(d.documentElement, Ooxml2.S, "sheetData").first()
        val pre = data.prefix?.let { "$it:" } ?: ""
        var c = find(d, row, col)
        if (c == null) {
            if (value.isEmpty()) return
            val rows = Ooxml2.children(data, Ooxml2.S, "row")
            var rowEl = rows.firstOrNull { it.getAttribute("r").toIntOrNull() == row + 1 }
            if (rowEl == null) {
                rowEl = d.createElementNS(Ooxml2.S, pre + "row").apply { setAttribute("r", (row + 1).toString()) }
                val after = rows.firstOrNull { (it.getAttribute("r").toIntOrNull() ?: 0) > row + 1 }
                data.insertBefore(rowEl, after)
                rowEl.removeAttribute("spans")
            }
            c = d.createElementNS(Ooxml2.S, pre + "c").apply { setAttribute("r", ref(row, col)) }
            val after = Ooxml2.children(rowEl, Ooxml2.S, "c").firstOrNull { XlsxReader.cellIndex(it.getAttribute("r")).second > col }
            rowEl.insertBefore(c, after)
            rowEl.removeAttribute("spans")
        }
        while (c.firstChild != null) c.removeChild(c.firstChild)
        val v = value.trim()
        val isNumber = Regex("-?(0|[1-9]\\d*)([.,]\\d+)?").matches(v)
        when {
            value.isEmpty() -> c.removeAttribute("t")
            isNumber -> {
                c.removeAttribute("t")
                c.appendChild(d.createElementNS(Ooxml2.S, pre + "v").apply { textContent = v.replace(',', '.') })
            }
            else -> {
                c.setAttribute("t", "inlineStr")
                val isEl = d.createElementNS(Ooxml2.S, pre + "is")
                isEl.appendChild(d.createElementNS(Ooxml2.S, pre + "t").apply { textContent = value; setAttributeNS(Ooxml2.XML, "xml:space", "preserve") })
                c.appendChild(isEl)
            }
        }
        // formulas elsewhere may depend on this cell: ask Excel to recalculate on open
        val wb = workbook.documentElement
        val calc = Ooxml2.child(wb, Ooxml2.S, "calcPr") ?: workbook.createElementNS(Ooxml2.S, (wb.prefix?.let { "$it:" } ?: "") + "calcPr").also { e ->
            // calcPr goes after sheets / definedNames
            val anchor = Ooxml2.child(wb, Ooxml2.S, "definedNames") ?: Ooxml2.child(wb, Ooxml2.S, "sheets")
            wb.insertBefore(e, anchor?.nextSibling)
        }
        calc.setAttribute("fullCalcOnLoad", "1")
        touchedWorkbook = true
    }

    fun save(to: File) {
        val rep = HashMap<String, ByteArray>()
        for ((path, d) in docs) rep[path] = Ooxml2.serialize(d)
        if (touchedWorkbook) rep["xl/workbook.xml"] = Ooxml2.serialize(workbook)
        // the cached calculation chain may name cells that no longer hold formulas
        Ooxml2.rewrite(file, to, rep)
    }
}

// ------------------------------------------------------------------ PowerPoint

class PptxDoc(val file: File) {
    /** A text box or picture on a slide; positions are fractions of the slide. */
    data class Shape(val index: Int, val x: Float, val y: Float, val w: Float, val h: Float, val paragraphs: List<String>,
                     val sizePt: Float, val bold: Boolean, val center: Boolean, val rtl: Boolean, val image: String?, val title: Boolean)
    data class Slide(val path: String, val shapes: List<Shape>)

    val slideW: Long; val slideH: Long
    val slides: List<Slide>
    private val docs = HashMap<String, Document>()
    private val shapeEls = HashMap<String, List<Element>>()

    init {
        ZipFile(file).use { zip ->
            val pres = Ooxml2.parse(Ooxml2.bytes(zip, "ppt/presentation.xml") ?: error("not a PowerPoint file"))
            val sz = Ooxml2.descendants(pres.documentElement, Ooxml2.P, "sldSz").firstOrNull()
            slideW = sz?.getAttribute("cx")?.toLongOrNull() ?: 12192000L
            slideH = sz?.getAttribute("cy")?.toLongOrNull() ?: 6858000L
            val rel = Ooxml2.rels(zip, "ppt/_rels/presentation.xml.rels")
            val paths = Ooxml2.descendants(pres.documentElement, Ooxml2.P, "sldId").mapNotNull { rel[it.getAttributeNS(Ooxml2.R, "id")]?.let { t -> Ooxml2.resolve("ppt/presentation.xml", t) } }
            slides = paths.mapNotNull { path ->
                val d = Ooxml2.parse(Ooxml2.bytes(zip, path) ?: return@mapNotNull null)
                docs[path] = d
                val srel = Ooxml2.rels(zip, path.substringBeforeLast('/') + "/_rels/" + path.substringAfterLast('/') + ".rels")
                val els = ArrayList<Element>(); val shapes = ArrayList<Shape>()
                val tree = Ooxml2.descendants(d.documentElement, Ooxml2.P, "spTree").firstOrNull() ?: return@mapNotNull Slide(path, emptyList())
                val all = tree.getElementsByTagNameNS(Ooxml2.P, "*")
                val inOrder = (0 until all.length).map { all.item(it) as Element }.filter { it.localName == "sp" || it.localName == "pic" }
                for (e in inOrder) {
                    val off = Ooxml2.descendants(e, Ooxml2.A, "off").firstOrNull()
                    val ext = Ooxml2.descendants(e, Ooxml2.A, "ext").firstOrNull { it.hasAttribute("cx") }
                    val ph = Ooxml2.descendants(e, Ooxml2.P, "ph").firstOrNull()
                    val phType = ph?.getAttribute("type").orEmpty()
                    val title = phType == "title" || phType == "ctrTitle"
                    // placeholders without their own position: a sensible default
                    val (x, y, w, h) = if (off != null && ext != null) listOf(off.getAttribute("x").toFloat() / slideW, off.getAttribute("y").toFloat() / slideH,
                        ext.getAttribute("cx").toFloat() / slideW, ext.getAttribute("cy").toFloat() / slideH)
                    else if (title) listOf(0.07f, 0.05f, 0.86f, 0.18f) else if (phType == "subTitle") listOf(0.1f, 0.55f, 0.8f, 0.2f) else listOf(0.07f, 0.26f, 0.86f, 0.66f)
                    val image = if (e.localName == "pic") Ooxml2.descendants(e, Ooxml2.A, "blip").firstOrNull()?.getAttributeNS(Ooxml2.R, "embed")
                        ?.let { srel[it] }?.let { Ooxml2.resolve(path, it) } else null
                    val body = Ooxml2.descendants(e, Ooxml2.P, "txBody").firstOrNull()
                    if (body == null && image == null) continue
                    val ps = body?.let { Ooxml2.children(it, Ooxml2.A, "p") }.orEmpty()
                    val texts = ps.map { Ooxml2.paragraphText(it, Ooxml2.A) }
                    if (image == null && texts.all { it.isBlank() } && ph == null) continue
                    val rpr = body?.let { Ooxml2.descendants(it, Ooxml2.A, "rPr").firstOrNull() ?: Ooxml2.descendants(it, Ooxml2.A, "defRPr").firstOrNull() }
                    val size = rpr?.getAttribute("sz")?.toFloatOrNull()?.div(100f) ?: when { title -> 44f; phType == "subTitle" -> 30f; ph != null -> 26f; else -> 18f }
                    val ppr = ps.firstOrNull()?.let { Ooxml2.child(it, Ooxml2.A, "pPr") }
                    val center = ppr?.getAttribute("algn") == "ctr" || phType == "ctrTitle" || phType == "subTitle"
                    val rtl = ppr?.getAttribute("rtl") == "1" || texts.any { t -> t.any { it in '؀'..'ۿ' } }
                    shapes += Shape(els.size, x, y, w, h, texts, size, rpr?.getAttribute("b") == "1" || title, center, rtl, image, title)
                    els += e
                }
                shapeEls[path] = els
                Slide(path, shapes)
            }
        }
    }

    fun imageBytes(path: String): ByteArray? = ZipFile(file).use { Ooxml2.bytes(it, path) }

    /** Replaces the text of a shape, one paragraph per line; the formatting of the paragraphs is kept. */
    fun setText(slide: Int, shape: Int, lines: List<String>) {
        val e = shapeEls[slides[slide].path]!![shape]
        val body = Ooxml2.descendants(e, Ooxml2.P, "txBody").firstOrNull() ?: return
        val ps = Ooxml2.children(body, Ooxml2.A, "p").toMutableList()
        if (ps.isEmpty()) { ps += body.ownerDocument.createElementNS(Ooxml2.A, "a:p").also { body.appendChild(it) } }
        val want = lines.ifEmpty { listOf("") }
        while (ps.size < want.size) { val c = ps.last().cloneNode(true) as Element; body.insertBefore(c, ps.last().nextSibling); ps += c }
        while (ps.size > want.size) { body.removeChild(ps.removeAt(ps.size - 1)) }
        for ((k, p) in ps.withIndex()) Ooxml2.setParagraphText(p, want[k], Ooxml2.A)
    }

    fun save(to: File) = Ooxml2.rewrite(file, to, docs.mapValues { Ooxml2.serialize(it.value) })
}
