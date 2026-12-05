package com.mishha.scan.ui

import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight

import androidx.compose.ui.graphics.nativeCanvas

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.RotateLeft
import androidx.compose.material.icons.automirrored.filled.RotateRight
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.mishha.scan.core.*
import com.mishha.scan.data.DraftPage
import com.mishha.scan.data.Repo
import com.mishha.scan.image.Imaging
import com.mishha.scan.image.PointF2
import com.mishha.scan.image.Quad
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import kotlin.math.hypot

fun filterName(f: String) = when (com.mishha.scan.image.Filters.base(f)) {
    "original" -> tr("الأصل", "Original")
    "enhanced" -> tr("سحري", "Magic")
    "noshadow" -> tr("بلا ظلال", "No shadows")
    "gray" -> tr("رمادي", "Grayscale")
    "bw" -> tr("أبيض وأسود", "B&W")
    else -> f
}

@Composable
fun ReviewScreen(nav: NavHostController, repo: Repo) {
    val scope = rememberCoroutineScope()
    var selected by remember { mutableIntStateOf(0) }
    var saving by remember { mutableStateOf(false) }
    var askName by remember { mutableStateOf(false) }
    var applyAll by remember { mutableStateOf(true) }
    val pages = ScanSession.pages
    val idMode = ScanSession.mode == "id"
    // filter being tried on the selected page (sliders moving, or waiting for the full-size result)
    var previewFilter by remember { mutableStateOf<String?>(null) }

    if (pages.isEmpty()) {
        LaunchedEffect(Unit) { nav.popBackStack() }
        return
    }
    if (selected > pages.lastIndex) selected = pages.lastIndex

    val save: (String) -> Unit = { title ->
        saving = true
        scope.launch {
            val ok = runCatching {
                withContext(Dispatchers.Default) { while (!ScanSession.allProcessed() && ScanSession.processing.isNotEmpty()) kotlinx.coroutines.delay(100) }
                val list = if (idMode) {
                    val card = withContext(Dispatchers.Default) { ScanSession.composeIdCard() } ?: error("id")
                    listOf(DraftPage(card, null, 0, "original", card))
                } else pages.toList()
                val target = ScanSession.targetDocId
                val id = if (target != null) { repo.addPages(target, list); target } else repo.saveScan(list, title)
                ScanSession.reset()
                nav.navigate("doc/$id") { popUpTo("home") }
            }.isSuccess
            saving = false
            if (ok) Snack.show(tr("تم الحفظ", "Saved")) else Snack.show(tr("تعذّر الحفظ، حاول مجدداً", "Could not save, try again"))
        }
    }

    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding()) {
        AppBar(if (idMode) tr("بطاقة الهوية", "ID card") else tr("مراجعة الصفحات", "Review pages"), onBack = { nav.popBackStack() },
            subtitle = if (idMode) tr("الوجه والظهر على صفحة A4 واحدة", "Front and back on one A4 page") else "${num(pages.size)} " + tr("صفحة", "pages"))

        // large preview of the selected page
        Box(Modifier.weight(1f).fillMaxWidth().padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
            val p = pages[selected]
            LaunchedEffect(selected) { previewFilter = null }
            LaunchedEffect(p.processed) { if (p.processed != null) previewFilter = null }
            val live = rememberLivePreview(p.original, p.corners, p.rotation, previewFilter)
            if (live != null) Image(live.asImageBitmap(), null, Modifier.fillMaxSize().clip(RoundedCornerShape(18.dp)),
                contentScale = androidx.compose.ui.layout.ContentScale.Fit)
            else FileImage(p.processed ?: p.original, Modifier.fillMaxSize().clip(RoundedCornerShape(18.dp)), 1400,
                contentScale = androidx.compose.ui.layout.ContentScale.Fit, version = p.processed)
            if (ScanSession.processing[p.original] == true) ScanLineSweep(Modifier.fillMaxSize().clip(RoundedCornerShape(18.dp)), durationMs = 800)
            if (idMode) Text(if (selected == 0) tr("الوجه", "Front") else tr("الظهر", "Back"), Modifier.align(Alignment.TopStart).padding(10.dp)
                .clip(RoundedCornerShape(10.dp)).background(Brand.Navy).padding(horizontal = 10.dp, vertical = 4.dp), color = Color.White)
        }

        // page actions
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
            ActionIcon(Icons.Outlined.Crop, tr("قص", "Crop")) { nav.navigate("crop/$selected") }
            ActionIcon(Icons.AutoMirrored.Filled.RotateRight, tr("تدوير", "Rotate")) { ScanSession.update(selected, pages[selected].copy(rotation = (pages[selected].rotation + 90) % 360)) }
            if (!idMode) ActionIcon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, tr("للأمام", "Earlier")) {
                if (selected > 0) { val p = pages.removeAt(selected); pages.add(selected - 1, p); selected-- }
            }
            if (!idMode) ActionIcon(Icons.AutoMirrored.Filled.KeyboardArrowRight, tr("للخلف", "Later")) {
                if (selected < pages.lastIndex) { val p = pages.removeAt(selected); pages.add(selected + 1, p); selected++ }
            }
            ActionIcon(Icons.Outlined.Delete, tr("حذف", "Delete")) {
                pages.removeAt(selected); if (selected > 0) selected--
            }
        }

        // filters and colour controls
        ColourPanel(pages[selected].filter, onPreview = { previewFilter = it }) { f ->
            previewFilter = f
            val b = com.mishha.scan.image.Filters.base(f)
            val baseChanged = b != com.mishha.scan.image.Filters.base(pages[selected].filter)
            if (applyAll) pages.indices.forEach { i ->
                // a new filter keeps each page's own colour settings; new colour settings go to every page
                val nf = if (baseChanged) com.mishha.scan.image.Filters.encode(b, com.mishha.scan.image.Filters.adjustOf(pages[i].filter))
                         else com.mishha.scan.image.Filters.encode(com.mishha.scan.image.Filters.base(pages[i].filter), com.mishha.scan.image.Filters.adjustOf(f))
                if (i == selected) { if (pages[i].filter != f) ScanSession.update(i, pages[i].copy(filter = f)) }
                else if (pages[i].filter != nf) ScanSession.update(i, pages[i].copy(filter = nf))
            }
            else if (pages[selected].filter != f) ScanSession.update(selected, pages[selected].copy(filter = f))
            if (pages[selected].filter == f && pages[selected].processed != null) previewFilter = null
            Prefs.setDefaultFilter(f)
        }
        if (pages.size > 1) Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
            Checkbox(applyAll, { applyAll = it })
            Text(tr("طبّق الفلتر والألوان على كل الصفحات", "Apply filter and colours to all pages"), style = MaterialTheme.typography.bodySmall)
        }

        // thumbnails
        LazyRow(contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            items(pages.size) { i ->
                val p = pages[i]
                Box(Modifier.size(width = 58.dp, height = 74.dp).clip(RoundedCornerShape(10.dp))
                    .border(if (i == selected) 2.5.dp else 1.dp, if (i == selected) Brand.Teal else MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(10.dp))
                    .clickable { selected = i }) {
                    FileImage(p.processed ?: p.original, Modifier.fillMaxSize(), 200, version = p.processed)
                    Text(num(i + 1), Modifier.align(Alignment.BottomCenter).padding(3.dp).clip(CircleShape).background(Brand.Navy.copy(alpha = 0.8f)).padding(horizontal = 6.dp),
                        color = Color.White, style = MaterialTheme.typography.labelSmall)
                }
            }
            if (!idMode) item {
                Box(Modifier.size(width = 58.dp, height = 74.dp).clip(RoundedCornerShape(10.dp)).border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(10.dp))
                    .clickable { nav.navigate("camera/doc") { popUpTo("review") { inclusive = true } } }, contentAlignment = Alignment.Center) {
                    Icon(Icons.Default.Add, tr("إضافة صفحة", "Add page"))
                }
            }
        }

        Row(Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SecondaryButton(tr("إضافة", "Add"), Modifier.weight(1f), Icons.Outlined.AddAPhoto, enabled = !idMode || pages.size < 2) {
                nav.navigate(if (idMode) "camera/id" else "camera/doc") { popUpTo("review") { inclusive = true } }
            }
            PrimaryButton(tr("حفظ", "Save"), Modifier.weight(1.4f), Icons.Default.Check, enabled = !saving) {
                if (ScanSession.targetDocId != null) save("") else askName = true
            }
        }
    }

    if (askName) InputDialog(tr("اسم المستند", "Document name"),
        if (idMode) tr("هوية", "ID card") + " - " + SmartNamer.defaultName().substringAfter(" - ") else SmartNamer.defaultName(),
        label = if (Prefs.smartNaming && !idMode) tr("سيُقترح اسم ذكي بعد قراءة النص إن لم تغيّره", "A smart name is suggested after OCR if you keep this") else "",
        onDismiss = { askName = false }) { askName = false; save(it) }
    if (saving) BusyDialog(tr("جارٍ الحفظ…", "Saving…"))
}

