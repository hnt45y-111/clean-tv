package com.mishha.scan.ui

import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight

import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.RotateRight
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.mishha.scan.convert.Converter
import com.mishha.scan.core.*
import com.mishha.scan.data.Repo
import com.mishha.scan.image.Imaging
import com.mishha.scan.pdf.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

data class ToolDef(val key: String, val title: String, val icon: ImageVector, val pro: Boolean = false, val tint: Color? = null)

object Tools {
    /** a file handed to the next tool (opened from another app) */
    var preset: File? = null
    /** a document of the app handed to the next tool */
    var presetDoc: Long? = null

    fun all() = listOf(
        "convert" to listOf(
            ToolDef("pdf2word", tr("PDF إلى Word", "PDF to Word"), Icons.Outlined.Description, true, Color(0xFF2B579A)),
            ToolDef("pdf2excel", tr("PDF إلى Excel", "PDF to Excel"), Icons.Outlined.TableChart, true, Color(0xFF217346)),
            ToolDef("pdf2ppt", tr("PDF إلى PowerPoint", "PDF to PowerPoint"), Icons.Outlined.Slideshow, true, Color(0xFFC43E1C)),
            ToolDef("pdf2img", tr("PDF إلى صور", "PDF to images"), Icons.Outlined.Image),
            ToolDef("pdf2txt", tr("PDF إلى نص", "PDF to text"), Icons.Outlined.TextSnippet, true),
            ToolDef("office2pdf", tr("مستند إلى PDF", "Document to PDF"), Icons.Outlined.PictureAsPdf),
            ToolDef("img2pdf", tr("صور إلى PDF", "Images to PDF"), Icons.Outlined.Collections)
        ),
        "pdf" to listOf(
            ToolDef("open", tr("فتح وتعديل Word / Excel / PowerPoint", "Open & edit Word / Excel / PowerPoint"), Icons.Outlined.FileOpen, tint = Color(0xFF2B579A)),
            ToolDef("read", tr("فتح وقراءة PDF", "Open & read PDF"), Icons.Outlined.MenuBook),
            ToolDef("edit", tr("تعديل PDF", "Edit PDF"), Icons.Outlined.EditNote),
            ToolDef("merge", tr("دمج ملفات", "Merge files"), Icons.Outlined.CallMerge),
            ToolDef("split", tr("تقسيم ملف", "Split a file"), Icons.Outlined.CallSplit),
            ToolDef("organize", tr("ترتيب وحذف صفحات", "Organise pages"), Icons.Outlined.AutoAwesomeMotion),
            ToolDef("compress", tr("ضغط PDF", "Compress PDF"), Icons.Outlined.Compress),
            ToolDef("protect", tr("حماية بكلمة سر", "Protect with password"), Icons.Outlined.Lock),
            ToolDef("unlock", tr("إزالة كلمة السر", "Remove password"), Icons.Outlined.LockOpen)
        ),
        "scan" to listOf(
            ToolDef("scan", tr("مسح مستند", "Scan document"), Icons.Outlined.DocumentScanner),
            ToolDef("id", tr("هوية وبطاقات", "ID & cards"), Icons.Outlined.Badge),
            ToolDef("qr", tr("QR وباركود", "QR & barcode"), Icons.Outlined.QrCodeScanner),
            ToolDef("signatures", tr("تواقيع وأختام", "Signatures & stamps"), Icons.Outlined.Draw)
        )
    )

    fun find(key: String) = all().flatMap { it.second }.firstOrNull { it.key == key }
}

@Composable
fun ToolsScreen(nav: NavHostController) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val openDoc = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
        if (u != null) scope.launch {
            val ok = runCatching { withContext(Dispatchers.IO) { OfficeSession.open(context, u) } }.isSuccess
            if (ok) nav.navigate("office") else Snack.show(tr("تعذّر فتح الملف", "Could not open the file"))
        }
    }
    LazyVerticalGrid(GridCells.Adaptive(104.dp), Modifier.fillMaxSize().statusBarsPadding(), contentPadding = PaddingValues(16.dp, 8.dp, 16.dp, 96.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item(span = { GridItemSpan(maxLineSpan) }) { Text(tr("الأدوات", "Tools"), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.padding(vertical = 8.dp)) }
        for ((group, tools) in Tools.all()) {
            item(span = { GridItemSpan(maxLineSpan) }) {
                Text(when (group) { "convert" -> tr("التحويل", "Convert"); "pdf" -> tr("قارئ ومحرّر المستندات", "Document reader & editor"); else -> tr("المسح", "Scanning") },
                    style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(top = 8.dp))
            }
            items(tools, key = { it.key }) { t ->
                ToolTile(t.icon, t.title, pro = t.pro, tint = t.tint ?: MaterialTheme.colorScheme.secondary) {
                    when (t.key) {
                        "scan" -> { ScanSession.reset(); nav.navigate("camera/doc") }
                        "id" -> { ScanSession.reset(); ScanSession.mode = "id"; nav.navigate("camera/id") }
                        "qr" -> nav.navigate("camera/qr")
                        "signatures" -> nav.navigate("signatures")
                        "open" -> openDoc.launch(arrayOf(
                            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                            "text/plain", "text/csv"))
                        else -> { Tools.preset = null; Tools.presetDoc = null; nav.navigate("tool/${t.key}") }
                    }
                }
            }
        }
    }
}

