package com.dudu.browser

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.w3c.dom.Element
import java.io.ByteArrayInputStream
import javax.xml.parsers.DocumentBuilderFactory
import kotlin.math.ceil

/** One downloadable choice: a quality of the video (with sound) or an audio-only track. */
data class Fmt(
    val audioOnly: Boolean,
    val label: String,       // 1080p, 128 kbps
    val detail: String,      // 1920×1080 · 60fps · H.264 + AAC
    val res: Int,
    val bandwidth: Long,
    val size: Long,          // bytes, -1 unknown
    val approx: Boolean,     // size is an estimate
    val kind: String,        // file | hls | dash | mix
    val video: String,       // source of the picture (file url, HLS playlist, DASH representation id) or ""
    val audio: String,       // separate sound source or ""
    val hasSound: Boolean,
    val ext: String,
) {
    val badge: String
        get() = when {
            audioOnly -> ""
            res >= 2160 -> "4K"
            res >= 1440 -> "2K"
            res >= 1080 -> "FHD"
            res >= 720 -> "HD"
            else -> ""
        }
}

class FmtResult(val formats: List<Fmt>, val duration: Double, val error: String? = null, val title: String = "", val headers: Map<String, String>? = null)

fun codecName(c: String): String {
    val parts = c.split(',').map { it.trim().lowercase() }.filter { it.isNotEmpty() }.sortedBy { isAudioCodec(it) }
    return parts.mapNotNull { p ->
        when {
            p.startsWith("avc") -> "H.264"
            p.startsWith("hvc") || p.startsWith("hev") -> "H.265"
            p.startsWith("av01") -> "AV1"
            p.startsWith("vp09") || p == "vp9" -> "VP9"
            p.startsWith("vp8") -> "VP8"
            p.startsWith("mp4a.40.5") || p.startsWith("mp4a.40.29") -> "HE-AAC"
            p.startsWith("mp4a") -> "AAC"
            p.startsWith("opus") -> "Opus"
            p.startsWith("ec-3") -> "E-AC3"
            p.startsWith("ac-3") -> "AC3"
            p.startsWith("flac") -> "FLAC"
            p.startsWith("vorbis") -> "Vorbis"
            else -> null
        }
    }.distinct().joinToString(" + ")
}

private fun isAudioCodec(p: String) = p.startsWith("mp4a") || p.startsWith("opus") || p.startsWith("ec-3") || p.startsWith("ac-3") || p.startsWith("flac") || p.startsWith("vorbis")

/** Lists the qualities and audio tracks of a detected video. Network: call off the main thread. */
object Formats {
    private const val AUDIO_BPS = 128_000L

    suspend fun load(m: MediaItem): FmtResult = withContext(Dispatchers.IO) {
        try {
            if (m.kind == "youtube" || YouTube.id(m.url) != null) return@withContext youtube(m)
            when (m.kind) {
                "hls" -> hls(m)
                "dash" -> dash(m)
                else -> file(m)
            }
        } catch (e: Exception) {
            FmtResult(emptyList(), 0.0, tr("تعذّر قراءة معلومات الفيديو"))
        }
    }

    private fun youtube(m: MediaItem): FmtResult = try {
        val id = YouTube.id(m.url) ?: YouTube.id(m.pageUrl) ?: throw Fail(tr("رابط يوتيوب غير صحيح"))
        val info = YouTube.info(id)
        val l = YouTube.formats(info)
        FmtResult(l, info.duration, if (l.isEmpty()) tr("لا توجد جودات قابلة للتحميل") else null, info.title, info.headers)
    } catch (e: Fail) {
        FmtResult(emptyList(), 0.0, e.message)
    } catch (e: Exception) {
        FmtResult(emptyList(), 0.0, tr("تعذّر الاتصال بيوتيوب، تحقق من الإنترنت"))
    }

    private fun mb(bps: Long, dur: Double) = if (bps > 0 && dur > 0) (bps / 8.0 * dur).toLong() else -1L

    private fun detail(w: Int, h: Int, fps: Double, codecs: String, bw: Long): String = listOfNotNull(
        if (w > 0 && h > 0) "${w}×${h}" else null,
        if (fps > 1) "${if (fps % 1.0 == 0.0) fps.toInt().toString() else "%.2f".format(fps).trimEnd('0').trimEnd('.')}fps" else null,
        codecName(codecs).ifEmpty { null },
        if (bw > 0) if (bw >= 1_000_000) "%.1f Mbps".format(bw / 1e6) else "${bw / 1000} kbps" else null,
    ).joinToString(" · ")

