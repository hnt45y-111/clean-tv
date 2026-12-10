package com.dudu.browser

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

/**
 * YouTube links: asks YouTube's own player API (as its VR / iOS apps do) for the streams,
 * which come as plain links: separate picture and sound in every quality, plus a 360p file with both.
 */
object YouTube {
    private val ID = Regex("(?:youtube\\.com/(?:watch\\?(?:.*&)?v=|shorts/|live/|embed/|v/)|youtu\\.be/|youtube-nocookie\\.com/embed/)([A-Za-z0-9_-]{11})")

    fun id(url: String): String? =
        if (Regex("^https?://([a-z0-9-]+\\.)*(youtube\\.com|youtu\\.be|youtube-nocookie\\.com)/", RegexOption.IGNORE_CASE).containsMatchIn(url))
            ID.find(url)?.groupValues?.get(1) else null

    private class Client(val name: String, val num: Int, val version: String, val ua: String, val extra: JSONObject.() -> Unit)

    private fun vr(v: String) = Client("ANDROID_VR", 28, v, "com.google.android.apps.youtube.vr.oculus/${v} (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip") {
        put("deviceMake", "Oculus"); put("deviceModel", "Quest 3"); put("androidSdkVersion", 32); put("osName", "Android"); put("osVersion", "12L")
    }

    // The VR app's links work without the extra "proof" tokens YouTube now asks of its phone apps;
    // the iOS / Android links often stop after a few MB, so they are only a last resort and are
    // checked before use.
    private val clients = listOf(
        vr("1.65.10"),
        vr("1.62.27"),
        vr("1.71.26"),
        Client("IOS", 5, "20.10.4", "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)") {
            put("deviceMake", "Apple"); put("deviceModel", "iPhone16,2"); put("osName", "iPhone"); put("osVersion", "18.3.2.22D82")
        },
        Client("ANDROID", 3, "20.10.38", "com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip") {
            put("androidSdkVersion", 34); put("osName", "Android"); put("osVersion", "14")
        },
    )

    /** Does googlevideo really serve this link? Asks for 1 KB at the start, middle and end, all at once. */
    private fun works(s: Stream, ua: String): Boolean {
        val size = s.size.takeIf { it > 4096 } ?: return true
        val checks = longArrayOf(0, size / 2, size - 2048).map { at ->
            pool.submit<Boolean> {
                val u = s.url + (if ('?' in s.url) "&" else "?") + "range=${at}-${at + 1023}"
                try {
                    quick.newCall(Request.Builder().url(u).header("User-Agent", ua).build()).execute().use { r -> r.isSuccessful && r.body.bytes().isNotEmpty() }
                } catch (e: Exception) { false }
            }
        }
        return checks.all { f -> try { f.get(15, java.util.concurrent.TimeUnit.SECONDS) } catch (e: Exception) { false } }
    }

    class Stream(val url: String, val mime: String, val codecs: String, val width: Int, val height: Int, val fps: Int, val bitrate: Long, val size: Long, val audio: Boolean, val video: Boolean)
    class Info(val title: String, val duration: Double, val streams: List<Stream>, val headers: Map<String, String>)

    /** YouTube's id for this device ("visitor"): without it YouTube asks more often to sign in. */
    @Volatile private var visitor: Pair<String, Long>? = null

    private fun visitorData(fresh: Boolean = false): String? {
        visitor?.takeIf { !fresh && System.currentTimeMillis() - it.second < 3 * 3600_000L }?.let { return it.first }
        val ua = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
        val v = try {
            Net.text("https://www.youtube.com/sw.js_data", mapOf("User-Agent" to ua))?.let { t ->
                JSONArray(t.substringAfter('\n')).getJSONArray(0).getJSONArray(2).getJSONArray(0).getJSONArray(0).getString(13)
            }
        } catch (e: Exception) { null } ?: Net.text("https://www.youtube.com/", mapOf("User-Agent" to ua))?.let { h ->
            Regex("\"VISITOR_DATA\":\"([^\"]+)\"").find(h)?.groupValues?.get(1)
        }
        if (!v.isNullOrBlank()) visitor = v to System.currentTimeMillis()
        return v
    }

