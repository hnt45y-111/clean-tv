package com.dudu.browser

import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI
import java.util.concurrent.TimeUnit

const val GECKO_UA = "Mozilla/5.0 (Android 14; Mobile; rv:162.0) Gecko/162.0 Firefox/162.0"

object Net {
    val client: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(40, TimeUnit.SECONDS)
            .followRedirects(true)
            .followSslRedirects(true)
            .retryOnConnectionFailure(true)
            // HTTP/2 would squeeze every parallel range onto ONE connection: no speed-up.
            // HTTP/1.1 gives each range its own connection, which is what makes downloads fast.
            .protocols(listOf(Protocol.HTTP_1_1))
            .connectionPool(okhttp3.ConnectionPool(64, 2, TimeUnit.MINUTES))
            .dispatcher(okhttp3.Dispatcher().apply { maxRequests = 128; maxRequestsPerHost = 64 })
            .build()
    }

    fun request(url: String, headers: Map<String, String>): Request.Builder {
        val b = Request.Builder().url(url)
        var ua = false
        headers.forEach { (k, v) ->
            if (k.equals("range", true) || k.equals("host", true)) return@forEach
            if (k.equals("user-agent", true)) ua = true
            try { b.header(k, v) } catch (e: Exception) { /* invalid header */ }
        }
        if (!ua) b.header("User-Agent", GECKO_UA)
        return b
    }

    fun text(url: String, headers: Map<String, String>): String? = try {
        client.newCall(request(url, headers).build()).execute().use { r -> if (r.isSuccessful) r.body.string() else null }
    } catch (e: Exception) {
        null
    }
}

data class Variant(
    val url: String,
    val bandwidth: Long,
    val width: Int,
    val height: Int,
    val audioUrl: String?,
    val codecs: String = "",
    val fps: Double = 0.0,
) {
    /** The short side, so portrait videos read as 720p rather than 1280p. */
    val res: Int get() = if (width > 0 && height > 0) minOf(width, height) else height
    val label: String
        get() = when {
            res > 0 -> "${res}p"
            bandwidth > 0 -> "${bandwidth / 1000} kbps"
            else -> tr("تلقائي")
        }
}

/** A video, audio or file found on a page. */
data class MediaItem(
    val url: String,
    val kind: String, // hls, dash, video, audio, file
    val mime: String = "",
    val size: Long = -1,
    val fileName: String = "",
    val headers: Map<String, String> = emptyMap(),
    val pageUrl: String = "",
    val title: String = "",
    val variants: List<Variant> = emptyList(),
    val time: Long = System.currentTimeMillis(),
    /** A small picture of it (posts with several pieces), when known. */
    val thumb: String = "",
) {
    val playable get() = kind == "hls" || kind == "dash" || kind == "video" || kind == "audio"
    val badge: String
        get() = when (kind) {
            "hls" -> "HLS"
            "dash" -> "DASH"
            else -> (Url.fileName(url).substringAfterLast('.', "").uppercase().take(4)).ifEmpty { mime.substringAfter('/').uppercase().take(4) }
        }
    val displayName: String
        get() = fileName.ifBlank { title.ifBlank { Url.fileName(url) } }

    fun toJson(): JSONObject = JSONObject()
        .put("url", url).put("kind", kind).put("mime", mime).put("size", size).put("fileName", fileName)
        .put("pageUrl", pageUrl).put("title", title)
        .put("headers", JSONObject(headers as Map<*, *>))
        .put("variants", JSONArray().also { a ->
            variants.forEach { a.put(JSONObject().put("url", it.url).put("bw", it.bandwidth).put("w", it.width).put("h", it.height).put("audio", it.audioUrl ?: "").put("codecs", it.codecs).put("fps", it.fps)) }
        })

    companion object {
        fun fromJson(o: JSONObject): MediaItem {
            val h = mutableMapOf<String, String>()
            o.optJSONObject("headers")?.let { j -> j.keys().forEach { k -> h[k] = j.optString(k) } }
            val v = mutableListOf<Variant>()
            o.optJSONArray("variants")?.let { a ->
                for (i in 0 until a.length()) {
                    val x = a.getJSONObject(i)
                    v += Variant(x.getString("url"), x.optLong("bw"), x.optInt("w"), x.optInt("h"), x.optString("audio").ifEmpty { null }, x.optString("codecs"), x.optDouble("fps", 0.0))
                }
            }
            return MediaItem(
                url = o.getString("url"), kind = o.optString("kind", "video"), mime = o.optString("mime"),
                size = o.optLong("size", -1), fileName = o.optString("fileName"), headers = h,
                pageUrl = o.optString("pageUrl"), title = o.optString("title"), variants = v,
            )
        }

        fun kindFor(url: String, mime: String = ""): String {
            val p = url.substringBefore('?').lowercase()
            return when {
                p.endsWith(".m3u8") || mime.contains("mpegurl") -> "hls"
                p.endsWith(".mpd") || mime.contains("dash") -> "dash"
                mime.startsWith("audio/") || Regex("\\.(mp3|m4a|aac|ogg|opus|flac|wav)$").containsMatchIn(p) -> "audio"
                else -> "video"
            }
        }
    }
}

