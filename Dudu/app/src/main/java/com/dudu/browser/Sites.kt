package com.dudu.browser

import okhttp3.FormBody
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject

/**
 * Pasted links of the big video sites (TikTok, Instagram, Facebook, Reddit, Vimeo, Dailymotion):
 * each read the way the site's own page / player reads it. Network: call off the main thread.
 * Every function returns null when it cannot find the video (the caller then tries the next way).
 */
object Sites {
    private const val CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    private const val CHROME_M = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"

    fun name(url: String): String? = when {
        tiktok.containsMatchIn(url) -> tr("فيديو تيك توك")
        instagram.containsMatchIn(url) -> tr("منشور إنستغرام")
        facebook.containsMatchIn(url) -> tr("فيديو فيسبوك")
        reddit.containsMatchIn(url) -> tr("منشور ريديت")
        vimeo.containsMatchIn(url) -> tr("فيديو Vimeo")
        dailymotion.containsMatchIn(url) -> tr("فيديو Dailymotion")
        else -> null
    }

    private val tiktok = Regex("^https?://([a-z0-9-]+\\.)*tiktok\\.com/", RegexOption.IGNORE_CASE)
    private val instagram = Regex("^https?://([a-z0-9-]+\\.)*instagram\\.com/", RegexOption.IGNORE_CASE)
    private val facebook = Regex("^https?://([a-z0-9-]+\\.)*(facebook\\.com|fb\\.watch|fb\\.com)/", RegexOption.IGNORE_CASE)
    private val reddit = Regex("^https?://([a-z0-9-]+\\.)*(reddit\\.com|redd\\.it)/", RegexOption.IGNORE_CASE)
    private val vimeo = Regex("^https?://([a-z0-9-]+\\.)*vimeo\\.com/(?:.*/)?(\\d+)", RegexOption.IGNORE_CASE)
    private val dailymotion = Regex("^https?://([a-z0-9-]+\\.)*(dailymotion\\.com/video/|dai\\.ly/)([a-zA-Z0-9]+)", RegexOption.IGNORE_CASE)

    fun resolve(url: String): MediaItem? = try {
        when {
            tiktok.containsMatchIn(url) -> tiktokPage(url) ?: tikwm(url)
            instagram.containsMatchIn(url) -> instagram(url)
            facebook.containsMatchIn(url) -> facebook(url)
            reddit.containsMatchIn(url) -> reddit(url)
            vimeo.containsMatchIn(url) -> vimeo(url)
            dailymotion.containsMatchIn(url) -> dailymotion(url)
            else -> null
        }
    } catch (e: Exception) { null }

    // ---------------- helpers ----------------

    private class Page(val url: String, val body: String, val cookies: String)

    private fun fetch(url: String, ua: String = CHROME, extra: Map<String, String> = emptyMap()): Page? = try {
        val b = Request.Builder().url(url).header("User-Agent", ua).header("Accept-Language", "en-US,en;q=0.9,ar;q=0.8")
            .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
        extra.forEach { (k, v) -> b.header(k, v) }
        Net.client.newCall(b.build()).execute().use { r ->
            if (!r.isSuccessful) null
            else Page(r.request.url.toString(), r.body.string(), cookiesOf(r))
        }
    } catch (e: Exception) { null }

    private fun cookiesOf(r: okhttp3.Response): String {
        val all = mutableListOf<String>()
        var x: okhttp3.Response? = r
        while (x != null) { all += x.headers("Set-Cookie").map { it.substringBefore(';') }; x = x.priorResponse }
        return all.distinctBy { it.substringBefore('=') }.joinToString("; ")
    }

    /** JSON text inside HTML: \/ & % ... back to plain characters. */
    private fun unescape(s: String): String {
        var t = s.replace("\\/", "/")
        t = Regex("\\\\u([0-9a-fA-F]{4})").replace(t) { m -> m.groupValues[1].toInt(16).toChar().toString() }
        return t.replace("&amp;", "&")
    }

    private fun og(html: String, prop: String): String? =
        Regex("<meta[^>]+(?:property|name)=[\"']${prop}[\"'][^>]+content=[\"']([^\"']*)", RegexOption.IGNORE_CASE).find(html)?.groupValues?.get(1)
            ?: Regex("<meta[^>]+content=[\"']([^\"']*)[\"'][^>]+(?:property|name)=[\"']${prop}[\"']", RegexOption.IGNORE_CASE).find(html)?.groupValues?.get(1)

