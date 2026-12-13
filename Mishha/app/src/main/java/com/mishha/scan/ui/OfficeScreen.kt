package com.mishha.scan.ui

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.mishha.scan.convert.*
import com.mishha.scan.core.*
import com.mishha.scan.pdf.PdfRender
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.withContext
import java.io.File

/** The file shown by the document viewer (opened from the file manager or from the tools). */
object OfficeSession {
    var file by mutableStateOf<File?>(null)
    var uri: Uri? = null
    var name: String = ""

    enum class Kind { WORD, EXCEL, POWERPOINT, TEXT, UNKNOWN }

    fun kindOf(name: String, file: File): Kind {
        when (name.substringAfterLast('.', "").lowercase()) {
            "docx", "docm", "dotx" -> return Kind.WORD
            "xlsx", "xlsm", "xltx" -> return Kind.EXCEL
            "pptx", "pptm", "ppsx", "potx" -> return Kind.POWERPOINT
            "txt", "csv", "tsv", "log", "md", "json", "xml", "html", "htm" -> return Kind.TEXT
        }
        // no usable extension: look inside the zip
        return runCatching {
            java.util.zip.ZipFile(file).use { z ->
                when {
                    z.getEntry("word/document.xml") != null -> Kind.WORD
                    z.getEntry("xl/workbook.xml") != null -> Kind.EXCEL
                    z.getEntry("ppt/presentation.xml") != null -> Kind.POWERPOINT
                    else -> Kind.UNKNOWN
                }
            }
        }.getOrElse { if (file.length() < 4_000_000 && looksLikeText(file)) Kind.TEXT else Kind.UNKNOWN }
    }

    private fun looksLikeText(f: File): Boolean {
        val b = f.inputStream().use { it.readNBytes(4096) }
        return b.none { it == 0.toByte() }
    }

    fun displayName(context: Context, uri: Uri): String = runCatching {
        context.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
    }.getOrNull() ?: uri.lastPathSegment?.substringAfterLast('/') ?: "document"

    /** Copies what another app gave us into the app (the original is written back on save when allowed). */
    fun open(context: Context, uri: Uri) {
        val n = displayName(context, uri)
        val ext = n.substringAfterLast('.', "").lowercase().takeIf { it.length in 2..5 } ?: "bin"
        val dir = File(Storage.tmpDir, "open").apply { deleteRecursively(); mkdirs() }
        val f = File(dir, "doc.$ext")
        context.contentResolver.openInputStream(uri)?.use { i -> f.outputStream().use { i.copyTo(it, 1 shl 16) } } ?: error("cannot read")
        this.uri = uri; name = n; file = f
    }
}

