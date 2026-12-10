package com.dudu.browser

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

/**
 * Download choices for a detected video: picture qualities (best first and pre-selected)
 * and audio-only tracks, each with resolution, frame rate, codecs and size.
 */
@Composable
fun DownloadOptions(m: MediaItem, onClose: () -> Unit, onStarted: (String) -> Unit) {
    var res by remember(m.url) { mutableStateOf<FmtResult?>(null) }
    var tab by remember(m.url) { mutableIntStateOf(0) }
    var sel by remember(m.url) { mutableStateOf<Fmt?>(null) }
    var name by remember(m.url) { mutableStateOf(Downloads.baseName(m)) }
    LaunchedEffect(m.url) {
        val r = Formats.load(m)
        res = r
        if (r.title.isNotBlank() && m.title.isBlank()) name = Downloads.cleanName(r.title)
        sel = r.formats.firstOrNull { !it.audioOnly } ?: r.formats.firstOrNull()
        tab = if (sel?.audioOnly == true) 1 else 0
    }
    val r = res
    val videos = r?.formats?.filter { !it.audioOnly }.orEmpty()
    val audios = r?.formats?.filter { it.audioOnly }.orEmpty()

    // header
    Row(Modifier.padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
        Thumb(m.url, if (m.kind == "audio") R.drawable.ic_music else R.drawable.ic_film, Modifier.size(width = 70.dp, height = 50.dp), m.badge)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(m.title.ifBlank { r?.title?.ifBlank { null } ?: m.displayName }, style = ts(15, FontWeight.SemiBold, d.tx), maxLines = 2, overflow = TextOverflow.Ellipsis)
            val info = listOfNotNull(
                r?.duration?.takeIf { it > 0 }?.let { formatTime((it * 1000).toLong()) },
                Url.display(m.pageUrl.ifBlank { m.url }).ifEmpty { null },
            ).joinToString(" · ")
            if (info.isNotEmpty()) Text(info, style = ts(12, c = d.mu), maxLines = 1)
        }
    }

    if (r == null) {
        Column(Modifier.fillMaxWidth().padding(36.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            CircularProgressIndicator(Modifier.size(34.dp), color = d.acc, strokeWidth = 3.dp)
            Text(tr("جارِ قراءة الجودات المتاحة…"), style = ts(13, c = d.mu), modifier = Modifier.padding(top = 12.dp))
        }
        return
    }
    if (r.formats.isEmpty()) {
        Column(Modifier.fillMaxWidth().padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Ico(R.drawable.ic_triangle_alert, 30.dp, d.red)
            Text(r.error ?: tr("لا توجد جودات قابلة للتحميل"), style = ts(14, FontWeight.SemiBold, d.tx), modifier = Modifier.padding(top = 10.dp))
            if (m.kind != "youtube" && (r.error == null || m.kind == "video" || m.kind == "audio")) GhostButton(tr("تحميل مباشر"), Modifier.padding(top = 14.dp), R.drawable.ic_download) {
                Downloads.enqueue(m); onStarted(tr("بدأ التحميل")); onClose()
            }
        }
        return
    }

    // video / audio switch
    Row(
        Modifier.padding(horizontal = 16.dp, vertical = 14.dp).fillMaxWidth().height(48.dp).clip(RoundedCornerShape(16.dp)).background(d.s1)
            .border(1.dp, d.bd, RoundedCornerShape(16.dp)).padding(4.dp),
    ) {
        listOf(Triple(tr("فيديو"), R.drawable.ic_film, videos.size), Triple(tr("صوت فقط"), R.drawable.ic_music, audios.size)).forEachIndexed { i, (t, icon, n) ->
            val on = tab == i
            Row(
                Modifier.weight(1f).height(40.dp).clip(RoundedCornerShape(12.dp)).background(if (on) d.acc else Color.Transparent)
                    .clickable(enabled = n > 0) {
                        tab = i
                        sel = (if (i == 0) videos else audios).firstOrNull()
                    },
                horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
            ) {
                Ico(icon, 17.dp, if (on) Color.White else if (n > 0) d.tx else d.mu.copy(alpha = .4f))
                Spacer(Modifier.width(7.dp))
                Text(t, style = ts(14, FontWeight.SemiBold, if (on) Color.White else if (n > 0) d.tx else d.mu.copy(alpha = .4f)))
                if (n > 1) Text(" (${n})", style = ts(12, c = if (on) Color(0xCCFFFFFF) else d.mu))
            }
        }
    }

    val list = if (tab == 0) videos else audios
    // sound: the format to save it in
    val convertible = tab == 1 && sel?.let { it.audioOnly && it.kind != "file" } == true
    if (convertible) {
        Text(tr("صيغة الصوت"), style = ts(13, FontWeight.SemiBold, d.tx), modifier = Modifier.padding(start = 20.dp, end = 20.dp, bottom = 6.dp))
        Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("mp3" to "MP3", "m4a" to "M4A", "" to tr("الأصلية")).forEach { (k, t) -> Chip(t, S.audioFormat == k, { S.audioFormat = k }) }
        }
        if (S.audioFormat.isNotEmpty()) {
            Row(Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(tr("الجودة"), style = ts(12, c = d.mu))
                listOf(128, 192, 320).forEach { k -> Chip("${k} kbps", S.audioKbps == k, { S.audioKbps = k }) }
            }
        }
        Text(
            when (S.audioFormat) {
                "mp3" -> tr("MP3 يعمل على كل الأجهزة والسيارات. التحويل يتم على هاتفك بعد التحميل.")
                "m4a" -> tr("M4A (AAC) أصغر حجمًا بنفس الجودة.")
                else -> tr("يُحفظ الصوت كما يرسله الموقع بدون تحويل (أسرع).")
            },
            style = ts(11, c = d.mu), modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 10.dp),
        )
    }
    Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        list.forEachIndexed { i, f ->
            Card(selected = sel == f, onClick = { sel = f }, padding = androidx.compose.foundation.layout.PaddingValues(horizontal = 13.dp, vertical = 11.dp)) {
                Radio(sel == f)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(f.label, style = ts(16, FontWeight.Bold, d.tx))
                        if (f.badge.isNotEmpty()) Tag(f.badge, d.acc, d.accSoft)
                        if (i == 0 && list.size > 1) Tag(if (tab == 0) tr("أفضل جودة") else tr("الأفضل"), Color(0xFF04281F), d.mint)
                        if (!f.audioOnly && !f.hasSound) Tag(tr("بدون صوت"), d.red, d.red.copy(alpha = .14f))
                    }
                    if (f.detail.isNotEmpty()) Text(f.detail, style = ts(12, c = d.mu), maxLines = 2, modifier = Modifier.padding(top = 2.dp))
                }
                Spacer(Modifier.width(8.dp))
                Column(horizontalAlignment = Alignment.End) {
                    Text(if (f.size > 0) (if (f.approx) "~" else "") + formatBytes(f.size) else "—", style = ts(13, FontWeight.SemiBold, d.tx))
                    Text(f.ext.uppercase(), style = ts(10, c = d.mu))
                }
            }
        }
    }

    OutlinedTextField(
        name, { name = it }, singleLine = true, textStyle = ts(14, c = d.tx),
        label = { Text(tr("اسم الملف"), style = ts(12)) },
        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = d.acc, unfocusedBorderColor = d.bd, focusedLabelColor = d.acc, unfocusedLabelColor = d.mu, cursorColor = d.acc),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 14.dp),
    )
    val s = sel
    Box(Modifier.padding(16.dp)) {
        PrimaryButton(
            if (s == null) tr("اختر جودة") else if (convertible && S.audioFormat.isNotEmpty()) tr("تحميل {0} · {1} kbps", S.audioFormat.uppercase(), S.audioKbps)
            else tr("تحميل {0}", s.label) + if (s.size > 0) " · ${formatBytes(s.size)}" else "",
            Modifier.fillMaxWidth(), R.drawable.ic_download, mint = true, enabled = s != null,
        ) {
            val f = s ?: return@PrimaryButton
            Downloads.enqueue(r.headers?.let { h -> m.copy(headers = h, title = m.title.ifBlank { r.title }) } ?: m, f, name, S.audioFormat, S.audioKbps)
            onStarted(if (f.audioOnly) tr("بدأ تحميل الصوت") else tr("بدأ تحميل {0}", f.label))
            onClose()
        }
    }
}