@Composable
private fun ActionIcon(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, onClick: () -> Unit) {
    Column(Modifier.clip(RoundedCornerShape(12.dp)).clickable(onClick = onClick).padding(horizontal = 10.dp, vertical = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, label)
        Text(label, style = MaterialTheme.typography.labelSmall)
    }
}

// ---------------- crop ----------------

@Composable
fun CropScreen(nav: NavHostController, index: Int) {
    val p = ScanSession.pages.getOrNull(index) ?: run { LaunchedEffect(Unit) { nav.popBackStack() }; return }
    CropEditor(p.original, p.corners, onBack = { nav.popBackStack() }) { q ->
        ScanSession.update(index, p.copy(corners = q)); nav.popBackStack()
    }
}

@Composable
fun PageCropScreen(nav: NavHostController, repo: Repo, pageId: Long) {
    val scope = rememberCoroutineScope()
    var page by remember { mutableStateOf<com.mishha.scan.data.Page?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(pageId) {
        page = withContext(Dispatchers.IO) { runCatching { repo.dao.pages(repo.dao.pageDoc(pageId)).firstOrNull { it.id == pageId } }.getOrNull() }
    }
    val p = page ?: return
    val orig = p.originalPath?.let { File(it) }
    if (orig == null || !orig.exists()) {
        LaunchedEffect(Unit) { Snack.show(tr("لا توجد صورة أصلية لهذه الصفحة", "No original photo for this page")); nav.popBackStack() }
        return
    }
    var filter by remember { mutableStateOf(p.filter) }
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) {
            CropEditor(orig, Quad.fromCsv(p.corners), onBack = { nav.popBackStack() }) { q ->
                busy = true
                scope.launch { repo.reprocessPage(p, q, p.rotation, filter); invalidateImage(File(p.imagePath)); busy = false; nav.popBackStack() }
            }
        }
        Box(Modifier.background(Color.Black).navigationBarsPadding().padding(vertical = 8.dp)) {
            ColourPanel(filter, onPreview = {}, onCommit = { filter = it }, onDark = true)
        }
    }
    if (busy) BusyDialog(tr("جارٍ المعالجة…", "Processing…"))
}


