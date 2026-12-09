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

    private fun vr(v: String) = Client("ANDROID_VR", 28, v, "com.google.android.apps.youtube.vr.oculus/$v (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip") {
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

    /** Does googlevideo really serve this link? Asks for 1 KB at the start and in the middle. */
    private fun works(s: Stream, ua: String): Boolean {
        val size = s.size.takeIf { it > 4096 } ?: return true
        for (at in longArrayOf(0, size / 2, size - 2048)) {
            val u = s.url + (if ('?' in s.url) "&" else "?") + "range=$at-${at + 1023}"
            val ok = try {
                Net.client.newCall(Request.Builder().url(u).header("User-Agent", ua).build()).execute().use { r ->
                    r.isSuccessful && r.body.bytes().isNotEmpty()
                }
            } catch (e: Exception) { false }
            if (!ok) return false
        }
        return true
    }

    class Stream(val url: String, val mime: String, val codecs: String, val width: Int, val height: Int, val fps: Int, val bitrate: Long, val size: Long, val audio: Boolean, val video: Boolean)
    class Info(val title: String, val duration: Double, val streams: List<Stream>, val headers: Map<String, String>)

    /** Network: call off the main thread. Throws Fail with a readable reason. */
    fun info(id: String): Info {
        var reason: String? = null
        for (c in clients) {
            val body = JSONObject()
                .put("context", JSONObject().put("client", JSONObject().apply {
                    put("clientName", c.name); put("clientVersion", c.version); put("userAgent", c.ua); put("hl", "ar"); put("gl", "US"); c.extra(this)
                }))
                .put("videoId", id)
                .put("playbackContext", JSONObject().put("contentPlaybackContext", JSONObject().put("html5Preference", "HTML5_PREF_WANTS")))
                .put("contentCheckOk", true).put("racyCheckOk", true)
            val req = Request.Builder().url("https://www.youtube.com/youtubei/v1/player?prettyPrint=false")
                .header("User-Agent", c.ua)
                .header("X-YouTube-Client-Name", c.num.toString())
                .header("X-YouTube-Client-Version", c.version)
                .header("Origin", "https://www.youtube.com")
                .post(body.toString().toRequestBody("application/json".toMediaType()))
                .build()
            val j = try {
                Net.client.newCall(req).execute().use { r -> if (r.isSuccessful) JSONObject(r.body.string()) else null }
            } catch (e: Exception) { null } ?: continue
            val ps = j.optJSONObject("playabilityStatus")
            if (ps?.optString("status") != "OK") {
                reason = ps?.optString("reason")?.takeIf { it.isNotBlank() } ?: reason
                if (ps?.optString("status") == "LOGIN_REQUIRED" && reason == null) reason = "هذا الفيديو يحتاج تسجيل دخول"
                continue
            }
            val sd = j.optJSONObject("streamingData") ?: continue
            val list = mutableListOf<Stream>()
            fun read(a: JSONArray?) {
                a ?: return
                for (i in 0 until a.length()) {
                    val f = a.getJSONObject(i)
                    val u = f.optString("url")
                    if (!u.startsWith("http")) continue // ciphered: not for us
                    if (f.has("drmFamilies")) continue
                    val mt = f.optString("mimeType")
                    val mime = mt.substringBefore(';').trim()
                    val codecs = Regex("codecs=\"([^\"]+)\"").find(mt)?.groupValues?.get(1) ?: ""
                    val isV = mime.startsWith("video/")
                    val hasA = !isV || codecs.contains("mp4a") || codecs.contains("opus")
                    list += Stream(
                        u, mime, codecs, f.optInt("width"), f.optInt("height"), f.optInt("fps"),
                        f.optLong("bitrate"), f.optString("contentLength").toLongOrNull() ?: -1, hasA, isV,
                    )
                }
            }
            read(sd.optJSONArray("formats"))
            read(sd.optJSONArray("adaptiveFormats"))
            if (list.isEmpty()) continue
            // links that are refused (or would be cut off mid-way) are no use: try the next app
            val probe = list.filter { it.video && !it.audio && it.size > 0 }.maxByOrNull { it.size } ?: list.filter { it.size > 0 }.maxByOrNull { it.size }
            if (probe != null && !works(probe, c.ua)) { reason = reason ?: "يوتيوب يرفض تحميل هذا الفيديو الآن، حاول بعد قليل"; continue }
            val vd = j.optJSONObject("videoDetails")
            return Info(
                vd?.optString("title").orEmpty(), (vd?.optString("lengthSeconds")?.toDoubleOrNull() ?: 0.0),
                list, mapOf("User-Agent" to c.ua),
            )
        }
        throw Fail(reason ?: "تعذّر قراءة فيديو يوتيوب، حاول مرة أخرى")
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
                    true, "${a.bitrate / 1000} kbps", codecName(a.codecs).ifEmpty { "صوت" } + if (a.mime == "audio/mp4") " · M4A" else " · WebM",
                    0, a.bitrate, a.size, false, "mix", "", a.url, true, if (a.mime == "audio/mp4") "m4a" else "webm",
                )
            }
        return out.sortedWith(compareBy<Fmt> { it.audioOnly }.thenByDescending { it.res }.thenByDescending { it.bandwidth })
    }
}
