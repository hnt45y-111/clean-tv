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
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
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
    val url: String,
    val kind: String, // file or hls
    name: String,
    var mime: String,
    val headers: Map<String, String>,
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
    var uri by mutableStateOf("")
    var quality by mutableStateOf("")

    // engine state
    var supportsRange = false
    var chunkSize = 0L
    var chunks = BitSet()
    var connectionsUsed = 0
    @Volatile var job: Job? = null
    val counter = AtomicLong(0)

    val isVideo get() = mime.startsWith("video/") || kind == "hls" || name.lowercase().let { n -> listOf(".mp4", ".mkv", ".webm", ".ts", ".mov", ".m4v", ".3gp", ".avi", ".flv").any { n.endsWith(it) } }
    val isAudio get() = mime.startsWith("audio/") || name.lowercase().let { n -> listOf(".mp3", ".m4a", ".aac", ".ogg", ".opus", ".flac", ".wav").any { n.endsWith(it) } }
    val progress get() = if (total > 0) (done.toFloat() / total).coerceIn(0f, 1f) else 0f

    fun toJson(): JSONObject = JSONObject()
        .put("id", id).put("url", url).put("kind", kind).put("name", name).put("mime", mime)
        .put("headers", JSONObject(headers as Map<*, *>)).put("page", pageUrl).put("created", createdAt)
        .put("variant", variantUrl).put("status", status.name).put("total", total).put("done", done)
        .put("error", error).put("uri", uri).put("quality", quality).put("range", supportsRange)
        .put("chunk", chunkSize).put("chunks", chunks.toLongArray().joinToString(","))

    companion object {
        fun fromJson(o: JSONObject): DItem {
            val h = mutableMapOf<String, String>()
            o.optJSONObject("headers")?.let { j -> j.keys().forEach { k -> h[k] = j.optString(k) } }
            return DItem(o.getLong("id"), o.getString("url"), o.optString("kind", "file"), o.optString("name"), o.optString("mime"), h,
                o.optString("page"), o.optLong("created"), o.optString("variant")).apply {
                status = runCatching { DStatus.valueOf(o.optString("status")) }.getOrDefault(DStatus.PAUSED)
                total = o.optLong("total", -1); done = o.optLong("done"); error = o.optString("error"); uri = o.optString("uri")
                quality = o.optString("quality"); supportsRange = o.optBoolean("range"); chunkSize = o.optLong("chunk")
                val c = o.optString("chunks")
                if (c.isNotEmpty()) chunks = BitSet.valueOf(c.split(',').map { it.toLong() }.toLongArray())
            }
        }
    }
}

private class Fail(msg: String) : IOException(msg)

/** Fast multi-connection download manager with resume and HLS support. */
object Downloads {
    val items = mutableStateListOf<DItem>()
    private lateinit var app: Context
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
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

    fun enqueue(media: MediaItem, variant: Variant? = null): DItem {
        val kind = if (media.kind == "hls") "hls" else "file"
        val base = media.fileName.ifBlank { media.title.ifBlank { Url.fileName(media.url) } }
        val name = cleanName(if (kind == "hls") base.substringBeforeLast(".m3u8") else base)
        val it = DItem(System.currentTimeMillis(), media.url, kind, name, media.mime, media.headers, media.pageUrl,
            System.currentTimeMillis(), variant?.url ?: "")
        if (media.size > 0) it.total = media.size
        if (variant != null) it.quality = variant.label
        items.add(0, it)
        save(true)
        schedule()
        return it
    }

