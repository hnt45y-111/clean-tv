package com.dudu.browser

import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.media.MediaScannerConnection
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.channels.FileChannel
import java.util.BitSet
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import javax.crypto.Cipher
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.coroutines.coroutineContext

enum class DStatus { QUEUED, RUNNING, PAUSED, DONE, FAILED, WAITING }

class DItem(
    val id: Long,
    var url: String,
    val kind: String, // file or hls
    name: String,
    var mime: String,
    var headers: Map<String, String>,
    val pageUrl: String,
    val createdAt: Long,
    var variantUrl: String = "",
) {
    var name by mutableStateOf(name)
    var status by mutableStateOf(DStatus.QUEUED)
    var total by mutableLongStateOf(-1L)
    var done by mutableLongStateOf(0L)
    var speed by mutableLongStateOf(0L)
    var error by mutableStateOf("")
    /** What a running item is doing after the download (converting...), shown instead of the speed. */
    var note by mutableStateOf("")
    var uri by mutableStateOf("")
    var quality by mutableStateOf("")
    /** hls/dash/mix: separate sound source (playlist url, DASH representation id or file url). */
    var audioUrl = ""
    /** keep only the sound (M4A). */
    var audioOnly = false
    /** sound only: "mp3", "m4a" or "" (as the site sends it). */
    var audioFormat = ""
    var audioKbps = 192

    // engine state
    var supportsRange = false
    var chunkSize = 0L
    var chunks = BitSet()
    var connectionsUsed = 0
    /** Where the link really leads after its redirects: asked once, not for every piece. */
    @Volatile var direct = ""
    /** hls with one track while it downloads: its pieces, so the player can start before the end. */
    @Volatile var liveJobs: List<Pair<File, Hls.Segment>>? = null
    @Volatile var job: Job? = null
    val counter = AtomicLong(0)

    val isVideo get() = !audioOnly && (mime.startsWith("video/") || kind == "hls" || kind == "dash" || kind == "mix") || name.lowercase().let { n -> listOf(".mp4", ".mkv", ".webm", ".ts", ".mov", ".m4v", ".3gp", ".avi", ".flv").any { n.endsWith(it) } }
    val isAudio get() = audioOnly || mime.startsWith("audio/") || name.lowercase().let { n -> listOf(".mp3", ".m4a", ".aac", ".ogg", ".opus", ".flac", ".wav").any { n.endsWith(it) } }
    val progress get() = if (total > 0) (done.toFloat() / total).coerceIn(0f, 1f) else 0f

    fun toJson(): JSONObject = JSONObject()
        .put("id", id).put("url", url).put("kind", kind).put("name", name).put("mime", mime)
        .put("headers", JSONObject(headers as Map<*, *>)).put("page", pageUrl).put("created", createdAt)
        .put("variant", variantUrl).put("status", status.name).put("total", total).put("done", done)
        .put("error", error).put("uri", uri).put("quality", quality).put("range", supportsRange)
        .put("chunk", chunkSize).put("chunks", chunks.toLongArray().joinToString(","))
        .put("audioUrl", audioUrl).put("audioOnly", audioOnly).put("audioFormat", audioFormat).put("audioKbps", audioKbps)

    companion object {
        fun fromJson(o: JSONObject): DItem {
            val h = mutableMapOf<String, String>()
            o.optJSONObject("headers")?.let { j -> j.keys().forEach { k -> h[k] = j.optString(k) } }
            return DItem(o.getLong("id"), o.getString("url"), o.optString("kind", "file"), o.optString("name"), o.optString("mime"), h,
                o.optString("page"), o.optLong("created"), o.optString("variant")).apply {
                status = runCatching { DStatus.valueOf(o.optString("status")) }.getOrDefault(DStatus.PAUSED)
                total = o.optLong("total", -1); done = o.optLong("done"); error = o.optString("error"); uri = o.optString("uri")
                quality = o.optString("quality"); supportsRange = o.optBoolean("range"); chunkSize = o.optLong("chunk")
                audioUrl = o.optString("audioUrl"); audioOnly = o.optBoolean("audioOnly")
                audioFormat = o.optString("audioFormat"); audioKbps = o.optInt("audioKbps", 192)
                val c = o.optString("chunks")
                if (c.isNotEmpty()) chunks = BitSet.valueOf(c.split(',').map { it.toLong() }.toLongArray())
            }
        }
    }
}

class Fail(msg: String) : IOException(msg)

/** YouTube refused a link (it expired or was limited): fetch fresh links and carry on. */
private class Refresh : IOException("refresh")
/** The server refuses more connections at once (429 / 503). */
private class Busy : IOException("busy")

private fun isYt(u: String) = u.contains(".googlevideo.com/")
private fun itag(u: String) = Regex("[?&]itag=(\\d+)").find(u)?.groupValues?.get(1)
private fun clen(u: String) = Regex("[?&]clen=(\\d+)").find(u)?.groupValues?.get(1)?.toLongOrNull()
/** YouTube serves pieces reliably with "&range=" in the link rather than a Range header. */
private fun ytRange(u: String, a: Long, b: Long) = u + (if ('?' in u) "&" else "?") + "range=${a}-${b}"