    private fun isBotCheck(r: String?) = r != null && (r.contains("bot", true) || r.contains("روبوت") || r.contains("تسجيل الدخول") || r.contains("Sign in", true))

    private val pool = java.util.concurrent.Executors.newCachedThreadPool()
    private val cache = java.util.concurrent.ConcurrentHashMap<String, Pair<Info, Long>>()
    private val inFlight = java.util.concurrent.ConcurrentHashMap<String, java.util.concurrent.Future<Info>>()

    /** Starts reading a video in the background (a link was pasted / shared): the sheet then opens at once. */
    fun prefetch(id: String) {
        if (cache[id]?.let { System.currentTimeMillis() - it.second < 10 * 60_000L } == true) return
        inFlight.computeIfAbsent(id) { pool.submit<Info> { try { load(id) } finally { inFlight.remove(id) } } }
    }

    /** Network: call off the main thread. Throws Fail with a readable reason. */
    fun info(id: String): Info {
        cache[id]?.takeIf { System.currentTimeMillis() - it.second < 10 * 60_000L }?.let { return it.first }
        inFlight[id]?.let { f -> try { return f.get() } catch (e: java.util.concurrent.ExecutionException) { (e.cause as? Fail)?.let { throw it } } catch (e: Exception) { } }
        return load(id)
    }

    /** Used by downloads after a link expired: always fresh. */
    fun fresh(id: String): Info { cache.remove(id); return load(id) }

    private fun load(id: String): Info {
        var reason: String? = null
        for (round in 0..1) {
            // the visitor id is cheap and kept; never wait long for it
            val vf = pool.submit<String?> { visitorData(fresh = round == 1) }
            val vd = try { vf.get(4, java.util.concurrent.TimeUnit.SECONDS) } catch (e: Exception) { visitor?.first }
            // every app asked at the same time; the first that works, in order of preference, wins
            val tries = clients.map { c -> pool.submit<Info?> { ask(c, id, vd) } }
            try {
                for (f in tries) {
                    val r = try { f.get(40, java.util.concurrent.TimeUnit.SECONDS) } catch (e: java.util.concurrent.ExecutionException) {
                        (e.cause as? Fail)?.let { x -> if (!isBotCheck(reason)) reason = x.message ?: reason }; null
                    } catch (e: Exception) { null }
                    if (r != null) { cache[id] = r to System.currentTimeMillis(); return r }
                }
            } finally { tries.forEach { it.cancel(true) } }
            if (!isBotCheck(reason)) break
        }
        // YouTube does not trust this connection right now: ask through public YouTube front-ends
        mirrors(id)?.let { cache[id] = it to System.currentTimeMillis(); return it }
        throw Fail(
            if (isBotCheck(reason)) tr("يوتيوب يطلب التحقق من هذا الاتصال الآن. جرّب شبكة أخرى (واي فاي / بيانات) أو أعد المحاولة بعد قليل")
            else reason ?: tr("تعذّر قراءة فيديو يوتيوب، حاول مرة أخرى")
        )
    }

