package com.dudu.browser

import android.content.Intent
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

// ------------------------------------------------------------------ home

@OptIn(ExperimentalLayoutApi::class, ExperimentalFoundationApi::class)
@Composable
fun HomePage(tab: Tab) {
    AppBackground {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 90.dp)) {
            Column(Modifier.fillMaxWidth().padding(top = 42.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Logo(66.dp)
                Spacer(Modifier.height(10.dp))
                Wordmark(34)
                if (tab.private) Row(Modifier.padding(top = 8.dp).clip(RoundedCornerShape(12.dp)).background(d.accSoft).padding(horizontal = 12.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                    Ico(R.drawable.ic_eye_off, 15.dp, d.acc); Spacer(Modifier.width(6.dp))
                    Text(tr("تبويب خفي · لا يُحفظ السجل"), style = ts(12, FontWeight.Medium, d.acc))
                }
            }
            // search box
            Row(
                Modifier.padding(horizontal = 20.dp, vertical = 24.dp).fillMaxWidth().height(56.dp).clip(RoundedCornerShape(28.dp)).background(d.s1)
                    .border(1.dp, d.bd, RoundedCornerShape(28.dp)).clickable { B.editing = true; B.revealed = true }.padding(horizontal = 18.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Ico(R.drawable.ic_search, 20.dp, d.mu)
                Spacer(Modifier.width(10.dp))
                Text(tr("ابحث أو اكتب رابطًا"), style = ts(15, c = d.mu), modifier = Modifier.weight(1f))
                Text(ENGINES[S.engine.coerceIn(0, ENGINES.lastIndex)].name, style = ts(12, FontWeight.Medium, d.acc),
                    modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(d.accSoft).clickable { Nav.go("settings/engine") }.padding(horizontal = 9.dp, vertical = 4.dp))
            }

            // shield stats
            Row(
                Modifier.padding(horizontal = 20.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp))
                    .background(Brush.linearGradient(listOf(d.acc.copy(alpha = .9f), d.acc2.copy(alpha = .9f)))).clickable { Nav.go("settings/level") }.padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(46.dp).clip(RoundedCornerShape(15.dp)).background(Color(0x33FFFFFF)), contentAlignment = Alignment.Center) {
                    Ico(levelIcons[S.adLevel], 24.dp, Color.White)
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(tr("الحماية: {0}", levelNames[S.adLevel]), style = ts(15, FontWeight.Bold, Color.White))
                    Text(tr("{0} إعلان · {1} منبثقة · {2} توجيه", S.statAds, S.statPopups, S.statRedirects), style = ts(12, c = Color(0xDDFFFFFF)))
                }
                Ico(R.drawable.ic_chevron_left, 20.dp, Color.White)
            }

            // quick access
            SectionTitle(tr("الوصول السريع"), tr("الكل")) { Nav.go("bookmarks") }
            FlowRow(Modifier.fillMaxWidth().padding(horizontal = 12.dp), maxItemsInEachRow = 4) {
                Library.bookmarks.take(8).forEach { e ->
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).combinedClickable(onClick = { Tabs.load(tab, e.url) }, onLongClick = { Library.removeBookmark(e) }).padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Letter(Url.display(e.url).removePrefix("m.").ifEmpty { e.title }, 50.dp, d.s1, d.acc)
                        Text(e.title.ifBlank { Url.display(e.url) }, style = ts(11, c = d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp, start = 4.dp, end = 4.dp))
                    }
                }
                Column(
                    Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).clickable { B.editing = true; B.revealed = true }.padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.size(50.dp).clip(CircleShape).border(1.5.dp, d.bd, CircleShape), contentAlignment = Alignment.Center) { Ico(R.drawable.ic_plus, 20.dp, d.mu) }
                    Text(tr("إضافة"), style = ts(11, c = d.mu), modifier = Modifier.padding(top = 6.dp))
                }
                repeat((4 - (Library.bookmarks.take(8).size + 1) % 4) % 4) { Spacer(Modifier.weight(1f)) }
            }

            // downloads
            val recent = Downloads.items.take(3)
            if (recent.isNotEmpty()) {
                SectionTitle(tr("آخر التحميلات"), tr("الكل")) { Nav.go("downloads") }
                Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    recent.forEach { DownloadRow(it, compact = true) }
                }
            }
        }
    }
}

