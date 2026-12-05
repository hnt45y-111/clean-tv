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
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Undo
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.mishha.scan.core.*
import com.mishha.scan.data.Repo
import com.mishha.scan.image.Imaging
import com.mishha.scan.pdf.Overlay
import com.mishha.scan.pdf.PdfDocs
import com.mishha.scan.pdf.PdfEdit
import com.mishha.scan.pdf.PdfRender
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.math.max
import kotlin.math.min

/**
 * One editor for both kinds of documents: overlays (text, signature, stamp, image, highlight, text replacement,
 * comments, watermark) are placed on the page, then written into the PDF or baked into the scanned pages.
 */
@Composable
fun EditorScreen(nav: NavHostController, repo: Repo, id: Long) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val doc by repo.dao.observe(id).collectAsState(initial = null)
    val d = doc ?: return
    val isPdf = d.kind == "pdf"

    var pageCount by remember { mutableIntStateOf(0) }
    var page by remember { mutableIntStateOf(0) }
    var bmp by remember { mutableStateOf<Bitmap?>(null) }
    val overlays = remember { mutableStateMapOf<Int, List<Overlay>>() }
    var selected by remember { mutableIntStateOf(-1) }
    var mode by remember { mutableStateOf<String?>(null) } // "highlight" | "replace" | "note": waiting for a drag/tap on the page
    var dialog by remember { mutableStateOf<String?>(null) }
    var pending by remember { mutableStateOf<Overlay?>(null) }
    var saving by remember { mutableStateOf(false) }
    var renderer by remember { mutableStateOf<PdfRender?>(null) }
    val pageFiles = remember { mutableStateListOf<File>() }

    LaunchedEffect(d.id) {
        withContext(Dispatchers.IO) {
            if (isPdf) {
                val src = File(d.pdfPath!!)
                val pass = Passwords.map[id]
                val f = if (pass != null) PdfDocs.decrypted(src, pass) else src
                renderer = runCatching { PdfRender(f) }.getOrNull()
                pageCount = renderer?.pageCount ?: 0
            } else {
                val ps = repo.dao.pages(id).map { File(it.imagePath) }
                pageFiles.clear(); pageFiles.addAll(ps); pageCount = ps.size
            }
        }
        if (pageCount == 0) { Snack.show(tr("تعذّر فتح المستند للتعديل", "Could not open the document for editing")); nav.popBackStack() }
    }
    LaunchedEffect(page, pageCount) {
        if (pageCount == 0) return@LaunchedEffect
        bmp = withContext(Dispatchers.IO) {
            runCatching { if (isPdf) renderer!!.render(page, 1400) else Imaging.load(pageFiles[page], 1600) }.getOrNull()
        }
        selected = -1
    }
    DisposableEffect(Unit) { onDispose { renderer?.close() } }

    val list = overlays[page].orEmpty()
    fun setList(l: List<Overlay>) { overlays[page] = l }
    fun add(o: Overlay) { setList(list + o); selected = list.size }

    val pickImage = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        scope.launch {
            val f = withContext(Dispatchers.IO) { runCatching { Imaging.importUri(context, uri, Storage.sigDir.resolve("pictures")) }.getOrNull() } ?: return@launch
            val (w, h) = Imaging.decodeBounds(f)
            val r = bmp?.let { it.width.toFloat() / it.height } ?: 0.7f
            val ow = 0.4f; val oh = ow * h / w.coerceAtLeast(1) * r
            add(Overlay.ImageO(f, 0.3f, 0.3f, ow, oh))
        }
    }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceVariant).statusBarsPadding()) {
        AppBar(tr("تعديل", "Edit"), onBack = { nav.popBackStack() }, subtitle = d.title) {
            IconButton({ if (list.isNotEmpty()) { setList(list.dropLast(1)); selected = -1 } }) { Icon(Icons.AutoMirrored.Filled.Undo, tr("تراجع", "Undo")) }
            TextButton({ saving = true }, enabled = overlays.values.any { it.isNotEmpty() }) { Text(tr("حفظ", "Save"), fontWeight = FontWeight.Bold) }
        }
        mode?.let {
            Text(when (it) {
                "highlight" -> tr("اسحب فوق النص لتظليله", "Drag over the text to highlight it")
                "replace" -> tr("اسحب فوق النص الذي تريد تغييره", "Drag over the text you want to change")
                else -> tr("المس مكان التعليق", "Tap where the comment goes")
            }, Modifier.fillMaxWidth().background(Brand.Teal).padding(10.dp), color = Brand.Navy, style = MaterialTheme.typography.labelLarge)
        }
        // page with overlays
        Box(Modifier.weight(1f).fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
            val b = bmp
            if (b == null) CircularProgressIndicator(color = MaterialTheme.colorScheme.secondary)
            else PageCanvas(b, list, selected, mode,
                onSelect = { selected = it },
                onChange = { i, o -> setList(list.toMutableList().also { l -> l[i] = o }) },
                onDelete = { i -> setList(list.toMutableList().also { l -> l.removeAt(i) }); selected = -1 },
                onArea = { x, y, w, h ->
                    when (mode) {
                        "highlight" -> add(Overlay.HighlightO(x, y, w, h))
                        "replace" -> { pending = Overlay.WhiteoutO(x, y, w, h); dialog = "replace" }
                    }
                    mode = null
                },
                onTap = { x, y -> if (mode == "note") { pending = Overlay.NoteO("", x, y); dialog = "note"; mode = null } })
        }
        if (pageCount > 1) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
            IconButton({ if (page > 0) page-- }, enabled = page > 0) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, null) }
            Text("${num(page + 1)} / ${num(pageCount)}")
            IconButton({ if (page < pageCount - 1) page++ }, enabled = page < pageCount - 1) { Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null) }
        }
        // tools
        LazyRow(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).navigationBarsPadding(), contentPadding = PaddingValues(8.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            val tools = listOf<Triple<ImageVector, String, () -> Unit>>(
                Triple(Icons.Outlined.Draw, tr("توقيع", "Signature")) { dialog = "sig" },
                Triple(Icons.Outlined.Approval, tr("ختم", "Stamp")) { dialog = "stamp" },
                Triple(Icons.Outlined.TextFields, tr("نص", "Text")) { dialog = "text" },
                Triple(Icons.Outlined.FindReplace, tr("تغيير نص", "Change text")) { mode = "replace" },
                Triple(Icons.Outlined.BorderColor, tr("تظليل", "Highlight")) { mode = "highlight" },
                Triple(Icons.Outlined.AddComment, tr("تعليق", "Comment")) { mode = "note" },
                Triple(Icons.Outlined.Image, tr("صورة", "Image")) { pickImage.launch("image/*") },
                Triple(Icons.Outlined.BrandingWatermark, tr("علامة مائية", "Watermark")) { dialog = "watermark" }
            )
            items(tools) { (icon, label, action) -> BarAction(icon, label, action) }
        }
    }

    when (dialog) {
        "text" -> TextOverlayDialog(onDismiss = { dialog = null }) { t, size, color, bold ->
            dialog = null
            add(Overlay.TextO(t, 0.15f, 0.2f, 0.7f, (size * 1.4f * (t.count { it == '\n' } + 1)) * (bmp?.let { it.width.toFloat() / it.height } ?: 0.7f), size, color, bold))
        }
        "replace" -> TextOverlayDialog(title = tr("النص الجديد", "New text"), onDismiss = { dialog = null; pending = null }) { t, size, color, bold ->
            dialog = null
            val w = pending as Overlay.WhiteoutO
            setList(list + w + Overlay.TextO(t, w.x, w.y, w.w, w.h, size, color, bold)); pending = null
        }
        "note" -> InputDialog(tr("تعليق", "Comment"), singleLine = false, onDismiss = { dialog = null; pending = null }) { t ->
            dialog = null; (pending as? Overlay.NoteO)?.let { add(it.copy(text = t)) }; pending = null
        }
        "watermark" -> InputDialog(tr("نص العلامة المائية", "Watermark text"), tr("سري", "CONFIDENTIAL"), onDismiss = { dialog = null }) { t ->
            dialog = null
            for (i in 0 until pageCount) overlays[i] = overlays[i].orEmpty().filterNot { it is Overlay.WatermarkO } + Overlay.WatermarkO(t)
            Snack.show(tr("أُضيفت لكل الصفحات", "Added to all pages"))
        }
        "sig", "stamp" -> PickSignatureDialog(stamp = dialog == "stamp", nav = nav, onDismiss = { dialog = null }) { f ->
            dialog = null
            val (w, h) = Imaging.decodeBounds(f)
            val r = bmp?.let { it.width.toFloat() / it.height } ?: 0.7f
            val ow = if (f.name.startsWith("stamp")) 0.28f else 0.34f
            add(Overlay.ImageO(f, 0.55f, 0.72f, ow, ow * h / w.coerceAtLeast(1) * r))
        }
    }

    if (saving) {
        BusyDialog(tr("جارٍ الحفظ…", "Saving…"))
        LaunchedEffect(Unit) {
            val ok = withContext(Dispatchers.IO) {
                runCatching {
                    if (isPdf) {
                        val src = File(d.pdfPath!!)
                        val out = File(src.parentFile, "edited_${System.currentTimeMillis()}.pdf")
                        PdfEdit.applyToPdf(context, src, out, overlays.toMap(), Passwords.map[id])
                        // the edited file keeps its protection only if it had none; re-protect with the same password
                        Passwords.map[id]?.let { p -> val prot = File(src.parentFile, "p_${System.currentTimeMillis()}.pdf"); PdfDocs.protect(out, prot, p); out.delete(); prot.renameTo(out) }
                        src.delete(); out.renameTo(src)
                    } else {
                        for ((i, l) in overlays) if (l.isNotEmpty()) {
                            val f = pageFiles[i]; val tmp = Storage.newTmp("jpg")
                            PdfEdit.bakeIntoImage(context, f, l, tmp); tmp.copyTo(f, true); tmp.delete(); invalidateImage(f)
                        }
                    }
                    repo.refreshMeta(id)
                }.onFailure { android.util.Log.e("Mishha", "edit", it) }.isSuccess
            }
            saving = false
            if (ok) { Snack.show(tr("تم الحفظ", "Saved")); nav.popBackStack() } else Snack.show(tr("تعذّر الحفظ", "Could not save"))
        }
    }
}

