package com.mishha.scan.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.RotateRight
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.navigation.NavHostController
import com.mishha.scan.core.*
import com.mishha.scan.data.OcrQueue
import com.mishha.scan.data.Page
import com.mishha.scan.data.Repo
import kotlinx.coroutines.launch
import java.io.File

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DocumentScreen(nav: NavHostController, repo: Repo, id: Long) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val doc by repo.dao.observe(id).collectAsState(initial = null)
    val pages by repo.dao.pagesFlow(id).collectAsState(initial = emptyList())
    var sheet by remember { mutableStateOf<String?>(null) }
    var pageMenu by remember { mutableStateOf<Page?>(null) }
    var viewPage by remember { mutableStateOf<Int?>(null) }
    var results by remember { mutableStateOf<List<File>?>(null) }
    var text by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf<String?>(null) }
    var rename by remember { mutableStateOf(false) }

    val d = doc ?: return
    if (d.kind == "pdf") { LaunchedEffect(Unit) { nav.navigate("reader/$id") { popUpTo("doc/$id") { inclusive = true } } }; return }

    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        AppBar(d.title, onBack = { nav.popBackStack() }, subtitle = "${num(pages.size)} ${tr("صفحة", "pages")} · ${formatDate(d.updatedAt)}") {
            IconButton({ rename = true }) { Icon(Icons.Outlined.Edit, tr("إعادة تسمية", "Rename")) }
            IconButton({ sheet = "export" }) { Icon(Icons.Outlined.Share, tr("تصدير", "Export")) }
        }
        when {
            d.id == OcrQueue.current -> StatusLine(tr("جارٍ قراءة النص…", "Reading text…"), OcrQueue.progress)
            d.ocrState == 2 -> StatusLine(tr("تعذّرت قراءة النص. حاول من «النص».", "Text reading failed. Try again from “Text”."), null)
        }
        LazyVerticalGrid(GridCells.Adaptive(150.dp), Modifier.weight(1f), contentPadding = PaddingValues(16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            itemsIndexed(pages, key = { _, p -> p.id }) { i, p ->
                Card(onClick = { viewPage = i }) {
                    Box {
                        FileImage(File(p.imagePath), Modifier.fillMaxWidth().aspectRatio(0.72f), 500, contentScale = ContentScale.Crop)
                        Text(num(i + 1), Modifier.align(Alignment.BottomStart).padding(8.dp).clip(CircleShape).background(Brand.Navy.copy(alpha = 0.85f)).padding(horizontal = 8.dp, vertical = 2.dp),
                            color = Color.White, style = MaterialTheme.typography.labelMedium)
                        FilledTonalIconButton({ pageMenu = p }, Modifier.align(Alignment.TopEnd).padding(6.dp).size(32.dp)) { Icon(Icons.Default.MoreVert, null, Modifier.size(18.dp)) }
                    }
                }
            }
        }
        // actions
        Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).navigationBarsPadding().padding(horizontal = 6.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceEvenly) {
            BarAction(Icons.Outlined.AddAPhoto, tr("إضافة", "Add")) { ScanSession.reset(); ScanSession.targetDocId = id; nav.navigate("camera/doc") }
            BarAction(Icons.Outlined.TextSnippet, tr("النص", "Text")) {
                scope.launch {
                    if (d.ocrState != 1 || pages.any { it.text.isBlank() }) {
                        busy = tr("جارٍ قراءة النص…", "Reading text…")
                        runCatching { OcrQueue.process(context, repo, d); repo.dao.get(id)?.let { repo.dao.update(it.copy(ocrState = 1)) } }
                            .onFailure { Snack.show(tr("تعذّرت قراءة النص", "Text reading failed")) }
                        busy = null
                    }
                    text = repo.documentText(repo.dao.get(id) ?: d)
                }
            }
            BarAction(Icons.Outlined.SwapHoriz, tr("تحويل", "Convert")) { sheet = "convert" }
            BarAction(Icons.Outlined.Draw, tr("توقيع وختم", "Sign")) { nav.navigate("edit/$id") }
            BarAction(Icons.Outlined.PictureAsPdf, "PDF") { sheet = "export" }
        }
    }

    when (sheet) {
        "export" -> ExportSheet(d, repo, nav, { sheet = null }) { sheet = null; results = it }
        "convert" -> ConvertSheet(d, repo, nav, onDismiss = { sheet = null }) { sheet = null; results = it }
    }
    results?.let { ResultSheet(it) { results = null } }
    text?.let { TextSheet(d.title, it, nav) { text = null } }
    busy?.let { BusyDialog(it) }
    if (rename) InputDialog(tr("إعادة تسمية", "Rename"), d.title, onDismiss = { rename = false }) { scope.launch { repo.rename(d, it) }; rename = false }

    pageMenu?.let { p ->
        ModalBottomSheet(onDismissRequest = { pageMenu = null }) {
            val idx = pages.indexOfFirst { it.id == p.id }
            Text(tr("الصفحة ", "Page ") + num(idx + 1), style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(horizontal = 24.dp))
            @Composable fun row(icon: ImageVector, t: String, a: () -> Unit) = ListItem(headlineContent = { Text(t) }, leadingContent = { Icon(icon, null) },
                modifier = Modifier.clickable { pageMenu = null; a() }, colors = ListItemDefaults.colors(containerColor = Color.Transparent))
            row(Icons.Outlined.Crop, tr("قص وفلتر", "Crop & filter")) { nav.navigate("pagecrop/${p.id}") }
            row(Icons.AutoMirrored.Filled.RotateRight, tr("تدوير", "Rotate")) { scope.launch { busy = tr("جارٍ التدوير…", "Rotating…"); repo.rotatePage(p); invalidateImage(File(p.imagePath)); busy = null } }
            if (idx > 0) row(Icons.Outlined.ArrowUpward, tr("تقديم", "Move earlier")) { scope.launch { repo.reorderPages(pages.toMutableList().apply { add(idx - 1, removeAt(idx)) }) } }
            if (idx < pages.lastIndex) row(Icons.Outlined.ArrowDownward, tr("تأخير", "Move later")) { scope.launch { repo.reorderPages(pages.toMutableList().apply { add(idx + 1, removeAt(idx)) }) } }
            row(Icons.Outlined.TextSnippet, tr("نص الصفحة", "Page text")) { text = p.text }
            row(Icons.Outlined.Delete, tr("حذف الصفحة", "Delete page")) {
                scope.launch {
                    if (pages.size == 1) { repo.delete(d); nav.popBackStack() } else repo.deletePage(p)
                    Snack.show(tr("تم الحذف", "Deleted"))
                }
            }
            Spacer(Modifier.height(24.dp))
        }
    }
    viewPage?.let { start -> PageViewer(pages.map { File(it.imagePath) }, start) { viewPage = null } }
}

