package com.dudu.browser

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import org.mozilla.geckoview.AllowOrDeny
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSession.NavigationDelegate.LoadRequest
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.WebResponse

class Tab(val id: Long, val private: Boolean, val session: GeckoSession) {
    var url by mutableStateOf("")
    var title by mutableStateOf("")
    var progress by mutableIntStateOf(0)
    var loading by mutableStateOf(false)
    var canBack by mutableStateOf(false)
    var canForward by mutableStateOf(false)
    var secure by mutableStateOf(false)
    var desktop by mutableStateOf(false)
    var blocked by mutableIntStateOf(0)
    var fullscreen by mutableStateOf(false)
    var scrollY by mutableIntStateOf(0)
    val media = mutableStateListOf<MediaItem>()
    val hidden = HashSet<String>()
    /** Sound files of sites that send it apart from the picture: (url, group, family, time). */
    val splitAudio = mutableListOf<Array<Any>>()

    var lastAllowedNav = 0L
    var pageLoaded = false
    var autoPlayPending = false
    var nextPageUrl: String? = null
    /** The video the user is watching now: the download button acts on this one only. */
    var playing: MediaItem? = null
    var allowOnce: String? = null
    /** The page failed to load: Gecko reports about:blank, which must not be mistaken for "go home". */
    var failed = false

    val isHome get() = url.isEmpty() || url == "about:blank"
}

/** All open tabs and the rules that guard navigation (pop-ups, redirects, app links). */
object Tabs {
    lateinit var runtime: GeckoRuntime
    fun isReady() = ::runtime.isInitialized
    val list = mutableStateListOf<Tab>()
    var current by mutableStateOf<Tab?>(null)
    private var nextId = 1L

    private fun newSession(private: Boolean, desktop: Boolean = false) = GeckoSession(
        GeckoSessionSettings.Builder()
            .usePrivateMode(private)
            .useTrackingProtection(true)
            .suspendMediaWhenInactive(true)
            .userAgentMode(if (desktop) GeckoSessionSettings.USER_AGENT_MODE_DESKTOP else GeckoSessionSettings.USER_AGENT_MODE_MOBILE)
            .viewportMode(if (desktop) GeckoSessionSettings.VIEWPORT_MODE_DESKTOP else GeckoSessionSettings.VIEWPORT_MODE_MOBILE)
            .build()
    )

    fun create(url: String? = null, private: Boolean = false, select: Boolean = true, open: Boolean = true, index: Int = -1): Tab {
        val t = Tab(nextId++, private, newSession(private))
        wire(t)
        if (open) t.session.open(runtime)
        if (index in 0..list.size) list.add(index, t) else list.add(t)
        if (select || current == null) current = t
        if (!url.isNullOrBlank()) load(t, url)
        saveState()
        return t
    }

    fun select(t: Tab) {
        current?.session?.setActive(false)
        current = t
        t.session.setActive(true)
    }

    fun close(t: Tab) {
        val i = list.indexOf(t)
        if (i < 0) return
        list.removeAt(i)
        try { t.session.close() } catch (e: Exception) { }
        if (current === t) current = list.getOrNull(i.coerceAtMost(list.lastIndex)) ?: list.lastOrNull()
        if (list.isEmpty()) create()
        saveState()
    }

    fun closeAll(private: Boolean? = null) {
        list.filter { private == null || it.private == private }.forEach {
            list.remove(it)
            try { it.session.close() } catch (e: Exception) { }
        }
        current = list.lastOrNull()
        if (list.isEmpty()) create()
        saveState()
    }

    fun load(t: Tab, input: String) {
        val u = Url.fromInput(input)
        if (u.isEmpty()) return
        t.lastAllowedNav = System.currentTimeMillis()
        t.url = u
        t.media.clear(); t.hidden.clear(); t.blocked = 0
        t.failed = false
        t.session.loadUri(u)
    }

    const val ERROR_PAGE = "resource://android/assets/error.html"

    fun goHome(t: Tab) {
        t.failed = false
        t.session.loadUri("about:blank")
        t.url = ""
        t.title = ""
        t.media.clear()
    }

    fun setDesktop(t: Tab, on: Boolean) {
        t.desktop = on
        t.session.settings.setUserAgentMode(if (on) GeckoSessionSettings.USER_AGENT_MODE_DESKTOP else GeckoSessionSettings.USER_AGENT_MODE_MOBILE)
        t.session.settings.setViewportMode(if (on) GeckoSessionSettings.VIEWPORT_MODE_DESKTOP else GeckoSessionSettings.VIEWPORT_MODE_MOBILE)
        t.session.reload()
    }

    fun saveState() {
        if (!S.restoreTabs) return
        S.savedTabs = list.filter { !it.private && Url.isWeb(it.url) }.map { it.url }.take(30)
    }

    fun restore() {
        if (S.restoreTabs) S.savedTabs.forEach { create(it, select = true) }
        if (list.isEmpty()) create()
    }

    // ---------------------------------------------------------------- guard