    private fun ask(c: Client, id: String, visitorData: String?): Info? {
        val body = JSONObject()
            .put("context", JSONObject().put("client", JSONObject().apply {
                put("clientName", c.name); put("clientVersion", c.version); put("userAgent", c.ua); put("hl", "ar"); put("gl", "US"); c.extra(this)
                if (visitorData != null) put("visitorData", visitorData)
            }))
            .put("videoId", id)
            .put("playbackContext", JSONObject().put("contentPlaybackContext", JSONObject().put("html5Preference", "HTML5_PREF_WANTS")))
            .put("contentCheckOk", true).put("racyCheckOk", true)
        val req = Request.Builder().url("https://www.youtube.com/youtubei/v1/player?prettyPrint=false")
            .header("User-Agent", c.ua)
            .header("X-YouTube-Client-Name", c.num.toString())
            .header("X-YouTube-Client-Version", c.version)
            .header("Origin", "https://www.youtube.com")
            .apply { if (visitorData != null) header("X-Goog-Visitor-Id", visitorData) }
            .post(body.toString().toRequestBody("application/json".toMediaType()))
            .build()
        val j = try {
            Net.client.newCall(req).execute().use { r -> if (r.isSuccessful) JSONObject(r.body.string()) else null }
        } catch (e: Exception) { null } ?: return null
        val ps = j.optJSONObject("playabilityStatus")
        if (ps?.optString("status") != "OK") {
            val why = ps?.optString("reason")?.takeIf { it.isNotBlank() }
                ?: if (ps?.optString("status") == "LOGIN_REQUIRED") tr("هذا الفيديو يحتاج تسجيل دخول") else null
            if (why != null) throw Fail(why)
            return null
        }
        val sd = j.optJSONObject("streamingData") ?: return null
        val list = mutableListOf<Stream>()
        fun read(a: JSONArray?) {
            a ?: return
            for (i in 0 until a.length()) {
                val f = a.getJSONObject(i)
                val u = f.optString("url")
                if (!u.startsWith("http")) continue // ciphered: not for us
                if (f.has("drmFamilies")) continue
                list += stream(u, f.optString("mimeType"), f.optInt("width"), f.optInt("height"), f.optInt("fps"), f.optLong("bitrate"), f.optString("contentLength").toLongOrNull() ?: -1)
            }
        }
        read(sd.optJSONArray("formats"))
        read(sd.optJSONArray("adaptiveFormats"))
        if (list.isEmpty()) return null
        // links that are refused (or would be cut off mid-way) are no use: try the next app
        val probe = list.filter { it.video && !it.audio && it.size > 0 }.maxByOrNull { it.size } ?: list.filter { it.size > 0 }.maxByOrNull { it.size }
        if (probe != null && !works(probe, c.ua)) throw Fail(tr("يوتيوب يرفض تحميل هذا الفيديو الآن، حاول بعد قليل"))
        val vd = j.optJSONObject("videoDetails")
        return Info(
            vd?.optString("title").orEmpty(), (vd?.optString("lengthSeconds")?.toDoubleOrNull() ?: 0.0),
            list, mapOf("User-Agent" to c.ua),
        )
    }

    private fun stream(u: String, mt: String, w: Int, h: Int, fps: Int, bitrate: Long, size: Long): Stream {
        val mime = mt.substringBefore(';').trim()
        val codecs = Regex("codecs=\"([^\"]+)\"").find(mt)?.groupValues?.get(1) ?: ""
        val isV = mime.startsWith("video/")
        val hasA = !isV || codecs.contains("mp4a") || codecs.contains("opus")
        return Stream(u, mime, codecs, w, h, fps, bitrate, size, hasA, isV)
    }

    // ---------------- public front-ends (Invidious / Piped) ----------------

    private val quick by lazy {
        Net.client.newBuilder().connectTimeout(6, java.util.concurrent.TimeUnit.SECONDS).readTimeout(12, java.util.concurrent.TimeUnit.SECONDS).build()
    }

    private fun get(url: String): String? = try {
        quick.newCall(Request.Builder().url(url).header("User-Agent", GECKO_UA).build()).execute().use { r -> if (r.isSuccessful) r.body.string() else null }
    } catch (e: Exception) { null }

    /** A link really gives data (proxied links answer to an ordinary Range request). */
    private fun serves(u: String): Boolean = try {
        quick.newCall(Request.Builder().url(u).header("User-Agent", GECKO_UA).header("Range", "bytes=0-1023").build()).execute().use { r ->
            (r.code == 206 || r.code == 200) && r.body.byteStream().read(ByteArray(512)) > 0
        }
    } catch (e: Exception) { false }

    private fun invidiousHosts(): List<String> {
        val live = get("https://api.invidious.io/instances.json?sort_by=health")?.let { t ->
            try {
                val a = JSONArray(t)
                (0 until a.length()).mapNotNull { i ->
                    val e = a.optJSONArray(i) ?: return@mapNotNull null
                    val o = e.optJSONObject(1) ?: return@mapNotNull null
                    if (o.optString("type") == "https" && o.optBoolean("api")) o.optString("uri").trimEnd('/') else null
                }
            } catch (e: Exception) { null }
        } ?: emptyList()
        return (live + listOf("https://inv.nadeko.net", "https://invidious.nerdvpn.de", "https://yewtu.be", "https://invidious.f5.si")).distinct().take(6)
    }