/** One tool: choose the input, set options, run, then save or share. */
@Composable
fun ToolScreen(nav: NavHostController, repo: Repo, key: String) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val def = Tools.find(key) ?: return
    val inputs = remember { mutableStateListOf<File>() }
    val names = remember { mutableStateMapOf<File, String>() }
    var docId by remember { mutableStateOf<Long?>(null) }
    var progress by remember { mutableStateOf<Float?>(null) }
    var results by remember { mutableStateOf<List<File>?>(null) }
    var upgrade by remember { mutableStateOf(false) }

    // options
    var password by remember { mutableStateOf("") }
    var ranges by remember { mutableStateOf("") }
    var level by remember { mutableIntStateOf(1) }
    var imgFormat by remember { mutableStateOf(Converter.Target.JPG) }
    var dpi by remember { mutableIntStateOf(200) }
    var addToDocs by remember { mutableStateOf(true) }
    var currentPass by remember { mutableStateOf("") }

    val wantsImages = key == "img2pdf"
    val wantsOffice = key == "office2pdf"
    val multi = key == "merge" || key == "img2pdf"

    LaunchedEffect(Unit) {
        Tools.preset?.let { inputs += it; names[it] = it.name; Tools.preset = null }
        Tools.presetDoc?.let { id ->
            repo.dao.get(id)?.let { d -> d.pdfPath?.let { val f = File(it); inputs += f; names[f] = d.title; docId = id } }
            Tools.presetDoc = null
        }
        if (key == "edit" || key == "read") { /* pick then open */ }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris: List<Uri> ->
        scope.launch {
            val files = withContext(Dispatchers.IO) {
                uris.mapNotNull { u ->
                    runCatching {
                        val f = if (wantsImages) Imaging.importUri(context, u, Storage.tmpDir)!! else Outputs.copyIn(context, u, if (wantsOffice) "docx" else "pdf")
                        names[f] = repo.displayName(u) ?: f.name; f
                    }.getOrNull()
                }
            }
            if (!multi) { inputs.clear() }
            inputs.addAll(if (multi) files else files.take(1))
            if ((key == "edit" || key == "read") && inputs.isNotEmpty()) {
                val f = inputs.first()
                val id = repo.addPdfFile(f, names[f]?.substringBeforeLast('.') ?: f.nameWithoutExtension)
                nav.navigate(if (key == "edit") "edit/$id" else "reader/$id") { popUpTo("tool/$key") { inclusive = true } }
            }
        }
    }
    val mimes = when { wantsImages -> arrayOf("image/*"); wantsOffice -> arrayOf(Converter.Target.DOCX.mime, Converter.Target.XLSX.mime); else -> arrayOf("application/pdf") }
    LaunchedEffect(Unit) { if (inputs.isEmpty() && Tools.presetDoc == null) picker.launch(mimes) }

    fun pdfOutName(suffix: String) = Text.safeFileName((names[inputs.firstOrNull()] ?: "Mishha").substringBeforeLast('.')) + suffix

    val run: () -> Unit = run@{
        if (inputs.isEmpty()) return@run
        val office = key in setOf("pdf2word", "pdf2excel", "pdf2ppt", "pdf2txt")
        if (office && !Quota.canUse(Quota.Kind.CONVERT)) { upgrade = true; return@run }
        progress = 0f
        scope.launch {
            val outDir = File(Storage.tmpDir, "out_" + System.currentTimeMillis()).apply { mkdirs() }
            val pass = currentPass.ifBlank { null } ?: docId?.let { Passwords.map[it] }
            val r = runCatching {
                withContext(Dispatchers.IO) {
                    val input = inputs.first()
                    when (key) {
                        "merge" -> listOf(File(outDir, pdfOutName("-merged.pdf")).also { PdfDocs.merge(inputs.toList(), it) })
                        "split" -> {
                            val rs = parseRanges(ranges)
                            if (rs.isEmpty()) PdfDocs.splitEvery(input, outDir, pdfOutName("")) else PdfDocs.split(input, rs, outDir, pdfOutName(""))
                        }
                        "compress" -> {
                            val (side, q) = when (level) { 0 -> 2200 to 0.82f; 1 -> 1600 to 0.65f; else -> 1100 to 0.5f }
                            val out = File(outDir, pdfOutName("-compressed.pdf"))
                            PdfDocs.compress(input, out, side, q, pass)
                            listOf(if (out.length() < input.length()) out else input.copyTo(out, true))
                        }
                        "protect" -> listOf(File(outDir, pdfOutName("-protected.pdf")).also { PdfDocs.protect(input, it, password, pass) })
                        "unlock" -> listOf(File(outDir, pdfOutName(".pdf")).also { PdfDocs.unlock(input, it, password) })
                        "pdf2img" -> Converter.pdfToImages(input, outDir, pdfOutName(""), imgFormat, dpi, pass) { a, b -> progress = a.toFloat() / b }
                        "pdf2word", "pdf2excel", "pdf2ppt", "pdf2txt" -> {
                            val target = when (key) { "pdf2word" -> Converter.Target.DOCX; "pdf2excel" -> Converter.Target.XLSX; "pdf2ppt" -> Converter.Target.PPTX; else -> Converter.Target.TXT }
                            val layouts = Converter.pdfLayouts(context, input, pass) { a, b -> progress = a.toFloat() / b * 0.92f }
                            listOf(File(outDir, pdfOutName("." + target.ext)).also { Converter.write(target, layouts, pdfOutName(""), it) })
                        }
                        "img2pdf" -> listOf(File(outDir, "Mishha-${System.currentTimeMillis() / 1000}.pdf").also {
                            PdfMaker.fromImages(context, inputs.toList(), it, ExportOptions(brandMark = !License.isPro, searchable = false))
                        })
                        "office2pdf" -> listOf(File(outDir, pdfOutName(".pdf")).also { Converter.officeToPdf(context, input, it) })
                        else -> emptyList()
                    }
                }
            }
            progress = null
            r.onSuccess { files ->
                if (office) Quota.consume(Quota.Kind.CONVERT)
                if (key == "compress") Snack.show(tr("الحجم: ", "Size: ") + formatSize(inputs.first().length()) + " ← " + formatSize(files.first().length()))
                // PDF results can join the document list
                if (addToDocs && files.size == 1 && files[0].extension == "pdf" && key in setOf("merge", "img2pdf", "office2pdf", "compress")) {
                    val id = docId
                    if (id != null && key == "compress") { files[0].copyTo(File(repo.dao.get(id)!!.pdfPath!!), true); repo.refreshMeta(id) }
                    else repo.addPdfFile(files[0], files[0].nameWithoutExtension)
                }
                results = files
            }.onFailure { e ->
                Snack.show(when (e) {
                    is PasswordRequired -> tr("الملف محمي: أدخل كلمة السر الحالية", "The file is protected: enter its password")
                    else -> tr("تعذّرت العملية: ", "Failed: ") + (e.message ?: e.javaClass.simpleName)
                })
            }
        }
    }

    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        AppBar(def.title, onBack = { nav.popBackStack() })
        if (key == "organize" && inputs.isNotEmpty()) { OrganizePages(nav, repo, inputs.first(), docId, names[inputs.first()] ?: "Mishha"); return@Column }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            // inputs
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp)) {
                    Text(if (multi) tr("الملفات (بالترتيب)", "Files (in order)") else tr("الملف", "File"), style = MaterialTheme.typography.titleSmall)
                    if (inputs.isEmpty()) Text(tr("لم يُختر ملف بعد", "No file chosen yet"), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    inputs.forEachIndexed { i, f ->
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 6.dp)) {
                            Icon(if (wantsImages) Icons.Outlined.Image else Icons.Outlined.InsertDriveFile, null, tint = MaterialTheme.colorScheme.secondary)
                            Spacer(Modifier.width(8.dp))
                            Text(names[f] ?: f.name, Modifier.weight(1f), maxLines = 1, style = MaterialTheme.typography.bodyMedium)
                            Text(formatSize(f.length()), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            if (multi) {
                                IconButton({ if (i > 0) { inputs.add(i - 1, inputs.removeAt(i)) } }, Modifier.size(32.dp)) { Icon(Icons.Default.KeyboardArrowUp, null) }
                                IconButton({ inputs.removeAt(i) }, Modifier.size(32.dp)) { Icon(Icons.Default.Close, null) }
                            }
                        }
                    }
                    TextButton({ picker.launch(mimes) }) { Icon(Icons.Default.Add, null); Spacer(Modifier.width(4.dp)); Text(if (inputs.isEmpty() || multi) tr("اختيار ملفات", "Choose files") else tr("تغيير الملف", "Change file")) }
                }
            }
            // options
            when (key) {
                "split" -> OutlinedTextField(ranges, { ranges = it }, label = { Text(tr("النطاقات، مثل: 1-3, 4, 5-8", "Ranges, e.g. 1-3, 4, 5-8")) },
                    supportingText = { Text(tr("اتركه فارغاً لتقسيم كل صفحة في ملف", "Leave empty to split every page")) }, singleLine = true, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
                "compress" -> Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        Text(tr("مستوى الضغط", "Compression level"), style = MaterialTheme.typography.titleSmall)
                        listOf(tr("جودة عالية", "High quality"), tr("متوازن", "Balanced"), tr("أصغر حجم", "Smallest size")).forEachIndexed { i, l ->
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable { level = i }) { RadioButton(level == i, { level = i }); Text(l) }
                        }
                        Text(tr("يُعاد ضغط الصور فقط، النصوص تبقى كما هي.", "Only images are recompressed; text is kept."), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                "protect", "unlock" -> OutlinedTextField(password, { password = it }, label = { Text(if (key == "protect") tr("كلمة السر الجديدة", "New password") else tr("كلمة سر الملف", "File password")) },
                    singleLine = true, visualTransformation = androidx.compose.ui.text.input.PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
                "pdf2img" -> Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(imgFormat == Converter.Target.JPG, { imgFormat = Converter.Target.JPG }, { Text("JPG") })
                            FilterChip(imgFormat == Converter.Target.PNG, { imgFormat = Converter.Target.PNG }, { Text("PNG") })
                        }
                        Text(tr("الدقة: ${num(dpi)} نقطة/إنش", "Resolution: $dpi dpi"), style = MaterialTheme.typography.bodySmall)
                        Slider(dpi.toFloat(), { dpi = (it / 50).toInt() * 50 }, valueRange = 100f..300f)
                    }
                }
            }
            if (key in setOf("pdf2word", "pdf2excel", "pdf2ppt", "pdf2txt", "pdf2img", "compress", "split", "protect") && inputs.isNotEmpty() && docId == null)
                OutlinedTextField(currentPass, { currentPass = it }, label = { Text(tr("كلمة سر الملف إن كان محمياً", "File password, if protected")) },
                    singleLine = true, visualTransformation = androidx.compose.ui.text.input.PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            if (key in setOf("merge", "img2pdf", "office2pdf")) Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(addToDocs, { addToDocs = it }); Text(tr("أضف النتيجة إلى مستنداتي", "Add the result to my documents"))
            }
            if (def.pro && !License.isPro) Row(verticalAlignment = Alignment.CenterVertically) {
                ProBadge(); Spacer(Modifier.width(8.dp))
                Text(tr("المجاني: ${num(Quota.remaining(Quota.Kind.CONVERT))} تحويلات متبقية اليوم", "Free: ${Quota.remaining(Quota.Kind.CONVERT)} conversions left today"), style = MaterialTheme.typography.bodySmall)
            }
        }
        val ready = inputs.isNotEmpty() && when (key) {
            "merge" -> inputs.size >= 2
            "protect" -> password.length >= 4
            "unlock" -> password.isNotEmpty()
            else -> true
        }
        PrimaryButton(tr("ابدأ", "Start"), Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp), def.icon, enabled = ready && progress == null, onClick = run)
    }
    progress?.let { BusyDialog(tr("جارٍ العمل…", "Working…"), it.takeIf { p -> p > 0f }) }
    results?.let { ResultSheet(it) { results = null } }
    if (upgrade) UpgradeDialog(tr("استخدمت تحويلات اليوم المجانية. Pro يفتح التحويلات كاملة.", "You used today's free conversions. Pro unlocks them all."), { upgrade = false }) { upgrade = false; nav.navigate("pro") }
}