    private val webSchemes = setOf("http", "https", "about", "data", "blob", "file", "javascript", "resource", "moz-extension", "view-source")

    private fun count(kind: Int) {
        when (kind) {
            0 -> S.statPopups = S.statPopups + 1
            1 -> S.statRedirects = S.statRedirects + 1
        }
    }

    private fun decide(t: Tab, req: LoadRequest): AllowOrDeny {
        val uri = req.uri
        val now = System.currentTimeMillis()
        val level = S.adLevel
        val exempt = S.isExempt(t.url)
        if (t.allowOnce != null && t.allowOnce == uri) {
            t.allowOnce = null
            t.lastAllowedNav = now
            return AllowOrDeny.ALLOW
        }
        val scheme = try { Uri.parse(uri).scheme?.lowercase() } catch (e: Exception) { null } ?: return AllowOrDeny.ALLOW

        // links that try to open other apps or the store
        if (scheme !in webSchemes) {
            if (level > 0 && !exempt && !req.hasUserGesture) {
                count(1)
                Ui.toast(tr("تم منع فتح تطبيق خارجي"))
                return AllowOrDeny.DENY
            }
            Ui.external = uri
            return AllowOrDeny.DENY
        }
        if (scheme != "http" && scheme != "https") return AllowOrDeny.ALLOW

        if (req.target == GeckoSession.NavigationDelegate.TARGET_WINDOW_NEW) {
            if (level == 0 || exempt) return AllowOrDeny.ALLOW
            val cross = !Url.sameSite(uri, t.url)
            if (!req.hasUserGesture || cross) {
                count(0)
                Ui.toast(tr("تم حظر نافذة منبثقة"), R.drawable.ic_shield_ban, tr("فتح")) { create(uri, t.private) }
                return AllowOrDeny.DENY
            }
            return AllowOrDeny.ALLOW
        }

        // navigation in the same tab
        if (req.isDirectNavigation || req.hasUserGesture) {
            t.lastAllowedNav = now
            return AllowOrDeny.ALLOW
        }
        val inGrace = now - t.lastAllowedNav < 6000
        if (level >= 1 && !exempt && t.pageLoaded && !inGrace && Url.isWeb(t.url) && !Url.sameSite(uri, t.url)) {
            count(1)
            Ui.toast(tr("تم حظر توجيه إلى {0}", Url.display(uri)), R.drawable.ic_shield_ban, tr("السماح")) {
                t.allowOnce = uri
                t.session.loadUri(uri)
            }
            return AllowOrDeny.DENY
        }
        return AllowOrDeny.ALLOW
    }

    // ---------------------------------------------------------------- delegates