@Composable
private fun PageCanvas(
    bmp: Bitmap, list: List<Overlay>, selected: Int, mode: String?,
    onSelect: (Int) -> Unit, onChange: (Int, Overlay) -> Unit, onDelete: (Int) -> Unit,
    onArea: (Float, Float, Float, Float) -> Unit, onTap: (Float, Float) -> Unit
) {
    var size by remember { mutableStateOf(IntSize(1, 1)) }
    var dragStart by remember { mutableStateOf<Offset?>(null) }
    var dragNow by remember { mutableStateOf<Offset?>(null) }
    val density = LocalDensity.current
    Box(Modifier.aspectRatio(bmp.width.toFloat() / bmp.height).background(Color.White).onSizeChanged { size = it }
        .pointerInput(mode) {
            if (mode == "highlight" || mode == "replace") detectDragGestures(
                onDragStart = { dragStart = it; dragNow = it },
                onDrag = { c, _ -> dragNow = c.position },
                onDragEnd = {
                    val a = dragStart; val b = dragNow
                    if (a != null && b != null) {
                        val x = min(a.x, b.x) / size.width; val y = min(a.y, b.y) / size.height
                        val w = kotlin.math.abs(a.x - b.x) / size.width; val h = kotlin.math.abs(a.y - b.y) / size.height
                        if (w > 0.01f && h > 0.005f) onArea(x, y, w, h)
                    }
                    dragStart = null; dragNow = null
                })
            else detectTapGestures { p -> if (mode == "note") onTap(p.x / size.width, p.y / size.height) else onSelect(-1) }
        }) {
        Image(bmp.asImageBitmap(), null, Modifier.fillMaxSize())
        val W = size.width.toFloat(); val H = size.height.toFloat()
        list.forEachIndexed { i, o ->
            val x = with(density) { (o.x * W).toDp() }; val y = with(density) { (o.y * H).toDp() }
            val w = with(density) { (o.w * W).toDp() }; val h = with(density) { (o.h * H).toDp() }
            if (o is Overlay.WatermarkO) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text(o.text, Modifier.rotate(-35f), color = Brand.Navy.copy(alpha = 0.16f), fontSize = with(density) { (min(W, H) / 9f).toSp() }, fontWeight = FontWeight.Bold)
                }
                return@forEachIndexed
            }
            Box(Modifier.offset(x, y).size(w, h)
                .then(if (i == selected) Modifier.border(1.5.dp, Brand.Teal) else Modifier)
                .pointerInput(i, list.size) {
                    detectDragGestures(onDragStart = { onSelect(i) }) { c, d ->
                        c.consume()
                        val cur = list.getOrNull(i) ?: return@detectDragGestures
                        onChange(i, cur.moved((cur.x + d.x / W).coerceIn(-0.2f, 1f), (cur.y + d.y / H).coerceIn(-0.2f, 1f)))
                    }
                }
                .pointerInput(i) { detectTapGestures { onSelect(i) } }) {
                when (o) {
                    is Overlay.ImageO -> FileImage(o.file, Modifier.fillMaxSize().background(Color.Transparent), 900, androidx.compose.ui.layout.ContentScale.FillBounds)
                    is Overlay.TextO -> Text(o.text, Modifier.fillMaxSize().then(if (o.background) Modifier.background(Color.White) else Modifier),
                        color = Color(o.color), fontWeight = if (o.bold) FontWeight.Bold else FontWeight.Normal,
                        fontSize = with(density) { (o.size * W).toSp() }, lineHeight = with(density) { (o.size * W * 1.3f).toSp() })
                    is Overlay.HighlightO -> Box(Modifier.fillMaxSize().background(Color(o.color).copy(alpha = 0.4f)))
                    is Overlay.WhiteoutO -> Box(Modifier.fillMaxSize().background(Color.White))
                    is Overlay.NoteO -> Icon(Icons.Filled.StickyNote2, o.text, tint = Brand.Gold, modifier = Modifier.fillMaxSize())
                    else -> {}
                }
            }
            if (i == selected) {
                // delete and resize handles
                Box(Modifier.offset(x - 14.dp, y - 14.dp).size(28.dp).clip(CircleShape).background(Brand.Danger).clickable { onDelete(i) }, contentAlignment = Alignment.Center) {
                    Icon(Icons.Default.Close, null, tint = Color.White, modifier = Modifier.size(16.dp))
                }
                Box(Modifier.offset(x + w - 14.dp, y + h - 14.dp).size(28.dp).clip(CircleShape).background(Brand.Teal)
                    .pointerInput(i, list.size) {
                        detectDragGestures { c, d ->
                            c.consume()
                            val cur = list.getOrNull(i) ?: return@detectDragGestures
                            val nw = max(0.03f, cur.w + d.x / W)
                            // images keep their proportions
                            val nh = if (cur is Overlay.ImageO) nw * cur.h / cur.w else max(0.015f, cur.h + d.y / H)
                            onChange(i, cur.moved(cur.x, cur.y, nw, nh))
                        }
                    }, contentAlignment = Alignment.Center) { Icon(Icons.Default.OpenInFull, null, tint = Brand.Navy, modifier = Modifier.size(14.dp)) }
            }
        }
        val a = dragStart; val b = dragNow
        if (a != null && b != null) {
            Box(Modifier.offset(with(density) { min(a.x, b.x).toDp() }, with(density) { min(a.y, b.y).toDp() })
                .size(with(density) { kotlin.math.abs(a.x - b.x).toDp() }, with(density) { kotlin.math.abs(a.y - b.y).toDp() })
                .background(if (mode == "highlight") Color(0x66FFE34D) else Color(0x5500C2A8)).border(1.dp, Brand.Teal))
        }
    }
}