@Composable
fun OfficeScreen(nav: NavHostController) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val file = OfficeSession.file ?: run { LaunchedEffect(Unit) { nav.popBackStack() }; return }
    val kind = remember(file) { OfficeSession.kindOf(OfficeSession.name, file) }
    var editing by remember(file) { mutableStateOf(false) }
    var dirty by remember(file) { mutableStateOf(false) }
    var version by remember(file) { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf<String?>(null) }
    var askLeave by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    // the open document (re-read after every save so the view shows the file as saved)
    var word by remember(file) { mutableStateOf<DocxDoc?>(null) }
    var excel by remember(file) { mutableStateOf<XlsxDoc?>(null) }
    var slides by remember(file) { mutableStateOf<PptxDoc?>(null) }
    var text by remember(file) { mutableStateOf<String?>(null) }
    LaunchedEffect(file, version) {
        error = null
        runCatching {
            withContext(Dispatchers.IO) {
                when (kind) {
                    OfficeSession.Kind.WORD -> word = DocxDoc(file)
                    OfficeSession.Kind.EXCEL -> excel = XlsxDoc(file)
                    OfficeSession.Kind.POWERPOINT -> slides = PptxDoc(file)
                    OfficeSession.Kind.TEXT -> text = file.readText()
                    OfficeSession.Kind.UNKNOWN -> error("unknown")
                }
            }
        }.onFailure {
            error = if (kind == OfficeSession.Kind.UNKNOWN)
                tr("هذا النوع غير مدعوم. يفتح التطبيق: PDF و Word (docx) و Excel (xlsx) و PowerPoint (pptx) والملفات النصية. ملفات أوفيس القديمة (doc/xls/ppt) غير مدعومة.",
                    "This type is not supported. The app opens PDF, Word (docx), Excel (xlsx), PowerPoint (pptx) and text files. Old Office files (doc/xls/ppt) are not supported.")
            else tr("تعذّر فتح الملف. قد يكون تالفاً أو محمياً بكلمة سر.", "Could not open the file. It may be damaged or password protected.")
        }
    }

    val saveAs = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument(Outputs.mimeOf(file))) { u ->
        if (u != null) scope.launch {
            val ok = withContext(Dispatchers.IO) { runCatching { context.contentResolver.openOutputStream(u, "wt")!!.use { o -> file.inputStream().use { it.copyTo(o) } } }.isSuccess }
            Snack.show(if (ok) tr("حُفظت نسخة", "Copy saved") else tr("تعذّر الحفظ", "Could not save"))
        }
    }

    /** Writes the edits into the working copy, then back to the original file when the other app allows it. */
    suspend fun save(): Boolean {
        busy = tr("جارٍ الحفظ…", "Saving…")
        val written = withContext(Dispatchers.IO) {
            runCatching {
                when (kind) {
                    OfficeSession.Kind.WORD -> word?.save(file)
                    OfficeSession.Kind.EXCEL -> excel?.save(file)
                    OfficeSession.Kind.POWERPOINT -> slides?.save(file)
                    OfficeSession.Kind.TEXT -> file.writeText(text.orEmpty())
                    else -> {}
                }
            }.isSuccess
        }
        if (!written) { busy = null; Snack.show(tr("تعذّر حفظ التعديلات", "Could not save the changes")); return false }
        val back = withContext(Dispatchers.IO) {
            OfficeSession.uri?.let { u -> runCatching { context.contentResolver.openOutputStream(u, "wt")!!.use { o -> file.inputStream().use { it.copyTo(o) } } }.isSuccess } ?: false
        }
        busy = null; dirty = false; version++
        if (back) Snack.show(tr("حُفظ الملف", "File saved"))
        else { Snack.show(tr("التطبيق الذي فتح الملف لا يسمح بالكتابة عليه، احفظ نسخة", "The file can't be overwritten, save a copy")); saveAs.launch(OfficeSession.name) }
        return true
    }

    BackHandler(enabled = dirty) { askLeave = true }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceVariant).statusBarsPadding()) {
        AppBar(OfficeSession.name, onBack = { if (dirty) askLeave = true else nav.popBackStack() }, subtitle = when (kind) {
            OfficeSession.Kind.WORD -> "Word"; OfficeSession.Kind.EXCEL -> "Excel"; OfficeSession.Kind.POWERPOINT -> "PowerPoint"
            OfficeSession.Kind.TEXT -> tr("نص", "Text"); else -> null
        }?.let { k -> if (editing) "$k · " + tr("وضع التعديل", "Editing") else k }) {
            if (dirty) IconButton({ scope.launch { save() } }) { Icon(Icons.Outlined.Save, tr("حفظ", "Save"), tint = Brand.Teal) }
            IconButton({ Outputs.share(context, listOf(File(file.parentFile, OfficeSession.name).also { file.copyTo(it, true) })) }) { Icon(Icons.Outlined.Share, tr("مشاركة", "Share")) }
        }
        Box(Modifier.weight(1f).fillMaxWidth()) {
            when {
                error != null -> EmptyState(Icons.Outlined.ErrorOutline, tr("تعذّر الفتح", "Can't open"), error!!)
                kind == OfficeSession.Kind.WORD -> word?.let { WordView(it, file, editing, version) { dirty = true } }
                kind == OfficeSession.Kind.EXCEL -> excel?.let { ExcelView(it, editing) { dirty = true } }
                kind == OfficeSession.Kind.POWERPOINT -> slides?.let { SlidesView(it, editing) { dirty = true } }
                kind == OfficeSession.Kind.TEXT -> text?.let { t -> TextDocView(t, editing) { text = it; dirty = true } }
            }
            if (error == null && word == null && excel == null && slides == null && text == null)
                CircularProgressIndicator(Modifier.align(Alignment.Center), color = MaterialTheme.colorScheme.secondary)
        }
        if (error == null) Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).navigationBarsPadding().padding(horizontal = 6.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceEvenly) {
            if (!editing) BarAction(Icons.Outlined.EditNote, tr("تعديل", "Edit")) { editing = true }
            else BarAction(Icons.Outlined.Visibility, tr("عرض", "View")) { editing = false }
            BarAction(Icons.Outlined.Save, tr("حفظ", "Save")) { scope.launch { save() } }
            BarAction(Icons.Outlined.SaveAs, tr("حفظ نسخة", "Save copy")) {
                scope.launch { if (dirty) save(); saveAs.launch(OfficeSession.name) }
            }
            if (kind == OfficeSession.Kind.WORD || kind == OfficeSession.Kind.EXCEL) BarAction(Icons.Outlined.PictureAsPdf, tr("إلى PDF", "To PDF")) {
                scope.launch {
                    if (dirty) save()
                    Tools.preset = File(file.parentFile, OfficeSession.name.substringBeforeLast('.') + "." + file.extension).also { file.copyTo(it, true) }
                    Tools.presetDoc = null
                    nav.navigate("tool/office2pdf")
                }
            }
        }
    }

    if (askLeave) AlertDialog(onDismissRequest = { askLeave = false }, title = { Text(tr("حفظ التعديلات؟", "Save changes?")) },
        text = { Text(tr("فيه تعديلات لم تُحفظ بعد.", "There are unsaved changes.")) },
        confirmButton = { Button({ askLeave = false; scope.launch { if (save()) nav.popBackStack() } }) { Text(tr("حفظ", "Save")) } },
        dismissButton = { TextButton({ askLeave = false; dirty = false; nav.popBackStack() }) { Text(tr("تجاهل", "Discard"), color = Brand.Danger) } })
    busy?.let { BusyDialog(it) }
}