/** Fast multi-connection download manager with resume and HLS support. */
object Downloads {
    val items = mutableStateListOf<DItem>()
    lateinit var app: Context
        private set
    /**
     * Download threads run a little below the UI's priority: the app stays smooth while
     * files download, and the network still goes as fast as it can.
     */
    private val DL = java.util.concurrent.Executors.newCachedThreadPool { r ->
        Thread({
            try { android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_DEFAULT + 4) } catch (e: Throwable) { /* tests */ }
            r.run()
        }, "dudu-dl").apply { isDaemon = true }
    }.asCoroutineDispatcher()
    private val scope = CoroutineScope(SupervisorJob() + DL)

    // ---- browsing comes first: while a page in the browser loads, each download keeps only
    // two connections for a moment so the page gets the line; full speed again right after.
    @Volatile private var politeUntil = 0L
    fun pageLoading() { politeUntil = System.currentTimeMillis() + 8_000 }
    fun pageLoaded() { politeUntil = minOf(politeUntil, System.currentTimeMillis() + 1_200) }
    private suspend fun polite(slot: Int) { while (slot >= 2 && System.currentTimeMillis() < politeUntil) delay(200) }
    private var saveJob: Job? = null
    private val file by lazy { File(app.filesDir, "downloads.json") }

    val running get() = items.count { it.status == DStatus.RUNNING }
    val totalSpeed get() = items.filter { it.status == DStatus.RUNNING }.sumOf { it.speed }

    fun init(c: Context) {
        app = c.applicationContext
        try {
            if (file.exists()) {
                val a = JSONArray(file.readText())
                for (i in 0 until a.length()) items += DItem.fromJson(a.getJSONObject(i)).apply {
                    if (status == DStatus.RUNNING) status = DStatus.QUEUED
                }
            }
        } catch (e: Exception) { /* corrupt state: start fresh */ }
        // pieces kept for a player that closed with the app
        val open = items.filter { d -> d.status != DStatus.DONE }.map { d -> d.id.toString() }.toSet()
        File(app.cacheDir, "hls").listFiles()?.forEach { f -> if (f.name !in open) f.deleteRecursively() }
        val cm = app.getSystemService(ConnectivityManager::class.java)
        try {
            cm.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) { scope.launch { delay(1500); schedule() } }
            })
        } catch (e: Exception) { /* ignore */ }
        schedule()
    }

    fun save(now: Boolean = false) {
        saveJob?.cancel()
        saveJob = scope.launch {
            if (!now) delay(1500)
            val a = JSONArray()
            items.toList().forEach { a.put(it.toJson()) }
            val tmp = File(file.path + ".tmp")
            tmp.writeText(a.toString())
            tmp.renameTo(file)
        }
    }

    // ---------------- public API ----------------

    /** Base file name for a detected video: the page title is nicer than "master.m3u8". */
    fun baseName(media: MediaItem): String {
        val file = media.fileName.ifBlank { Url.fileName(media.url) }
        val generic = media.kind == "hls" || media.kind == "dash" || file.length < 4 || Regex("^(master|index|playlist|manifest|video|media)\\b", RegexOption.IGNORE_CASE).containsMatchIn(file)
        val raw = if (generic || media.fileName.isBlank()) media.title.ifBlank { file } else file
        return cleanName(raw.substringBeforeLast(".m3u8").substringBeforeLast(".mpd"))
    }

    /** Downloads the chosen quality (or audio track) of a detected video. */
    fun enqueue(media: MediaItem, f: Fmt, name: String = "", audioFormat: String = "", audioKbps: Int = 192): DItem {
        val base = cleanName(name.ifBlank { baseName(media) }).let { n ->
            if (f.kind == "file") n.substringBeforeLast('.', n).let { b -> if (b.length > 1) b else n } else n
        }
        val tag = if (f.audioOnly) "" else if (f.res > 0) " ${f.label}" else ""
        val url = if (f.kind == "file") f.video else media.url
        val mime = when {
            f.audioOnly -> "audio/mp4"
            f.kind == "file" -> media.mime.ifBlank { "video/mp4" }
            else -> "video/mp4"
        }
        val it = DItem(System.currentTimeMillis(), url, f.kind, base + tag + if (f.kind == "file") "." + f.ext else "", mime, media.headers, media.pageUrl,
            System.currentTimeMillis(), if (f.kind == "file") "" else f.video)
        it.audioUrl = f.audio
        it.audioOnly = f.audioOnly
        if (f.audioOnly && f.kind != "file") { it.audioFormat = audioFormat; it.audioKbps = audioKbps }
        it.quality = if (f.audioOnly) (if (it.audioFormat == "mp3") "MP3" else if (it.audioFormat == "m4a") "M4A" else tr("صوت")) else f.badge.ifEmpty { if (f.res > 0) f.label else "" }
        if (f.size > 0) it.total = f.size
        twin(it)?.let { return it }
        items.add(0, it)
        save(true)
        schedule()
        return it
    }

    /** Quick download without choosing: the best quality. */
    fun enqueue(media: MediaItem, variant: Variant? = null): DItem {
        val split = media.audio.isNotEmpty() && media.kind != "hls" && media.kind != "dash" && media.kind != "audio"
        val kind = when { split -> "mix"; media.kind == "hls" -> "hls"; media.kind == "dash" -> "dash"; else -> "file" }
        val name = if (kind == "file") cleanName(media.fileName.ifBlank { Url.fileName(media.url) }) else baseName(media)
        val it = DItem(System.currentTimeMillis(), media.url, kind, name, if (split) "video/mp4" else media.mime, media.headers, media.pageUrl,
            System.currentTimeMillis(), if (split) (variant?.url ?: media.url) else variant?.url ?: "")
        if (split) it.audioUrl = media.audio
        else if (variant != null) { it.quality = variant.label; it.audioUrl = variant.audioUrl ?: "" }
        if (media.size > 0 && kind == "file") it.total = media.size
        twin(it)?.let { return it }
        items.add(0, it)
        save(true)
        schedule()
        return it
    }

    /**
     * The same video in the same quality, already downloaded or on its way: not added twice by
     * mistake. A finished one can still be downloaded again from the message.
     */
    private fun twin(n: DItem): DItem? {
        val key = { d: DItem -> listOf(d.url, d.variantUrl, d.audioUrl, d.quality, d.audioOnly, d.audioFormat) }
        val k = key(n)
        val old = items.firstOrNull { it.status != DStatus.FAILED && key(it) == k } ?: return null
        Ui.post {
            if (old.status == DStatus.DONE) Ui.toast(tr("هذا الفيديو محمّل من قبل"), R.drawable.ic_download, tr("حمّله مرة أخرى")) {
                items.add(0, n); save(true); schedule()
            } else Ui.toast(tr("هذا الفيديو موجود في التحميلات"), R.drawable.ic_download)
        }
        return old
    }

    fun enqueueUrl(url: String, name: String = "", mime: String = "", headers: Map<String, String> = emptyMap(), page: String = ""): DItem =
        enqueue(MediaItem(url, MediaItem.kindFor(url, mime).let { k -> if (k == "hls" || k == "dash") k else "file" }, mime, -1, name, headers, page))

    fun pause(it: DItem) {
        it.job?.cancel()
        it.job = null
        it.status = DStatus.PAUSED
        it.speed = 0
        save(true)
        schedule()
    }

    fun resume(it: DItem) {
        if (it.status == DStatus.RUNNING) return
        it.error = ""
        it.status = DStatus.QUEUED
        save(true)
        schedule()
    }

    fun pauseAll() = items.filter { it.status == DStatus.RUNNING || it.status == DStatus.QUEUED }.forEach { pause(it) }

    fun remove(it: DItem, deleteFile: Boolean) {
        it.job?.cancel()
        items.remove(it)
        scope.launch {
            if (deleteFile || it.status != DStatus.DONE) deleteOutput(it)
            File(app.cacheDir, "hls/${it.id}").deleteRecursively()
        }
        save(true)
        schedule()
    }

    fun clearFinished() {
        items.filter { it.status == DStatus.DONE }.forEach { items.remove(it) }
        save(true)
    }

    fun outputUri(it: DItem): Uri? = when {
        it.uri.startsWith("content://") -> Uri.parse(it.uri)
        it.uri.isNotEmpty() -> androidx.core.content.FileProvider.getUriForFile(app, "com.dudu.browser.files", File(it.uri))
        else -> null
    }

    // ---------------- scheduler ----------------

    @Synchronized
    fun schedule() {
        val active = items.count { it.status == DStatus.RUNNING }
        var slots = S.parallelDownloads.coerceIn(1, 6) - active
        for (it in items.reversed()) {
            if (slots <= 0) break
            if (it.status != DStatus.QUEUED && it.status != DStatus.WAITING) continue
            if (S.wifiOnly && !onWifi()) {
                it.status = DStatus.WAITING
                continue
            }
            start(it)
            slots--
        }
        if (items.any { it.status == DStatus.RUNNING }) {
            ContextCompat.startForegroundService(app, Intent(app, DownloadService::class.java))
        }
    }

    private fun onWifi(): Boolean {
        val cm = app.getSystemService(ConnectivityManager::class.java)
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return false
        return caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
    }

    private fun start(it: DItem) {
        it.status = DStatus.RUNNING
        it.error = ""
        it.job = scope.launch {
            val meter = launch { meter(it) }
            try {
                var refreshed = 0
                while (true) {
                    try {
                        if (it.kind == "file") runFile(it) else runMedia(it)
                        break
                    } catch (e: Refresh) {
                        if (++refreshed > 4) throw Fail(tr("يوتيوب يرفض التحميل الآن، حاول بعد قليل"))
                        ytGentle.add(it.id) // fewer connections at once from now on: YouTube cuts busy ones
                        delay(1500L * refreshed)
                        withContext(DL) { refreshYouTube(it) }
                    }
                }
                it.status = DStatus.DONE
                it.speed = 0
                if (it.total < it.done) it.total = it.done
                DownloadService.notifyDone(app, it)
            } catch (e: CancellationException) {
                if (it.status == DStatus.RUNNING) it.status = DStatus.PAUSED
            } catch (e: Exception) {
                it.status = DStatus.FAILED
                it.error = (e as? Fail)?.message ?: tr("تعذّر التحميل: {0}", e.message ?: e.javaClass.simpleName)
                it.speed = 0
            } finally {
                meter.cancel()
                it.job = null
                save(true)
                schedule()
            }
        }
    }

    private suspend fun meter(it: DItem) {
        var last = it.counter.get()
        var ema = 0.0
        while (coroutineContext.isActive) {
            delay(1000)
            val now = it.counter.get()
            val delta = (now - last).coerceAtLeast(0)
            last = now
            ema = if (ema == 0.0) delta.toDouble() else ema * 0.6 + delta * 0.4
            it.speed = ema.toLong()
            it.done = it.doneBase + now
            save()
        }
    }

    /** Downloads YouTube already cut off once: fetched over 2 connections. */
    private val ytGentle: MutableSet<Long> = java.util.concurrent.ConcurrentHashMap.newKeySet()

    // ---------------- playing while it downloads ----------------

    /** Piece the player is waiting for, per download: fetched before the others. */
    private val focus = java.util.concurrent.ConcurrentHashMap<Long, Int>()
    /** The download the player is showing now (its pieces must stay until it closes). */
    @Volatile var watching = -1L
        private set

    fun canWatch(it: DItem) = it.status != DStatus.DONE && it.isVideo && !it.audioOnly &&
        !isYt(it.url) && !isYt(it.variantUrl) && YouTube.id(it.pageUrl) == null && YouTube.id(it.url) == null

    /** How the player reaches an unfinished download. */
    sealed class Live {
        /** One file filled in pieces: read what is on the phone, fetch the rest. */
        class Pieces(val it: DItem) : Live()
        /** hls: a playlist whose finished pieces are files on the phone and the others links. */
        class Playlist(val file: File, val headers: Map<String, String>) : Live()
        /** Nothing usable on the phone yet: play the link itself. */
        class Online(val url: String, val kind: String, val headers: Map<String, String>, val audio: String = "") : Live()
    }

    fun live(id: Long): Live? {
        val it = items.firstOrNull { d -> d.id == id } ?: return null
        watching = id
        if (it.kind == "file") {
            return if (it.supportsRange && it.total > 0 && it.uri.isNotEmpty()) Live.Pieces(it) else Live.Online(src(it), "video", it.headers)
        }
        val jobs = it.liveJobs
        if (it.kind == "hls" && jobs != null) playlist(it, jobs)?.let { f -> return Live.Playlist(f, it.headers) }
        if (it.kind == "mix" && it.variantUrl.isNotEmpty()) return Live.Online(it.variantUrl, "video", it.headers, it.audioUrl)
        return Live.Online(it.url, it.kind.takeIf { k -> k == "hls" || k == "dash" } ?: "video", it.headers)
    }

    /** The player closed or moved on. */
    fun unwatch(id: Long) {
        if (id < 0 || watching != id) return
        watching = -1L
        focus.remove(id)
        val it = items.firstOrNull { d -> d.id == id }
        if (it == null || it.status == DStatus.DONE) File(app.cacheDir, "hls/$id").deleteRecursively()
    }

    /** Whether byte [pos] of a file download is already on the phone. */
    fun hasByte(it: DItem, pos: Long): Boolean {
        if (it.status == DStatus.DONE) return true
        val c = it.chunkSize
        if (c <= 0 || it.connectionsUsed == 0) return pos < it.done - 256 * 1024 // one connection: filled from the start
        return try { it.chunks.get((pos / c).toInt()) } catch (e: Exception) { false }
    }

    /** End (exclusive) of the run of missing bytes that starts at [pos]; the player fetches it, the download moves past it. */
    fun missingUntil(it: DItem, pos: Long): Long {
        val c = it.chunkSize
        if (c <= 0 || it.connectionsUsed == 0) return it.total
        var i = (pos / c).toInt()
        val n = ((it.total + c - 1) / c).toInt()
        var k = 0
        while (i < n && k < 6 && !hasByte(it, i * c)) { i++; k++ }
        focus[it.id] = i
        return minOf(i.toLong() * c, it.total)
    }

    private fun playlist(it: DItem, jobs: List<Pair<File, Hls.Segment>>): File? {
        val segs = jobs.filter { j -> !j.first.name.endsWith("_init") }
        if (segs.isEmpty()) return null
        val init = jobs.firstOrNull { j -> j.first.name.endsWith("_init") }
        fun hex(b: ByteArray) = "0x" + b.joinToString("") { x -> "%02x".format(x) }
        val sb = StringBuilder("#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-MEDIA-SEQUENCE:0\n")
        sb.append("#EXT-X-TARGETDURATION:").append(kotlin.math.ceil(segs.maxOf { j -> j.second.duration }).toInt().coerceAtLeast(1)).append('\n')
        init?.let { (f, s) ->
            if (f.exists()) sb.append("#EXT-X-MAP:URI=\"").append(Uri.fromFile(f)).append("\"\n")
            else sb.append("#EXT-X-MAP:URI=\"").append(s.url).append('"').append(s.range?.let { r -> ",BYTERANGE=\"${r[1]}@${r[0]}\"" } ?: "").append('\n')
        }
        for ((f, s) in segs) {
            val here = f.exists()
            val key = s.key
            if (here || key == null || key.uri == null) sb.append("#EXT-X-KEY:METHOD=NONE\n")
            else {
                val iv = key.iv ?: ByteArray(16).also { a -> var q = s.seq; for (i in 15 downTo 8) { a[i] = (q and 0xff).toByte(); q = q shr 8 } }
                sb.append("#EXT-X-KEY:METHOD=").append(key.method).append(",URI=\"").append(key.uri).append("\",IV=").append(hex(iv)).append('\n')
            }
            if (!here) s.range?.let { r -> sb.append("#EXT-X-BYTERANGE:${r[1]}@${r[0]}\n") }
            sb.append("#EXTINF:").append("%.3f".format(java.util.Locale.US, s.duration)).append(",\n")
            sb.append(if (here) Uri.fromFile(f).toString() else s.url).append('\n')
        }
        sb.append("#EXT-X-ENDLIST\n")
        val out = File(app.cacheDir, "hls/${it.id}/live.m3u8")
        return try { out.writeText(sb.toString()); out } catch (e: Exception) { null }
    }
    // YouTube serves each request at about playback speed after a short burst: many small
    // requests at once are what makes it fast (a 10 MB song in seconds, not minutes)
    private fun ytConns(it: DItem) = if (it.id in ytGentle) 4 else if (S.accelerate) 12 else 8

    // bytes already on disk before this run
    private val DItem.doneBase: Long get() = baseMap[id] ?: 0L
    private val baseMap = java.util.concurrent.ConcurrentHashMap<Long, Long>()

    // ---------------- direct files ----------------

    private fun probe(it: DItem) {
        if (isYt(it.url)) clen(it.url)?.let { n -> it.supportsRange = true; it.total = n; if (it.mime.isBlank()) it.mime = "video/mp4"; return }
        val req = Net.request(it.url, it.headers).header("Range", "bytes=0-0").get().build()
        Net.client.newCall(req).execute().use { r ->
            if (r.code >= 400) throw Fail(tr("الخادم رفض الطلب ({0})", r.code))
            val cr = r.header("Content-Range")
            if (r.code == 206 && cr != null && cr.contains('/')) {
                it.supportsRange = true
                it.total = cr.substringAfter('/').trim().toLongOrNull() ?: -1
            } else {
                it.supportsRange = false
                it.total = r.header("Content-Length")?.toLongOrNull() ?: -1
            }
            val ct = r.header("Content-Type")?.substringBefore(';')?.trim().orEmpty()
            if (it.mime.isBlank() && ct.isNotBlank() && ct != "application/octet-stream") it.mime = ct
            fileNameFromDisposition(r.header("Content-Disposition"))?.let { n -> if (it.uri.isEmpty()) it.name = cleanName(n) }
            if (it.uri.isEmpty()) it.name = withExtension(it.name, it.mime, r.request.url.toString())
            remember(it, r)
        }
    }

    /** Keeps the address the link redirected to (video sites send every request through a slow page first). */
    private fun remember(it: DItem, r: okhttp3.Response) {
        if (isYt(it.url) || !r.isSuccessful) return
        val u = r.request.url.toString()
        it.direct = if (u != it.url && r.priorResponse != null) u else ""
    }

    private fun resolve(it: DItem) {
        if (isYt(it.url) || it.direct.isNotEmpty()) return
        try {
            Net.client.newCall(Net.request(it.url, it.headers).header("Range", "bytes=0-0").get().build()).execute().use { r -> remember(it, r) }
        } catch (e: Exception) { }
    }

    /** The address to fetch the pieces from. */
    fun src(it: DItem) = it.direct.ifEmpty { it.url }

    private suspend fun runFile(it: DItem) {
        if (it.uri.isEmpty() || it.total <= 0) probe(it) else resolve(it)
        val sink = Sink.open(app, it)
        try {
            val conns = if (isYt(it.url)) ytConns(it) else S.connections.coerceIn(1, 32)
            if (it.supportsRange && it.total > 2L * 1024 * 1024 && conns > 1) multi(it, sink, conns) else single(it, sink)
            sink.finish(app, it)
        } finally {
            sink.close()
        }
    }

    /** One connection working on one chunk. */
    private class Att(val chunk: Int, val len: Long) {
        val written = AtomicLong(0)
        @Volatile var job: Job? = null
        @Volatile var startedAt = 0L
        @Volatile var slow = false
    }

    /**
     * Downloads a file in chunks over several connections at once. With the accelerator on
     * (S.accelerate): smaller chunks, more connections while the speed keeps rising, slow
     * connections are dropped and re-opened, and the last chunks are raced by two connections.
     */
    private suspend fun multi(it: DItem, sink: Sink, conns: Int) = coroutineScope {
        val boost = S.accelerate
        if (it.chunkSize <= 0 || it.connectionsUsed == 0) {
            it.chunkSize = if (boost) (it.total / (conns * 8)).coerceIn(256L * 1024, 4L * 1024 * 1024)
            else (it.total / (conns * 4)).coerceIn(512L * 1024, 8L * 1024 * 1024)
            if (isYt(it.url)) it.chunkSize = it.chunkSize.coerceAtMost(1L * 1024 * 1024) // short requests stay at full speed
            it.chunks = BitSet()
            it.connectionsUsed = conns
        }
        val chunk = it.chunkSize
        val n = ((it.total + chunk - 1) / chunk).toInt()
        fun lenOf(i: Int) = minOf(chunk, it.total - i * chunk)
        val lock = Any()
        val pending = java.util.concurrent.ConcurrentLinkedDeque<Int>()
        var doneBefore = 0L
        for (i in 0 until n) if (it.chunks.get(i)) doneBefore += lenOf(i) else pending.add(i)
        val remaining = AtomicInteger(pending.size)
        baseMap[it.id] = doneBefore
        it.counter.set(0)
        it.done = doneBefore
        val running = java.util.concurrent.ConcurrentHashMap<Int, MutableList<Att>>()
        fun isDone(i: Int) = synchronized(lock) { it.chunks.get(i) }

        // next chunk; in the accelerator's end game, a second connection for the slowest running chunk
        fun take(): Pair<Int, Boolean>? {
            // the player is waiting for this part: fetch it first
            focus[it.id]?.let { f ->
                val c = pending.filter { x -> x >= f && !isDone(x) }.minOrNull()
                if (c != null && pending.remove(c)) return c to false
            }
            while (true) {
                val i = pending.pollFirst() ?: break
                if (!isDone(i)) return i to false
            }
            if (!boost) return null
            val cand = running.entries.filter { (i, l) -> !isDone(i) && synchronized(l) { l.size } < 2 }
                .maxByOrNull { (_, l) -> synchronized(l) { l.maxOfOrNull { a -> a.len - a.written.get() } ?: 0L } }
            return cand?.let { c -> c.key to true }
        }

        val alive = AtomicInteger(0)
        val cap = AtomicInteger(32)
        val lastCut = AtomicLong(0)
        // one connection less: the server said it has too many from us
        fun retire(): Boolean {
            while (true) {
                val a = alive.get()
                if (a <= cap.get()) return false
                if (alive.compareAndSet(a, a - 1)) return true
            }
        }

        /** Returns true when it stopped early to leave the server fewer connections. */
        suspend fun worker(slot: Int): Boolean {
            while (true) {
                polite(slot)
                val (i, dup) = take() ?: break
                val start = i * chunk
                val end = start + lenOf(i) - 1
                val att = Att(i, lenOf(i))
                val list = running.getOrPut(i) { mutableListOf() }
                synchronized(list) { list.add(att) }
                var attempt = 0
                var busy = 0
                try {
                    while (!isDone(i)) {
                        ensureActive()
                        var err: Exception? = null
                        var ok = false
                        att.written.set(0)
                        att.slow = false
                        att.startedAt = System.currentTimeMillis()
                        val j = launch(DL) {
                            try {
                                fetchRange(it, sink.channel, start, end, att.written)
                                ok = true
                            } catch (e: CancellationException) {
                                it.counter.addAndGet(-att.written.get())
                                throw e
                            } catch (e: Exception) {
                                it.counter.addAndGet(-att.written.get())
                                err = e
                            }
                        }
                        att.job = j
                        j.join()
                        if (ok) {
                            val first = synchronized(lock) { if (it.chunks.get(i)) false else { it.chunks.set(i); true } }
                            if (first) {
                                remaining.decrementAndGet()
                                // the other connection on this chunk lost the race
                                synchronized(list) { list.filter { a -> a !== att }.forEach { a -> a.job?.cancel() } }
                            } else it.counter.addAndGet(-att.written.get())
                            break
                        }
                        if (isDone(i)) break
                        if (att.slow) continue // dropped for being slow: open a fresh connection right away
                        val e = err ?: break
                        if (dup) break // a helper connection that failed: the main one carries on
                        if (e is Busy) {
                            // at most one connection less every 2 s, so a short hiccup does not cost the speed
                            val t = System.currentTimeMillis(); val l = lastCut.get()
                            if (t - l > 2000 && lastCut.compareAndSet(l, t)) cap.set(minOf(cap.get(), (alive.get() - 1).coerceAtLeast(2)))
                            if (retire()) { pending.addFirst(i); return true }
                            if (++busy > 40) throw IOException(tr("انقطع الاتصال"))
                            delay(1500)
                            continue
                        }
                        if (e is Fail || e is Refresh || ++attempt > 6) throw e
                        delay(800L * attempt)
                    }
                } finally {
                    synchronized(list) { list.remove(att) }
                }
            }
            return false
        }

        val slots = AtomicInteger(0)
        fun spawn(scope: CoroutineScope) {
            alive.incrementAndGet()
            val slot = slots.getAndIncrement()
            scope.launch(DL) { var retired = false; try { retired = worker(slot) } finally { if (!retired) alive.decrementAndGet() } }
        }

        coroutineScope {
        repeat(conns) { spawn(this) }

        if (boost) {
            // more connections while they make it faster
            launch {
                var workers = conns
                var last = 0L
                var prev = it.counter.get()
                delay(2500)
                while (remaining.get() > 0 && alive.get() > 0 && workers < cap.get() && pending.isNotEmpty()) {
                    val now = it.counter.get()
                    val speed = now - prev
                    prev = now
                    if (last > 0 && speed < last * 1.08) break // no gain any more: the line (or the server) is full
                    last = speed
                    val add = minOf(4, cap.get() - workers)
                    repeat(add) { spawn(this@coroutineScope) }
                    workers += add
                    delay(2500)
                }
            }
            // drop connections that are far slower than the others
            launch {
                while (remaining.get() > 0 && alive.get() > 0) {
                    delay(1000)
                    val now = System.currentTimeMillis()
                    val all = running.values.flatMap { l -> synchronized(l) { l.toList() } }.filter { a -> a.job?.isActive == true }
                    if (all.size < 3) continue
                    val rate = all.associateWith { a -> a.written.get() * 1000.0 / (now - a.startedAt).coerceAtLeast(1) }
                    val median = rate.values.sorted()[rate.size / 2]
                    for ((a, r) in rate) {
                        if (now - a.startedAt > 4000 && r < median * 0.3 && a.len - a.written.get() > a.len / 4) {
                            a.slow = true
                            a.job?.cancel()
                        }
                    }
                }
            }
        }
        }
        focus.remove(it.id)
        if (remaining.get() > 0) throw IOException(tr("انقطع الاتصال"))
        it.counter.set(it.total - doneBefore)
        it.done = it.total
    }

    private suspend fun fetchRange(it: DItem, ch: FileChannel, start: Long, end: Long, written: AtomicLong) {
        val yt = isYt(it.url)
        val req = if (yt) Net.request(ytRange(it.url, start, end), it.headers).build()
        else Net.request(src(it), it.headers).header("Range", "bytes=${start}-${end}").build()
        Net.client.newCall(req).execute().use { r ->
            if (yt && (r.code == 403 || r.code == 410)) throw Refresh()
            if (r.code == 429 || r.code == 503) throw Busy()
            if (!yt && it.direct.isNotEmpty() && r.code in 400..499) {
                it.direct = "" // the address expired: the next try goes through the link again
                throw IOException("HTTP ${r.code}")
            }
            if (!yt && it.direct.isEmpty() && r.code == 206) remember(it, r)
            if (yt && r.code == 200) { /* range= answers 200 with just the piece */ }
            else if (r.code == 200) throw Fail(tr("الخادم لا يدعم التحميل المتوازي"))
            if (r.code != 206 && !(yt && r.code == 200)) throw IOException("HTTP ${r.code}")
            val input = r.body.byteStream()
            val buf = ByteArray(128 * 1024)
            var pos = start
            while (true) {
                coroutineContext.ensureActive()
                val k = input.read(buf)
                if (k < 0) break
                val bb = ByteBuffer.wrap(buf, 0, k)
                while (bb.hasRemaining()) pos += ch.write(bb, pos)
                written.addAndGet(k.toLong())
                it.counter.addAndGet(k.toLong())
            }
            if (pos != end + 1) throw IOException(tr("انقطع الاتصال"))
        }
    }

    private suspend fun single(it: DItem, sink: Sink) {
        val resumeFrom = if (it.supportsRange && it.done > 0 && it.uri.isNotEmpty()) it.done else 0L
        baseMap[it.id] = resumeFrom
        it.counter.set(0)
        val b = Net.request(src(it), it.headers)
        if (resumeFrom > 0) b.header("Range", "bytes=${resumeFrom}-")
        Net.client.newCall(b.build()).execute().use { r ->
            if (r.code >= 400) throw Fail(tr("الخادم رفض الطلب ({0})", r.code))
            var pos = if (r.code == 206) resumeFrom else 0L
            if (pos == 0L) {
                baseMap[it.id] = 0L
                sink.channel.truncate(0)
            }
            if (it.total <= 0) it.total = (r.header("Content-Length")?.toLongOrNull() ?: -1).let { l -> if (l > 0) l + pos else -1 }
            val input = r.body.byteStream()
            val buf = ByteArray(256 * 1024)
            while (true) {
                coroutineContext.ensureActive()
                val k = input.read(buf)
                if (k < 0) break
                val bb = ByteBuffer.wrap(buf, 0, k)
                while (bb.hasRemaining()) pos += sink.channel.write(bb, pos)
                it.counter.addAndGet(k.toLong())
            }
            if (it.total > 0 && pos < it.total) throw IOException(tr("انقطع الاتصال"))
            it.total = pos
            it.done = pos
        }
    }

    // ---------------- HLS ----------------

    /** A track to fetch piece by piece: optional init segment + media segments (or byte ranges of one file). */
    private class Plan(val init: Hls.Segment?, val segs: List<Hls.Segment>)

    private fun hlsPlan(it: DItem, url: String): Plan {
        val pl = Hls.parse(url, Net.text(url, it.headers) ?: throw Fail(tr("تعذّر قراءة قائمة التشغيل")))
        if (pl.isMaster) throw Fail(tr("قائمة تشغيل غير متوقعة"))
        if (!pl.ended) throw Fail(tr("هذا بث مباشر ولا يمكن تحميله"))
        if (pl.segments.isEmpty()) throw Fail(tr("قائمة التشغيل فارغة"))
        return Plan(pl.initUrl?.let { i -> Hls.Segment(i, 0.0, null, 0, pl.initRange) }, pl.segments)
    }

    /** One big file split into 4 MB ranges so it downloads in parallel and resumes. */
    private fun filePlan(it: DItem, url: String): Plan {
        if (isYt(url)) clen(url)?.let { size ->
            val step = 1L * 1024 * 1024
            return Plan(null, (0 until ((size + step - 1) / step)).map { i -> Hls.Segment(url, 0.0, null, i, longArrayOf(i * step, minOf(step, size - i * step))) })
        }
        val req = Net.request(url, it.headers).header("Range", "bytes=0-0").build()
        val size = Net.client.newCall(req).execute().use { r ->
            if (r.code >= 400) throw Fail(tr("الخادم رفض الطلب ({0})", r.code))
            val cr = r.header("Content-Range")
            if (r.code == 206 && cr != null && cr.contains('/')) cr.substringAfter('/').trim().toLongOrNull() ?: -1 else -1
        }
        if (size <= 0) return Plan(null, listOf(Hls.Segment(url, 0.0, null, 0, null)))
        val step = 4L * 1024 * 1024
        val segs = (0 until ((size + step - 1) / step)).map { i -> Hls.Segment(url, 0.0, null, i, longArrayOf(i * step, minOf(step, size - i * step))) }
        return Plan(null, segs)
    }

    private fun dashPlan(r: Dash.Rep, it: DItem): Plan =
        if (r.single != null) filePlan(it, r.single) else Plan(r.init, r.segments)

    /** Works out what to fetch for hls / dash / mix items: (picture, sound). */
    private fun plans(it: DItem): Pair<Plan?, Plan?> {
        when (it.kind) {
            "hls" -> {
                var v = it.variantUrl
                var a = it.audioUrl
                if (v.isEmpty() && !(it.audioOnly && a.isNotEmpty())) {
                    val pl = Hls.parse(it.url, Net.text(it.url, it.headers) ?: throw Fail(tr("تعذّر قراءة قائمة التشغيل")))
                    if (pl.isMaster) {
                        val best = pl.variants.firstOrNull() ?: throw Fail(tr("لا توجد جودات"))
                        v = best.url
                        if (a.isEmpty()) a = best.audioUrl ?: ""
                        if (it.quality.isEmpty()) it.quality = best.label
                    } else v = it.url
                }
                val vp = if (v.isNotEmpty() && !(it.audioOnly && a.isNotEmpty())) hlsPlan(it, v) else null
                val ap = if (a.isNotEmpty()) hlsPlan(it, a) else null
                return vp to ap
            }
            "dash" -> {
                val mpd = Dash.parse(it.url, Net.text(it.url, it.headers) ?: throw Fail(tr("تعذّر قراءة ملف الفيديو")))
                if (mpd.live) throw Fail(tr("هذا بث مباشر ولا يمكن تحميله"))
                val vids = mpd.reps.filter { r -> r.type == "video" && !r.drm }
                val auds = mpd.reps.filter { r -> r.type == "audio" && !r.drm }
                if (vids.isEmpty() && auds.isEmpty()) throw Fail(if (mpd.reps.any { r -> r.drm }) tr("هذا الفيديو محمي ولا يمكن تحميله") else tr("لا توجد جودات"))
                val v = if (it.audioOnly && it.audioUrl.isNotEmpty()) null
                    else vids.firstOrNull { r -> r.id == it.variantUrl } ?: vids.maxByOrNull { r -> r.height * 100_000L + r.bandwidth }
                val a = auds.firstOrNull { r -> r.id == it.audioUrl } ?: if (it.audioUrl.isEmpty() && it.variantUrl.isEmpty()) auds.maxByOrNull { r -> r.bandwidth } else null
                if (v != null && it.quality.isEmpty()) it.quality = "${minOf(v.width, v.height).takeIf { h -> h > 0 } ?: v.height}p"
                return v?.let { r -> dashPlan(r, it) } to a?.let { r -> dashPlan(r, it) }
            }
            else -> { // mix: picture file + optional sound file
                val vp = if (it.variantUrl.isNotEmpty() && !(it.audioOnly && it.audioUrl.isNotEmpty())) filePlan(it, it.variantUrl) else null
                val ap = if (it.audioUrl.isNotEmpty()) filePlan(it, it.audioUrl) else null
                return vp to ap
            }
        }
    }

    /** Sniffs a container from its first bytes. */
    private fun sniff(f: File): String {
        val h = ByteArray(12)
        val n = try { f.inputStream().use { s -> s.read(h) } } catch (e: Exception) { 0 }
        if (n < 4) return "bin"
        val box = String(h, 4, 4, Charsets.ISO_8859_1)
        return when {
            h[0] == 0x47.toByte() -> "ts"
            box == "ftyp" || box == "styp" || box == "moov" || box == "moof" || box == "sidx" -> "mp4"
            h[0] == 0x1A.toByte() && h[1] == 0x45.toByte() && h[2] == 0xDF.toByte() && h[3] == 0xA3.toByte() -> "webm"
            h[0] == 0xFF.toByte() && (h[1].toInt() and 0xF6) == 0xF0 -> "aac"
            h[0] == 'I'.code.toByte() && h[1] == 'D'.code.toByte() && h[2] == '3'.code.toByte() -> "mp3"
            else -> "bin"
        }
    }

    /** Sound only: turns the track into the format the user chose. */
    /**
     * MP3 / M4A from the downloaded sound. Tried twice; if the phone still cannot convert it,
     * the sound is kept as it came (M4A / WebM) rather than failing and downloading it all again.
     */
    private fun convertAudio(it: DItem, src: File, dir: File): File {
        val target = it.audioFormat
        if (target != "mp3" && target != "m4a") return src
        if (target == "m4a" && src.name.endsWith(".m4a") && AudioConv.codec(src) == "audio/mp4a-latm") return src
        val label = target.uppercase()
        val out = File(dir, "final.${target}")
        try {
            repeat(2) { attempt ->
                it.note = tr("جارِ التحويل إلى {0}…", label)
                val p: (Float) -> Unit = { f -> it.note = tr("جارِ التحويل إلى {0} · {1}%", label, (f * 100).toInt()) }
                val ok = if (target == "mp3") AudioConv.toMp3(src, out, it.audioKbps, p) else AudioConv.toM4a(src, out, it.audioKbps, p)
                if (ok) return out
                if (attempt == 0) System.gc()
            }
        } finally { it.note = "" }
        it.error = "" // kept in its own format instead
        Ui.post { Ui.toast(tr("تعذّر التحويل إلى {0}، حُفظ الصوت بصيغته الأصلية", label), R.drawable.ic_music) }
        return src
    }

    /** New links from YouTube for the same qualities (they expire, or get limited mid-way). */
    private fun refreshYouTube(it: DItem) {
        val id = YouTube.id(it.url) ?: YouTube.id(it.pageUrl) ?: throw Fail(tr("انتهت صلاحية الرابط، حمّل الفيديو من جديد"))
        val info = YouTube.fresh(id)
        var changed = false
        fun swap(u: String): String {
            if (!isYt(u)) return u
            val tag = itag(u)
            val mime = Regex("[?&]mime=([^&]+)").find(u)?.groupValues?.get(1)?.let { m -> Uri.decode(m) }
            val res = Regex("(\\d{3,4})p").find(it.quality)?.groupValues?.get(1)?.toIntOrNull()
            val n = info.streams.firstOrNull { s -> itag(s.url) == tag }?.url
                // another app's links can use other ids for the same quality
                ?: info.streams.filter { s -> s.mime == mime && !s.audio && s.video && res != null && minOf(s.width, s.height) == res }.maxByOrNull { s -> s.bitrate }?.url
                ?: info.streams.filter { s -> s.mime == mime && s.video && !s.audio }.minByOrNull { s -> kotlin.math.abs(s.size - (clen(u) ?: 0)) }?.takeIf { mime?.startsWith("video") == true }?.url
                ?: info.streams.filter { s -> s.mime == mime && !s.video }.maxByOrNull { s -> s.bitrate }?.takeIf { mime?.startsWith("audio") == true }?.url
                ?: throw Fail(tr("هذه الجودة لم تعد متوفرة، اختر جودة أخرى"))
            if (clen(n) != clen(u)) changed = true
            return n
        }
        it.variantUrl = swap(it.variantUrl)
        it.audioUrl = swap(it.audioUrl)
        if (it.kind == "file") it.url = swap(it.url)
        it.headers = info.headers
        if (changed) { // a different file: start over rather than mix pieces of two files
            File(app.cacheDir, "hls/${it.id}").deleteRecursively()
            it.chunks = BitSet(); it.connectionsUsed = 0; it.done = 0
        }
        save(true)
    }

    private suspend fun runMedia(it: DItem) = withContext(DL) {
        val (vPlan, aPlan) = plans(it)
        if (vPlan == null && aPlan == null) throw Fail(tr("لا يوجد ما يمكن تحميله"))
        val dir = File(app.cacheDir, "hls/${it.id}").apply { mkdirs() }

        val jobs = mutableListOf<Pair<File, Hls.Segment>>()
        fun add(p: Plan?, prefix: String) {
            p ?: return
            p.init?.let { i -> jobs += File(dir, "${prefix}_init") to i }
            p.segs.forEachIndexed { i, sg -> jobs += File(dir, "${prefix}_%06d".format(i)) to sg }
        }
        add(vPlan, "v"); add(aPlan, "a")
        if (it.kind == "hls" && vPlan != null && aPlan == null && !it.audioOnly) it.liveJobs = jobs

        val total = jobs.size
        val doneCount = AtomicInteger(jobs.count { j -> j.first.exists() })
        val knownBytes = jobs.sumOf { j -> j.second.range?.get(1) ?: 0L }.takeIf { b -> jobs.all { j -> j.second.range != null } }
        baseMap[it.id] = jobs.filter { j -> j.first.exists() }.sumOf { j -> j.first.length() }
        it.counter.set(0)
        fun estimate() {
            if (knownBytes != null) { it.total = knownBytes; return }
            val d = doneCount.get()
            val bytes = (baseMap[it.id] ?: 0L) + it.counter.get()
            if (d >= 3 || (d > 0 && it.total <= 0)) it.total = (bytes.toDouble() / d * total).toLong()
        }
        estimate()
        val keys = java.util.concurrent.ConcurrentHashMap<String, ByteArray>()
        val next = AtomicInteger(0)
        // the accelerator fetches twice as many pieces at once
        val yt = isYt(it.variantUrl) || isYt(it.audioUrl)
        val conns = if (yt) ytConns(it) else (if (S.accelerate) S.connections * 2 else S.connections).coerceIn(1, 32)
        coroutineScope {
            (0 until conns).map { slot ->
                launch {
                    while (true) {
                        polite(slot)
                        val idx = next.getAndIncrement()
                        if (idx >= jobs.size) break
                        val (f, seg) = jobs[idx]
                        if (f.exists()) continue
                        var attempt = 0
                        while (true) {
                            ensureActive()
                            try {
                                val data = fetchSegment(it, seg, keys)
                                val part = File(f.path + ".part")
                                part.writeBytes(data)
                                part.renameTo(f)
                                doneCount.incrementAndGet()
                                estimate()
                                break
                            } catch (e: CancellationException) {
                                throw e
                            } catch (e: Fail) {
                                throw e
                            } catch (e: Refresh) {
                                throw e
                            } catch (e: Exception) {
                                if (++attempt > 8) throw Fail(tr("تعذّر تحميل جزء من الفيديو، تحقق من الإنترنت وأكمل التحميل"))
                                delay(700L * attempt)
                            }
                        }
                    }
                }
            }.forEach { j -> j.join() }
        }

        // join the pieces of each track
        var video: File? = null
        if (vPlan != null) {
            val raw = File(dir, "video.raw")
            concat(jobs.filter { j -> j.first.name.startsWith("v_") }.map { j -> j.first }, raw)
            video = File(dir, "video." + sniff(raw)).also { f -> raw.renameTo(f) }
        }
        var audio: File? = null
        if (aPlan != null) {
            val raw = File(dir, "audio.raw")
            concat(jobs.filter { j -> j.first.name.startsWith("a_") }.map { j -> j.first }, raw)
            audio = File(dir, "audio." + sniff(raw)).also { f -> raw.renameTo(f) }
        }

        var final: File
        if (it.audioOnly) {
            val src = audio ?: video!!
            val out = File(dir, "out.m4a")
            final = when {
                Remuxer.mux(listOf(src to "audio"), out) -> out
                else -> File(dir, "out.webm").takeIf { o -> Remuxer.mux(listOf(src to "audio"), o, webm = true) }
                    ?: if (audio != null) audio else throw Fail(tr("تعذّر استخراج الصوت من هذا الفيديو"))
            }
        } else {
            val v = video ?: audio!!
            val out = File(dir, "out.mp4")
            val inputs = if (audio != null && video != null) listOf(video to "video", audio to "audio") else listOf(v to "any")
            final = when {
                Remuxer.mux(inputs, out) -> out
                Remuxer.mux(inputs, File(dir, "out.webm"), webm = true) -> File(dir, "out.webm")
                else -> v // keep the raw stream (TS / fMP4) if it can't be remuxed
            }
        }
        if (it.audioOnly) {
            final = convertAudio(it, final, dir)
            // YouTube sound: title, channel name and the channel's picture as the cover
            (YouTube.id(it.pageUrl) ?: YouTube.id(it.url))?.let { vid ->
                try {
                    val (author, cover) = YouTube.channelCover(vid)
                    Tagger.tag(final, it.name.replace(Regex("\\.(mp3|m4a|mp4|webm|aac|opus)$", RegexOption.IGNORE_CASE), ""), author, cover)
                } catch (e: Exception) { }
            }
        }
        val ext = final.name.substringAfterLast('.')
        it.mime = when (ext) {
            "m4a" -> "audio/mp4"
            "aac" -> "audio/aac"
            "mp3" -> "audio/mpeg"
            "webm" -> if (it.audioOnly) "audio/webm" else "video/webm"
            "ts" -> "video/mp2t"
            else -> "video/mp4"
        }
        if (it.uri.isEmpty()) it.name = cleanName(it.name.ifBlank { "video" }) + "." + ext
        it.total = final.length()
        val sink = Sink.open(app, it)
        try {
            final.inputStream().use { input ->
                val buf = ByteArray(512 * 1024)
                var pos = 0L
                sink.channel.truncate(0)
                while (true) {
                    val k = input.read(buf)
                    if (k < 0) break
                    val bb = ByteBuffer.wrap(buf, 0, k)
                    while (bb.hasRemaining()) pos += sink.channel.write(bb, pos)
                }
            }
            sink.finish(app, it)
        } finally {
            sink.close()
        }
        it.counter.set(final.length() - (baseMap[it.id] ?: 0))
        it.done = final.length()
        it.liveJobs = null
        if (watching != it.id) dir.deleteRecursively() // else the player still reads its pieces: removed when it closes
    }

    private fun fetchSegment(it: DItem, seg: Hls.Segment, keys: MutableMap<String, ByteArray>): ByteArray {
        val yt = isYt(seg.url)
        // YouTube links change when refreshed: the piece is fetched from the current link of its track
        val url = if (yt) (if (itag(seg.url) == itag(it.variantUrl)) it.variantUrl else if (itag(seg.url) == itag(it.audioUrl)) it.audioUrl else seg.url) else seg.url
        val r0 = seg.range
        val b = if (yt && r0 != null) Net.request(ytRange(url, r0[0], r0[0] + r0[1] - 1), it.headers)
        else Net.request(url, it.headers).also { b -> r0?.let { r -> b.header("Range", "bytes=${r[0]}-${r[0] + r[1] - 1}") } }
        var got = 0L
        val data = try {
            Net.client.newCall(b.build()).execute().use { r ->
                if (yt && (r.code == 403 || r.code == 410)) throw Refresh()
                if (!r.isSuccessful) throw IOException("HTTP ${r.code}")
                val input = r.body.byteStream()
                val out = java.io.ByteArrayOutputStream(1 shl 20)
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val k = input.read(buf)
                    if (k < 0) break
                    out.write(buf, 0, k)
                    got += k
                    it.counter.addAndGet(k.toLong())
                }
                out.toByteArray()
            }
        } catch (e: Exception) {
            it.counter.addAndGet(-got) // the piece is fetched again: do not count it twice
            throw e
        }
        if (r0 != null && data.size.toLong() < r0[1]) { it.counter.addAndGet(-got); throw IOException(tr("انقطع الاتصال")) }
        val key = seg.key ?: return data
        if (key.method != "AES-128" || key.uri == null) throw Fail(tr("هذا الفيديو محمي ولا يمكن تحميله"))
        val k = keys.getOrPut(key.uri) {
            Net.client.newCall(Net.request(key.uri, it.headers).build()).execute().use { r ->
                if (!r.isSuccessful) throw IOException("key ${r.code}")
                r.body.bytes()
            }
        }
        val iv = key.iv ?: ByteArray(16).also { a -> var s = seg.seq; for (i in 15 downTo 8) { a[i] = (s and 0xff).toByte(); s = s shr 8 } }
        val c = Cipher.getInstance("AES/CBC/PKCS5Padding")
        c.init(Cipher.DECRYPT_MODE, SecretKeySpec(k, "AES"), IvParameterSpec(iv))
        return c.doFinal(data)
    }

    private fun concat(parts: List<File>, out: File) {
        FileOutputStream(out).channel.use { o ->
            for (p in parts.sortedBy { f -> if (f.name.endsWith("_init")) "" else f.name }) {
                RandomAccessFile(p, "r").channel.use { i -> var pos = 0L; val size = i.size(); while (pos < size) pos += i.transferTo(pos, size - pos, o) }
            }
        }
    }

    // ---------------- output files ----------------

    private fun deleteOutput(it: DItem) {
        try {
            if (it.uri.startsWith("content://")) app.contentResolver.delete(Uri.parse(it.uri), null, null)
            else if (it.uri.isNotEmpty()) File(it.uri).delete()
        } catch (e: Exception) { /* ignore */ }
    }

    private class Sink(val channel: FileChannel, private val pfd: ParcelFileDescriptor?, private val raf: RandomAccessFile?) {
        fun close() {
            try { channel.close() } catch (e: Exception) { }
            try { pfd?.close() } catch (e: Exception) { }
            try { raf?.close() } catch (e: Exception) { }
        }

        fun finish(c: Context, it: DItem) {
            if (it.uri.startsWith("content://")) {
                val v = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
                try { c.contentResolver.update(Uri.parse(it.uri), v, null, null) } catch (e: Exception) { }
            } else if (it.uri.isNotEmpty()) {
                MediaScannerConnection.scanFile(c, arrayOf(it.uri), null, null)
            }
        }

        companion object {
            @SuppressLint("InlinedApi")
            fun open(c: Context, it: DItem): Sink {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val r = c.contentResolver
                    var uri = if (it.uri.startsWith("content://")) Uri.parse(it.uri) else null
                    if (uri != null) {
                        try {
                            val p = r.openFileDescriptor(uri, "rw")!!
                            return Sink(FileOutputStream(p.fileDescriptor).channel, p, null)
                        } catch (e: Exception) {
                            uri = null
                        }
                    }
                    val v = ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, it.name)
                        put(MediaStore.MediaColumns.MIME_TYPE, it.mime.ifBlank { mimeOf(it.name) })
                        put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/dudu")
                        put(MediaStore.MediaColumns.IS_PENDING, 1)
                    }
                    val created = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: throw Fail(tr("تعذّر إنشاء الملف"))
                    it.uri = created.toString()
                    it.chunks = BitSet(); it.connectionsUsed = 0; it.done = 0
                    val p = r.openFileDescriptor(created, "rw")!!
                    return Sink(FileOutputStream(p.fileDescriptor).channel, p, null)
                }
                val f = if (it.uri.isNotEmpty()) File(it.uri) else {
                    val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "dudu").apply { mkdirs() }
                    var f = File(dir, it.name)
                    var n = 1
                    while (f.exists()) f = File(dir, it.name.substringBeforeLast('.') + " (${n})." + it.name.substringAfterLast('.', "bin")).also { n++ }
                    it.uri = f.path
                    it.chunks = BitSet(); it.connectionsUsed = 0; it.done = 0
                    f
                }
                val raf = RandomAccessFile(f, "rw")
                return Sink(raf.channel, null, raf)
            }
        }
    }

    // ---------------- names ----------------

    fun cleanName(n: String): String {
        val s = n.replace(Regex("[\\\\/:*?\"<>|\\n\\r\\t]"), " ").replace(Regex("\\s+"), " ").trim()
        return (if (s.length > 120) s.take(120) else s).ifBlank { "dudu-" + System.currentTimeMillis() }
    }

    fun mimeOf(name: String): String =
        MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"

    private fun withExtension(name: String, mime: String, url: String): String {
        if (name.contains('.') && name.substringAfterLast('.').length in 2..5) return name
        val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime)
            ?: Url.fileName(url).substringAfterLast('.', "").takeIf { it.length in 2..5 }
            ?: return name
        return "${name}.${ext}"
    }

    private fun fileNameFromDisposition(cd: String?): String? {
        if (cd == null) return null
        Regex("filename\\*=(?:UTF-8'')?([^;]+)", RegexOption.IGNORE_CASE).find(cd)?.let {
            return try { java.net.URLDecoder.decode(it.groupValues[1].trim('"', ' '), "UTF-8") } catch (e: Exception) { null }
        }
        return Regex("filename=\"?([^\";]+)\"?", RegexOption.IGNORE_CASE).find(cd)?.groupValues?.get(1)
    }
}