    // ------------------------------------------------------------------ HLS

    private suspend fun hls(m: MediaItem): FmtResult {
        val text = Net.text(m.url, m.headers) ?: return FmtResult(emptyList(), 0.0, tr("تعذّر قراءة قائمة التشغيل"))
        val pl = Hls.parse(m.url, text)
        val out = mutableListOf<Fmt>()
        if (!pl.isMaster) {
            if (!pl.ended) return FmtResult(emptyList(), 0.0, tr("هذا بث مباشر ولا يمكن تحميله"))
            if (pl.segments.any { it.key != null && it.key.method != "AES-128" }) return FmtResult(emptyList(), pl.duration, tr("هذا الفيديو محمي ولا يمكن تحميله"))
            val exact = pl.segments.takeIf { s -> s.all { it.range != null } }?.sumOf { it.range!![1] } ?: -1L
            out += Fmt(false, tr("الأصلية"), tr("جودة واحدة متاحة"), 0, 0, exact, false, "hls", m.url, "", true, "mp4")
            out += Fmt(true, tr("صوت"), tr("يُستخرج من الفيديو · M4A"), 0, AUDIO_BPS, mb(AUDIO_BPS, pl.duration), true, "hls", m.url, "", true, "m4a")
            return FmtResult(out, pl.duration)
        }
        val variants = pl.variants.filter { it.url.isNotEmpty() }
        if (variants.isEmpty()) return FmtResult(emptyList(), 0.0, tr("لا توجد جودات"))
        // all qualities share one timeline: read the duration from the smallest one
        val probe = variants.minByOrNull { it.bandwidth }!!
        val media = Net.text(probe.url, m.headers)?.let { Hls.parse(probe.url, it) }
        if (media != null && !media.ended) return FmtResult(emptyList(), 0.0, tr("هذا بث مباشر ولا يمكن تحميله"))
        if (media != null && media.segments.any { it.key != null && it.key.method != "AES-128" }) return FmtResult(emptyList(), media.duration, tr("هذا الفيديو محمي ولا يمكن تحميله"))
        val dur = media?.duration ?: 0.0
        for (v in variants.distinctBy { "${it.res}-${it.bandwidth}-${it.codecs}" }) {
            val sound = v.audioUrl != null || v.codecs.isEmpty() || v.codecs.split(',').any { isAudioCodec(it.trim().lowercase()) }
            out += Fmt(
                false, v.label, detail(v.width, v.height, v.fps, v.codecs, v.bandwidth), v.res, v.bandwidth,
                mb(v.bandwidth, dur), true, "hls", v.url, v.audioUrl ?: "", sound, "mp4",
            )
        }
        if (pl.audioTracks.isNotEmpty()) {
            pl.audioTracks.forEach { t ->
                val name = listOf(t.name, t.lang).filter { it.isNotBlank() }.distinct().joinToString(" · ").ifEmpty { tr("صوت") }
                out += Fmt(true, name, tr("مسار صوت منفصل · M4A"), 0, AUDIO_BPS, mb(AUDIO_BPS, dur), true, "hls", "", t.url, true, "m4a")
            }
        } else {
            val src = variants.filter { v -> v.codecs.isEmpty() || v.codecs.split(',').any { isAudioCodec(it.trim().lowercase()) } }.minByOrNull { it.bandwidth } ?: probe
            out += Fmt(true, tr("صوت"), tr("يُستخرج من أصغر جودة · M4A"), 0, AUDIO_BPS, mb(AUDIO_BPS, dur), true, "hls", src.url, "", true, "m4a")
        }
        return FmtResult(sortFmts(out), dur)
    }

    // ------------------------------------------------------------------ DASH

