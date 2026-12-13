@file:OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class, androidx.compose.material3.ExperimentalMaterial3Api::class)
package com.mishha.scan.ui

import androidx.compose.runtime.saveable.rememberSaveable

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.*
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.mishha.scan.core.*
import com.mishha.scan.data.*
import com.mishha.scan.image.Imaging
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun formatDate(t: Long): String {
    val loc = if (Lang.arabic) Locale("ar") else Locale.ENGLISH
    return SimpleDateFormat("d MMM yyyy", loc).format(Date(t))
}

fun formatSize(b: Long): String = when {
    b >= 1_048_576 -> String.format(Locale.US, "%.1f MB", b / 1_048_576.0)
    b >= 1024 -> "${b / 1024} KB"
    else -> "$b B"
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun HomeScreen(nav: NavHostController, repo: Repo) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val docs by repo.dao.all().collectAsState(initial = null)
    val folders by repo.dao.folders().collectAsState(initial = emptyList())
    LaunchedEffect(Unit) { repo.archiveFolder() }
    val tags by repo.dao.tags().collectAsState(initial = emptyList())

    var query by rememberSaveable { mutableStateOf("") }
    var hits by remember { mutableStateOf<Set<Long>?>(null) }
    var filter by rememberSaveable { mutableStateOf("all") } // all | fav | f<id> | t<id>
    var busy by remember { mutableStateOf<String?>(null) }
    var menuFor by remember { mutableStateOf<DocWithTags?>(null) }
    var dialog by remember { mutableStateOf<String?>(null) }
    var folderMenu by remember { mutableStateOf<Folder?>(null) }

    LaunchedEffect(query) {
        hits = if (query.isBlank()) null else repo.search(query)
    }

    val pickPdf = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        scope.launch {
            busy = tr("جارٍ استيراد الملف…", "Importing…")
            val id = runCatching { repo.importPdf(uri) }.getOrNull()
            busy = null
            if (id != null) nav.navigate("reader/$id") else Snack.show(tr("تعذّر استيراد الملف", "Could not import the file"))
        }
    }
    val pickImages = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { uris: List<Uri> ->
        if (uris.isEmpty()) return@rememberLauncherForActivityResult
        scope.launch {
            busy = tr("جارٍ تجهيز الصور…", "Preparing images…")
            val pages = withContext(Dispatchers.IO) {
                uris.mapNotNull { u -> runCatching { Imaging.importUri(context, u, Storage.tmpDir) }.getOrNull() }
                    .map { f -> DraftPage(f, runCatching { Imaging.detect(f) }.getOrNull()) }
            }
            busy = null
            ScanSession.reset(); ScanSession.pages.addAll(pages)
            if (pages.isNotEmpty()) nav.navigate("review")
        }
    }

    val list = (docs ?: emptyList()).filter { d ->
        (hits == null || d.doc.id in hits!! || d.doc.title.contains(query, true)) &&
            when {
                filter == "fav" -> d.doc.favorite
                filter.startsWith("f") -> d.doc.folderId == filter.drop(1).toLongOrNull()
                filter.startsWith("t") -> d.tags.any { it.id == filter.drop(1).toLongOrNull() }
                else -> true
            }
    }

    LazyVerticalGrid(
        columns = if (Prefs.gridView) GridCells.Adaptive(150.dp) else GridCells.Fixed(1),
        contentPadding = PaddingValues(bottom = 96.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.fillMaxSize().statusBarsPadding()
    ) {
        item(span = { GridItemSpan(maxLineSpan) }) {
            Column {
                Header(nav)
                SearchBox(query) { query = it }
                Spacer(Modifier.height(12.dp))
                QuickActions(
                    onScan = { ScanSession.reset(); nav.navigate("camera/doc") },
                    onId = { ScanSession.reset(); ScanSession.mode = "id"; nav.navigate("camera/id") },
                    onQr = { nav.navigate("camera/qr") },
                    onPdf = { pickPdf.launch(arrayOf("application/pdf")) },
                    onImages = { pickImages.launch("image/*") }
                )
                if (!License.isPro) QuotaLine(nav)
                OcrQueue.current?.let { OcrBanner() }
                Spacer(Modifier.height(4.dp))
                FilterRow(folders, tags, filter, onPick = { filter = it }, onNewFolder = { dialog = "newFolder" }, onFolderLong = { folderMenu = it })
            }
        }
        if (docs == null) {
            // loading
        } else if (list.isEmpty()) {
            item(span = { GridItemSpan(maxLineSpan) }) {
                if (query.isNotBlank()) EmptyState(Icons.Outlined.SearchOff, tr("لا نتائج", "No results"), tr("جرّب كلمة أخرى، البحث يشمل نصوص كل المستندات.", "Try another word; search covers the text of every document."))
                else EmptyState(Icons.Outlined.DocumentScanner, tr("ابدأ أول مسح", "Start your first scan"),
                    tr("صوّر مستنداً وسيظهر هنا، مقصوصاً ومحسّناً وجاهزاً للبحث.", "Scan a document and it appears here, cropped, enhanced and searchable."),
                    action = { PrimaryButton(tr("مسح مستند", "Scan a document"), icon = Icons.Default.DocumentScanner) { ScanSession.reset(); nav.navigate("camera/doc") } })
            }
        } else {
            items(list, key = { it.doc.id }, span = { GridItemSpan(1) }) { d ->
                val open = { nav.navigate(if (d.doc.kind == "pdf") "reader/${d.doc.id}" else "doc/${d.doc.id}") }
                Box(Modifier.padding(horizontal = if (Prefs.gridView) 0.dp else 16.dp).then(if (Prefs.gridView) Modifier.padding(horizontal = 6.dp) else Modifier)) {
                    if (Prefs.gridView) DocGridItem(d, onClick = open, onMenu = { menuFor = d })
                    else DocRow(d, onClick = open, onMenu = { menuFor = d })
                }
            }
        }
    }

    menuFor?.let { d ->
        DocMenu(d, folders, repo, nav, onDismiss = { menuFor = null })
    }
    if (dialog == "newFolder") InputDialog(tr("مجلد جديد", "New folder"), label = tr("اسم المجلد", "Folder name"), onDismiss = { dialog = null }) { name ->
        dialog = null; scope.launch { repo.dao.insertFolder(Folder(name = name)) }
    }
    folderMenu?.let { f ->
        var rename by remember { mutableStateOf(false) }
        if (rename) InputDialog(tr("إعادة تسمية المجلد", "Rename folder"), f.name, onDismiss = { folderMenu = null }) { n ->
            scope.launch { repo.dao.updateFolder(f.copy(name = n)) }; folderMenu = null
        } else AlertDialog(
            onDismissRequest = { folderMenu = null },
            title = { Text(f.name) },
            text = { Text(tr("المستندات داخل المجلد لا تُحذف، تنتقل إلى «الكل».", "Documents inside are kept and move to “All”.")) },
            confirmButton = { TextButton({ rename = true }) { Text(tr("إعادة تسمية", "Rename")) } },
            dismissButton = {
                TextButton({ scope.launch { repo.dao.unfolder(f.id); repo.dao.deleteFolder(f) }; if (filter == "f${f.id}") filter = "all"; folderMenu = null }) {
                    Text(tr("حذف المجلد", "Delete folder"), color = MaterialTheme.colorScheme.error)
                }
            }
        )
    }
    busy?.let { BusyDialog(it) }
}