// ------------------------------------------------------------------ tabs

@Composable
fun TabsScreen() {
    var privateMode by remember { mutableStateOf(Tabs.current?.private == true) }
    val list = Tabs.list.filter { it.private == privateMode }
    Column(Modifier.fillMaxSize().navigationBarsPadding()) {
        TopBar(tr("التبويبات"), { Nav.back() }) {
            if (list.isNotEmpty()) Text(tr("إغلاق الكل"), style = ts(13, FontWeight.SemiBold, d.red), modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable { Tabs.closeAll(privateMode); Nav.back() }.padding(8.dp))
        }
        Row(Modifier.padding(horizontal = 16.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Chip(tr("عادية {0}", Tabs.list.count { !it.private }), !privateMode, { privateMode = false }, R.drawable.ic_layers)
            Chip(tr("خفية {0}", Tabs.list.count { it.private }), privateMode, { privateMode = true }, R.drawable.ic_eye_off)
        }
        LazyVerticalGrid(GridCells.Adaptive(160.dp), Modifier.weight(1f), contentPadding = PaddingValues(14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(list, key = { it.id }) { t ->
                val sel = t === Tabs.current
                Column(
                    Modifier.clip(RoundedCornerShape(20.dp)).background(d.s1).border(if (sel) 2.dp else 1.dp, if (sel) d.acc else d.bd, RoundedCornerShape(20.dp))
                        .clickable { Tabs.select(t); Nav.back() }
                ) {
                    Row(Modifier.padding(start = 12.dp, end = 4.dp, top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Letter(Url.display(t.url).ifEmpty { "d" }, 22.dp)
                        Spacer(Modifier.width(7.dp))
                        Text(t.title.ifBlank { if (t.isHome) tr("الصفحة الرئيسية") else Url.display(t.url) }, style = ts(12, FontWeight.SemiBold, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        Box(Modifier.size(32.dp).clip(CircleShape).clickable { Tabs.close(t) }, contentAlignment = Alignment.Center) { Ico(R.drawable.ic_x, 16.dp, d.mu) }
                    }
                    Box(Modifier.fillMaxWidth().aspectRatio(1.05f).padding(8.dp).clip(RoundedCornerShape(14.dp))) {
                        Thumb(t.url.ifEmpty { "home" }, if (t.isHome) R.drawable.ic_house else if (t.media.isNotEmpty()) R.drawable.ic_play else R.drawable.ic_globe, Modifier.fillMaxSize(),
                            t.media.count { it.playable }.takeIf { it > 0 }?.let { tr("{0} فيديو", it) })
                    }
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            PrimaryButton(if (privateMode) tr("تبويب خفي جديد") else tr("تبويب جديد"), Modifier.weight(1f), R.drawable.ic_plus) {
                Tabs.create(private = privateMode); Nav.back(); B.editing = true
            }
        }
    }
}

// ------------------------------------------------------------------ downloads

@Composable
fun DownloadsScreen() {
    var filter by remember { mutableIntStateOf(0) }
    var confirmDelete by remember { mutableStateOf<DItem?>(null) }
    LaunchedEffect(Unit) { MainActivity.current?.askNotifications() }
    val items = Downloads.items.filter {
        when (filter) {
            1 -> it.status != DStatus.DONE
            2 -> it.status == DStatus.DONE && it.isVideo
            3 -> it.status == DStatus.DONE && !it.isVideo
            else -> true
        }
    }
    Column(Modifier.fillMaxSize().navigationBarsPadding()) {
        TopBar(tr("التحميلات"), { Nav.back() }) {
            RoundBtn(R.drawable.ic_settings, { Nav.go("settings/downloads") })
        }
        LinkBox()
        // speed card
        val running = Downloads.items.filter { it.status == DStatus.RUNNING }
        if (running.isNotEmpty()) Row(
            Modifier.padding(horizontal = 16.dp, vertical = 6.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp))
                .background(Brush.linearGradient(listOf(d.acc, d.acc2))).padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Ico(R.drawable.ic_zap, 26.dp, Color.White)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(tr("{0}/ث", formatBytes(Downloads.totalSpeed)), style = ts(22, FontWeight.Bold, Color.White))
                Text(tr("{0} قيد التحميل · ", running.size) + (if (S.accelerate) tr("المسرّع يعمل ⚡") else tr("{0} اتصالات لكل ملف", S.connections)), style = ts(12, c = Color(0xDDFFFFFF)))
            }
            Text(tr("إيقاف الكل"), style = ts(13, FontWeight.Bold, Color.White), modifier = Modifier.clip(RoundedCornerShape(12.dp)).background(Color(0x33FFFFFF)).clickable { Downloads.pauseAll() }.padding(horizontal = 12.dp, vertical = 8.dp))
        }
        Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(tr("الكل"), tr("جارية"), tr("فيديو"), tr("ملفات")).forEachIndexed { i, t -> Chip(t, filter == i, { filter = i }) }
        }
        if (items.isEmpty()) {
            Column(Modifier.fillMaxWidth().weight(1f).padding(30.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                IconBox(R.drawable.ic_folder_down, size = 70.dp)
                Text(tr("لا توجد تحميلات"), style = ts(17, FontWeight.Bold, d.tx), modifier = Modifier.padding(top = 14.dp))
                Text(tr("شغّل أي فيديو في المتصفح واضغط زر التحميل في الأسفل"), style = ts(13, c = d.mu), modifier = Modifier.padding(top = 4.dp), textAlign = TextAlign.Center)
            }
        } else LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 20.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
            items(items, key = { it.id }) { DownloadRow(it, onDelete = { confirmDelete = it }) }
            if (Downloads.items.any { it.status == DStatus.DONE }) item {
                Text(tr("مسح المكتملة من القائمة"), style = ts(13, FontWeight.Medium, d.mu), textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { Downloads.clearFinished() }.padding(12.dp))
            }
        }
    }
    confirmDelete?.let { it ->
        AlertDialog(
            onDismissRequest = { confirmDelete = null }, containerColor = d.s1,
            title = { Text(tr("حذف التحميل؟"), style = ts(17, FontWeight.Bold, d.tx)) },
            text = { Text(it.name, style = ts(14, c = d.mu), maxLines = 2) },
            confirmButton = { TextButton({ Downloads.remove(it, true); confirmDelete = null }) { Text(tr("حذف الملف"), style = ts(14, FontWeight.Bold, d.red)) } },
            dismissButton = { TextButton({ Downloads.remove(it, false); confirmDelete = null }) { Text(tr("من القائمة فقط"), style = ts(14, c = d.mu)) } },
        )
    }
}

@Composable
fun DownloadRow(it: DItem, compact: Boolean = false, onDelete: (() -> Unit)? = null) {
    val ctx = LocalContext.current
    val done = it.status == DStatus.DONE
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(d.s1).border(1.dp, d.bd, RoundedCornerShape(20.dp))
            .clickable {
                if (done) {
                    if (it.isVideo || it.isAudio) MainActivity.playFile(ctx, it)
                    else Downloads.outputUri(it)?.let { u ->
                        try { ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(u, it.mime.ifEmpty { "*/*" }).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }
                        catch (e: Exception) { Ui.toast(tr("لا يوجد تطبيق لفتح هذا الملف"), R.drawable.ic_file) }
                    }
                } else if (!compact) when (it.status) {
                    DStatus.RUNNING, DStatus.QUEUED, DStatus.WAITING -> Downloads.pause(it)
                    else -> Downloads.resume(it)
                } else Nav.go("downloads")
            }
            .padding(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Thumb(it.name, when { it.isVideo -> R.drawable.ic_play; it.isAudio -> R.drawable.ic_music; else -> R.drawable.ic_file }, Modifier.size(width = 62.dp, height = 46.dp),
                it.quality.ifEmpty { null })
            Spacer(Modifier.width(11.dp))
            Column(Modifier.weight(1f)) {
                Text(it.name, style = ts(13, FontWeight.SemiBold, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis)
                val sub = when (it.status) {
                    DStatus.DONE -> listOf(formatBytes(it.total.coerceAtLeast(it.done)), tr("مكتمل")).joinToString(" · ")
                    DStatus.RUNNING -> if (it.note.isNotEmpty()) it.note else buildString {
                        append(formatBytes(it.done)); if (it.total > 0) append(" / ${formatBytes(it.total)}")
                        append(tr(" · {0}/ث", formatBytes(it.speed)))
                        if (it.total > 0 && it.speed > 0) append(" · ${formatEta((it.total - it.done) / it.speed)}")
                    }
                    DStatus.PAUSED -> tr("متوقف · {0}", formatBytes(it.done)) + (if (it.total > 0) " / ${formatBytes(it.total)}" else "")
                    DStatus.QUEUED -> tr("في الانتظار")
                    DStatus.WAITING -> tr("بانتظار شبكة Wi-Fi")
                    DStatus.FAILED -> it.error.ifEmpty { tr("فشل التحميل") }
                }
                Text(sub, style = ts(11, c = if (it.status == DStatus.FAILED) d.red else d.mu), maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
            }
            if (!compact) {
                Spacer(Modifier.width(6.dp))
                when (it.status) {
                    DStatus.DONE -> RoundBtn(R.drawable.ic_share_2, {
                        Downloads.outputUri(it)?.let { u ->
                            try { ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType(it.mime.ifEmpty { "*/*" }).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), tr("مشاركة"))) } catch (e: Exception) { }
                        }
                    }, 38.dp)
                    DStatus.RUNNING, DStatus.QUEUED, DStatus.WAITING -> Row {
                        if (Downloads.canWatch(it)) {
                            RoundBtn(R.drawable.ic_play, { MainActivity.playLive(ctx, it) }, 38.dp, tint = d.mint)
                            Spacer(Modifier.width(6.dp))
                        }
                        RoundBtn(R.drawable.ic_pause, { Downloads.pause(it) }, 38.dp)
                    }
                    else -> RoundBtn(if (it.status == DStatus.FAILED) R.drawable.ic_refresh_cw else R.drawable.ic_play, { Downloads.resume(it) }, 38.dp, tint = d.acc)
                }
                if (onDelete != null) {
                    Spacer(Modifier.width(6.dp))
                    RoundBtn(R.drawable.ic_trash_2, onDelete, 38.dp, tint = d.mu)
                }
            }
        }
        if (!done) {
            Spacer(Modifier.height(10.dp))
            if (it.status == DStatus.RUNNING && it.total <= 0) ProgressLine(((System.currentTimeMillis() / 30) % 100) / 100f, height = 5.dp)
            else ProgressLine(it.progress, height = 5.dp)
            if (it.status == DStatus.RUNNING && it.connectionsUsed > 1 && !compact) Text(tr("{0}% · {1} اتصالات", (it.progress * 100).toInt(), it.connectionsUsed), style = ts(10, c = d.mu), modifier = Modifier.padding(top = 5.dp))
        }
    }
}

// ------------------------------------------------------------------ history & bookmarks

private fun dayLabel(t: Long): String {
    val c = Calendar.getInstance()
    val today = c.apply { set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0) }.timeInMillis
    return when {
        t >= today -> tr("اليوم")
        t >= today - 86_400_000 -> tr("أمس")
        else -> SimpleDateFormat("d MMMM", Locale(L.lang)).format(Date(t))
    }
}

@Composable
fun HistoryScreen() {
    var confirm by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().navigationBarsPadding()) {
        TopBar(tr("السجل"), { Nav.back() }) {
            if (Library.history.isNotEmpty()) RoundBtn(R.drawable.ic_trash_2, { confirm = true }, tint = d.red)
        }
        if (Library.history.isEmpty()) EmptyState(R.drawable.ic_history, tr("السجل فارغ"))
        else LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(bottom = 20.dp)) {
            Library.history.groupBy { dayLabel(it.time) }.forEach { (day, list) ->
                item(key = "h-${day}") { SectionTitle(day) }
                items(list, key = { "${it.url}-${it.time}" }) { e -> EntryRow(e, R.drawable.ic_x) { Library.removeHistory(e) } }
            }
        }
    }
    if (confirm) AlertDialog(
        onDismissRequest = { confirm = false }, containerColor = d.s1,
        title = { Text(tr("مسح السجل بالكامل؟"), style = ts(17, FontWeight.Bold, d.tx)) },
        confirmButton = { TextButton({ Library.clearHistory(); confirm = false }) { Text(tr("مسح"), style = ts(14, FontWeight.Bold, d.red)) } },
        dismissButton = { TextButton({ confirm = false }) { Text(tr("إلغاء"), style = ts(14, c = d.mu)) } },
    )
}