    private fun clip(s: String) = s.replace(Regex("\\s+"), " ").trim().take(80)

    private fun item(url: String, page: String, title: String, headers: Map<String, String>): MediaItem =
        MediaItem(url, MediaItem.kindFor(url).let { if (it == "file") "video" else it }, if (MediaItem.kindFor(url) == "hls") "" else "video/mp4", headers = headers, pageUrl = page, title = clip(title))

    // ---------------- TikTok ----------------

    private fun tiktokPage(url: String): MediaItem? {
        val p = fetch(url) ?: return null
        val json = Regex("<script[^>]+id=\"__UNIVERSAL_DATA_FOR_REHYDRATION__\"[^>]*>(.*?)</script>", RegexOption.DOT_MATCHES_ALL).find(p.body)?.groupValues?.get(1)
            ?: return null
        val st = JSONObject(json).optJSONObject("__DEFAULT_SCOPE__")?.optJSONObject("webapp.video-detail")
            ?.optJSONObject("itemInfo")?.optJSONObject("itemStruct") ?: return null
        val v = st.optJSONObject("video") ?: return null
        // the best quality listed, else the plain play address (both without the watermark)
        var best: String? = null; var bestBr = -1L
        v.optJSONArray("bitrateInfo")?.let { a ->
            for (i in 0 until a.length()) {
                val b = a.optJSONObject(i) ?: continue
                val u = b.optJSONObject("PlayAddr")?.optJSONArray("UrlList")?.optString(0).orEmpty()
                if (u.startsWith("http") && b.optLong("Bitrate") > bestBr) { best = u; bestBr = b.optLong("Bitrate") }
            }
        }
        val u = best ?: v.optString("playAddr").takeIf { it.startsWith("http") } ?: v.optString("downloadAddr").takeIf { it.startsWith("http") } ?: return null
        val title = st.optString("desc").ifBlank { "TikTok ${st.optJSONObject("author")?.optString("uniqueId").orEmpty()}" }
        val h = mutableMapOf("Referer" to "https://www.tiktok.com/", "User-Agent" to CHROME)
        if (p.cookies.isNotEmpty()) h["Cookie"] = p.cookies
        return item(u, url, title, h).copy(mime = "video/mp4", kind = "video")
    }

    private fun tikwm(url: String): MediaItem? {
        val t = Net.text("https://www.tikwm.com/api/?url=" + java.net.URLEncoder.encode(url, "UTF-8") + "&hd=1", mapOf("User-Agent" to CHROME)) ?: return null
        val d = JSONObject(t).optJSONObject("data") ?: return null
        fun abs(s: String) = if (s.startsWith("/")) "https://www.tikwm.com${s}" else s
        val u = abs(d.optString("hdplay").ifBlank { d.optString("play") }).takeIf { it.startsWith("http") } ?: return null
        return item(u, url, d.optString("title").ifBlank { "TikTok" }, mapOf("User-Agent" to CHROME)).copy(mime = "video/mp4", kind = "video")
    }

    // ---------------- Instagram ----------------

    /** Every photo and video of an Instagram post (a carousel has several), in order. */
    fun instagramAll(url: String): List<MediaItem>? = try { instagramPost(url) } catch (e: Exception) { null }

    private fun instagram(url: String): MediaItem? = instagramAll(url)?.firstOrNull { it.kind == "video" }

