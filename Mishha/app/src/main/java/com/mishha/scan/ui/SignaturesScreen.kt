package com.mishha.scan.ui

import android.graphics.*
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.res.ResourcesCompat
import androidx.navigation.NavHostController
import com.mishha.scan.R
import com.mishha.scan.core.*
import com.mishha.scan.image.Imaging
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.time.LocalDate
import java.time.format.DateTimeFormatter

object Signatures {
    fun list(stamp: Boolean): List<File> =
        (Storage.sigDir.listFiles()?.filter { it.isFile && it.name.startsWith(if (stamp) "stamp_" else "sig_") } ?: emptyList()).sortedByDescending { it.lastModified() }

    fun newFile(stamp: Boolean) = File(Storage.sigDir.apply { mkdirs() }, (if (stamp) "stamp_" else "sig_") + System.currentTimeMillis() + ".png")

    /** Strokes (in view pixels) to a transparent PNG cropped to the ink. */
    fun saveStrokes(strokes: List<List<Offset>>, color: Int, width: Float, out: File): Boolean {
        val pts = strokes.flatten(); if (pts.isEmpty()) return false
        val pad = width * 2
        val minX = pts.minOf { it.x } - pad; val minY = pts.minOf { it.y } - pad
        val maxX = pts.maxOf { it.x } + pad; val maxY = pts.maxOf { it.y } + pad
        val scale = 2f
        val bmp = Bitmap.createBitmap(((maxX - minX) * scale).toInt().coerceAtLeast(4), ((maxY - minY) * scale).toInt().coerceAtLeast(4), Bitmap.Config.ARGB_8888)
        val c = android.graphics.Canvas(bmp)
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = Paint.Style.STROKE; strokeWidth = width * scale; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
        for (s in strokes) {
            if (s.size == 1) { c.drawPoint((s[0].x - minX) * scale, (s[0].y - minY) * scale, p); continue }
            val path = android.graphics.Path()
            s.forEachIndexed { i, o -> val x = (o.x - minX) * scale; val y = (o.y - minY) * scale; if (i == 0) path.moveTo(x, y) else path.lineTo(x, y) }
            c.drawPath(path, p)
        }
        Imaging.savePng(bmp, out); bmp.recycle(); return true
    }

    /** A rubber stamp: round or rectangular, double border, the text and today's date. */
    fun makeStamp(context: android.content.Context, lines: List<String>, round: Boolean, color: Int, withDate: Boolean, out: File) {
        val tf = ResourcesCompat.getFont(context, R.font.plex_bold) ?: Typeface.DEFAULT_BOLD
        val w = 900; val h = if (round) 900 else 520
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = android.graphics.Canvas(bmp)
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = Paint.Style.STROKE }
        if (round) {
            stroke.strokeWidth = 22f; c.drawCircle(w / 2f, h / 2f, w / 2f - 20, stroke)
            stroke.strokeWidth = 8f; c.drawCircle(w / 2f, h / 2f, w / 2f - 60, stroke)
        } else {
            stroke.strokeWidth = 18f; c.drawRoundRect(RectF(14f, 14f, w - 14f, h - 14f), 40f, 40f, stroke)
            stroke.strokeWidth = 7f; c.drawRoundRect(RectF(48f, 48f, w - 48f, h - 48f), 26f, 26f, stroke)
        }
        val all = lines.filter { it.isNotBlank() } + if (withDate) listOf(LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy/MM/dd"))) else emptyList()
        val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; typeface = tf; textAlign = Paint.Align.CENTER }
        val maxW = if (round) w * 0.66f else w * 0.84f
        val lineH = (if (round) 520f else 360f) / all.size.coerceAtLeast(1)
        var y = h / 2f - lineH * (all.size - 1) / 2f
        for ((i, l) in all.withIndex()) {
            text.textSize = (if (i == 0) 120f else 84f).coerceAtMost(lineH * 0.8f)
            while (text.measureText(l) > maxW && text.textSize > 20) text.textSize -= 4
            c.drawText(l, w / 2f, y + text.textSize / 3f, text)
            y += lineH
        }
        // slightly worn ink, like a real stamp
        val rnd = java.util.Random(lines.hashCode().toLong())
        val erase = Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_OUT) }
        repeat(500) { erase.alpha = 40 + rnd.nextInt(120); c.drawCircle(rnd.nextFloat() * w, rnd.nextFloat() * h, 2f + rnd.nextFloat() * 5f, erase) }
        Imaging.savePng(bmp, out); bmp.recycle()
    }
}

@Composable
fun SignaturesScreen(nav: NavHostController) {
    var tick by remember { mutableIntStateOf(0) }
    var dialog by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        AppBar(tr("التواقيع والأختام", "Signatures & stamps"), onBack = { nav.popBackStack() })
        SignatureGrid(tick, onDelete = { it.delete(); tick++ }, onAddSig = { dialog = "sig" }, onAddStamp = { dialog = "stamp" }, onPick = null)
    }
    when (dialog) {
        "sig" -> SignaturePadDialog({ dialog = null }) { dialog = null; tick++ }
        "stamp" -> StampMakerDialog({ dialog = null }) { dialog = null; tick++ }
    }
}