@Composable
fun BookmarksScreen() {
    Column(Modifier.fillMaxSize().navigationBarsPadding()) {
        TopBar(tr("المفضلة"), { Nav.back() })
        if (Library.bookmarks.isEmpty()) EmptyState(R.drawable.ic_star, tr("لا توجد مواقع مفضلة"))
        else LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(vertical = 8.dp)) {
            items(Library.bookmarks.toList(), key = { it.url }) { e -> EntryRow(e, R.drawable.ic_trash_2) { Library.removeBookmark(e) } }
        }
    }
}

@Composable
private fun EntryRow(e: Entry, actionIcon: Int, onAction: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable {
            val t = Tabs.current
            if (t != null && t.isHome) Tabs.load(t, e.url) else Tabs.create(e.url)
            Nav.reset()
        }.padding(horizontal = 18.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Letter(Url.display(e.url).ifEmpty { e.title }, 40.dp)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(e.title.ifBlank { Url.display(e.url) }, style = ts(14, FontWeight.Medium, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(Url.display(e.url), style = ts(12, c = d.mu), maxLines = 1)
        }
        Box(Modifier.size(36.dp).clip(CircleShape).clickable(onClick = onAction), contentAlignment = Alignment.Center) { Ico(actionIcon, 17.dp, d.mu) }
    }
}

@Composable
fun EmptyState(icon: Int, text: String) {
    Column(Modifier.fillMaxSize().padding(30.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        IconBox(icon, size = 70.dp)
        Text(text, style = ts(16, FontWeight.SemiBold, d.mu), modifier = Modifier.padding(top = 14.dp))
    }
}

/** Paste a link (an X post, a video page or a direct file) and pick the quality, without playing it. */
@Composable
private fun LinkBox() {
    val ctx = LocalContext.current
    var text by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    val link = LinkGrab.clean(text)
    val valid = Url.isWeb(link)
    // start reading the link as soon as it is pasted: by the time "download" is pressed it is ready
    androidx.compose.runtime.LaunchedEffect(link, valid) { if (valid) LinkGrab.prefetch(link) }
    fun go() {
        if (!valid || busy) return
        busy = true; msg = null
        scope.launch {
            when (val r = LinkGrab.resolve(text)) {
                is LinkGrab.Result.Found -> { Ui.downloadFor = r.item; Nav.back(); text = "" }
                is LinkGrab.Result.Many -> { Ui.pickFrom = r.items; Nav.back(); text = "" }
                is LinkGrab.Result.OpenedPage -> {
                    val t = Tabs.create(link, select = true)
                    Ui.grabTab = t.id
                    Ui.toast(tr("شغّل الفيديو وسيظهر اختيار الجودة"), R.drawable.ic_download)
                    Nav.back(); text = ""
                }
                is LinkGrab.Result.Error -> msg = r.msg
            }
            busy = false
        }
    }
    Column(
        Modifier.padding(horizontal = 16.dp, vertical = 6.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(d.s1)
            .border(1.dp, if (valid) d.acc.copy(alpha = .6f) else d.bd, RoundedCornerShape(22.dp)).padding(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconBox(R.drawable.ic_link, size = 36.dp)
            Spacer(Modifier.width(10.dp))
            Box(Modifier.weight(1f)) {
                if (text.isEmpty()) Text(tr("رابط فيديو من يوتيوب، X أو أي موقع"), style = ts(13, c = d.mu), maxLines = 1)
                androidx.compose.foundation.text.BasicTextField(
                    text, { text = it; msg = null }, singleLine = true, textStyle = ts(14, c = d.tx),
                    cursorBrush = androidx.compose.ui.graphics.SolidColor(d.acc),
                    keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Uri, imeAction = androidx.compose.ui.text.input.ImeAction.Go),
                    keyboardActions = androidx.compose.foundation.text.KeyboardActions(onGo = { go() }),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            if (text.isNotEmpty() && !busy) Box(Modifier.size(32.dp).clip(CircleShape).clickable { text = ""; msg = null }, contentAlignment = Alignment.Center) {
                Ico(R.drawable.ic_circle_x, 18.dp, d.mu)
            }
        }
        Spacer(Modifier.height(10.dp))
        if (text.isEmpty()) {
            // 1. paste
            Row(
                Modifier.fillMaxWidth().height(46.dp).clip(RoundedCornerShape(15.dp)).background(d.accSoft).clickable {
                    val c = ctx.getSystemService(android.content.ClipboardManager::class.java)?.primaryClip?.getItemAt(0)?.coerceToText(ctx)?.toString()
                    if (c.isNullOrBlank()) msg = tr("الحافظة فارغة، انسخ رابط الفيديو أولًا") else { text = LinkGrab.clean(c); msg = null }
                },
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center,
            ) {
                Ico(R.drawable.ic_clipboard_paste, 18.dp, d.acc)
                Spacer(Modifier.width(8.dp))
                Text(tr("لصق الرابط"), style = ts(14, FontWeight.Bold, d.acc))
            }
        } else {
            // 2. what the link is, then download
            if (valid) Row(Modifier.padding(bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Ico(R.drawable.ic_circle_check, 14.dp, d.mint)
                Spacer(Modifier.width(6.dp))
                Text(LinkGrab.siteName(link), style = ts(12, FontWeight.Medium, d.mint))
            }
            Row(
                Modifier.fillMaxWidth().height(48.dp).clip(RoundedCornerShape(15.dp))
                    .background(if (valid) d.mint else d.s2).clickable(enabled = valid && !busy) { go() },
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center,
            ) {
                val fg = if (valid) Color(0xFF04281F) else d.mu
                if (busy) {
                    androidx.compose.material3.CircularProgressIndicator(Modifier.size(18.dp), color = fg, strokeWidth = 2.dp)
                    Spacer(Modifier.width(10.dp))
                    Text(tr("جارِ التعرّف على الفيديو…"), style = ts(14, FontWeight.Bold, fg))
                } else {
                    Ico(R.drawable.ic_download, 18.dp, fg)
                    Spacer(Modifier.width(8.dp))
                    Text(if (valid) tr("تحميل") else tr("الرابط غير صحيح"), style = ts(15, FontWeight.Bold, fg))
                }
            }
        }
        msg?.let {
            Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Ico(R.drawable.ic_triangle_alert, 14.dp, d.red)
                Spacer(Modifier.width(6.dp))
                Text(it, style = ts(12, c = d.red))
            }
        }
    }
}