@Composable
private fun TextOverlayDialog(title: String = tr("إضافة نص", "Add text"), onDismiss: () -> Unit, onDone: (String, Float, Int, Boolean) -> Unit) {
    var text by remember { mutableStateOf("") }
    var size by remember { mutableFloatStateOf(0.028f) }
    var color by remember { mutableIntStateOf(0xFF0B1F3A.toInt()) }
    var bold by remember { mutableStateOf(false) }
    val colors = listOf(0xFF0B1F3A.toInt(), 0xFF000000.toInt(), 0xFF1E5BD8.toInt(), 0xFFD32F2F.toInt(), 0xFF00A08A.toInt())
    AlertDialog(onDismissRequest = onDismiss, title = { Text(title) }, text = {
        Column {
            OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth(), minLines = 2, shape = RoundedCornerShape(14.dp))
            Spacer(Modifier.height(12.dp))
            Text(tr("الحجم", "Size"), style = MaterialTheme.typography.labelMedium)
            Slider(size, { size = it }, valueRange = 0.012f..0.08f)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                colors.forEach { c -> Box(Modifier.size(30.dp).clip(CircleShape).background(Color(c)).border(if (c == color) 3.dp else 0.dp, Brand.Teal, CircleShape).clickable { color = c }) }
                Spacer(Modifier.weight(1f))
                FilterChip(bold, { bold = !bold }, { Text(tr("عريض", "Bold"), fontWeight = FontWeight.Bold) })
            }
        }
    }, confirmButton = { TextButton({ onDone(text, size, color, bold) }, enabled = text.isNotBlank()) { Text(tr("إضافة", "Add")) } },
        dismissButton = { TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) } })
}