    private fun dash(m: MediaItem): FmtResult {
        val text = Net.text(m.url, m.headers) ?: return FmtResult(emptyList(), 0.0, tr("تعذّر قراءة ملف الفيديو"))
        val mpd = Dash.parse(m.url, text)
        if (mpd.live) return FmtResult(emptyList(), 0.0, tr("هذا بث مباشر ولا يمكن تحميله"))
        val videos = mpd.reps.filter { it.type == "video" && !it.drm }
        val audios = mpd.reps.filter { it.type == "audio" && !it.drm }
        if (videos.isEmpty() && audios.isEmpty()) return FmtResult(emptyList(), mpd.duration, if (mpd.reps.any { it.drm }) tr("هذا الفيديو محمي ولا يمكن تحميله") else tr("لا توجد جودات"))
        val bestAudio = audios.maxByOrNull { it.bandwidth }
        val out = mutableListOf<Fmt>()
        videos.forEach { v ->
            val codecs = listOf(v.codecs, bestAudio?.codecs ?: "").filter { it.isNotEmpty() }.joinToString(",")
            val res = if (v.width > 0 && v.height > 0) minOf(v.width, v.height) else v.height
            out += Fmt(
                false, if (res > 0) "${res}p" else "${v.bandwidth / 1000}k", detail(v.width, v.height, v.fps, codecs, v.bandwidth + (bestAudio?.bandwidth ?: 0)),
                res, v.bandwidth, mb(v.bandwidth + (bestAudio?.bandwidth ?: 0), mpd.duration), true, "dash", v.id, bestAudio?.id ?: "",
                bestAudio != null, if (v.mime.contains("webm") && (bestAudio == null || bestAudio.mime.contains("webm"))) "webm" else "mp4",
            )
        }
        audios.distinctBy { "${it.bandwidth}-${it.lang}-${it.codecs}" }.forEach { a ->
            out += Fmt(
                true, if (a.bandwidth > 0) "${a.bandwidth / 1000} kbps" else tr("صوت"),
                listOf(codecName(a.codecs), a.lang).filter { it.isNotBlank() }.joinToString(" · ").ifEmpty { tr("صوت") },
                0, a.bandwidth, mb(a.bandwidth, mpd.duration), true, "dash", "", a.id, true, if (a.mime.contains("webm")) "webm" else "m4a",
            )
        }
        return FmtResult(sortFmts(out), mpd.duration)
    }

    // ------------------------------------------------------------------ progressive files

    private suspend fun file(m: MediaItem): FmtResult = coroutineScope {
        val srcs = if (m.variants.isNotEmpty()) m.variants else listOf(Variant(m.url, 0, 0, 0, null))
        val sizes = srcs.map { v ->
            async {
                if (v.url == m.url && m.size > 0) m.size
                else withTimeoutOrNull(6000) { headSize(v.url, m.headers) } ?: -1L
            }
        }.awaitAll()
        val ext = Url.fileName(m.url).substringAfterLast('.', "").lowercase().takeIf { it.length in 2..4 } ?: if (m.mime.contains("webm")) "webm" else "mp4"
        val out = mutableListOf<Fmt>()
        val isAudio = m.kind == "audio"
        if (!isAudio && m.audio.isNotEmpty()) {
            // picture and sound come as two files (Instagram, Facebook, Reddit): joined after the download
            val aSize = withTimeoutOrNull(6000) { headSize(m.audio, m.headers) } ?: -1L
            srcs.forEachIndexed { i, v ->
                out += Fmt(
                    false, if (v.res > 0) v.label else if (srcs.size > 1) tr("جودة {0}", i + 1) else tr("الأصلية"),
                    listOfNotNull("MP4", if (v.width > 0) "${v.width}×${v.height}" else null).joinToString(" · "),
                    v.res, v.bandwidth, if (sizes[i] > 0 && aSize > 0) sizes[i] + aSize else sizes[i], false, "mix", v.url, m.audio, true, "mp4",
                )
            }
            out += Fmt(true, tr("صوت"), "M4A", 0, AUDIO_BPS, aSize, false, "mix", "", m.audio, true, "m4a")
            return@coroutineScope FmtResult(sortFmts(out), 0.0)
        }
        srcs.forEachIndexed { i, v ->
            out += Fmt(
                isAudio, if (isAudio) tr("الأصلي") else if (v.res > 0) v.label else if (srcs.size > 1) tr("جودة {0}", i + 1) else tr("الأصلية"),
                listOfNotNull(ext.uppercase(), if (v.width > 0) "${v.width}×${v.height}" else null).joinToString(" · "),
                v.res, v.bandwidth, sizes[i], false, "file", v.url, "", true, ext,
            )
        }
        if (!isAudio) {
            val smallest = srcs.indices.minByOrNull { if (sizes[it] > 0) sizes[it] else Long.MAX_VALUE } ?: 0
            out += Fmt(true, tr("صوت"), tr("يُستخرج من الفيديو · M4A"), 0, AUDIO_BPS, -1, true, "mix", srcs[smallest].url, "", true, "m4a")
        }
        FmtResult(sortFmts(out), 0.0)
    }