@Composable
private fun Header(nav: NavHostController) {
    Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 12.dp, top = 12.dp, bottom = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        LogoTile(44)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(tr("مسحة", "Mishha Scan"), style = MaterialTheme.typography.headlineSmall)
            Text(tr("امسح، اقرأ، حوّل", "Scan, read, convert"), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (!License.isPro) {
            AssistChip(onClick = { nav.navigate("pro") }, label = { Text("Pro", fontWeight = FontWeight.Bold) },
                leadingIcon = { Icon(Icons.Default.WorkspacePremium, null, tint = Brand.Gold, modifier = Modifier.size(18.dp)) },
                shape = RoundedCornerShape(14.dp))
        }
        IconButton({ Prefs.setGridView(!Prefs.gridView) }) {
            Icon(if (Prefs.gridView) Icons.Outlined.ViewList else Icons.Outlined.GridView, tr("طريقة العرض", "View"))
        }
    }
}

@Composable
private fun SearchBox(q: String, onChange: (String) -> Unit) {
    OutlinedTextField(
        q, onChange,
        placeholder = { Text(tr("ابحث في العناوين ونصوص المستندات", "Search titles and document text")) },
        leadingIcon = { Icon(Icons.Default.Search, null) },
        trailingIcon = { if (q.isNotEmpty()) IconButton({ onChange("") }) { Icon(Icons.Default.Close, null) } },
        singleLine = true, shape = RoundedCornerShape(18.dp),
        colors = OutlinedTextFieldDefaults.colors(unfocusedContainerColor = MaterialTheme.colorScheme.surface, focusedContainerColor = MaterialTheme.colorScheme.surface,
            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp)
    )
}

