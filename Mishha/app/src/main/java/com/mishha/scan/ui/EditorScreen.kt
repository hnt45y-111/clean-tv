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
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateRotation
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.LayoutDirection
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
        "sig", "stamp" -> PickSignatureDialog(stamp = dialog == "stamp", nav = nav, suggestNumber = inboxNumber(overlays.values.flatten()) ?: "", onDismiss = { dialog = null }) { picked ->
            dialog = null
            val (w, h) = Imaging.decodeBounds(picked.file)
            val r = bmp?.let { it.width.toFloat() / it.height } ?: 0.7f
            val ow = picked.width; val oh = ow * h / w.coerceAtLeast(1) * r
            // stamps land a little tilted, as by hand; near the lower corner where they are usually put
            val tilt = if (picked.isSignature) 0f else (Math.random().toFloat() - 0.5f) * 5f
            val ox = if (picked.isSignature) 0.08f else 0.92f - ow
            add(Overlay.ImageO(picked.file, ox.coerceIn(0f, 1f - ow), (0.86f - oh).coerceAtLeast(0.02f), ow, oh, tilt, ink = true, tag = picked.tag))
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
                    // a stamped or signed letter goes to the archive, named after its incoming number
                    val all = overlays.values.flatten()
                    if (all.any { it is Overlay.ImageO && it.tag.isNotEmpty() }) {
                        val inbox = all.firstNotNullOfOrNull { (it as? Overlay.ImageO)?.tag?.takeIf { t -> t.startsWith("inbox:") } }
                        val n = inbox?.substringAfter("inbox:")?.substringAfter('|')?.takeIf { it.isNotBlank() }
                        val label = inbox?.substringAfter("inbox:")?.substringBefore('|', "وارد") ?: "وارد"
                        repo.archive(id, n?.let { "$label $it" })
                    }
                }.onFailure { android.util.Log.e("Mishha", "edit", it) }.isSuccess
            }
            saving = false
            if (ok) {
                val archived = overlays.values.flatten().any { it is Overlay.ImageO && it.tag.isNotEmpty() }
                Snack.show(if (archived) tr("تم الحفظ ونُقل إلى الكتب المؤرشفة", "Saved and moved to archived letters") else tr("تم الحفظ", "Saved"))
                nav.popBackStack()
            } else Snack.show(tr("تعذّر الحفظ", "Could not save"))
        }
    }
}

/** The incoming number already stamped on the document (offered for the number circle). */
private fun inboxNumber(all: List<Overlay>): String? = all.firstNotNullOfOrNull { (it as? Overlay.ImageO)?.tag?.takeIf { t -> t.startsWith("inbox:") } }
    ?.substringAfter("inbox:")?.substringAfter('|')?.takeIf { it.isNotBlank() }

/**
 * The page with its overlays. Positions are fractions of the page measured from the left, as they are saved,
 * so the canvas is laid out left to right whatever the app language (in Arabic the layout would otherwise
 * be mirrored and a stamp put on the left would be saved on the right).
 * One finger moves the touched item; two fingers resize and turn the selected one; the corner handles
 * resize (bottom) and turn (top).
 */