    private fun headSize(url: String, headers: Map<String, String>): Long = try {
        Net.client.newCall(Net.request(url, headers).header("Range", "bytes=0-0").build()).execute().use { r ->
            val cr = r.header("Content-Range")
            if (r.code == 206 && cr != null && cr.contains('/')) cr.substringAfter('/').trim().toLongOrNull() ?: -1
            else if (r.isSuccessful) r.header("Content-Length")?.toLongOrNull() ?: -1 else -1
        }
    } catch (e: Exception) { -1 }

    /** Best picture first, then by bitrate; audio tracks after, best first. */
    private fun sortFmts(l: List<Fmt>) = l.sortedWith(compareBy<Fmt> { it.audioOnly }.thenByDescending { it.res }.thenByDescending { it.bandwidth }.thenByDescending { it.size })
}

/** Minimal MPEG-DASH (MPD) reader for on-demand videos. */
object Dash {
    class Rep(
        val id: String,
        val type: String, // video | audio | text
        val bandwidth: Long,
        val width: Int,
        val height: Int,
        val fps: Double,
        val codecs: String,
        val mime: String,
        val lang: String,
        val drm: Boolean,
        val init: Hls.Segment?,
        val segments: List<Hls.Segment>, // empty when the whole representation is one file
        val single: String?,
    )

    class Mpd(val duration: Double, val live: Boolean, val reps: List<Rep>)

    private fun Element.kids(name: String): List<Element> {
        val out = mutableListOf<Element>()
        val n = childNodes
        for (i in 0 until n.length) {
            val c = n.item(i)
            if (c is Element && (c.localName ?: c.tagName.substringAfter(':')) == name) out += c
        }
        return out
    }

    private fun Element.kid(name: String) = kids(name).firstOrNull()
    private fun Element.a(name: String): String? = getAttribute(name).takeIf { it.isNotEmpty() }

    fun seconds(iso: String?): Double {
        if (iso.isNullOrBlank()) return 0.0
        val m = Regex("P(?:(\\d+)D)?T?(?:(\\d+)H)?(?:(\\d+)M)?(?:([\\d.]+)S)?").find(iso) ?: return 0.0
        val (dd, h, mi, s) = m.destructured
        return (dd.toDoubleOrNull() ?: 0.0) * 86400 + (h.toDoubleOrNull() ?: 0.0) * 3600 + (mi.toDoubleOrNull() ?: 0.0) * 60 + (s.toDoubleOrNull() ?: 0.0)
    }

    private fun fps(v: String?): Double {
        if (v == null) return 0.0
        return if (v.contains('/')) v.substringBefore('/').toDouble() / v.substringAfter('/').toDouble().coerceAtLeast(1.0) else v.toDoubleOrNull() ?: 0.0
    }

    private fun base(parent: String, el: Element): String = el.kid("BaseURL")?.textContent?.trim()?.takeIf { it.isNotEmpty() }?.let { Hls.resolve(parent, it) } ?: parent

    private fun expand(t: String, id: String, bw: Long, number: Long, time: Long): String =
        Regex("\\$(RepresentationID|Number|Bandwidth|Time)(?:%0(\\d+)d)?\\$|\\$\\$").replace(t) { m ->
            if (m.value == "$$") return@replace "$"
            val v = when (m.groupValues[1]) {
                "RepresentationID" -> return@replace id
                "Number" -> number
                "Bandwidth" -> bw
                else -> time
            }
            val w = m.groupValues[2].toIntOrNull()
            if (w != null) v.toString().padStart(w, '0') else v.toString()
        }

    private fun range(r: String?): LongArray? {
        r ?: return null
        val a = r.substringBefore('-').trim().toLongOrNull() ?: return null
        val b = r.substringAfter('-').trim().toLongOrNull() ?: return null
        return longArrayOf(a, b - a + 1)
    }