@Composable
private fun QuickActions(onScan: () -> Unit, onId: () -> Unit, onQr: () -> Unit, onPdf: () -> Unit, onImages: () -> Unit) {
    val items = listOf(
        Triple(Icons.Outlined.DocumentScanner, tr("مسح مستند", "Scan"), onScan),
        Triple(Icons.Outlined.Badge, tr("هوية وبطاقة", "ID card"), onId),
        Triple(Icons.Outlined.QrCodeScanner, tr("QR وباركود", "QR & barcode"), onQr),
        Triple(Icons.Outlined.PictureAsPdf, tr("فتح PDF", "Open PDF"), onPdf),
        Triple(Icons.Outlined.Collections, tr("من المعرض", "From gallery"), onImages)
    )
    LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        items(items) { (icon, label, action) -> ToolTile(icon, label, Modifier.width(96.dp), onClick = action) }
    }
}

@Composable
private fun QuotaLine(nav: NavHostController) {
    val left = Quota.remaining(Quota.Kind.SCAN)
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp).clip(RoundedCornerShape(14.dp))
        .background(MaterialTheme.colorScheme.surfaceVariant).padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Outlined.Info, null, Modifier.size(18.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.width(8.dp))
        Text(tr("متبقي اليوم ${num(left)} من ${num(Quota.FREE_SCANS)} مسحات", "$left of ${Quota.FREE_SCANS} scans left today"),
            style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
        Text(tr("بلا حدود مع Pro", "Unlimited with Pro"), style = MaterialTheme.typography.labelMedium, color = Brand.Gold,
            modifier = Modifier.clip(RoundedCornerShape(8.dp)).combinedClickable(onClick = { nav.navigate("pro") }).padding(4.dp))
    }
}