@Composable
private fun SignatureGrid(tick: Int, onDelete: (File) -> Unit, onAddSig: () -> Unit, onAddStamp: () -> Unit, onPick: ((File) -> Unit)?, only: Boolean? = null) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var t by remember { mutableIntStateOf(0) }
    val sigs = remember(tick, t) { if (only == true) emptyList() else Signatures.list(false) }
    val stamps = remember(tick, t) { if (only == false) emptyList() else Signatures.list(true) }
    val importStamp = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        scope.launch {
            withContext(Dispatchers.IO) {
                runCatching {
                    val f = Imaging.importUri(context, uri, Storage.tmpDir)!!
                    val b = Imaging.load(f, 900)!!
                    // make the white paper transparent so the stamp sits on the page
                    val out = b.copy(Bitmap.Config.ARGB_8888, true); b.recycle()
                    val px = IntArray(out.width * out.height); out.getPixels(px, 0, out.width, 0, 0, out.width, out.height)
                    for (i in px.indices) { val c = px[i]; val l = (Color(c).red + Color(c).green + Color(c).blue) / 3f; if (l > 0.82f) px[i] = 0 }
                    out.setPixels(px, 0, out.width, 0, 0, out.width, out.height)
                    Imaging.savePng(out, Signatures.newFile(true)); out.recycle(); f.delete()
                }
            }
            t++
        }
    }
    LazyVerticalGrid(GridCells.Adaptive(150.dp), contentPadding = PaddingValues(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (only != true) {
            item(span = { androidx.compose.foundation.lazy.grid.GridItemSpan(maxLineSpan) }) { Text(tr("التواقيع", "Signatures"), style = MaterialTheme.typography.titleMedium) }
            items(sigs, key = { it.path }) { f -> SigTile(f, onDelete, onPick) }
            item { AddTile(tr("توقيع جديد", "New signature"), Icons.Outlined.Draw, onAddSig) }
        }
        if (only != false) {
            item(span = { androidx.compose.foundation.lazy.grid.GridItemSpan(maxLineSpan) }) { Text(tr("الأختام", "Stamps"), style = MaterialTheme.typography.titleMedium) }
            items(stamps, key = { it.path }) { f -> SigTile(f, onDelete, onPick) }
            item { AddTile(tr("صنع ختم", "Make a stamp"), Icons.Outlined.Approval, onAddStamp) }
            item { AddTile(tr("ختم من صورة", "Stamp from photo"), Icons.Outlined.AddPhotoAlternate) { importStamp.launch("image/*") } }
        }
    }
}

@Composable
private fun SigTile(f: File, onDelete: (File) -> Unit, onPick: ((File) -> Unit)?) {
    Card(Modifier.height(110.dp), onClick = onPick?.let { { it(f) } }) {
        Box(Modifier.fillMaxSize().background(Color.White)) {
            FileImage(f, Modifier.fillMaxSize().padding(10.dp).background(Color.White), 500, ContentScale.Fit)
            if (onPick == null) IconButton({ onDelete(f) }, Modifier.align(Alignment.TopEnd)) { Icon(Icons.Outlined.Delete, null, tint = Brand.Danger) }
        }
    }
}

@Composable
private fun AddTile(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Card(Modifier.height(110.dp), onClick = onClick) {
        Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(icon, null, tint = MaterialTheme.colorScheme.secondary); Spacer(Modifier.height(6.dp)); Text(label, style = MaterialTheme.typography.labelMedium)
        }
    }
}

/** Chooser used by the editor. */
@Composable
fun PickSignatureDialog(stamp: Boolean, nav: NavHostController, onDismiss: () -> Unit, onPick: (File) -> Unit) {
    var tick by remember { mutableIntStateOf(0) }
    var make by remember { mutableStateOf(false) }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).fillMaxHeight(0.8f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.background)) {
            AppBar(if (stamp) tr("اختر ختماً", "Choose a stamp") else tr("اختر توقيعاً", "Choose a signature"), onBack = onDismiss)
            SignatureGrid(tick, onDelete = {}, onAddSig = { make = true }, onAddStamp = { make = true }, onPick = onPick, only = stamp)
        }
    }
    if (make) {
        if (stamp) StampMakerDialog({ make = false }) { make = false; onPick(it) }
        else SignaturePadDialog({ make = false }) { make = false; onPick(it) }
    }
}