/** Minimal HLS playlist parser (master and media playlists). */
object Hls {
    data class Key(val method: String, val uri: String?, val iv: ByteArray?)
    data class Segment(val url: String, val duration: Double, val key: Key?, val seq: Long, val range: LongArray?)
    data class Playlist(
        val isMaster: Boolean,
        val variants: List<Variant>,
        val segments: List<Segment>,
        val initUrl: String?,
        val initRange: LongArray?,
        val ended: Boolean,
        val audioUrl: String?,
        val audioTracks: List<AudioTrack> = emptyList(),
    ) {
        val duration: Double get() = segments.sumOf { it.duration }
    }

    data class AudioTrack(val url: String, val name: String, val lang: String, val group: String, val isDefault: Boolean)

    fun resolve(base: String, ref: String): String = try {
        URI(base).resolve(ref.trim()).toString()
    } catch (e: Exception) {
        ref
    }

    private fun attrs(line: String): Map<String, String> {
        val m = mutableMapOf<String, String>()
        Regex("([A-Z0-9-]+)=(\"[^\"]*\"|[^,]*)").findAll(line.substringAfter(':')).forEach {
            m[it.groupValues[1]] = it.groupValues[2].trim('"')
        }
        return m
    }

    private fun hex(s: String): ByteArray {
        val h = s.removePrefix("0x").removePrefix("0X").padStart(32, '0')
        return ByteArray(16) { i -> h.substring(i * 2, i * 2 + 2).toInt(16).toByte() }
    }

    private fun byteRange(v: String, prevEnd: Long): LongArray {
        val len = v.substringBefore('@').trim().toLong()
        val off = if (v.contains('@')) v.substringAfter('@').trim().toLong() else prevEnd
        return longArrayOf(off, len)
    }

    fun parse(base: String, text: String): Playlist {
        val lines = text.lines().map { it.trim() }.filter { it.isNotEmpty() }
        val isMaster = lines.any { it.startsWith("#EXT-X-STREAM-INF") }
        if (isMaster) {
            val audio = mutableMapOf<String, String>()
            val tracks = mutableListOf<AudioTrack>()
            lines.filter { it.startsWith("#EXT-X-MEDIA") }.forEach {
                val a = attrs(it)
                if (a["TYPE"] == "AUDIO" && a["URI"] != null) {
                    val g = a["GROUP-ID"] ?: ""
                    val u = resolve(base, a["URI"]!!)
                    if (!audio.containsKey(g) || a["DEFAULT"] == "YES") audio[g] = u
                    tracks += AudioTrack(u, a["NAME"] ?: "", a["LANGUAGE"] ?: "", g, a["DEFAULT"] == "YES")
                }
            }
            val vs = mutableListOf<Variant>()
            for (i in lines.indices) {
                if (!lines[i].startsWith("#EXT-X-STREAM-INF")) continue
                val a = attrs(lines[i])
                val uri = lines.drop(i + 1).firstOrNull { !it.startsWith("#") } ?: continue
                val res = a["RESOLUTION"]?.split('x')
                vs += Variant(
                    url = resolve(base, uri),
                    bandwidth = a["BANDWIDTH"]?.toLongOrNull() ?: 0,
                    width = res?.getOrNull(0)?.toIntOrNull() ?: 0,
                    height = res?.getOrNull(1)?.toIntOrNull() ?: 0,
                    audioUrl = a["AUDIO"]?.let { audio[it] },
                    codecs = a["CODECS"] ?: "",
                    fps = a["FRAME-RATE"]?.toDoubleOrNull() ?: 0.0,
                )
            }
            val sorted = vs.distinctBy { it.url }.sortedByDescending { if (it.height > 0) it.height.toLong() * 100000 + it.bandwidth else it.bandwidth }
            return Playlist(true, sorted, emptyList(), null, null, true, null, tracks.distinctBy { it.url })
        }
        val segs = mutableListOf<Segment>()
        var seq = lines.firstOrNull { it.startsWith("#EXT-X-MEDIA-SEQUENCE") }?.substringAfter(':')?.trim()?.toLongOrNull() ?: 0L
        var key: Key? = null
        var dur = 0.0
        var range: LongArray? = null
        var prevEnd = 0L
        var initUrl: String? = null
        var initRange: LongArray? = null
        var ended = false
        for (l in lines) {
            when {
                l.startsWith("#EXTINF") -> dur = l.substringAfter(':').substringBefore(',').trim().toDoubleOrNull() ?: 0.0
                l.startsWith("#EXT-X-KEY") -> {
                    val a = attrs(l)
                    val method = a["METHOD"] ?: "NONE"
                    key = if (method == "NONE") null else Key(method, a["URI"]?.let { resolve(base, it) }, a["IV"]?.let { hex(it) })
                }
                l.startsWith("#EXT-X-MAP") -> {
                    val a = attrs(l)
                    initUrl = a["URI"]?.let { resolve(base, it) }
                    initRange = a["BYTERANGE"]?.let { byteRange(it, 0) }
                }
                l.startsWith("#EXT-X-BYTERANGE") -> range = byteRange(l.substringAfter(':'), prevEnd)
                l.startsWith("#EXT-X-ENDLIST") -> ended = true
                l.startsWith("#") -> {}
                else -> {
                    segs += Segment(resolve(base, l), dur, key, seq, range)
                    range?.let { prevEnd = it[0] + it[1] }
                    range = null
                    seq++
                    dur = 0.0
                }
            }
        }
        return Playlist(false, emptyList(), segs, initUrl, initRange, ended, null)
    }
}