@Composable
private fun OcrBanner() {
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp).clip(RoundedCornerShape(14.dp))
        .background(MaterialTheme.colorScheme.secondaryContainer).padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        CircularProgressIndicator(Modifier.size(16.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.secondary)
        Spacer(Modifier.width(10.dp))
        Text(tr("جارٍ قراءة النص للبحث… ${num((OcrQueue.progress * 100).toInt())}٪", "Reading text for search… ${(OcrQueue.progress * 100).toInt()}%"),
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSecondaryContainer)
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun FilterRow(folders: List<Folder>, tags: List<Tag>, sel: String, onPick: (String) -> Unit, onNewFolder: () -> Unit, onFolderLong: (Folder) -> Unit) {
    LazyRow(contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        item { FilterChip(sel == "all", { onPick("all") }, { Text(tr("الكل", "All")) }) }
        item { FilterChip(sel == "fav", { onPick("fav") }, { Text(tr("المفضلة", "Favourites")) }, leadingIcon = { Icon(Icons.Outlined.StarOutline, null, Modifier.size(16.dp)) }) }
        // the archive of stamped letters comes first and cannot be renamed or deleted
        items(folders.sortedBy { if (it.name == com.mishha.scan.data.ARCHIVE_FOLDER) 0 else 1 }, key = { "f" + it.id }) { f ->
            val archive = f.name == com.mishha.scan.data.ARCHIVE_FOLDER
            Box(Modifier.combinedClickable(onClick = { onPick("f${f.id}") }, onLongClick = { if (!archive) onFolderLong(f) })) {
                FilterChip(sel == "f${f.id}", { onPick("f${f.id}") }, { Text(if (archive) tr("الكتب المؤرشفة", "Archived letters") else f.name) },
                    leadingIcon = { Icon(if (archive) Icons.Outlined.Inventory2 else Icons.Outlined.Folder, null, Modifier.size(16.dp)) })
            }
        }
        items(tags, key = { "t" + it.id }) { t -> FilterChip(sel == "t${t.id}", { onPick("t${t.id}") }, { Text("#" + t.name) }) }
        item { AssistChip({ onNewFolder() }, { Text(tr("مجلد", "Folder")) }, leadingIcon = { Icon(Icons.Default.CreateNewFolder, null, Modifier.size(16.dp)) }) }
    }
}

@Composable
private fun DocRow(d: DocWithTags, onClick: () -> Unit, onMenu: () -> Unit) {
    Card(Modifier.fillMaxWidth(), onClick = onClick) {
        Row(Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
            FileImage(d.doc.thumbPath?.let { File(it) }, Modifier.size(width = 60.dp, height = 78.dp).clip(RoundedCornerShape(10.dp))
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(10.dp)), 240)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (d.doc.kind == "pdf") Icon(Icons.Outlined.PictureAsPdf, null, Modifier.size(16.dp), tint = Brand.Danger)
                    if (d.doc.kind == "pdf") Spacer(Modifier.width(4.dp))
                    Text(d.doc.title, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, false))
                    if (d.doc.favorite) { Spacer(Modifier.width(4.dp)); Icon(Icons.Filled.Star, null, Modifier.size(16.dp), tint = Brand.Gold) }
                }
                Spacer(Modifier.height(2.dp))
                Text("${formatDate(d.doc.updatedAt)} · ${num(d.doc.pageCount)} ${tr("صفحة", if (d.doc.pageCount == 1) "page" else "pages")} · ${formatSize(d.doc.sizeBytes)}",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                if (d.tags.isNotEmpty()) {
                    Spacer(Modifier.height(4.dp))
                    Text(d.tags.joinToString("  ") { "#" + it.name }, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.secondary, maxLines = 1)
                }
                if (d.doc.id == OcrQueue.current) {
                    Spacer(Modifier.height(4.dp))
                    LinearProgressIndicator(progress = { OcrQueue.progress }, Modifier.fillMaxWidth().height(3.dp).clip(CircleShape), color = MaterialTheme.colorScheme.secondary)
                }
            }
            IconButton(onMenu) { Icon(Icons.Default.MoreVert, tr("خيارات", "Options")) }
        }
    }
}