@Composable
internal fun PageCanvas(
    bmp: Bitmap, list: List<Overlay>, selected: Int, mode: String?,
    onSelect: (Int) -> Unit, onChange: (Int, Overlay) -> Unit, onDelete: (Int) -> Unit,
    onArea: (Float, Float, Float, Float) -> Unit, onTap: (Float, Float) -> Unit
) = CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
    var size by remember { mutableStateOf(IntSize(1, 1)) }
    var dragStart by remember { mutableStateOf<Offset?>(null) }
    var dragNow by remember { mutableStateOf<Offset?>(null) }
    val density = LocalDensity.current
    // gesture handlers live longer than one composition: they must always see the latest items
    val items by rememberUpdatedState(list)
    val sel by rememberUpdatedState(selected)
    val change by rememberUpdatedState(onChange)

    // during a gesture the item being changed is kept here, so every step builds on the previous one
    // even when several touch events arrive before the screen is redrawn
    var live by remember { mutableStateOf<Pair<Int, Overlay>?>(null) }
    fun current(i: Int): Overlay? = live?.takeIf { it.first == i && items.getOrNull(i)?.javaClass == it.second.javaClass }?.second ?: items.getOrNull(i)

    fun transform(i: Int, pan: Offset, zoom: Float, turn: Float) {
        val cur = current(i) ?: return
        val W = size.width.toFloat(); val H = size.height.toFloat()
        val nw = (cur.w * zoom).coerceIn(0.03f, 1.2f)
        val k = nw / cur.w
        val nh = cur.h * k
        val cx = cur.x + cur.w / 2 + pan.x / W; val cy = cur.y + cur.h / 2 + pan.y / H
        var o = cur.moved((cx - nw / 2).coerceIn(-nw * 0.5f, 1f - nw * 0.5f), (cy - nh / 2).coerceIn(-nh * 0.5f, 1f - nh * 0.5f), nw, nh)
        if (o is Overlay.TextO && k != 1f) o = o.copy(size = o.size * k)
        if (o is Overlay.ImageO && turn != 0f) o = o.copy(rotation = ((o.rotation + turn + 540f) % 360f) - 180f)
        live = i to o
        change(i, o)
    }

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
            else if (mode == "note") detectTapGestures { p -> onTap(p.x / size.width, p.y / size.height) }
            else awaitEachGesture {
                // all moving is done here, on the page, which itself never moves: the touched item follows
                // the finger exactly (an item moving under its own gesture handler loses track of it)
                val down = awaitFirstDown(requireUnconsumed = false)
                live = null
                val W = size.width.toFloat(); val H = size.height.toFloat()
                val p = down.position
                val pad = 12 * density.density
                // the handles of the selected item have their own actions
                val s = items.getOrNull(sel)
                if (s != null) {
                    val hs = listOf(Offset(s.x * W, s.y * H), Offset((s.x + s.w) * W, s.y * H), Offset((s.x + s.w) * W, (s.y + s.h) * H))
                    if (hs.any { (it - p).getDistance() < 20 * density.density }) return@awaitEachGesture
                }
                val hit = items.indices.lastOrNull { i ->
                    val o = items[i]
                    o !is Overlay.WatermarkO && p.x >= o.x * W - pad && p.x <= (o.x + o.w) * W + pad && p.y >= o.y * H - pad && p.y <= (o.y + o.h) * H + pad
                } ?: -1
                if (hit >= 0 && hit != sel) onSelect(hit)
                var moved = false
                var travel = Offset.Zero
                while (true) {
                    val e = awaitPointerEvent()
                    if (e.changes.none { it.pressed }) break
                    val pan = e.calculatePan(); val zoom = e.calculateZoom(); val turn = e.calculateRotation()
                    if (!moved) {
                        travel += pan
                        if (travel.getDistance() > viewConfiguration.touchSlop || zoom != 1f || e.changes.count { it.pressed } > 1) moved = true
                    }
                    if (!moved) continue
                    val target = if (hit >= 0) hit else sel
                    if (target < 0) continue
                    // one finger moves only the item under it; two fingers also resize and turn
                    if (hit >= 0) transform(target, pan, zoom, turn) else if (e.changes.count { it.pressed } > 1) transform(target, Offset.Zero, zoom, turn)
                    e.changes.forEach { it.consume() }
                }
                if (!moved && hit < 0) onSelect(-1)
            }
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
            val rot = (o as? Overlay.ImageO)?.rotation ?: 0f
            Box(Modifier.absoluteOffset(x, y).size(w, h).testTag("overlay$i")) {
                Box(Modifier.fillMaxSize().rotate(rot).then(if (i == selected) Modifier.border(1.5.dp, Brand.Teal) else Modifier)) {
                    when (o) {
                        is Overlay.ImageO -> FileImage(o.file, Modifier.fillMaxSize(), 900, androidx.compose.ui.layout.ContentScale.FillBounds, background = Color.Transparent)
                        is Overlay.TextO -> Text(o.text, Modifier.fillMaxSize().then(if (o.background) Modifier.background(Color.White) else Modifier),
                            color = Color(o.color), fontWeight = if (o.bold) FontWeight.Bold else FontWeight.Normal,
                            textAlign = if (Text.isRtl(o.text)) androidx.compose.ui.text.style.TextAlign.Right else androidx.compose.ui.text.style.TextAlign.Left,
                            fontSize = with(density) { (o.size * W).toSp() }, lineHeight = with(density) { (o.size * W * 1.3f).toSp() })
                        is Overlay.HighlightO -> Box(Modifier.fillMaxSize().background(Color(o.color).copy(alpha = 0.4f)))
                        is Overlay.WhiteoutO -> Box(Modifier.fillMaxSize().background(Color.White))
                        is Overlay.NoteO -> Icon(Icons.Filled.StickyNote2, o.text, tint = Brand.Gold, modifier = Modifier.fillMaxSize())
                        else -> {}
                    }
                }
            }
            if (i == selected) {
                // delete (top left), turn (top right), resize (bottom right)
                Box(Modifier.absoluteOffset(x - 14.dp, y - 14.dp).size(28.dp).clip(CircleShape).background(Brand.Danger).clickable { onDelete(i) }, contentAlignment = Alignment.Center) {
                    Icon(Icons.Default.Close, null, tint = Color.White, modifier = Modifier.size(16.dp))
                }
                if (o is Overlay.ImageO) Box(Modifier.absoluteOffset(x + w - 14.dp, y - 14.dp).size(28.dp).clip(CircleShape).background(Brand.Navy)
                    .pointerInput(i) {
                        var origin = Offset.Zero
                        detectDragGestures(onDragStart = { origin = it; live = null }) { c, d ->
                            c.consume()
                            val cur = current(i) ?: return@detectDragGestures
                            // the handle sits at the item's top right corner; angles are measured about the item's centre
                            val hx = (cur.x + cur.w) * W - 14 * density.density; val hy = cur.y * H - 14 * density.density
                            val cx = (cur.x + cur.w / 2) * W; val cy = (cur.y + cur.h / 2) * H
                            val p0 = Offset(hx + origin.x, hy + origin.y); val p1 = p0 + d
                            origin += d
                            val a0 = kotlin.math.atan2(p0.y - cy, p0.x - cx); val a1 = kotlin.math.atan2(p1.y - cy, p1.x - cx)
                            transform(i, Offset.Zero, 1f, Math.toDegrees((a1 - a0).toDouble()).toFloat())
                        }
                    }, contentAlignment = Alignment.Center) { Icon(Icons.Default.Refresh, null, tint = Color.White, modifier = Modifier.size(16.dp)) }
                Box(Modifier.absoluteOffset(x + w - 14.dp, y + h - 14.dp).size(28.dp).clip(CircleShape).background(Brand.Teal)
                    .pointerInput(i) {
                        detectDragGestures(onDragStart = { live = null }) { c, d ->
                            c.consume()
                            val cur = current(i) ?: return@detectDragGestures
                            if (cur is Overlay.ImageO || cur is Overlay.TextO) {
                                // pictures and text keep their proportions: grow by the drag along the diagonal
                                val grow = (d.x / W + d.y / H * (cur.h / cur.w).coerceAtLeast(0.01f)) / 2
                                val k = ((cur.w + grow * 2) / cur.w).coerceIn(0.5f, 2f)
                                val nw = (cur.w * k).coerceIn(0.03f, 1.2f); val kk = nw / cur.w
                                var o2 = cur.moved(cur.x, cur.y, nw, cur.h * kk)
                                if (o2 is Overlay.TextO) o2 = o2.copy(size = o2.size * kk)
                                live = i to o2; change(i, o2)
                            } else { val o2 = cur.moved(cur.x, cur.y, max(0.03f, cur.w + d.x / W), max(0.015f, cur.h + d.y / H)); live = i to o2; change(i, o2) }
                        }
                    }, contentAlignment = Alignment.Center) { Icon(Icons.Default.OpenInFull, null, tint = Brand.Navy, modifier = Modifier.size(14.dp)) }
            }
        }
        val a = dragStart; val b = dragNow
        if (a != null && b != null) {
            Box(Modifier.absoluteOffset(with(density) { min(a.x, b.x).toDp() }, with(density) { min(a.y, b.y).toDp() })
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