// ------------------------------------------------------------------ Word

@Composable
private fun WordView(doc: DocxDoc, file: File, editing: Boolean, version: Int, onChange: () -> Unit) {
    val context = LocalContext.current
    if (!editing) {
        // the pages as they print, laid out by the app's converter
        var renderer by remember { mutableStateOf<PdfRender?>(null) }
        var failed by remember { mutableStateOf(false) }
        var width by remember { mutableIntStateOf(1080) }
        val mutex = remember { Mutex() }
        LaunchedEffect(version) {
            renderer?.close(); renderer = null
            renderer = withContext(Dispatchers.IO) {
                runCatching {
                    // lay out what is on screen now, edits included, without touching the file
                    val dir = File(file.parentFile, "view").apply { deleteRecursively(); mkdirs() }
                    val copy = File(dir, "view.docx"); doc.save(copy)
                    val pdf = File(dir, "view.pdf"); Converter.officeToPdf(context, copy, pdf); PdfRender(pdf)
                }.getOrNull()
            }
            failed = renderer == null
        }
        DisposableEffect(Unit) { onDispose { renderer?.close() } }
        val r = renderer
        Box(Modifier.fillMaxSize().onSizeChanged { width = it.width }) {
            when {
                failed -> ParagraphList(doc, false, onChange)
                r == null -> CircularProgressIndicator(Modifier.align(Alignment.Center), color = MaterialTheme.colorScheme.secondary)
                else -> LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    items(r.pageCount) { i -> PdfPage(r, i, width, mutex, "word$version${r.hashCode()}") }
                }
            }
        }
    } else ParagraphList(doc, true, onChange)
}