@Composable
fun SignaturePadDialog(onDismiss: () -> Unit, onSaved: (File) -> Unit) {
    val strokes = remember { mutableStateListOf<List<Offset>>() }
    var current by remember { mutableStateOf<List<Offset>>(emptyList()) }
    var color by remember { mutableIntStateOf(0xFF0B1F3A.toInt()) }
    var width by remember { mutableFloatStateOf(6f) }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.96f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).padding(16.dp)) {
            Text(tr("وقّع داخل المربع", "Sign inside the box"), style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(10.dp))
            Box(Modifier.fillMaxWidth().height(240.dp).clip(RoundedCornerShape(16.dp)).background(Color.White).border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp))) {
                Canvas(Modifier.fillMaxSize().pointerInput(Unit) {
                    detectDragGestures(onDragStart = { current = listOf(it) }, onDragEnd = { strokes += current; current = emptyList() }) { c, _ -> current = current + c.position }
                }) {
                    (strokes + listOf(current)).forEach { s ->
                        if (s.size > 1) {
                            val p = androidx.compose.ui.graphics.Path().apply { moveTo(s[0].x, s[0].y); s.drop(1).forEach { lineTo(it.x, it.y) } }
                            drawPath(p, Color(color), style = Stroke(width, cap = StrokeCap.Round, join = StrokeJoin.Round))
                        }
                    }
                }
                Box(Modifier.align(Alignment.BottomCenter).padding(bottom = 40.dp).fillMaxWidth(0.8f).height(1.dp).background(MaterialTheme.colorScheme.outline))
            }
            Spacer(Modifier.height(10.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(0xFF0B1F3A.toInt(), 0xFF000000.toInt(), 0xFF1E5BD8.toInt()).forEach { c ->
                    Box(Modifier.size(30.dp).clip(CircleShape).background(Color(c)).border(if (c == color) 3.dp else 0.dp, Brand.Teal, CircleShape).clickable { color = c })
                }
                Slider(width, { width = it }, valueRange = 3f..12f, modifier = Modifier.weight(1f))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton({ strokes.clear() }) { Text(tr("مسح", "Clear")) }
                Spacer(Modifier.weight(1f))
                TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) }
                Button({ val f = Signatures.newFile(false); if (Signatures.saveStrokes(strokes.toList(), color, width, f)) onSaved(f) }, enabled = strokes.isNotEmpty()) { Text(tr("حفظ", "Save")) }
            }
        }
    }
}

@Composable
fun StampMakerDialog(onDismiss: () -> Unit, onSaved: (File) -> Unit) {
    val context = LocalContext.current
    var l1 by remember { mutableStateOf("") }
    var l2 by remember { mutableStateOf("") }
    var round by remember { mutableStateOf(true) }
    var date by remember { mutableStateOf(true) }
    var color by remember { mutableIntStateOf(0xFF1E4FB8.toInt()) }
    var preview by remember { mutableStateOf<File?>(null) }
    LaunchedEffect(l1, l2, round, date, color) {
        kotlinx.coroutines.delay(250)
        preview = withContext(Dispatchers.IO) { Storage.newTmp("png").also { Signatures.makeStamp(context, listOf(l1.ifBlank { tr("الختم", "Stamp") }, l2), round, color, date, it) } }
    }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).padding(16.dp)) {
            Text(tr("صنع ختم", "Make a stamp"), style = MaterialTheme.typography.titleMedium)
            Box(Modifier.fillMaxWidth().height(170.dp).padding(vertical = 8.dp).background(Color.White, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                FileImage(preview, Modifier.fillMaxHeight().aspectRatio(if (round) 1f else 1.73f).background(Color.White), 600, ContentScale.Fit)
            }
            OutlinedTextField(l1, { l1 = it }, label = { Text(tr("الاسم أو الجهة", "Name or organisation")) }, singleLine = true, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            OutlinedTextField(l2, { l2 = it }, label = { Text(tr("سطر ثانٍ (اختياري)", "Second line (optional)")) }, singleLine = true, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 8.dp)) {
                FilterChip(round, { round = true }, { Text(tr("دائري", "Round")) })
                FilterChip(!round, { round = false }, { Text(tr("مستطيل", "Rectangle")) })
                FilterChip(date, { date = !date }, { Text(tr("التاريخ", "Date")) })
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 8.dp)) {
                listOf(0xFF1E4FB8.toInt(), 0xFFC62828.toInt(), 0xFF0B1F3A.toInt(), 0xFF2E7D32.toInt()).forEach { c ->
                    Box(Modifier.size(30.dp).clip(CircleShape).background(Color(c)).border(if (c == color) 3.dp else 0.dp, Brand.Teal, CircleShape).clickable { color = c })
                }
            }
            Row { Spacer(Modifier.weight(1f)); TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) }
                Button({ val f = Signatures.newFile(true); Signatures.makeStamp(context, listOf(l1, l2), round, color, date, f); onSaved(f) }, enabled = l1.isNotBlank()) { Text(tr("حفظ", "Save")) } }
        }
    }
}