@Composable
private fun Tag(text: String, fg: Color, bg: Color) {
    Text(
        text, style = ts(10, FontWeight.Bold, fg),
        modifier = Modifier.padding(start = 7.dp).clip(RoundedCornerShape(7.dp)).background(bg).padding(horizontal = 7.dp, vertical = 1.dp),
    )
}

// ------------------------------------------------------------------ posts with several pieces

private val picCache = android.util.LruCache<String, androidx.compose.ui.graphics.ImageBitmap>(40)

/** A picture from the web (thumbnails), loaded off the main thread and kept for a while. */
@Composable
fun NetImage(url: String, headers: Map<String, String>, modifier: Modifier) {
    val img by androidx.compose.runtime.produceState<ImageBitmap?>(picCache.get(url), url) {
        if (value != null || url.isBlank()) return@produceState
        value = kotlinx.coroutines.withContext<ImageBitmap?>(kotlinx.coroutines.Dispatchers.IO) {
            try {
                Net.client.newCall(Net.request(url, headers).build()).execute().use { r ->
                    if (!r.isSuccessful) null else {
                        val bytes = r.body.bytes()
                        val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                        android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
                        var s = 1
                        while (o.outWidth / (s * 2) >= 320) s *= 2
                        android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, android.graphics.BitmapFactory.Options().apply { inSampleSize = s })
                            ?.asImageBitmap()?.also { picCache.put(url, it) }
                    }
                }
            } catch (e: Exception) { null }
        }
    }
    Box(modifier.clip(RoundedCornerShape(14.dp)).background(d.s2), contentAlignment = Alignment.Center) {
        img?.let { androidx.compose.foundation.Image(it, null, Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop) }
            ?: CircularProgressIndicator(Modifier.size(18.dp), color = d.mu, strokeWidth = 2.dp)
    }
}