    fun enqueueUrl(url: String, name: String = "", mime: String = "", headers: Map<String, String> = emptyMap(), page: String = ""): DItem =
        enqueue(MediaItem(url, MediaItem.kindFor(url, mime).let { k -> if (k == "hls") "hls" else "file" }, mime, -1, name, headers, page))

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
                if (it.kind == "hls") runHls(it) else runFile(it)
                it.status = DStatus.DONE
                it.speed = 0
                if (it.total < it.done) it.total = it.done
                DownloadService.notifyDone(app, it)
            } catch (e: CancellationException) {
                if (it.status == DStatus.RUNNING) it.status = DStatus.PAUSED
            } catch (e: Exception) {
                it.status = DStatus.FAILED
                it.error = (e as? Fail)?.message ?: "تعذّر التحميل: ${e.message ?: e.javaClass.simpleName}"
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

    // bytes already on disk before this run
    private val DItem.doneBase: Long get() = baseMap[id] ?: 0L
    private val baseMap = java.util.concurrent.ConcurrentHashMap<Long, Long>()

    // ---------------- direct files ----------------

    private fun probe(it: DItem) {
        val req = Net.request(it.url, it.headers).header("Range", "bytes=0-0").get().build()
        Net.client.newCall(req).execute().use { r ->
            if (r.code >= 400) throw Fail("الخادم رفض الطلب (${r.code})")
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
        }
    }

    private suspend fun runFile(it: DItem) {
        if (it.uri.isEmpty() || it.total <= 0) probe(it)
        val sink = Sink.open(app, it)
        try {
            val conns = S.connections.coerceIn(1, 32)
            if (it.supportsRange && it.total > 2L * 1024 * 1024 && conns > 1) multi(it, sink, conns) else single(it, sink)
            sink.finish(app, it)
        } finally {
            sink.close()
        }
    }

    private suspend fun multi(it: DItem, sink: Sink, conns: Int) = coroutineScope {
        if (it.chunkSize <= 0 || it.connectionsUsed == 0) {
            it.chunkSize = (it.total / (conns * 4)).coerceIn(512L * 1024, 8L * 1024 * 1024)
            it.chunks = BitSet()
            it.connectionsUsed = conns
        }
        val chunk = it.chunkSize
        val n = ((it.total + chunk - 1) / chunk).toInt()
        val doneBefore = (0 until n).filter { i -> it.chunks.get(i) }.sumOf { i -> minOf(chunk, it.total - i * chunk) }
        baseMap[it.id] = doneBefore
        it.counter.set(0)
        it.done = doneBefore
        val next = AtomicInteger(0)
        val lock = Any()
        fun take(): Int? {
            while (true) {
                val i = next.getAndIncrement()
                if (i >= n) return null
                if (!synchronized(lock) { it.chunks.get(i) }) return i
            }
        }
        val workers = (1..conns).map { _ ->
            launch(Dispatchers.IO) {
                while (true) {
                    val i = take() ?: break
                    val start = i * chunk
                    val end = minOf(it.total, start + chunk) - 1
                    var attempt = 0
                    while (true) {
                        ensureActive()
                        val written = AtomicLong(0)
                        try {
                            fetchRange(it, sink.channel, start, end, written)
                            synchronized(lock) { it.chunks.set(i) }
                            break
                        } catch (e: CancellationException) {
                            it.counter.addAndGet(-written.get())
                            throw e
                        } catch (e: Exception) {
                            it.counter.addAndGet(-written.get())
                            if (e is Fail || ++attempt > 6) throw e
                            delay(800L * attempt)
                        }
                    }
                }
            }
        }
        workers.forEach { w -> w.join() }
        it.counter.set(it.total - doneBefore)
        it.done = it.total
    }

    private suspend fun fetchRange(it: DItem, ch: FileChannel, start: Long, end: Long, written: AtomicLong) {
        val req = Net.request(it.url, it.headers).header("Range", "bytes=$start-$end").build()
        Net.client.newCall(req).execute().use { r ->
            if (r.code == 200) throw Fail("الخادم لا يدعم التحميل المتوازي")
            if (r.code != 206) throw IOException("HTTP ${r.code}")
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
            if (pos != end + 1) throw IOException("انقطع الاتصال")
        }
    }

    private suspend fun single(it: DItem, sink: Sink) {
        val resumeFrom = if (it.supportsRange && it.done > 0 && it.uri.isNotEmpty()) it.done else 0L
        baseMap[it.id] = resumeFrom
        it.counter.set(0)
        val b = Net.request(it.url, it.headers)
        if (resumeFrom > 0) b.header("Range", "bytes=$resumeFrom-")
        Net.client.newCall(b.build()).execute().use { r ->
            if (r.code >= 400) throw Fail("الخادم رفض الطلب (${r.code})")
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
            if (it.total > 0 && pos < it.total) throw IOException("انقطع الاتصال")
            it.total = pos
            it.done = pos
        }
    }

    // ---------------- HLS ----------------

    private suspend fun runHls(it: DItem) = withContext(Dispatchers.IO) {
        var url = it.url
        var text = Net.text(url, it.headers) ?: throw Fail("تعذّر قراءة قائمة التشغيل")
        var pl = Hls.parse(url, text)
        var audioUrl: String? = null
        if (pl.isMaster) {
            val v = pl.variants.firstOrNull { v -> v.url == it.variantUrl } ?: pl.variants.firstOrNull() ?: throw Fail("لا توجد جودات")
            url = v.url
            audioUrl = v.audioUrl
            it.quality = v.label
            text = Net.text(url, it.headers) ?: throw Fail("تعذّر قراءة الجودة المختارة")
            pl = Hls.parse(url, text)
        }
        if (!pl.ended) throw Fail("هذا بث مباشر ولا يمكن تحميله")
        if (pl.segments.isEmpty()) throw Fail("قائمة التشغيل فارغة")
        val audio = audioUrl?.let { a -> Net.text(a, it.headers)?.let { t -> Hls.parse(a, t) } }
        val dir = File(app.cacheDir, "hls/${it.id}").apply { mkdirs() }

        val jobs = mutableListOf<Triple<File, Hls.Segment, Boolean>>() // file, segment, isInit
        pl.initUrl?.let { i -> jobs += Triple(File(dir, "v_init"), Hls.Segment(i, 0.0, null, 0, pl.initRange), true) }
        pl.segments.forEachIndexed { i, s -> jobs += Triple(File(dir, "v_%06d".format(i)), s, false) }
        audio?.initUrl?.let { i -> jobs += Triple(File(dir, "a_init"), Hls.Segment(i, 0.0, null, 0, audio.initRange), true) }
        audio?.segments?.forEachIndexed { i, s -> jobs += Triple(File(dir, "a_%06d".format(i)), s, false) }

        val total = jobs.size
        val doneCount = AtomicInteger(jobs.count { j -> j.first.exists() })
        var bytesBefore = jobs.filter { j -> j.first.exists() }.sumOf { j -> j.first.length() }
        baseMap[it.id] = bytesBefore
        it.counter.set(0)
        fun estimate() {
            val d = doneCount.get()
            val bytes = baseMap[it.id]!! + it.counter.get()
            if (d > 0) it.total = (bytes.toDouble() / d * total).toLong()
        }
        estimate()
        val keys = java.util.concurrent.ConcurrentHashMap<String, ByteArray>()
        val next = AtomicInteger(0)
        val conns = S.connections.coerceIn(1, 32)
        coroutineScope {
            (1..conns).map { _ ->
                launch {
                    while (true) {
                        val idx = next.getAndIncrement()
                        if (idx >= jobs.size) break
                        val (f, seg, _) = jobs[idx]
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
                            } catch (e: Exception) {
                                if (++attempt > 6) throw Fail("تعذّر تحميل جزء من الفيديو")
                                delay(700L * attempt)
                            }
                        }
                    }
                }
            }.forEach { j -> j.join() }
        }
        bytesBefore = jobs.sumOf { j -> j.first.length() }

        // join the pieces
        val fmp4 = pl.initUrl != null
        val video = File(dir, if (fmp4) "video.mp4" else "video.ts")
        concat(jobs.filter { j -> j.first.name.startsWith("v_") }.map { j -> j.first }, video)
        var audioFile: File? = null
        if (audio != null) {
            val ext = if (audio.initUrl != null) "mp4" else audio.segments.first().url.substringBefore('?').substringAfterLast('.', "ts").take(4)
            audioFile = File(dir, "audio.$ext")
            concat(jobs.filter { j -> j.first.name.startsWith("a_") }.map { j -> j.first }, audioFile)
        }
        val out = File(dir, "out.mp4")
        val ok = when {
            audioFile != null -> Remuxer.mux(listOf(video to "video", audioFile to "audio"), out)
            !fmp4 -> Remuxer.mux(listOf(video to "any"), out)
            else -> false
        }
        val final = if (ok) out else video
        it.mime = if (final.name.endsWith(".ts")) "video/mp2t" else "video/mp4"
        it.name = cleanName(it.name.substringBeforeLast('.').ifBlank { "video" }) + if (final.name.endsWith(".ts")) ".ts" else ".mp4"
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
        dir.deleteRecursively()
    }

    private fun fetchSegment(it: DItem, seg: Hls.Segment, keys: MutableMap<String, ByteArray>): ByteArray {
        val b = Net.request(seg.url, it.headers)
        seg.range?.let { r -> b.header("Range", "bytes=${r[0]}-${r[0] + r[1] - 1}") }
        val data = Net.client.newCall(b.build()).execute().use { r ->
            if (!r.isSuccessful) throw IOException("HTTP ${r.code}")
            val input = r.body.byteStream()
            val out = java.io.ByteArrayOutputStream(1 shl 20)
            val buf = ByteArray(64 * 1024)
            while (true) {
                val k = input.read(buf)
                if (k < 0) break
                out.write(buf, 0, k)
                it.counter.addAndGet(k.toLong())
            }
            out.toByteArray()
        }
        val key = seg.key ?: return data
        if (key.method != "AES-128" || key.uri == null) throw Fail("هذا الفيديو محمي ولا يمكن تحميله")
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
                    val created = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: throw Fail("تعذّر إنشاء الملف")
                    it.uri = created.toString()
                    it.chunks = BitSet(); it.connectionsUsed = 0; it.done = 0
                    val p = r.openFileDescriptor(created, "rw")!!
                    return Sink(FileOutputStream(p.fileDescriptor).channel, p, null)
                }
                val f = if (it.uri.isNotEmpty()) File(it.uri) else {
                    val dir = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "dudu").apply { mkdirs() }
                    var f = File(dir, it.name)
                    var n = 1
                    while (f.exists()) f = File(dir, it.name.substringBeforeLast('.') + " ($n)." + it.name.substringAfterLast('.', "bin")).also { n++ }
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
        return "$name.$ext"
    }

    private fun fileNameFromDisposition(cd: String?): String? {
        if (cd == null) return null
        Regex("filename\\*=(?:UTF-8'')?([^;]+)", RegexOption.IGNORE_CASE).find(cd)?.let {
            return try { java.net.URLDecoder.decode(it.groupValues[1].trim('"', ' '), "UTF-8") } catch (e: Exception) { null }
        }
        return Regex("filename=\"?([^\";]+)\"?", RegexOption.IGNORE_CASE).find(cd)?.groupValues?.get(1)
    }
}