    private fun instagramPost(url: String): List<MediaItem>? {
        val code = Regex("instagram\\.com/(?:[^/]+/)?(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)").find(url)?.groupValues?.get(1) ?: return null
        val post = "https://www.instagram.com/p/${code}/"
        val headers = mapOf("Referer" to "https://www.instagram.com/", "User-Agent" to CHROME)
        // 1. the post data the web app asks for (works for public posts without signing in)
        val home = fetch(post)
        val csrf = home?.cookies?.split("; ")?.firstOrNull { it.startsWith("csrftoken=") }?.substringAfter('=') ?: "missing"
        val vars = JSONObject().put("shortcode", code).put("fetch_tagged_user_count", JSONObject.NULL)
            .put("hoisted_comment_id", JSONObject.NULL).put("hoisted_reply_id", JSONObject.NULL)
        val form = FormBody.Builder().add("variables", vars.toString()).add("doc_id", "8845758582119845").build()
        val req = Request.Builder().url("https://www.instagram.com/graphql/query/").post(form)
            .header("User-Agent", CHROME).header("X-IG-App-ID", "936619743392459").header("X-ASBD-ID", "198387")
            .header("X-IG-WWW-Claim", "0").header("X-Requested-With", "XMLHttpRequest").header("X-CSRFToken", csrf)
            .header("X-FB-Friendly-Name", "PolarisPostActionLoadPostQueryQuery")
            .header("Origin", "https://www.instagram.com").header("Referer", post)
            .apply { home?.cookies?.takeIf { it.isNotEmpty() }?.let { header("Cookie", it) } }
            .build()
        val media = try {
            Net.client.newCall(req).execute().use { r -> if (r.isSuccessful) JSONObject(r.body.string()) else null }
        } catch (e: Exception) { null }?.optJSONObject("data")?.let { it.optJSONObject("xdt_shortcode_media") ?: it.optJSONObject("shortcode_media") }
        if (media != null) {
            val caption = media.optJSONObject("edge_media_to_caption")?.optJSONArray("edges")?.optJSONObject(0)?.optJSONObject("node")?.optString("text").orEmpty()
            val title = clip(caption.ifBlank { "Instagram " + media.optJSONObject("owner")?.optString("username").orEmpty() })
            val nodes = mutableListOf<JSONObject>()
            val edges = media.optJSONObject("edge_sidecar_to_children")?.optJSONArray("edges")
            if (edges != null && edges.length() > 0) for (i in 0 until edges.length()) edges.optJSONObject(i)?.optJSONObject("node")?.let { nodes += it }
            else nodes += media
            val out = nodes.mapIndexedNotNull { i, n -> piece(n, url, if (nodes.size > 1) "${title} (${i + 1})" else title, headers) }
            if (out.isNotEmpty()) return out
        }
        // 2. the embed page and the post page carry the video link in their data
        for (pg in listOfNotNull(fetch("https://www.instagram.com/p/${code}/embed/captioned/"), home)) {
            var h = pg.body
            repeat(2) { h = h.replace("\\\\", "\\").replace("\\\"", "\"").replace("\\/", "/") }
            val v = Regex("\"video_url\"\\s*:\\s*\"(https:[^\"]+)\"").find(h)?.groupValues?.get(1)
                ?: og(pg.body, "og:video(?::secure_url)?")
            val pic = og(pg.body, "og:image")?.let { unescape(it) }
            val title = clip(og(pg.body, "og:title")?.let { unescape(it) } ?: "Instagram")
            if (v != null) return listOf(MediaItem(unescape(v), "video", "video/mp4", headers = headers, pageUrl = url, title = title, thumb = pic.orEmpty()))
            if (pic != null && pg === home) return listOf(MediaItem(pic, "file", "image/jpeg", headers = headers, pageUrl = url, title = title, fileName = "instagram-${code}.jpg", thumb = pic))
        }
        return null
    }

    /** One photo or video of a post. */
    private fun piece(n: JSONObject, page: String, title: String, headers: Map<String, String>): MediaItem? {
        // the largest picture listed
        var pic = n.optString("display_url")
        n.optJSONArray("display_resources")?.let { a ->
            var w = -1
            for (i in 0 until a.length()) { val o = a.optJSONObject(i) ?: continue; if (o.optInt("config_width") > w) { w = o.optInt("config_width"); pic = o.optString("src") } }
        }
        val v = n.optString("video_url")
        return when {
            n.optBoolean("is_video") && v.startsWith("http") -> MediaItem(v, "video", "video/mp4", headers = headers, pageUrl = page, title = title, thumb = pic)
            pic.startsWith("http") -> MediaItem(pic, "file", "image/jpeg", headers = headers, pageUrl = page, title = title, fileName = Downloads.cleanName(title) + ".jpg", thumb = pic)
            else -> null
        }
    }

    // ---------------- Facebook ----------------