/**
 * The pieces of a post (Instagram carousel...): pick one, or take them all.
 * A video opens the quality choice ([onVideo]); a photo is saved straight away.
 */
@Composable
fun MediaPicker(items: List<MediaItem>, onVideo: (MediaItem) -> Unit, onStarted: (String) -> Unit) {
    val photos = items.count { it.kind != "video" }
    val videos = items.size - photos
    Column(Modifier.padding(horizontal = 20.dp)) {
        Text(items.firstOrNull()?.title?.substringBeforeLast(" (")?.ifBlank { null } ?: tr("منشور"), style = ts(15, FontWeight.SemiBold, d.tx), maxLines = 2, overflow = TextOverflow.Ellipsis)
        Text(listOfNotNull(if (videos > 0) tr("{0} فيديو", videos) else null, if (photos > 0) tr("{0} صورة", photos) else null).joinToString(" · ") + tr(" · اختر ما تريد تحميله"),
            style = ts(12, c = d.mu), modifier = Modifier.padding(top = 2.dp, bottom = 12.dp))
        items.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { m ->
                    Box(Modifier.weight(1f).aspectRatio(0.8f).clickable {
                        if (m.kind == "video") onVideo(m)
                        else { Downloads.enqueueUrl(m.url, m.fileName, "image/jpeg", m.headers, m.pageUrl); onStarted(tr("بدأ تحميل الصورة")) }
                    }) {
                        NetImage(m.thumb.ifBlank { m.url }, m.headers, Modifier.fillMaxSize())
                        Row(
                            Modifier.align(Alignment.BottomStart).padding(6.dp).clip(RoundedCornerShape(8.dp)).background(Color(0xAA000000)).padding(horizontal = 6.dp, vertical = 3.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Ico(if (m.kind == "video") R.drawable.ic_film else R.drawable.ic_download, 12.dp, Color.White)
                            Spacer(Modifier.width(3.dp))
                            Text(if (m.kind == "video") tr("فيديو") else tr("صورة"), style = ts(10, FontWeight.SemiBold, Color.White))
                        }
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        if (items.size > 1) PrimaryButton(tr("تحميل الكل ({0})", items.size), Modifier.fillMaxWidth().padding(top = 4.dp), R.drawable.ic_download, mint = true) {
            items.forEach { m ->
                if (m.kind == "video") Downloads.enqueue(m) else Downloads.enqueueUrl(m.url, m.fileName, "image/jpeg", m.headers, m.pageUrl)
            }
            onStarted(tr("بدأ تحميل {0} ملفات", items.size))
        }
    }
}