    private fun invidious(host: String, id: String): Info? {
        val j = get("${host}/api/v1/videos/${id}?local=true")?.let { try { JSONObject(it) } catch (e: Exception) { null } } ?: return null
        val list = mutableListOf<Stream>()
        fun abs(u: String) = if (u.startsWith("/")) host + u else u
        fun dims(o: JSONObject): Pair<Int, Int> = o.optString("size").split('x').let { p -> (p.getOrNull(0)?.toIntOrNull() ?: 0) to (p.getOrNull(1)?.toIntOrNull() ?: 0) }
        for (key in listOf("formatStreams", "adaptiveFormats")) {
            val a = j.optJSONArray(key) ?: continue
            for (i in 0 until a.length()) {
                val f = a.getJSONObject(i)
                val u = abs(f.optString("url"))
                if (!u.startsWith("http") || u.contains(".googlevideo.com/")) continue // only links that go through the front-end
                val (w, h) = dims(f)
                val s = stream(u, f.optString("type"), w, h, f.optInt("fps"), f.optString("bitrate").toLongOrNull() ?: f.optLong("bitrate"), f.optString("clen").toLongOrNull() ?: -1)
                list += if (key == "formatStreams") Stream(s.url, s.mime, s.codecs, s.width, s.height, s.fps, s.bitrate, s.size, true, true) else s
            }
        }
        val probe = list.firstOrNull { !it.video } ?: list.firstOrNull() ?: return null
        if (!serves(probe.url)) return null
        return Info(j.optString("title"), j.optDouble("lengthSeconds", 0.0), list, mapOf("User-Agent" to GECKO_UA))
    }

    private fun piped(api: String, id: String): Info? {
        val j = get("${api}/streams/${id}")?.let { try { JSONObject(it) } catch (e: Exception) { null } } ?: return null
        val list = mutableListOf<Stream>()
        j.optJSONArray("videoStreams")?.let { a ->
            for (i in 0 until a.length()) {
                val f = a.getJSONObject(i)
                val u = f.optString("url"); if (!u.startsWith("http")) continue
                val mime = f.optString("mimeType")
                list += Stream(u, mime, f.optString("codec"), f.optInt("width"), f.optInt("height"), f.optInt("fps"), f.optLong("bitrate"), f.optLong("contentLength", -1).takeIf { it > 0 } ?: -1, !f.optBoolean("videoOnly", true), true)
            }
        }
        j.optJSONArray("audioStreams")?.let { a ->
            for (i in 0 until a.length()) {
                val f = a.getJSONObject(i)
                val u = f.optString("url"); if (!u.startsWith("http")) continue
                list += Stream(u, f.optString("mimeType"), f.optString("codec"), 0, 0, 0, f.optLong("bitrate"), f.optLong("contentLength", -1).takeIf { it > 0 } ?: -1, true, false)
            }
        }
        val probe = list.firstOrNull { !it.video } ?: list.firstOrNull() ?: return null
        if (!serves(probe.url)) return null
        return Info(j.optString("title"), j.optDouble("duration", 0.0), list, mapOf("User-Agent" to GECKO_UA))
    }

    private fun mirrors(id: String): Info? {
        for (h in invidiousHosts()) invidious(h, id)?.let { return it }
        for (a in listOf("https://pipedapi.kavin.rocks", "https://pipedapi.adminforge.de", "https://api.piped.private.coffee")) piped(a, id)?.let { return it }
        return null
    }

