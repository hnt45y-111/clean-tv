package com.dudu.browser

import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import org.mozilla.geckoview.ContentBlocking
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.WebExtension

/** Bridge to the built-in "dudu shield" web extension (ad blocking + media detection). */
object Shield {
    private const val TAG = "dudu.shield"
    var ext: WebExtension? = null
        private set
    private var port: WebExtension.Port? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    val recentHeaders = object : LinkedHashMap<String, Map<String, String>>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Map<String, String>>?) = size > 300
    }

    fun install(runtime: GeckoRuntime) {
        runtime.webExtensionController
            .ensureBuiltIn("resource://android/assets/extensions/shield/", "shield@dudu.app")
            .accept({ e ->
                if (e == null) return@accept
                ext = e
                e.setMessageDelegate(background, "dudu")
                Tabs.list.forEach { attach(it) }
            }, { err -> Log.e(TAG, "install failed", err) })
        applyEngineBlocking(runtime)
    }

    /** Gecko's own tracking protection, tuned per level (on top of the extension lists). */
    fun applyEngineBlocking(runtime: GeckoRuntime = Tabs.runtime) {
        val cb = runtime.settings.contentBlocking
        when (S.adLevel) {
            0 -> {
                cb.setAntiTracking(ContentBlocking.AntiTracking.NONE)
                cb.setEnhancedTrackingProtectionLevel(ContentBlocking.EtpLevel.NONE)
            }
            1 -> {
                cb.setAntiTracking(ContentBlocking.AntiTracking.DEFAULT)
                cb.setEnhancedTrackingProtectionLevel(ContentBlocking.EtpLevel.DEFAULT)
            }
            2 -> {
                cb.setAntiTracking(ContentBlocking.AntiTracking.DEFAULT or ContentBlocking.AntiTracking.AD or ContentBlocking.AntiTracking.CRYPTOMINING)
                cb.setEnhancedTrackingProtectionLevel(ContentBlocking.EtpLevel.DEFAULT)
            }
            else -> {
                cb.setAntiTracking(ContentBlocking.AntiTracking.STRICT or ContentBlocking.AntiTracking.AD)
                cb.setEnhancedTrackingProtectionLevel(ContentBlocking.EtpLevel.STRICT)
            }
        }
    }

    fun pushConfig() {
        applyEngineBlocking()
        try {
            port?.postMessage(
                JSONObject().put("type", "config").put("level", S.adLevel)
                    .put("exceptions", JSONArray(S.exceptions)).put("autoOpen", S.autoOpenPlayer)
            )
        } catch (e: Exception) { Log.w(TAG, "config", e) }
    }

    fun attach(tab: Tab) {
        val e = ext ?: return
        tab.session.webExtensionController.setMessageDelegate(e, object : WebExtension.MessageDelegate {
            override fun onMessage(nativeApp: String, message: Any, sender: WebExtension.MessageSender): GeckoResult<Any>? {
                val o = message as? JSONObject ?: return null
                return when (o.optString("type")) {
                    "media" -> {
                        o.optJSONObject("item")?.let { addMedia(tab, it, o.optString("title")) }
                        null
                    }
                    "play" -> onPlay(tab, o)
                    "reel-fail" -> { if (PlayerActivity.visible) Hub.reelFailed(); null }
                    "current" -> { onCurrent(tab, o); null }
                    else -> null
                }
            }
        }, "dudu")
    }

    private val background = object : WebExtension.MessageDelegate {
        override fun onConnect(p: WebExtension.Port) {
            port = p
            p.setDelegate(object : WebExtension.PortDelegate {
                override fun onPortMessage(message: Any, port: WebExtension.Port) {
                    (message as? JSONObject)?.let { fromBackground(it) }
                }

                override fun onDisconnect(port: WebExtension.Port) {
                    if (this@Shield.port === port) this@Shield.port = null
                }
            })
            pushConfig()
        }

        override fun onMessage(nativeApp: String, message: Any, sender: WebExtension.MessageSender): GeckoResult<Any>? {
            (message as? JSONObject)?.let { fromBackground(it) }
            return null
        }
    }

    private fun fromBackground(o: JSONObject) {
        when (o.optString("type")) {
            "hello" -> pushConfig()
            "stats" -> {
                val n = o.optLong("blocked")
                if (n > 0) S.statAds = S.statAds + n
                o.optJSONObject("byHost")?.let { h ->
                    h.keys().forEach { host ->
                        val c = h.optInt(host)
                        Tabs.list.filter { Url.host(it.url) == host.removePrefix("www.") }.forEach { it.blocked += c }
                    }
                }
            }
            "xfeed" -> o.optJSONArray("list")?.let { XFeed.add(it) }
            "media" -> {
                val item = o.optJSONObject("item") ?: return
                val top = item.optString("topUrl")
                val tab = Tabs.list.firstOrNull { it.url == top } ?: Tabs.list.firstOrNull { Url.sameSite(it.url, top) && it === Tabs.current }
                if (tab != null) addMedia(tab, item, tab.title)
                else rememberHeaders(item)
            }
        }
    }

    private fun headersOf(item: JSONObject): Map<String, String> {
        val h = mutableMapOf<String, String>()
        item.optJSONObject("headers")?.let { j -> j.keys().forEach { k -> h[k] = j.optString(k) } }
        return h
    }

    private fun rememberHeaders(item: JSONObject) {
        val url = item.optString("url")
        if (url.isNotEmpty()) recentHeaders[url] = headersOf(item)
    }

    /** The sound file that belongs with a picture file of the same video. */
    private fun soundFor(tab: Tab, p: Split.Part): String? = synchronized(tab.splitAudio) {
        val now = System.currentTimeMillis()
        val same = tab.splitAudio.filter { a -> a[2] == p.family }
        val byGroup = if (p.group.isNotEmpty()) same.lastOrNull { a -> a[1] == p.group } else null
        // no id to match on: the sound that came last, if it is recent
        val recent = same.lastOrNull { a -> (a[1] as String).isEmpty() || p.group.isEmpty() }?.takeIf { a -> now - (a[3] as Long) < 90_000 }
        (byGroup ?: recent)?.get(0) as? String
    }

    /** A sound file arrived: keep it, and give it to the picture files waiting for it. */
    private fun pairAudio(tab: Tab, url: String, p: Split.Part) {
        tab.hidden.add(url)
        synchronized(tab.splitAudio) {
            tab.splitAudio.removeAll { a -> a[0] == url }
            tab.splitAudio.add(arrayOf(url, p.group, p.family, System.currentTimeMillis()))
            while (tab.splitAudio.size > 40) tab.splitAudio.removeAt(0)
        }
        for (i in tab.media.indices) {
            val v = tab.media[i]
            if (v.audio.isNotEmpty() && p.group.isEmpty()) continue
            val vp = Split.of(v.url, v.kind) ?: continue
            if (vp.audio || vp.family != p.family) continue
            val match = if (p.group.isNotEmpty() && vp.group.isNotEmpty()) vp.group == p.group
                else v.audio.isEmpty() && System.currentTimeMillis() - v.time < 90_000
            if (match && v.audio != url) tab.media[i] = v.copy(audio = url)
        }
        tab.playing?.let { pl -> tab.media.firstOrNull { x -> x.url == pl.url }?.let { x -> tab.playing = x } }
    }

    private fun addMedia(tab: Tab, item: JSONObject, title: String) {
        val url = item.optString("url")
        if (url.isEmpty()) return
        val headers = headersOf(item)
        recentHeaders[url] = headers
        val kind = item.optString("kind")
        if (kind == "file") return
        // audio-only renditions (X: /mp4a/..., generic: audio / aac playlists) are never a video on their own
        if (kind == "hls" && Regex("/(mp4a|audio|aac)[/_.-]", RegexOption.IGNORE_CASE).containsMatchIn(url.substringBefore('?'))) { tab.hidden.add(url); return }
        if (tab.media.any { it.url == url } || tab.hidden.contains(url)) return
        val split = Split.of(url, kind, item.optString("mime"))
        if (split != null && split.audio) { pairAudio(tab, url, split); return }
        var m = MediaItem(
            url = url, kind = if (split != null) "video" else kind, mime = item.optString("mime"), size = item.optLong("size", -1),
            fileName = item.optString("fileName"), headers = headers, pageUrl = tab.url,
            title = title.ifBlank { tab.title },
        )
        if (split != null) soundFor(tab, split)?.let { a -> m = m.copy(audio = a) }
        tab.media.add(m)
        if (Ui.grabTab == tab.id && m.playable) scope.launch {
            kotlinx.coroutines.delay(1200)
            Ui.grabTab = -1L
            (best(tab) ?: m).let { Ui.downloadFor = it }
        }
        if (kind == "hls") scope.launch {
            val pl = withContext(Dispatchers.IO) { Net.text(url, headers)?.let { Hls.parse(url, it) } } ?: return@launch
            if (pl.isMaster && pl.variants.isNotEmpty()) {
                val vs = pl.variants.map { it.url }.toSet() + pl.audioTracks.map { it.url }
                tab.hidden.addAll(vs)
                tab.media.removeAll { it.url in vs }
                val i = tab.media.indexOfFirst { it.url == url }
                if (i >= 0) tab.media[i] = tab.media[i].copy(variants = pl.variants)
            } else if (!pl.isMaster) {
                // a media playlist that belongs to an already known master: hide it
                if (tab.media.any { it.variants.any { v -> v.url == url } }) tab.media.removeAll { it.url == url }
            }
        }
        if (tab.autoPlayPending && m.playable && (m.kind != "audio")) {
            tab.autoPlayPending = false
            scope.launch {
                kotlinx.coroutines.delay(1200) // give the page a moment to expose the master playlist
                best(tab)?.let { Ui.play = PlayReq(tab, it, 0) }
            }
        }
    }

    /** The video most likely being watched: adaptive streams first, the latest one wins. */
    fun best(tab: Tab, hint: String = ""): MediaItem? {
        val l = tab.media.filter { it.playable && it.kind != "audio" }.ifEmpty { tab.media.filter { it.playable } }
        if (l.isEmpty()) return null
        // the poster / src of the element often carries the media id (X, Instagram, many CDNs)
        val ids = Regex("\\d{8,}").findAll(hint).map { it.value }.toSet()
        if (ids.isNotEmpty()) l.lastOrNull { m -> ids.any { m.url.contains(it) } }?.let { return it }
        return l.filter { it.kind == "dash" || (it.kind == "hls" && it.variants.isNotEmpty()) }.maxByOrNull { it.time }
            ?: l.filter { it.kind == "hls" || it.kind == "dash" }.maxByOrNull { it.time }
            ?: l.filter { it.kind == "video" }.maxByOrNull { it.size }
            ?: l.lastOrNull()
    }

    // ---- the video on screen right now (the download button acts on this one)
    private var currentAsk: Pair<Long, (MediaItem?) -> Unit>? = null

    /** Asks the page which video is on screen; [cb] gets it, or null when the page cannot tell. */
    fun currentVideo(tab: Tab, cb: (MediaItem?) -> Unit) {
        val ask = tab.id to cb
        currentAsk = ask
        try { port?.postMessage(JSONObject().put("type", "current").put("url", tab.url)) } catch (e: Exception) { Log.w(TAG, "current", e) }
        scope.launch {
            kotlinx.coroutines.delay(900)
            if (currentAsk === ask) { currentAsk = null; cb(null) }
        }
    }

    private fun onCurrent(tab: Tab, o: JSONObject) {
        val ask = currentAsk ?: return
        if (ask.first != tab.id) return
        currentAsk = null
        val cb = ask.second
        val poster = o.optString("poster")
        val src = o.optString("src")
        val tweet = o.optString("tweet")
        scope.launch {
            val isX = Regex("^https?://(www\\.|mobile\\.)?(x|twitter)\\.com/").containsMatchIn(tab.url)
            if (isX) {
                val mid = LinkGrab.xMediaId(poster) ?: LinkGrab.xMediaId(src)
                if (mid == null) { cb(null); return@launch }
                XFeed.item(mid, tweet.ifBlank { tab.url })?.let { cb(it); return@launch }
                tab.media.lastOrNull { it.playable && it.kind != "audio" && it.url.contains("/${mid}/") }?.let { cb(it); return@launch }
                val xid = Regex("/status/(\\d+)").find(tweet)?.groupValues?.get(1)
                val item = if (xid == null) null else withContext(Dispatchers.IO) {
                    try { LinkGrab.x(xid, tweet, mid) } catch (e: Exception) { null }
                }
                cb(item); return@launch
            }
            if (src.startsWith("http")) {
                cb(tab.media.firstOrNull { it.url == src } ?: MediaItem(
                    url = src, kind = MediaItem.kindFor(src), headers = recentHeaders[src] ?: mapOf("Referer" to tab.url),
                    pageUrl = tab.url, title = o.optString("title").ifBlank { tab.title },
                ))
                return@launch
            }
            // streamed (blob:) players: the stream detected from the network, matched by the poster when possible
            cb(if (poster.isNotEmpty()) best(tab, poster) else null)
        }
    }

    /** Asks the page to move to the next (+1) or previous (-1) video of a vertical feed. */
    fun requestReel(tab: Tab, dir: Int, quiet: Boolean = false) {
        try { port?.postMessage(JSONObject().put("type", "reel").put("dir", dir).put("url", tab.url).put("quiet", quiet)) } catch (e: Exception) { Log.w(TAG, "reel", e) }
    }

    private val tweetCache = object : LinkedHashMap<String, MediaItem>(16, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, MediaItem>?) = size > 40
    }

    private fun intercept(v: Boolean) = GeckoResult.fromValue<Any>(JSONObject().put("intercept", v))

    private fun onPlay(tab: Tab, o: JSONObject): GeckoResult<Any> {
        if (!S.autoOpenPlayer) return intercept(false)
        val reel = o.optBoolean("reel") || o.optString("why") == "reel"
        val swapping = PlayerActivity.visible
        // the player is open and the page only retried play behind it: keep the page quiet
        if (swapping && o.optString("why") != "reel") return intercept(true)

        val src = o.optString("src")
        val title = o.optString("title").ifBlank { tab.title }
        tab.nextPageUrl = o.optString("next").takeIf { it.startsWith("http") }
        val start = (o.optDouble("time", 0.0) * 1000).toLong()
        val tweet = o.optString("tweet")
        val isReelPage = o.optBoolean("reelPage") || reel

        val r = GeckoResult<Any>()
        val answered = java.util.concurrent.atomic.AtomicBoolean(false)
        fun answer(v: Boolean) { if (answered.compareAndSet(false, true)) r.complete(JSONObject().put("intercept", v)) }

        fun deliver(item: MediaItem) {
            tab.playing = item
            when {
                swapping -> {
                    // the feed did not really move (same video again): say so instead of replaying it
                    if (reel && Hub.current?.url == item.url) { Hub.reelFailed(); answer(true) }
                    else { Hub.swap(item, tab.nextPageUrl); answer(true) }
                }
                else -> { Ui.play = PlayReq(tab, item, start, isReelPage); answer(true) }
            }
        }

        scope.launch {
            // X: the video is told apart by its media id (in the poster and in its stream links)
            val xid = Regex("/status/(\\d+)").find(tweet)?.groupValues?.get(1)
            val isX = xid != null && Regex("^https?://(www\\.|mobile\\.)?(x|twitter)\\.com/").containsMatchIn(tweet) ||
                Regex("^https?://(www\\.|mobile\\.)?(x|twitter)\\.com/").containsMatchIn(tab.url)
            if (isX) {
                val mid = LinkGrab.xMediaId(o.optString("poster")) ?: LinkGrab.xMediaId(src)
                fun fromPage() = mid?.let { id -> tab.media.lastOrNull { it.playable && it.kind != "audio" && it.url.contains("/${id}/") && !tab.hidden.contains(it.url) } }
                // 0. the feed data the page already loaded: instant
                mid?.let { XFeed.item(it, tweet.ifBlank { tab.url }) }?.let { deliver(it); return@launch }
                // 1. the stream the page itself is loading for this exact video
                repeat(8) {
                    fromPage()?.let { m -> kotlinx.coroutines.delay(250); deliver(fromPage() ?: m); return@launch }
                    if (mid == null) return@repeat
                    kotlinx.coroutines.delay(150)
                }
                // 2. the feed data the page already loaded
                mid?.let { XFeed.item(it, tweet.ifBlank { tab.url }) }?.let { deliver(it); return@launch }
                // 3. the post's data: only the video with this media id
                if (xid != null) {
                    val key = "${xid}/${mid ?: ""}"
                    val item = tweetCache[key] ?: withContext(Dispatchers.IO) {
                        try { LinkGrab.x(xid, tweet, mid) } catch (e: Exception) { null }
                    }?.also { tweetCache[key] = it }
                    if (item != null) { deliver(item); return@launch }
                }
                // 3. not sure which video it is: leave it to the page rather than play the wrong one
                if (mid != null) {
                    repeat(20) {
                        fromPage()?.let { m -> deliver(m); return@launch }
                        kotlinx.coroutines.delay(150)
                    }
                    answer(false); return@launch
                }
                // X with no way to tell the video apart: never guess
                answer(false); return@launch
            }

            // qualities the page lists itself
            val sources = o.optJSONArray("sources")
            val alt = mutableListOf<Variant>()
            if (sources != null) for (i in 0 until sources.length()) {
                val x = sources.optJSONObject(i) ?: continue
                val u = x.optString("src")
                if (!u.startsWith("http")) continue
                alt += Variant(u, 0, 0, Regex("(\\d{3,4})").find(x.optString("label"))?.value?.toIntOrNull() ?: 0, null)
            }
            if (src.startsWith("http")) {
                val variants = alt.distinctBy { it.url }.takeIf { it.size > 1 }?.sortedByDescending { it.height } ?: emptyList()
                val existing = tab.media.indexOfFirst { it.url == src }
                val item = if (existing >= 0) tab.media[existing].let { if (variants.isNotEmpty()) it.copy(variants = variants) else it }
                else MediaItem(
                    url = src, kind = MediaItem.kindFor(src), headers = recentHeaders[src] ?: mapOf("Referer" to tab.url),
                    pageUrl = tab.url, title = title, variants = variants,
                )
                if (existing >= 0) tab.media[existing] = item else tab.media.add(item)
                deliver(item)
                return@launch
            }
            // blob: (MSE) players: the stream was detected from the network; match by the media id in the poster
            val hint = o.optString("poster")
            repeat(24) {
                val m = best(tab, hint)
                if (m != null && (hint.isNotEmpty() || it >= 2 || !swapping)) {
                    deliver(m); return@launch
                }
                kotlinx.coroutines.delay(150)
            }
            answer(false)
        }
        return r
    }
}
