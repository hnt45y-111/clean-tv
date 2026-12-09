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

    fun best(tab: Tab): MediaItem? {
        val l = tab.media.filter { it.playable }
        return l.firstOrNull { it.kind == "hls" && it.variants.isNotEmpty() }
            ?: l.lastOrNull { it.kind == "hls" }
            ?: l.filter { it.kind == "video" }.maxByOrNull { it.size }
            ?: l.lastOrNull()
    }

    private fun onPlay(tab: Tab, o: JSONObject): GeckoResult<Any> {
        val no = GeckoResult.fromValue<Any>(JSONObject().put("intercept", false))
        if (!S.autoOpenPlayer) return no
        val src = o.optString("src")
        val item = if (src.startsWith("http")) {
            tab.media.firstOrNull { it.url == src } ?: MediaItem(
                url = src, kind = MediaItem.kindFor(src), headers = recentHeaders[src] ?: mapOf("Referer" to tab.url),
                pageUrl = tab.url, title = o.optString("title").ifBlank { tab.title },
            ).also { tab.media.add(it) }
        } else best(tab)
        item ?: return no
        tab.nextPageUrl = o.optString("next").takeIf { it.startsWith("http") }
        Ui.play = PlayReq(tab, item, (o.optDouble("time", 0.0) * 1000).toLong())
        return GeckoResult.fromValue(JSONObject().put("intercept", true))
    }
}
