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

    private fun addMedia(tab: Tab, item: JSONObject, title: String) {
        val url = item.optString("url")
        if (url.isEmpty()) return
        val headers = headersOf(item)
        recentHeaders[url] = headers
        val kind = item.optString("kind")
        if (kind == "file") return
        if (tab.media.any { it.url == url } || tab.hidden.contains(url)) return
        val m = MediaItem(
            url = url, kind = kind, mime = item.optString("mime"), size = item.optLong("size", -1),
            fileName = item.optString("fileName"), headers = headers, pageUrl = tab.url,
            title = title.ifBlank { tab.title },
        )
        tab.media.add(m)
        if (Ui.grabTab == tab.id && m.playable) scope.launch {
            kotlinx.coroutines.delay(1200)
            Ui.grabTab = -1L
            (best(tab) ?: m).let { Ui.downloadFor = it }
        }
        if (kind == "hls") scope.launch {
            val pl = withContext(Dispatchers.IO) { Net.text(url, headers)?.let { Hls.parse(url, it) } } ?: return@launch
            if (pl.isMaster && pl.variants.isNotEmpty()) {
                val vs = pl.variants.map { it.url }.toSet()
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

    private fun onPlay(tab: Tab, o: JSONObject): GeckoResult<Any> {
        val no = GeckoResult.fromValue<Any>(JSONObject().put("intercept", false))
        if (!S.autoOpenPlayer) return no
        // the dudu player is already open (the page retried play behind it): keep the page quiet
        if (PlayerActivity.visible) return GeckoResult.fromValue(JSONObject().put("intercept", true))
        val src = o.optString("src")
        val title = o.optString("title").ifBlank { tab.title }
        tab.nextPageUrl = o.optString("next").takeIf { it.startsWith("http") }
        val start = (o.optDouble("time", 0.0) * 1000).toLong()

        // qualities the page lists itself
        val sources = o.optJSONArray("sources")
        val alt = mutableListOf<Variant>()
        if (sources != null) for (i in 0 until sources.length()) {
            val x = sources.optJSONObject(i) ?: continue
            val u = x.optString("src")
            if (!u.startsWith("http")) continue
            val h = Regex("(\\d{3,4})").find(x.optString("label"))?.value?.toIntOrNull() ?: 0
            alt += Variant(u, 0, 0, h, null)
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
            // a direct file on a page that also loaded a stream of it: prefer the stream with its qualities
            Ui.play = PlayReq(tab, item, start)
            return GeckoResult.fromValue(JSONObject().put("intercept", true))
        }

        // blob: (MSE) players: the stream was detected from the network
        val hint = o.optString("poster") + " " + o.optString("pageUrl")
        best(tab, hint)?.let {
            Ui.play = PlayReq(tab, it, start)
            return GeckoResult.fromValue(JSONObject().put("intercept", true))
        }
        // nothing yet: many players fetch the playlist right after pressing play, wait a little
        val r = GeckoResult<Any>()
        scope.launch {
            repeat(20) {
                kotlinx.coroutines.delay(150)
                val m = best(tab, hint)
                if (m != null) {
                    Ui.play = PlayReq(tab, m, start)
                    r.complete(JSONObject().put("intercept", true))
                    return@launch
                }
            }
            r.complete(JSONObject().put("intercept", false))
        }
        return r
    }
}