@Composable
private fun DocGridItem(d: DocWithTags, onClick: () -> Unit, onMenu: () -> Unit) {
    Card(Modifier.fillMaxWidth(), onClick = onClick) {
        Box {
            FileImage(d.doc.thumbPath?.let { File(it) }, Modifier.fillMaxWidth().aspectRatio(0.78f), 360)
            if (d.doc.favorite) Icon(Icons.Filled.Star, null, Modifier.align(Alignment.TopStart).padding(8.dp).size(18.dp), tint = Brand.Gold)
        }
        Row(Modifier.padding(start = 10.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(d.doc.title, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text("${num(d.doc.pageCount)} ${tr("صفحة", "p.")} · ${formatDate(d.doc.updatedAt)}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
            }
            IconButton(onMenu, Modifier.size(36.dp)) { Icon(Icons.Default.MoreVert, null, Modifier.size(20.dp)) }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DocMenu(d: DocWithTags, folders: List<Folder>, repo: Repo, nav: NavHostController, onDismiss: () -> Unit) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var mode by remember { mutableStateOf("menu") }
    when (mode) {
        "rename" -> InputDialog(tr("إعادة تسمية", "Rename"), d.doc.title, onDismiss = onDismiss) { scope.launch { repo.rename(d.doc, it) }; onDismiss() }
        "tag" -> InputDialog(tr("إضافة وسم", "Add tag"), label = tr("مثلاً: عمل", "e.g. work"), onDismiss = onDismiss) { scope.launch { repo.addTag(d.doc.id, it) }; onDismiss() }
        "delete" -> ConfirmDialog(tr("حذف المستند؟", "Delete document?"), "«${d.doc.title}» " + tr("سيُحذف نهائياً من الجهاز.", "will be removed from this device."),
            tr("حذف", "Delete"), danger = true, onDismiss = onDismiss) { scope.launch { repo.delete(d.doc); Snack.show(tr("تم الحذف", "Deleted")) }; onDismiss() }
        "move" -> AlertDialog(onDismissRequest = onDismiss, title = { Text(tr("نقل إلى مجلد", "Move to folder")) }, text = {
            Column {
                ListItem(headlineContent = { Text(tr("بدون مجلد", "No folder")) }, leadingContent = { Icon(Icons.Outlined.FolderOff, null) },
                    modifier = Modifier.combinedClickable(onClick = { scope.launch { repo.move(d.doc, null) }; onDismiss() }))
                folders.forEach { f ->
                    ListItem(headlineContent = { Text(f.name) }, leadingContent = { Icon(Icons.Outlined.Folder, null) },
                        modifier = Modifier.combinedClickable(onClick = { scope.launch { repo.move(d.doc, f.id) }; onDismiss() }))
                }
                if (folders.isEmpty()) Text(tr("أنشئ مجلداً من شريط المجلدات أولاً.", "Create a folder from the folder bar first."), style = MaterialTheme.typography.bodySmall)
            }
        }, confirmButton = { TextButton(onDismiss) { Text(tr("إغلاق", "Close")) } })
        else -> ModalBottomSheet(onDismissRequest = onDismiss) {
            Text(d.doc.title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(horizontal = 24.dp, vertical = 8.dp), maxLines = 2)
            @Composable fun row(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String, action: () -> Unit) =
                ListItem(headlineContent = { Text(text) }, leadingContent = { Icon(icon, null) }, modifier = Modifier.combinedClickable(onClick = action),
                    colors = ListItemDefaults.colors(containerColor = androidx.compose.ui.graphics.Color.Transparent))
            row(Icons.Outlined.Share, tr("مشاركة PDF", "Share PDF")) {
                scope.launch {
                    val f = runCatching { repo.exportPdf(d.doc) }.getOrNull()
                    if (f != null) Outputs.share(context, listOf(f)) else Snack.show(tr("تعذّر التصدير", "Export failed"))
                }; onDismiss()
            }
            row(Icons.Outlined.Edit, tr("إعادة تسمية", "Rename")) { mode = "rename" }
            row(if (d.doc.favorite) Icons.Filled.Star else Icons.Outlined.StarOutline, if (d.doc.favorite) tr("إزالة من المفضلة", "Remove from favourites") else tr("إلى المفضلة", "Add to favourites")) {
                scope.launch { repo.toggleFavorite(d.doc) }; onDismiss()
            }
            row(Icons.Outlined.DriveFileMove, tr("نقل إلى مجلد", "Move to folder")) { mode = "move" }
            row(Icons.Outlined.Sell, tr("إضافة وسم", "Add tag")) { mode = "tag" }
            d.tags.forEach { t -> row(Icons.Outlined.Close, tr("إزالة الوسم #", "Remove tag #") + t.name) { scope.launch { repo.removeTag(d.doc.id, t) }; onDismiss() } }
            row(Icons.Outlined.Delete, tr("حذف", "Delete")) { mode = "delete" }
            Spacer(Modifier.height(24.dp))
        }
    }
}