@Composable
fun StatusLine(msg: String, progress: Float?) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp).clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.secondaryContainer).padding(12.dp)) {
        Text(msg, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSecondaryContainer)
        if (progress != null) { Spacer(Modifier.height(6.dp)); LinearProgressIndicator(progress = { progress }, Modifier.fillMaxWidth().clip(CircleShape), color = MaterialTheme.colorScheme.secondary) }
    }
}

@Composable
fun BarAction(icon: ImageVector, label: String, onClick: () -> Unit) {
    Column(Modifier.clip(RoundedCornerShape(14.dp)).clickable(onClick = onClick).padding(horizontal = 8.dp, vertical = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, label, tint = MaterialTheme.colorScheme.primary)
        Spacer(Modifier.height(2.dp))
        Text(label, style = MaterialTheme.typography.labelSmall)
    }
}

/** Full-screen page viewer with pinch zoom and swipe between pages. */
@Composable
fun PageViewer(files: List<File>, start: Int, onClose: () -> Unit) {
    Dialog(onClose, DialogProperties(usePlatformDefaultWidth = false)) {
        val pager = androidx.compose.foundation.pager.rememberPagerState(start) { files.size }
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            androidx.compose.foundation.pager.HorizontalPager(pager, Modifier.fillMaxSize()) { i ->
                var scale by remember { mutableFloatStateOf(1f) }
                var offset by remember { mutableStateOf(androidx.compose.ui.geometry.Offset.Zero) }
                FileImage(files[i], Modifier.fillMaxSize().pointerInput(Unit) {
                    detectTransformGestures { _, pan, zoom, _ ->
                        scale = (scale * zoom).coerceIn(1f, 5f)
                        offset = if (scale == 1f) androidx.compose.ui.geometry.Offset.Zero else offset + pan
                    }
                }.graphicsLayer(scaleX = scale, scaleY = scale, translationX = offset.x, translationY = offset.y), 2200, ContentScale.Fit)
            }
            Row(Modifier.statusBarsPadding().padding(8.dp).fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClose) { Icon(Icons.Default.Close, null, tint = Color.White) }
                Text("${num(pager.currentPage + 1)} / ${num(files.size)}", color = Color.White)
            }
        }
    }
}