/**
 * Four draggable corners over the photo, with a magnifier while dragging.
 */
@Composable
fun CropEditor(image: File, initial: Quad?, onBack: () -> Unit, onDone: (Quad?) -> Unit) {
    val scope = rememberCoroutineScope()
    var bmp by remember { mutableStateOf<android.graphics.Bitmap?>(null) }
    LaunchedEffect(image) { bmp = withContext(Dispatchers.IO) { Imaging.load(image, 1600) } }
    var pts by remember { mutableStateOf((initial ?: Quad(listOf(PointF2(0.05, 0.05), PointF2(0.95, 0.05), PointF2(0.95, 0.95), PointF2(0.05, 0.95)))).pts) }
    var box by remember { mutableStateOf(IntSize(1, 1)) }
    var drag by remember { mutableIntStateOf(-1) }
    var dragPos by remember { mutableStateOf(Offset.Zero) }

    Column(Modifier.fillMaxSize().background(Color.Black)) {
        Row(Modifier.statusBarsPadding().fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onBack) { Icon(Icons.Default.Close, tr("إلغاء", "Cancel"), tint = Color.White) }
            Text(tr("اسحب الزوايا لضبط القص", "Drag the corners to adjust"), color = Color.White, modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
            IconButton({ onDone(Quad(pts)) }) { Icon(Icons.Default.Check, tr("تم", "Done"), tint = Brand.Teal) }
        }
        Box(Modifier.weight(1f).fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
            val b = bmp
            if (b != null) {
                val ratio = b.width.toFloat() / b.height
                Box(Modifier.aspectRatio(ratio).onSizeChanged { box = it }) {
                    Image(b.asImageBitmap(), null, Modifier.fillMaxSize())
                    Canvas(Modifier.fillMaxSize().pointerInput(Unit) {
                        detectDragGestures(
                            onDragStart = { o ->
                                val w = size.width.toFloat(); val h = size.height.toFloat()
                                drag = pts.indices.minByOrNull { hypot(pts[it].x * w - o.x, pts[it].y * h - o.y) }
                                    ?.takeIf { hypot(pts[it].x * w - o.x, pts[it].y * h - o.y) < 90.dp.toPx() } ?: -1
                                dragPos = o
                            },
                            onDragEnd = { drag = -1 }, onDragCancel = { drag = -1 },
                            onDrag = { c, d ->
                                if (drag >= 0) {
                                    val w = size.width.toFloat(); val h = size.height.toFloat()
                                    val np = PointF2(((pts[drag].x * w + d.x) / w).toDouble().coerceIn(0.0, 1.0), ((pts[drag].y * h + d.y) / h).toDouble().coerceIn(0.0, 1.0))
                                    pts = pts.toMutableList().also { it[drag] = np }
                                    dragPos = c.position
                                }
                            })
                    }) {
                        val w = size.width; val h = size.height
                        val o = pts.map { Offset((it.x * w).toFloat(), (it.y * h).toFloat()) }
                        val path = Path().apply { moveTo(o[0].x, o[0].y); o.drop(1).forEach { lineTo(it.x, it.y) }; close() }
                        // dim outside
                        drawPath(Path().apply { addRect(androidx.compose.ui.geometry.Rect(0f, 0f, w, h)); addPath(path); fillType = androidx.compose.ui.graphics.PathFillType.EvenOdd }, Color.Black.copy(alpha = 0.45f))
                        drawPath(path, Brand.ScanLine, style = Stroke(2.5.dp.toPx()))
                        o.forEachIndexed { i, p ->
                            drawCircle(Color.White, (if (i == drag) 16 else 12).dp.toPx(), p)
                            drawCircle(Brand.Teal, (if (i == drag) 12 else 8).dp.toPx(), p)
                        }
                    }
                    // magnifier
                    if (drag >= 0) {
                        val p = pts[drag]
                        val mag = 110.dp
                        Box(Modifier.align(if (p.y < 0.4) Alignment.BottomCenter else Alignment.TopCenter).size(mag).clip(CircleShape).border(3.dp, Brand.Teal, CircleShape).background(Color.Black)) {
                            Canvas(Modifier.fillMaxSize()) {
                                val zoom = 3f
                                val src = b
                                val cx = (p.x * src.width).toFloat(); val cy = (p.y * src.height).toFloat()
                                val half = size.width / zoom / 2 * src.width / box.width
                                val srcRect = android.graphics.Rect((cx - half).toInt(), (cy - half).toInt(), (cx + half).toInt(), (cy + half).toInt())
                                drawContext.canvas.nativeCanvas.drawBitmap(src, srcRect, android.graphics.RectF(0f, 0f, size.width, size.height), null)
                                drawLine(Brand.ScanLine, Offset(size.width / 2, 0f), Offset(size.width / 2, size.height), 1.5f)
                                drawLine(Brand.ScanLine, Offset(0f, size.height / 2), Offset(size.width, size.height / 2), 1.5f)
                            }
                        }
                    }
                }
            } else CircularProgressIndicator(color = Brand.Teal)
        }
        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
            TextButton({
                scope.launch { withContext(Dispatchers.Default) { runCatching { Imaging.detect(image) }.getOrNull() }?.let { pts = it.pts } ?: Snack.show(tr("لم تُكشف حواف واضحة", "No clear edges found")) }
            }) { Icon(Icons.Outlined.AutoFixHigh, null, tint = Color.White); Spacer(Modifier.width(6.dp)); Text(tr("كشف تلقائي", "Auto detect"), color = Color.White) }
            TextButton({ pts = Quad.FULL.pts }) { Icon(Icons.Outlined.Fullscreen, null, tint = Color.White); Spacer(Modifier.width(6.dp)); Text(tr("الصورة كاملة", "Full image"), color = Color.White) }
        }
    }
}