fun parseRanges(s: String): List<IntRange> = Text.toLatinDigits(s).split(',', '،', ';').mapNotNull { part ->
    val p = part.trim(); if (p.isEmpty()) return@mapNotNull null
    val ab = p.split('-', '–').map { it.trim().toIntOrNull() }
    when {
        ab.size == 1 && ab[0] != null -> ab[0]!!..ab[0]!!
        ab.size == 2 && ab[0] != null && ab[1] != null -> minOf(ab[0]!!, ab[1]!!)..maxOf(ab[0]!!, ab[1]!!)
        else -> null
    }
}

/** Page organiser: reorder, rotate and delete pages, then save. */
@Composable
private fun OrganizePages(nav: NavHostController, repo: Repo, file: File, docId: Long?, name: String) {
    val scope = rememberCoroutineScope()
    data class P(val index: Int, val rotation: Int = 0)
    val pages = remember { mutableStateListOf<P>() }
    val thumbs = remember { mutableStateMapOf<Int, Bitmap>() }
    var busy by remember { mutableStateOf(false) }
    var results by remember { mutableStateOf<List<File>?>(null) }
    var src by remember { mutableStateOf(file) }
    LaunchedEffect(file) {
        withContext(Dispatchers.IO) {
            val pass = docId?.let { Passwords.map[it] }
            val f = if (pass != null) PdfDocs.decrypted(file, pass) else file
            src = f
            runCatching {
                PdfRender(f).use { r ->
                    withContext(Dispatchers.Main) { pages.clear(); pages.addAll((0 until r.pageCount).map { P(it) }) }
                    for (i in 0 until r.pageCount) { val b = r.render(i, 260); withContext(Dispatchers.Main) { thumbs[i] = b } }
                }
            }.onFailure { withContext(Dispatchers.Main) { Snack.show(tr("تعذّر فتح الملف", "Could not open the file")) } }
        }
    }
    Column(Modifier.fillMaxSize()) {
        Text(tr("رتّب الصفحات بالأسهم، دوّرها أو احذفها.", "Reorder with the arrows, rotate or delete pages."), style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp))
        LazyVerticalGrid(GridCells.Adaptive(120.dp), Modifier.weight(1f), contentPadding = PaddingValues(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            itemsIndexed(pages, key = { _, p -> p.index }) { i, p ->
                Card {
                    Box(Modifier.fillMaxWidth().aspectRatio(0.75f).background(Color.White), contentAlignment = Alignment.Center) {
                        thumbs[p.index]?.let { Image(it.asImageBitmap(), null, Modifier.fillMaxSize().padding(4.dp).rotate(p.rotation.toFloat())) }
                        Text(num(i + 1), Modifier.align(Alignment.TopStart).padding(6.dp).clip(CircleShape).background(Brand.Navy).padding(horizontal = 7.dp), color = Color.White, style = MaterialTheme.typography.labelSmall)
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                        IconButton({ if (i > 0) pages.add(i - 1, pages.removeAt(i)) }, Modifier.size(34.dp)) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, null) }
                        IconButton({ pages[i] = p.copy(rotation = (p.rotation + 90) % 360) }, Modifier.size(34.dp)) { Icon(Icons.AutoMirrored.Filled.RotateRight, null) }
                        IconButton({ pages.removeAt(i) }, Modifier.size(34.dp), enabled = pages.size > 1) { Icon(Icons.Outlined.Delete, null, tint = Brand.Danger) }
                        IconButton({ if (i < pages.lastIndex) pages.add(i + 1, pages.removeAt(i)) }, Modifier.size(34.dp)) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null) }
                    }
                }
            }
        }
        PrimaryButton(tr("حفظ الترتيب", "Save"), Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp), Icons.Default.Check, enabled = pages.isNotEmpty() && !busy) {
            busy = true
            scope.launch {
                val r = runCatching {
                    withContext(Dispatchers.IO) {
                        val out = File(Storage.tmpDir, Text.safeFileName(name.substringBeforeLast('.')) + ".pdf")
                        PdfDocs.rearrange(src, out, pages.map { it.index }, pages.associate { it.index to it.rotation })
                        if (docId != null) {
                            val d = repo.dao.get(docId)!!
                            val target = File(d.pdfPath!!)
                            val pass = Passwords.map[docId]
                            if (pass != null) PdfDocs.protect(out, target, pass) else out.copyTo(target, true)
                            repo.refreshMeta(docId)
                            repo.dao.get(docId)?.let { repo.dao.update(it.copy(ocrState = 0)) }
                        }
                        out
                    }
                }
                busy = false
                r.onSuccess { if (docId != null) { Snack.show(tr("تم الحفظ", "Saved")); nav.popBackStack() } else results = listOf(it) }
                    .onFailure { Snack.show(tr("تعذّر الحفظ", "Could not save")) }
            }
        }
    }
    if (busy) BusyDialog(tr("جارٍ الحفظ…", "Saving…"))
    results?.let { ResultSheet(it) { results = null; nav.popBackStack() } }
}
