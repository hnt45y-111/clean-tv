package com.dudu.browser

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** Turns a pasted link (a video file, a stream, or a page such as an X post) into a MediaItem to download. */
object LinkGrab {
    sealed class Result {
        class Found(val item: MediaItem) : Result()
        /** A post with several pieces (photos and videos): the user picks. */
        class Many(val items: List<MediaItem>) : Result()
        /** Nothing readable without playing: the page was opened and will offer the download once the video is detected. */
        object OpenedPage : Result()
        class Error(val msg: String) : Result()
    }

    private val MEDIA_EXT = Regex("\\.(mp4|m4v|webm|mkv|mov|flv|3gp|avi|mp3|m4a|aac|ogg|opus|flac|wav|m3u8|mpd)(\\?|#|$)", RegexOption.IGNORE_CASE)

    fun clean(raw: String): String {
        val t = raw.trim().split(Regex("\\s+")).firstOrNull { it.startsWith("http", true) } ?: raw.trim()
        return if (t.startsWith("http", true)) t else if (t.contains('.') && !t.contains(' ')) "https://${t}" else t
    }

    private val early = java.util.concurrent.ConcurrentHashMap<String, kotlinx.coroutines.Deferred<Result>>()
    private val bg = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob() + Dispatchers.IO)

    /** Reads a pasted / shared link in the background, ahead of the user pressing download. */
    fun prefetch(raw: String) {
        val url = clean(raw)
        if (!Url.isWeb(url)) return
        YouTube.id(url)?.let { YouTube.prefetch(it); return }
        if (early.size > 20) early.clear()
        early.computeIfAbsent(url) { bg.async { find(url) } }
    }

    suspend fun resolve(raw: String): Result {
        val url = clean(raw)
        early.remove(url)?.let { d -> return try { d.await() } catch (e: Exception) { find(url) } }
        YouTube.id(url)?.let { YouTube.prefetch(it) }
        return find(url)
    }

    private suspend fun find(raw: String): Result = withContext(Dispatchers.IO) {
        val url = clean(raw)
        if (!Url.isWeb(url)) return@withContext Result.Error(tr("الصق رابطًا صحيحًا يبدأ بـ http"))
        val referer = mapOf("Referer" to url)
        try {
            // 1. a direct file or stream
            if (MEDIA_EXT.containsMatchIn(url.substringBefore('#'))) {
                return@withContext Result.Found(MediaItem(url, MediaItem.kindFor(url), headers = mapOf("Referer" to Url.site(url).let { "https://${it}/" }), pageUrl = url, title = Url.fileName(url)))
            }
            // 2. YouTube: the qualities are read in the download sheet
            YouTube.id(url)?.let { id ->
                return@withContext Result.Found(MediaItem(url, "youtube", pageUrl = url, title = "", fileName = "youtube-${id}"))
            }
            // 2. X / Twitter posts
            xId(url)?.let { id -> x(id, url)?.let { return@withContext Result.Found(it) } }
            // 3. Instagram: every photo / video of the post to choose from
            if (Regex("^https?://([a-z0-9-]+\\.)*instagram\\.com/", RegexOption.IGNORE_CASE).containsMatchIn(url)) {
                Sites.instagramAll(url)?.let { l ->
                    if (l.size == 1 && l[0].kind == "video") return@withContext Result.Found(l[0])
                    if (l.isNotEmpty()) return@withContext Result.Many(l)
                }
            }
            // TikTok, Facebook, Reddit, Vimeo, Dailymotion
            Sites.resolve(url)?.let { return@withContext Result.Found(it) }
            // 4. read the page for og:video / <video> / playlists
            page(url, referer)?.let { return@withContext Result.Found(it) }
            Result.OpenedPage
        } catch (e: Exception) {
            Result.OpenedPage
        }
    }

    /** A short name for what the link points to, shown as soon as it is pasted. */
    fun siteName(url: String): String = when {
        YouTube.id(url) != null -> tr("فيديو يوتيوب")
        xId(url) != null -> tr("منشور X (تويتر)")
        Sites.name(url) != null -> Sites.name(url)!!
        MEDIA_EXT.containsMatchIn(url.substringBefore('#')) -> tr("رابط ملف مباشر")
        else -> tr("رابط من {0}", Url.display(url).substringBefore('/'))
    }

    private fun xId(url: String): String? =
        Regex("^https?://(?:www\\.|mobile\\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx)\\.com/[^/]+/status(?:es)?/(\\d+)").find(url)?.groupValues?.get(1)

    private fun variantOf(url: String, bw: Long): Variant {
        val m = Regex("/(\\d{2,5})x(\\d{2,5})/").find(url)
        return Variant(url, bw, m?.groupValues?.get(1)?.toIntOrNull() ?: 0, m?.groupValues?.get(2)?.toIntOrNull() ?: 0, null)
    }

    /** The media id X puts in a video's poster / stream links (ext_tw_video_thumb/<id>/..., amplify_video/<id>/...). */
    fun xMediaId(s: String): String? =
        Regex("(?:ext_tw_video_thumb|amplify_video_thumb|ext_tw_video|amplify_video|tweet_video_thumb)/(\\d{6,})").find(s)?.groupValues?.get(1)

    /**
     * The video of an X post. With [mediaId] only that exact video (a post can hold several,
     * or quote another post with its own video); null when it is not in the post.
     */
    fun x(id: String, page: String, mediaId: String? = null): MediaItem? {
        val token = run {
            val d = id.toDouble() / 1e15 * Math.PI
            val ip = d.toLong()
            var frac = d - ip
            val sb = StringBuilder(java.lang.Long.toString(ip, 36))
            if (frac > 0) { sb.append('.'); var n = 0; while (frac > 0 && n < 12) { frac *= 36; val dg = frac.toInt(); sb.append(Character.forDigit(dg, 36)); frac -= dg; n++ } }
            sb.toString().replace(Regex("(0+|\\.)"), "")
        }
        class Vid(val mid: String, val files: List<Variant>, val hls: String?)
        val vids = mutableListOf<Vid>()
        var title = ""
        fun matches(v: Vid) = mediaId == null || v.mid == mediaId || v.files.any { it.url.contains("/${mediaId}/") } || v.hls?.contains("/${mediaId}/") == true

        Net.text("https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${token}", emptyMap())?.let { text ->
            try {
                val j = JSONObject(text)
                title = j.optString("text").replace(Regex("https?://t\\.co/\\S+"), "").trim().take(80)
                // the post's own media, then the media of the post it quotes
                for (o in listOfNotNull(j, j.optJSONObject("quoted_tweet"), j.optJSONObject("parent"))) {
                    val media = o.optJSONArray("mediaDetails") ?: continue
                    for (i in 0 until media.length()) {
                        val md = media.getJSONObject(i)
                        val vi = md.optJSONObject("video_info") ?: continue
                        val arr = vi.optJSONArray("variants") ?: continue
                        val fs = mutableListOf<Variant>()
                        var hls: String? = null
                        for (k in 0 until arr.length()) {
                            val v = arr.getJSONObject(k)
                            val u = v.optString("url")
                            if (v.optString("content_type") == "video/mp4") fs += variantOf(u, v.optLong("bitrate"))
                            else if (v.optString("content_type").contains("mpegURL") && hls == null) hls = u
                        }
                        vids += Vid(md.optString("id_str"), fs, hls)
                    }
                }
            } catch (e: Exception) { }
        }
        if (vids.none { matches(it) }) { // fallback: fxtwitter api
            Net.text("https://api.fxtwitter.com/status/${id}", emptyMap())?.let { t ->
                try {
                    val tw = JSONObject(t).optJSONObject("tweet")
                    if (title.isBlank()) title = tw?.optString("text")?.take(80) ?: ""
                    for (o in listOfNotNull(tw, tw?.optJSONObject("quote"))) {
                        val arr = o.optJSONObject("media")?.optJSONArray("videos") ?: continue
                        for (i in 0 until arr.length()) {
                            val v = arr.optJSONObject(i) ?: continue
                            val fs = mutableListOf<Variant>()
                            v.optString("url").takeIf { it.startsWith("http") }?.let { fs += variantOf(it, v.optLong("bitrate")) }
                            v.optJSONArray("formats")?.let { f -> for (k in 0 until f.length()) { val x = f.getJSONObject(k); val u = x.optString("url"); if (x.optString("container") == "mp4" && u.isNotEmpty()) fs += variantOf(u, x.optLong("bitrate")) } }
                            vids += Vid(xMediaId(fs.firstOrNull()?.url ?: "") ?: "", fs, null)
                        }
                    }
                } catch (e: Exception) { }
            }
        }
        val v = vids.firstOrNull { matches(it) && (it.files.isNotEmpty() || it.hls != null) } ?: return null
        return xItem(v.files.map { it.url to it.bandwidth }, v.hls, page, title.ifBlank { "X ${id}" })
    }

    /** An X video from its mp4 files (url, bitrate) or its playlist. */
    fun xItem(mp4: List<Pair<String, Long>>, hls: String?, page: String, title: String): MediaItem? {
        val files = mp4.map { (u, b) -> variantOf(u, b) }.distinctBy { it.url }.sortedByDescending { it.height * 100000L + it.bandwidth }
        val h = mapOf("Referer" to "https://x.com/")
        if (files.isNotEmpty()) return MediaItem(files[0].url, "video", "video/mp4", headers = h, pageUrl = page, title = title, variants = files)
        return hls?.let { MediaItem(it, "hls", headers = h, pageUrl = page, title = title) }
    }

    private fun page(url: String, headers: Map<String, String>): MediaItem? {
        val html = Net.text(url, headers) ?: return null
        val title = Regex("<meta[^>]+property=[\"']og:title[\"'][^>]+content=[\"']([^\"']+)", RegexOption.IGNORE_CASE).find(html)?.groupValues?.get(1)
            ?: Regex("<title[^>]*>([^<]+)", RegexOption.IGNORE_CASE).find(html)?.groupValues?.get(1) ?: ""
        val cands = mutableListOf<String>()
        Regex("<meta[^>]+(?:property|name)=[\"'](?:og:video(?::secure_url|:url)?|twitter:player:stream)[\"'][^>]+content=[\"']([^\"']+)", RegexOption.IGNORE_CASE).findAll(html).forEach { cands += it.groupValues[1] }
        Regex("<meta[^>]+content=[\"']([^\"']+)[\"'][^>]+(?:property|name)=[\"']og:video(?::secure_url|:url)?[\"']", RegexOption.IGNORE_CASE).findAll(html).forEach { cands += it.groupValues[1] }
        Regex("<(?:source|video)[^>]+src=[\"']([^\"']+)[\"']", RegexOption.IGNORE_CASE).findAll(html).forEach { cands += it.groupValues[1] }
        Regex("https?:[^\"'\\s<>\\\\]+?\\.(?:m3u8|mpd|mp4)[^\"'\\s<>\\\\]*", RegexOption.IGNORE_CASE).findAll(html.replace("\\/", "/")).forEach { cands += it.value }
        val list = cands.map { Hls.resolve(url, it.replace("&amp;", "&")) }.filter { Url.isWeb(it) && MEDIA_EXT.containsMatchIn(it) }.distinct()
        val pick = list.firstOrNull { it.contains(".m3u8", true) || it.contains(".mpd", true) } ?: list.firstOrNull() ?: return null
        return MediaItem(pick, MediaItem.kindFor(pick), headers = mapOf("Referer" to url), pageUrl = url, title = title.replace("&amp;", "&").trim())
    }
}