    fun parse(url: String, text: String): Mpd {
        val f = DocumentBuilderFactory.newInstance().apply { isNamespaceAware = true }
        val root = f.newDocumentBuilder().parse(ByteArrayInputStream(text.toByteArray())).documentElement
        val live = root.a("type") == "dynamic"
        val total = seconds(root.a("mediaPresentationDuration"))
        val period = root.kids("Period").firstOrNull() ?: return Mpd(total, live, emptyList())
        val periodDur = seconds(period.a("duration")).takeIf { it > 0 } ?: total
        val mpdBase = base(url, root)
        val pBase = base(mpdBase, period)
        val reps = mutableListOf<Rep>()
        for (set in period.kids("AdaptationSet")) {
            val sBase = base(pBase, set)
            val setMime = set.a("mimeType") ?: ""
            val setType = set.a("contentType") ?: setMime.substringBefore('/')
            val setDrm = set.kids("ContentProtection").isNotEmpty()
            val setTpl = set.kid("SegmentTemplate")
            val setList = set.kid("SegmentList")
            for (r in set.kids("Representation")) {
                val id = r.a("id") ?: continue
                val mime = r.a("mimeType") ?: setMime
                val codecs = r.a("codecs") ?: set.a("codecs") ?: ""
                val type = when {
                    mime.startsWith("video") || setType == "video" -> "video"
                    mime.startsWith("audio") || setType == "audio" -> "audio"
                    codecs.split(',').any { c -> isAudioCodec(c.trim().lowercase()) } && r.a("width") == null -> "audio"
                    r.a("width") != null -> "video"
                    else -> "text"
                }
                if (type == "text") continue
                val bw = r.a("bandwidth")?.toLongOrNull() ?: 0
                val rBase = base(sBase, r)
                var init: Hls.Segment? = null
                val segs = mutableListOf<Hls.Segment>()
                var single: String? = null

                val tpl = r.kid("SegmentTemplate")
                val list = r.kid("SegmentList") ?: setList
                if (tpl != null || setTpl != null) {
                    fun ta(n: String) = tpl?.a(n) ?: setTpl?.a(n)
                    val ts = ta("timescale")?.toLongOrNull() ?: 1L
                    val start = ta("startNumber")?.toLongOrNull() ?: 1L
                    val media = ta("media") ?: ""
                    ta("initialization")?.let { i -> init = Hls.Segment(Hls.resolve(rBase, expand(i, id, bw, start, 0)), 0.0, null, 0, null) }
                    val timeline = (tpl?.kid("SegmentTimeline") ?: setTpl?.kid("SegmentTimeline"))
                    if (timeline != null) {
                        var t = 0L
                        var n = start
                        val ss = timeline.kids("S")
                        ss.forEachIndexed { idx, s ->
                            s.a("t")?.toLongOrNull()?.let { t = it }
                            val d = s.a("d")?.toLongOrNull() ?: 0L
                            var rep = s.a("r")?.toLongOrNull() ?: 0L
                            if (rep < 0) {
                                val end = ss.getOrNull(idx + 1)?.a("t")?.toLongOrNull() ?: (periodDur * ts).toLong()
                                rep = if (d > 0) ceil((end - t).toDouble() / d).toLong() - 1 else 0
                            }
                            for (k in 0..rep) {
                                segs += Hls.Segment(Hls.resolve(rBase, expand(media, id, bw, n, t)), d.toDouble() / ts, null, n, null)
                                t += d; n++
                            }
                        }
                    } else {
                        val d = ta("duration")?.toLongOrNull() ?: 0L
                        if (d > 0 && periodDur > 0) {
                            val count = ceil(periodDur * ts / d).toLong()
                            for (k in 0 until count) {
                                val n = start + k
                                segs += Hls.Segment(Hls.resolve(rBase, expand(media, id, bw, n, k * d)), d.toDouble() / ts, null, n, null)
                            }
                        }
                    }
                } else if (list != null) {
                    val ts = list.a("timescale")?.toLongOrNull() ?: 1L
                    val d = list.a("duration")?.toLongOrNull() ?: 0L
                    list.kid("Initialization")?.let { i -> init = Hls.Segment(i.a("sourceURL")?.let { Hls.resolve(rBase, it) } ?: rBase, 0.0, null, 0, range(i.a("range"))) }
                    list.kids("SegmentURL").forEachIndexed { k, su ->
                        segs += Hls.Segment(su.a("media")?.let { Hls.resolve(rBase, it) } ?: rBase, d.toDouble() / ts, null, k.toLong(), range(su.a("mediaRange")))
                    }
                } else {
                    single = rBase // SegmentBase or a plain BaseURL: the whole representation is one file
                }
                reps += Rep(
                    id, type, bw, r.a("width")?.toIntOrNull() ?: 0, r.a("height")?.toIntOrNull() ?: 0,
                    fps(r.a("frameRate") ?: set.a("frameRate")), codecs, mime, r.a("lang") ?: set.a("lang") ?: "",
                    setDrm || r.kids("ContentProtection").isNotEmpty(), init, segs, single,
                )
            }
        }
        return Mpd(if (total > 0) total else periodDur, live, reps)
    }
}