@Composable
private fun ParagraphList(doc: DocxDoc, editing: Boolean, onChange: () -> Unit) {
    var paras by remember(doc) { mutableStateOf(doc.paragraphs()) }
    var menu by remember { mutableIntStateOf(-1) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(12.dp)) {
        item {
            if (editing) Text(tr("اضغط على أي فقرة وعدّلها. التنسيق (الخط والألوان) يبقى كما هو.", "Tap any paragraph to edit it. Fonts and colours stay as they are."),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(bottom = 8.dp))
        }
        itemsIndexed(paras, key = { i, p -> "$i|${p.where}|${paras.size}" }) { i, p ->
            val prevTable = paras.getOrNull(i - 1)?.where?.substringBefore('|')
            val table = p.where?.substringBefore('|')
            Column(Modifier.fillMaxWidth().background(Color.White).padding(horizontal = 18.dp, vertical = 2.dp)) {
                if (table != null && table != prevTable) Text(tr("جدول ", "Table ") + num(table.toInt()), style = MaterialTheme.typography.labelSmall,
                    color = Brand.Teal, modifier = Modifier.padding(top = 8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    var value by remember(p.index, p.text) { mutableStateOf(p.text) }
                    val style = TextStyle(fontSize = if (p.heading) 21.sp else 16.sp, fontWeight = if (p.heading || p.bold) FontWeight.Bold else FontWeight.Normal,
                        color = Color(0xFF1A1A1A), textDirection = TextDirection.Content, lineHeight = if (p.heading) 30.sp else 25.sp)
                    val box = Modifier.weight(1f).padding(vertical = 4.dp)
                        .then(if (p.where != null) Modifier.border(1.dp, Color(0xFFCFD8DC), RoundedCornerShape(4.dp)).padding(6.dp) else Modifier)
                    if (editing) BasicTextField(value, { value = it; doc.setText(p.index, it); onChange() }, box, textStyle = style, cursorBrush = SolidColor(Brand.Teal))
                    else Text(value.ifEmpty { " " }, box, style = style)
                    if (editing) Box {
                        IconButton({ menu = i }, Modifier.size(32.dp)) { Icon(Icons.Outlined.MoreVert, null, tint = MaterialTheme.colorScheme.outline) }
                        DropdownMenu(menu == i, { menu = -1 }) {
                            DropdownMenuItem({ Text(tr("فقرة جديدة بعدها", "New paragraph after")) }, { menu = -1; doc.insertAfter(p.index, ""); paras = doc.paragraphs(); onChange() },
                                leadingIcon = { Icon(Icons.Outlined.Add, null) })
                            DropdownMenuItem({ Text(tr("حذف الفقرة", "Delete paragraph"), color = Brand.Danger) }, { menu = -1; doc.delete(p.index); paras = doc.paragraphs(); onChange() },
                                leadingIcon = { Icon(Icons.Outlined.Delete, null, tint = Brand.Danger) })
                        }
                    }
                }
            }
        }
    }
}

// ------------------------------------------------------------------ Excel

private fun colName(c: Int): String { var n = c + 1; val sb = StringBuilder(); while (n > 0) { sb.insert(0, 'A' + (n - 1) % 26); n = (n - 1) / 26 }; return sb.toString() }

@Composable
private fun ExcelView(doc: XlsxDoc, editing: Boolean, onChange: () -> Unit) {
    var sheet by remember(doc) { mutableIntStateOf(0) }
    var grid by remember(doc, sheet) { mutableStateOf(runCatching { doc.grid(sheet) }.getOrDefault(emptyList())) }
    var cell by remember { mutableStateOf<Pair<Int, Int>?>(null) }
    val hs = rememberScrollState()
    val rows = grid.size + if (editing) 30 else 0
    val cols = ((grid.maxOfOrNull { it.size } ?: 0) + if (editing) 4 else 0).coerceAtLeast(if (editing) 6 else 1)
    val cw = 112.dp; val ch = 40.dp; val head = 44.dp
    Column(Modifier.fillMaxSize().background(Color.White)) {
        // the sheet keeps its own left-to-right column order (A, B, C…) as in Excel
        CompositionLocalProvider(androidx.compose.ui.platform.LocalLayoutDirection provides androidx.compose.ui.unit.LayoutDirection.Ltr) {
            Column(Modifier.weight(1f)) {
                Row(Modifier.background(Color(0xFFF1F3F4))) {
                    Box(Modifier.size(head, 28.dp))
                    Row(Modifier.horizontalScroll(hs)) {
                        for (c in 0 until cols) Box(Modifier.size(cw, 28.dp).border(0.5.dp, Color(0xFFDADCE0)), contentAlignment = Alignment.Center) {
                            Text(colName(c), fontSize = 12.sp, color = Color(0xFF5F6368))
                        }
                    }
                }
                LazyColumn(Modifier.fillMaxSize()) {
                    items(rows) { r ->
                        Row {
                            Box(Modifier.size(head, ch).background(Color(0xFFF1F3F4)).border(0.5.dp, Color(0xFFDADCE0)), contentAlignment = Alignment.Center) {
                                Text(num(r + 1), fontSize = 12.sp, color = Color(0xFF5F6368))
                            }
                            Row(Modifier.horizontalScroll(hs)) {
                                for (c in 0 until cols) {
                                    val v = grid.getOrNull(r)?.getOrNull(c).orEmpty()
                                    val numeric = v.toDoubleOrNull() != null
                                    Box(Modifier.size(cw, ch).border(0.5.dp, Color(0xFFE0E0E0))
                                        .background(if (r == 0 && v.isNotEmpty()) Color(0xFFF8FAF9) else Color.White)
                                        .clickable(enabled = editing) { cell = r to c }.padding(horizontal = 6.dp),
                                        contentAlignment = if (numeric) Alignment.CenterEnd else Alignment.CenterStart) {
                                        Text(v, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, color = Color(0xFF202124),
                                            fontWeight = if (r == 0) FontWeight.SemiBold else FontWeight.Normal, style = TextStyle(textDirection = TextDirection.Content))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        if (doc.sheets.size > 1) ScrollableTabRow(sheet, edgePadding = 8.dp, containerColor = MaterialTheme.colorScheme.surface) {
            doc.sheets.forEachIndexed { i, s -> Tab(i == sheet, { sheet = i }, text = { Text(s.name) }) }
        }
    }
    cell?.let { (r, c) ->
        var value by remember(r, c) { mutableStateOf(grid.getOrNull(r)?.getOrNull(c).orEmpty()) }
        val formula = remember(r, c) { doc.isFormula(sheet, r, c) }
        AlertDialog(onDismissRequest = { cell = null }, title = { Text(tr("الخلية ", "Cell ") + colName(c) + (r + 1)) }, text = {
            Column {
                if (formula) Text(tr("هذه الخلية فيها معادلة، الكتابة هنا تستبدلها بقيمة.", "This cell has a formula; typing replaces it with a value."),
                    style = MaterialTheme.typography.bodySmall, color = Brand.Danger, modifier = Modifier.padding(bottom = 6.dp))
                OutlinedTextField(value, { value = it }, Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            }
        }, confirmButton = {
            Button({
                doc.set(sheet, r, c, value); onChange()
                grid = doc.grid(sheet); cell = null
            }) { Text(tr("تم", "Done")) }
        }, dismissButton = { TextButton({ cell = null }) { Text(tr("إلغاء", "Cancel")) } })
    }
}

// ------------------------------------------------------------------ PowerPoint

@Composable
private fun SlidesView(doc: PptxDoc, editing: Boolean, onChange: () -> Unit) {
    var texts by remember(doc) { mutableStateOf(doc.slides.map { s -> s.shapes.map { it.paragraphs } }) }
    var edit by remember { mutableStateOf<Pair<Int, Int>?>(null) }
    val state = rememberLazyListState()
    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), state = state, contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            if (editing) item {
                Text(tr("اضغط على أي نص في الشريحة لتعديله.", "Tap any text on a slide to edit it."), style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            items(doc.slides.size) { si ->
                Slide(doc, si, texts[si], editing) { edit = si to it }
            }
        }
        Text("${num(state.firstVisibleItemIndex + 1)} / ${num(doc.slides.size)}", Modifier.align(Alignment.BottomCenter).padding(12.dp)
            .clip(RoundedCornerShape(12.dp)).background(Brand.Navy.copy(alpha = 0.8f)).padding(horizontal = 12.dp, vertical = 4.dp), color = Color.White)
    }
    edit?.let { (si, k) ->
        var value by remember(si, k) { mutableStateOf(texts[si][k].joinToString("\n")) }
        AlertDialog(onDismissRequest = { edit = null }, title = { Text(tr("تعديل النص", "Edit text")) }, text = {
            OutlinedTextField(value, { value = it }, Modifier.fillMaxWidth().heightIn(min = 120.dp), shape = RoundedCornerShape(14.dp),
                supportingText = { Text(tr("كل سطر فقرة", "One paragraph per line")) })
        }, confirmButton = {
            Button({
                val lines = value.split("\n")
                doc.setText(si, k, lines); onChange()
                texts = texts.toMutableList().also { l -> l[si] = l[si].toMutableList().also { it[k] = lines } }
                edit = null
            }) { Text(tr("تم", "Done")) }
        }, dismissButton = { TextButton({ edit = null }) { Text(tr("إلغاء", "Cancel")) } })
    }
}

@Composable
private fun Slide(doc: PptxDoc, si: Int, texts: List<List<String>>, editing: Boolean, onEdit: (Int) -> Unit) {
    val slide = doc.slides[si]
    val ratio = doc.slideW.toFloat() / doc.slideH
    val density = LocalDensity.current
    CompositionLocalProvider(androidx.compose.ui.platform.LocalLayoutDirection provides androidx.compose.ui.unit.LayoutDirection.Ltr) {
        BoxWithConstraints(Modifier.fillMaxWidth().aspectRatio(ratio).shadow(3.dp, RoundedCornerShape(6.dp)).background(Color.White).clip(RoundedCornerShape(6.dp))) {
            val wPx = constraints.maxWidth.toFloat(); val hPx = constraints.maxHeight.toFloat()
            val slideWPt = doc.slideW / 12700f
            for (sh in slide.shapes) {
                val mod = Modifier.absoluteOffset(with(density) { (sh.x * wPx).toDp() }, with(density) { (sh.y * hPx).toDp() })
                    .size(with(density) { (sh.w * wPx).toDp() }, with(density) { (sh.h * hPx).toDp() })
                if (sh.image != null) {
                    val bmp = remember(sh.image) { runCatching { doc.imageBytes(sh.image)?.let { b -> BitmapFactory.decodeByteArray(b, 0, b.size, BitmapFactory.Options().apply { inSampleSize = 2 }) } }.getOrNull() }
                    if (bmp != null) Image(bmp.asImageBitmap(), null, mod, contentScale = ContentScale.Fit)
                } else {
                    val lines = texts.getOrNull(sh.index).orEmpty()
                    val fontPx = sh.sizePt * wPx / slideWPt
                    val sp = with(density) { fontPx.toSp() }
                    Box(mod.then(if (editing) Modifier.border(1.dp, Brand.Teal.copy(alpha = 0.6f), RoundedCornerShape(3.dp)).clickable { onEdit(sh.index) } else Modifier).padding(2.dp),
                        contentAlignment = if (sh.title) Alignment.Center else Alignment.TopStart) {
                        Text(lines.joinToString("\n").ifEmpty { if (editing) tr("(فارغ)", "(empty)") else "" }, fontSize = sp, lineHeight = sp * 1.15f,
                            fontWeight = if (sh.bold) FontWeight.Bold else FontWeight.Normal, color = Color(0xFF1A1A1A), overflow = TextOverflow.Clip,
                            textAlign = if (sh.center) TextAlign.Center else if (sh.rtl) TextAlign.Right else TextAlign.Left,
                            style = TextStyle(textDirection = TextDirection.Content), modifier = Modifier.fillMaxWidth())
                    }
                }
            }
        }
    }
}

// ------------------------------------------------------------------ text

@Composable
private fun TextDocView(text: String, editing: Boolean, onChange: (String) -> Unit) {
    val style = TextStyle(fontSize = 15.sp, lineHeight = 24.sp, color = Color(0xFF1A1A1A), textDirection = TextDirection.Content)
    Box(Modifier.fillMaxSize().background(Color.White).padding(16.dp)) {
        if (editing) BasicTextField(text, onChange, Modifier.fillMaxSize(), textStyle = style, cursorBrush = SolidColor(Brand.Teal))
        else { val lines = remember(text) { text.lines() }; LazyColumn { items(lines.size) { i -> Text(lines[i].ifEmpty { " " }, style = style) } } }
    }
}