    private fun facebook(url: String): MediaItem? {
        val keys = listOf("browser_native_hd_url", "playable_url_quality_hd", "hd_src_no_ratelimit", "hd_src", "browser_native_sd_url", "playable_url", "sd_src_no_ratelimit", "sd_src")
        for (ua in listOf(CHROME, CHROME_M)) {
            val p = fetch(url, ua, mapOf("Sec-Fetch-Mode" to "navigate")) ?: continue
            // the video named in the address (a page can list several)
            val vid = Regex("(?:videos/|v=|reel/|/watch/\\?v=)(\\d{6,})").find(p.url)?.groupValues?.get(1)
            for (k in keys) {
                val all = Regex("\"${k}\"\\s*:\\s*\"([^\"]+)\"").findAll(p.body).map { unescape(it.groupValues[1]) }.filter { it.startsWith("http") }.toList()
                if (all.isEmpty()) continue
                val pick = vid?.let { id -> Regex("\"(?:id|video_id)\"\\s*:\\s*\"${id}\"").find(p.body)?.range?.first }?.let { at ->
                    // the link written closest to this video's id
                    Regex("\"${k}\"\\s*:\\s*\"([^\"]+)\"").findAll(p.body).minByOrNull { kotlin.math.abs(it.range.first - at) }?.groupValues?.get(1)?.let { unescape(it) }
                } ?: all.first()
                val title = og(p.body, "og:title")?.let { unescape(it) } ?: "Facebook"
                return item(pick, url, title, mapOf("Referer" to "https://www.facebook.com/", "User-Agent" to ua)).copy(kind = "video", mime = "video/mp4")
            }
            og(p.body, "og:video(?::secure_url|:url)?")?.let { v -> return item(unescape(v), url, og(p.body, "og:title") ?: "Facebook", mapOf("Referer" to "https://www.facebook.com/")).copy(kind = "video", mime = "video/mp4") }
        }
        return null
    }

    // ---------------- Reddit ----------------

    private fun reddit(url: String): MediaItem? {
        val p = fetch(url.substringBefore('?').trimEnd('/') + ".json", "dudu/1.0 (Android)") ?: return null
        val d = JSONArray(p.body).optJSONObject(0)?.optJSONObject("data")?.optJSONArray("children")?.optJSONObject(0)?.optJSONObject("data") ?: return null
        val rv = (d.optJSONObject("secure_media") ?: d.optJSONObject("media"))?.optJSONObject("reddit_video")
            ?: d.optJSONArray("crosspost_parent_list")?.optJSONObject(0)?.optJSONObject("secure_media")?.optJSONObject("reddit_video") ?: return null
        val hls = rv.optString("hls_url").takeIf { it.startsWith("http") }
        val u = (hls ?: rv.optString("fallback_url")).let { unescape(it) }
        if (!u.startsWith("http")) return null
        return MediaItem(u, if (hls != null) "hls" else "video", if (hls != null) "" else "video/mp4", pageUrl = url, title = clip(d.optString("title").ifBlank { "Reddit" }))
    }

    // ---------------- Vimeo ----------------

    private fun vimeo(url: String): MediaItem? {
        val id = vimeo.find(url)?.groupValues?.get(2) ?: return null
        val t = Net.text("https://player.vimeo.com/video/${id}/config", mapOf("User-Agent" to CHROME, "Referer" to url)) ?: return null
        val j = JSONObject(t)
        val files = j.optJSONObject("request")?.optJSONObject("files") ?: return null
        val title = j.optJSONObject("video")?.optString("title") ?: "Vimeo"
        files.optJSONObject("hls")?.let { h ->
            val cdns = h.optJSONObject("cdns")
            val u = cdns?.optJSONObject(h.optString("default_cdn"))?.optString("url")
                ?: cdns?.keys()?.asSequence()?.mapNotNull { cdns.optJSONObject(it)?.optString("url") }?.firstOrNull()
            if (u != null && u.startsWith("http")) return MediaItem(u, "hls", pageUrl = url, title = clip(title), headers = mapOf("Referer" to "https://player.vimeo.com/"))
        }
        val prog = files.optJSONArray("progressive") ?: return null
        var best: JSONObject? = null
        for (i in 0 until prog.length()) { val o = prog.optJSONObject(i) ?: continue; if (best == null || o.optInt("height") > best.optInt("height")) best = o }
        val u = best?.optString("url")?.takeIf { it.startsWith("http") } ?: return null
        return MediaItem(u, "video", "video/mp4", pageUrl = url, title = clip(title))
    }

    // ---------------- Dailymotion ----------------

    private fun dailymotion(url: String): MediaItem? {
        val id = dailymotion.find(url)?.groupValues?.get(3) ?: return null
        val t = Net.text("https://www.dailymotion.com/player/metadata/video/${id}", mapOf("User-Agent" to CHROME)) ?: return null
        val j = JSONObject(t)
        val u = j.optJSONObject("qualities")?.optJSONArray("auto")?.optJSONObject(0)?.optString("url")?.takeIf { it.startsWith("http") } ?: return null
        return MediaItem(u, "hls", pageUrl = url, title = clip(j.optString("title").ifBlank { "Dailymotion" }), headers = mapOf("Referer" to "https://www.dailymotion.com/"))
    }
}
