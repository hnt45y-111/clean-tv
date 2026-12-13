package com.mishha.scan.ui

import android.graphics.Bitmap
import android.util.LruCache
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.mishha.scan.core.*
import com.mishha.scan.data.OcrQueue
import com.mishha.scan.data.Repo
import com.mishha.scan.pdf.PasswordRequired
import com.mishha.scan.pdf.PdfDocs
import com.mishha.scan.pdf.PdfRender
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File

private val pageCache = object : LruCache<String, Bitmap>((Runtime.getRuntime().maxMemory() / 6).toInt()) {
    override fun sizeOf(key: String, value: Bitmap) = value.byteCount
}


@Composable
fun ReaderScreen(nav: NavHostController, repo: Repo, id: Long) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val doc by repo.dao.observe(id).collectAsState(initial = null)
    var renderer by remember { mutableStateOf<PdfRender?>(null) }
    var needPass by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var sheet by remember { mutableStateOf<String?>(null) }
    var results by remember { mutableStateOf<List<File>?>(null) }
    var text by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf<String?>(null) }
    var width by remember { mutableIntStateOf(1080) }
    var scale by remember { mutableFloatStateOf(1f) }
    val mutex = remember { Mutex() }
    val d = doc

    suspend fun openWith(pass: String?) {
        val src = File(d?.pdfPath ?: return)
        val r = withContext(Dispatchers.IO) {
            runCatching {
                val f = if (pass != null) PdfDocs.decrypted(src, pass) else src
                PdfRender(f)
            }
        }
        r.onSuccess { renderer = it; needPass = false; if (pass != null) { Passwords.map[id] = pass; d?.let { if (it.ocrState == 2) { repo.dao.update(it.copy(ocrState = 0)); OcrQueue.kick(context) } } } }
            .onFailure { e ->
                if (e is PasswordRequired || e.cause is PasswordRequired || (pass == null && withContext(Dispatchers.IO) { PdfDocs.isEncrypted(src) })) {
                    if (pass != null) Snack.show(tr("كلمة السر غير صحيحة", "Wrong password"))
                    needPass = true
                } else error = tr("تعذّر فتح الملف. قد يكون تالفاً.", "Could not open the file. It may be damaged.")
            }
    }

    LaunchedEffect(d?.pdfPath, d?.updatedAt) { if (d != null) { pageCache.evictAll(); renderer?.close(); renderer = null; openWith(Passwords.map[id]) } }
    DisposableEffect(Unit) { onDispose { renderer?.close() } }

    if (d == null) return
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceVariant).statusBarsPadding()) {
        AppBar(d.title, onBack = { nav.popBackStack() }, subtitle = renderer?.let { "${num(it.pageCount)} ${tr("صفحة", "pages")} · ${formatSize(d.sizeBytes)}" }) {
            IconButton({
                scope.launch {
                    val t = withContext(Dispatchers.IO) { repo.textFile(id).takeIf { it.exists() }?.readText() }
                    if (t != null) text = t else {
                        busy = tr("جارٍ قراءة النص…", "Reading text…")
                        runCatching { OcrQueue.process(context, repo, d) }
                        busy = null
                        text = withContext(Dispatchers.IO) { repo.textFile(id).takeIf { it.exists() }?.readText().orEmpty() }
                    }
                }
            }) { Icon(Icons.Outlined.TextSnippet, tr("النص", "Text")) }
            IconButton({ sheet = "export" }) { Icon(Icons.Outlined.Share, tr("مشاركة", "Share")) }
        }
        if (d.id == OcrQueue.current) StatusLine(tr("جارٍ قراءة النص (الصفحات الممسوحة تمر على OCR)…", "Reading text (scanned pages go through OCR)…"), OcrQueue.progress)

        Box(Modifier.weight(1f).fillMaxWidth().onSizeChanged { width = it.width }.pointerInput(Unit) {
            detectTransformGestures { _, _, zoom, _ -> scale = (scale * zoom).coerceIn(1f, 3f) }
        }) {
            val r = renderer
            when {
                error != null -> EmptyState(Icons.Outlined.ErrorOutline, tr("تعذّر الفتح", "Can't open"), error!!)
                needPass -> EmptyState(Icons.Outlined.Lock, tr("الملف محمي بكلمة سر", "This file is password protected"), tr("أدخل كلمة السر لفتحه.", "Enter the password to open it."))
                r == null -> CircularProgressIndicator(Modifier.align(Alignment.Center), color = MaterialTheme.colorScheme.secondary)
                else -> {
                    val list = rememberLazyListState()
                    LazyColumn(Modifier.fillMaxSize().graphicsLayer(scaleX = scale, scaleY = scale), state = list,
                        contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        items(r.pageCount) { i -> PdfPage(r, i, width, mutex, d.pdfPath + d.updatedAt) }
                    }
                    Text("${num(list.firstVisibleItemIndex + 1)} / ${num(r.pageCount)}", Modifier.align(Alignment.BottomCenter).padding(12.dp)
                        .clip(RoundedCornerShape(12.dp)).background(Brand.Navy.copy(alpha = 0.8f)).padding(horizontal = 12.dp, vertical = 4.dp), color = Color.White)
                }
            }
        }
        Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).navigationBarsPadding().padding(horizontal = 6.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceEvenly) {
            BarAction(Icons.Outlined.EditNote, tr("تعديل", "Edit")) { if (renderer != null) nav.navigate("edit/$id") }
            BarAction(Icons.Outlined.SwapHoriz, tr("تحويل", "Convert")) { if (renderer != null) sheet = "convert" }
            BarAction(Icons.Outlined.AutoAwesomeMotion, tr("الصفحات", "Pages")) { Tools.presetDoc = id; nav.navigate("tool/organize") }
            BarAction(Icons.Outlined.Compress, tr("ضغط", "Compress")) { Tools.presetDoc = id; nav.navigate("tool/compress") }
            BarAction(Icons.Outlined.Lock, tr("حماية", "Protect")) { Tools.presetDoc = id; nav.navigate(if (Passwords.map[id] != null) "tool/unlock" else "tool/protect") }
        }
    }

    if (needPass) InputDialog(tr("كلمة سر الملف", "File password"), password = true, confirm = tr("فتح", "Open"), onDismiss = { needPass = false; nav.popBackStack() }) {
        scope.launch { openWith(it) }
    }
    when (sheet) {
        "export" -> ExportSheet(d, repo, nav, { sheet = null }) { sheet = null; results = it }
        "convert" -> ConvertSheet(d, repo, nav, Passwords.map[id], onDismiss = { sheet = null }) { sheet = null; results = it }
    }
    results?.let { ResultSheet(it) { results = null } }
    text?.let { TextSheet(d.title, it, nav) { text = null } }
    busy?.let { BusyDialog(it) }
}

@Composable
internal fun PdfPage(r: PdfRender, index: Int, width: Int, mutex: Mutex, version: String) {
    val key = "$version|$index|$width"
    var bmp by remember(key) { mutableStateOf(pageCache.get(key)) }
    val ratio = remember(r, index) { runCatching { r.size(index).let { it.first.toFloat() / it.second } }.getOrDefault(0.707f) }
    LaunchedEffect(key) {
        if (bmp == null) bmp = withContext(Dispatchers.IO) {
            mutex.withLock { runCatching { r.render(index, (width * 1.3f).toInt().coerceAtMost(2000)) }.getOrNull() }
        }?.also { pageCache.put(key, it) }
    }
    Box(Modifier.fillMaxWidth().aspectRatio(ratio).shadow(2.dp, RoundedCornerShape(4.dp)).background(Color.White)) {
        bmp?.let { Image(it.asImageBitmap(), null, Modifier.fillMaxSize()) } ?: CircularProgressIndicator(Modifier.align(Alignment.Center).size(24.dp), strokeWidth = 2.dp)
    }
}