    /**
     * The channel of a video and its picture (the round avatar on the channel page), for the
     * cover of audio files. Falls back to the video's own thumbnail.
     */
    fun channelCover(id: String): Pair<String, ByteArray?> {
        val ua = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
        var author = ""
        var pic: String? = null
        get("https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json")?.let { t ->
            try {
                val j = JSONObject(t)
                author = j.optString("author_name")
                val page = j.optString("author_url")
                if (page.startsWith("http")) Net.text(page, mapOf("User-Agent" to ua))?.let { h ->
                    pic = Regex("<meta\\s+property=\"og:image\"\\s+content=\"([^\"]+)\"").find(h)?.groupValues?.get(1)
                        ?: Regex("\"avatar\":\\{\"thumbnails\":\\[\\{\"url\":\"([^\"]+)\"").find(h)?.groupValues?.get(1)
                }
            } catch (e: Exception) { }
        }
        fun bytes(u: String) = try {
            Net.client.newCall(Request.Builder().url(u).header("User-Agent", ua).build()).execute().use { r -> if (r.isSuccessful) r.body.bytes() else null }
        } catch (e: Exception) { null }
        val img = pic?.replace("&amp;", "&")?.let { bytes(it) }
            ?: bytes("https://i.ytimg.com/vi/${id}/maxresdefault.jpg") ?: bytes("https://i.ytimg.com/vi/${id}/hqdefault.jpg")
        return author to img?.let { Tagger.jpeg(it) }
    }

    /** Download choices: each picture quality joined with the best matching sound, plus audio only. */
    fun formats(info: Info): List<Fmt> {
        val out = mutableListOf<Fmt>()
        val audios = info.streams.filter { !it.video }
        val bestM4a = audios.filter { it.mime == "audio/mp4" }.maxByOrNull { it.bitrate }
        val bestWebm = audios.filter { it.mime == "audio/webm" }.maxByOrNull { it.bitrate }
        val videos = info.streams.filter { it.video && !it.audio && !it.codecs.startsWith("av01") }
        // one per height: H.264 (MP4) first, VP9 (WebM) where MP4 has no such quality (1440p, 4K)
        videos.groupBy { minOf(it.width, it.height) }.forEach { (res, l) ->
            val v = l.filter { it.mime == "video/mp4" }.maxByOrNull { it.fps * 1_000_000L + it.bitrate }
                ?: l.maxByOrNull { it.fps * 1_000_000L + it.bitrate } ?: return@forEach
            val a = if (v.mime == "video/webm") bestWebm ?: bestM4a else bestM4a ?: bestWebm
            val ext = if (v.mime == "video/webm") "webm" else "mp4"
            val size = if (v.size > 0) v.size + (a?.size?.coerceAtLeast(0) ?: 0) else -1
            out += Fmt(
                false, "${res}p", listOfNotNull(
                    "${v.width}×${v.height}", if (v.fps > 30) "${v.fps}fps" else null,
                    codecName(v.codecs + (a?.let { "," + it.codecs } ?: "")),
                ).joinToString(" · "),
                res, v.bitrate + (a?.bitrate ?: 0), size, false, "mix", v.url, a?.url ?: "", a != null, ext,
            )
        }
        // the 360p file that already has sound
        info.streams.filter { it.video && it.audio }.maxByOrNull { it.height }?.let { m ->
            val res = minOf(m.width, m.height)
            if (out.none { it.res == res }) out += Fmt(false, "${res}p", "${m.width}×${m.height} · ${codecName(m.codecs)}", res, m.bitrate, m.size, false, "file", m.url, "", true, "mp4")
        }
        audios.filter { it.mime == "audio/mp4" || it.mime == "audio/webm" }.sortedByDescending { it.bitrate }
            .distinctBy { it.mime + (it.bitrate / 32_000) }.take(3).forEach { a ->
                out += Fmt(
                    true, "${a.bitrate / 1000} kbps", codecName(a.codecs).ifEmpty { tr("صوت") } + if (a.mime == "audio/mp4") " · M4A" else " · WebM",
                    0, a.bitrate, a.size, false, "mix", "", a.url, true, if (a.mime == "audio/mp4") "m4a" else "webm",
                )
            }
        return out.sortedWith(compareBy<Fmt> { it.audioOnly }.thenByDescending { it.res }.thenByDescending { it.bandwidth })
    }
}