    private fun wire(t: Tab) {
        val s = t.session
        s.navigationDelegate = object : GeckoSession.NavigationDelegate {
            override fun onLocationChange(session: GeckoSession, url: String?, perms: MutableList<GeckoSession.PermissionDelegate.ContentPermission>, hasUserGesture: Boolean) {
                val u = url ?: ""
                if (u.startsWith(ERROR_PAGE)) {
                    t.url = Uri.parse(u).getQueryParameter("u") ?: t.url
                    t.failed = true
                    return
                }
                if (u == "about:blank" && (t.url.isEmpty() || t.failed)) return
                if (u != "about:blank") t.failed = false
                if (!Url.sameSite(u, t.url) || t.url.isEmpty()) {
                    t.blocked = 0
                }
                t.url = if (u == "about:blank") "" else u
                saveState()
            }

            override fun onLoadError(session: GeckoSession, uri: String?, error: org.mozilla.geckoview.WebRequestError): GeckoResult<String>? {
                t.failed = true
                if (!uri.isNullOrEmpty() && uri != "about:blank") t.url = uri
                val kind = when {
                    error.code == org.mozilla.geckoview.WebRequestError.ERROR_UNKNOWN_HOST -> "dns"
                    error.code == org.mozilla.geckoview.WebRequestError.ERROR_OFFLINE -> "net"
                    error.code == org.mozilla.geckoview.WebRequestError.ERROR_NET_TIMEOUT -> "timeout"
                    error.category == org.mozilla.geckoview.WebRequestError.ERROR_CATEGORY_SECURITY -> "ssl"
                    error.category == org.mozilla.geckoview.WebRequestError.ERROR_CATEGORY_NETWORK -> "conn"
                    else -> "other"
                }
                return GeckoResult.fromValue("${ERROR_PAGE}?k=${kind}&u=" + Uri.encode(uri ?: t.url))
            }

            override fun onCanGoBack(session: GeckoSession, canGoBack: Boolean) { t.canBack = canGoBack }
            override fun onCanGoForward(session: GeckoSession, canGoForward: Boolean) { t.canForward = canGoForward }

            override fun onLoadRequest(session: GeckoSession, request: LoadRequest): GeckoResult<AllowOrDeny> =
                GeckoResult.fromValue(decide(t, request))

            override fun onSubframeLoadRequest(session: GeckoSession, request: LoadRequest): GeckoResult<AllowOrDeny>? {
                val scheme = try { Uri.parse(request.uri).scheme?.lowercase() } catch (e: Exception) { null }
                if (scheme != null && scheme !in webSchemes && S.adLevel > 0 && !request.hasUserGesture) return GeckoResult.fromValue(AllowOrDeny.DENY)
                return null
            }

            override fun onNewSession(session: GeckoSession, uri: String): GeckoResult<GeckoSession> {
                val nt = create(null, t.private, select = true, open = false, index = list.indexOf(t) + 1)
                nt.url = uri
                nt.lastAllowedNav = System.currentTimeMillis()
                return GeckoResult.fromValue(nt.session)
            }
        }

        s.progressDelegate = object : GeckoSession.ProgressDelegate {
            override fun onPageStart(session: GeckoSession, url: String) {
                t.loading = true
                t.pageLoaded = false
                t.progress = 5
                if (t === Tabs.current) Downloads.pageLoading()
                if (!Url.sameSite(url, t.url)) { t.media.clear(); t.hidden.clear(); t.playing = null; synchronized(t.splitAudio) { t.splitAudio.clear() } }
            }

            override fun onPageStop(session: GeckoSession, success: Boolean) {
                t.loading = false
                t.pageLoaded = true
                t.progress = 100
                Downloads.pageLoaded()
                if (!success && t.url.isNotEmpty()) t.failed = true
            }

            override fun onProgressChange(session: GeckoSession, progress: Int) { t.progress = progress }

            override fun onSecurityChange(session: GeckoSession, securityInfo: GeckoSession.ProgressDelegate.SecurityInformation) {
                t.secure = securityInfo.isSecure
            }
        }

        s.contentDelegate = object : GeckoSession.ContentDelegate {
            override fun onTitleChange(session: GeckoSession, title: String?) {
                t.title = title ?: ""
                if (!t.private) Library.updateTitle(t.url, t.title)
            }

            override fun onFullScreen(session: GeckoSession, fullScreen: Boolean) { t.fullscreen = fullScreen }

            override fun onCloseRequest(session: GeckoSession) { close(t) }

            override fun onContextMenu(session: GeckoSession, screenX: Int, screenY: Int, element: GeckoSession.ContentDelegate.ContextElement) {
                Ui.context = ContextReq(t, element)
            }

            override fun onExternalResponse(session: GeckoSession, response: WebResponse) {
                val h = response.headers
                fun hd(k: String) = h.entries.firstOrNull { it.key.equals(k, true) }?.value
                try { response.body?.close() } catch (e: Exception) { }
                val url = response.uri
                val cd = hd("Content-Disposition")
                val name = cd?.let { Regex("filename\\*?=(?:UTF-8'')?\"?([^\";]+)\"?", RegexOption.IGNORE_CASE).find(it)?.groupValues?.get(1) }
                    ?.let { try { java.net.URLDecoder.decode(it, "UTF-8") } catch (e: Exception) { it } }
                    ?: Url.fileName(url)
                val mime = hd("Content-Type")?.substringBefore(';')?.trim().orEmpty()
                val headers = Shield.recentHeaders[url] ?: mapOf("Referer" to t.url)
                val kind = MediaItem.kindFor(url, mime).let { k -> if (k == "hls" || k == "dash") k else "file" }
                val m = MediaItem(url, kind, mime, hd("Content-Length")?.toLongOrNull() ?: -1, name, headers, t.url, t.title)
                if (kind == "file") Ui.downloadAsk = m else Ui.downloadFor = m
            }

            override fun onCrash(session: GeckoSession) = recover(t)
            override fun onKill(session: GeckoSession) = recover(t)
        }

        s.historyDelegate = object : GeckoSession.HistoryDelegate {
            override fun onVisited(session: GeckoSession, url: String, lastVisitedURL: String?, flags: Int): GeckoResult<Boolean> {
                if (!t.private && flags and GeckoSession.HistoryDelegate.VISIT_TOP_LEVEL != 0 &&
                    flags and GeckoSession.HistoryDelegate.VISIT_REDIRECT_SOURCE == 0 &&
                    flags and GeckoSession.HistoryDelegate.VISIT_UNRECOVERABLE_ERROR == 0
                ) Library.visit(url, t.title)
                return GeckoResult.fromValue(true)
            }
        }

        s.scrollDelegate = object : GeckoSession.ScrollDelegate {
            override fun onScrollChanged(session: GeckoSession, scrollX: Int, scrollY: Int) { t.scrollY = scrollY }
        }

        s.promptDelegate = Prompts(t)
        Shield.attach(t)
    }

    private fun recover(t: Tab) {
        try { t.session.close() } catch (e: Exception) { }
        val i = list.indexOf(t)
        val url = t.url
        val nt = Tab(nextId++, t.private, newSession(t.private))
        wire(nt)
        nt.session.open(runtime)
        if (i >= 0) list[i] = nt else list.add(nt)
        if (current === t) current = nt
        if (url.isNotEmpty()) load(nt, url)
        Ui.toast(tr("أُعيد تحميل الصفحة بعد توقفها"), R.drawable.ic_refresh_cw)
    }
}
