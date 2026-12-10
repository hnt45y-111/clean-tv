package com.dudu.browser

import android.Manifest
import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONArray
import org.mozilla.geckoview.GeckoSession.PromptDelegate.FilePrompt
import java.io.File

class MainActivity : ComponentActivity() {
    private var pendingFile: PromptReq? = null

    private val filePicker = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        val req = pendingFile ?: return@registerForActivityResult
        pendingFile = null
        val p = req.prompt as FilePrompt
        val data = res.data
        val uris = mutableListOf<Uri>()
        data?.clipData?.let { c -> for (i in 0 until c.itemCount) uris.add(c.getItemAt(i).uri) }
        if (uris.isEmpty()) data?.data?.let { uris.add(it) }
        if (res.resultCode != RESULT_OK || uris.isEmpty()) Prompts.dismiss(req)
        else try {
            Prompts.answer(req, if (uris.size == 1) p.confirm(this, uris[0]) else p.confirm(this, uris.toTypedArray()))
        } catch (e: Exception) { Prompts.dismiss(req) }
    }

    private val bgPicker = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) try {
            val f = File(filesDir, "background.jpg")
            contentResolver.openInputStream(uri)?.use { i -> f.outputStream().use { i.copyTo(it) } }
            S.bgImage = ""
            S.bgImage = f.absolutePath
            if (S.background < 2) S.background = 2
        } catch (e: Exception) { Ui.toast(tr("تعذّر استخدام الصورة"), R.drawable.ic_image) }
    }

    private val roleLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        if (isDefaultBrowser()) Ui.toast(tr("dudu أصبح المتصفح الافتراضي"), R.drawable.ic_circle_check)
    }

    private val notifPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.auto(0, 0), navigationBarStyle = SystemBarStyle.auto(0, 0))
        super.onCreate(savedInstanceState)
        current = this
        DuduApp.runtime(application)
        if (Tabs.list.isEmpty()) Tabs.restore()
        Ui.pickFile = { req -> openFilePicker(req) }
        handle(intent)
        setContent {
            DuduTheme {
                AppRoot()
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    override fun onResume() {
        super.onResume()
        current = this
        Tabs.current?.session?.setActive(true)
    }

    override fun onPause() {
        super.onPause()
        Tabs.saveState()
        Downloads.save(true)
    }

    override fun onDestroy() {
        if (current === this) current = null
        super.onDestroy()
    }

    private fun handle(intent: Intent?) {
        intent ?: return
        if (intent.getStringExtra("open") == "downloads") { Nav.reset(); Nav.go("downloads"); return }
        val text = when (intent.action) {
            Intent.ACTION_VIEW -> intent.dataString
            Intent.ACTION_WEB_SEARCH, Intent.ACTION_SEARCH -> intent.getStringExtra("query")
            Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)?.let { t -> Regex("https?://\\S+").find(t)?.value ?: t }
            Intent.ACTION_PROCESS_TEXT -> intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()
            else -> null
        }
        if (!text.isNullOrBlank()) {
            Nav.reset()
            val cur = Tabs.current
            if (cur != null && cur.isHome) Tabs.load(cur, text) else Tabs.create(text)
        }
    }

    private fun openFilePicker(req: PromptReq) {
        val p = req.prompt as FilePrompt
        pendingFile?.let { Prompts.dismiss(it) }
        pendingFile = req
        val types = p.mimeTypes?.filter { it.isNotBlank() }.orEmpty()
        val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(if (types.size == 1) types[0] else "*/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.type == FilePrompt.Type.MULTIPLE)
        if (types.size > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
        try { filePicker.launch(i) } catch (e: ActivityNotFoundException) { pendingFile = null; Prompts.dismiss(req) }
    }

    fun pickBackground() = bgPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))

    fun isDefaultBrowser(): Boolean = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        getSystemService(RoleManager::class.java)?.isRoleHeld(RoleManager.ROLE_BROWSER) == true
    } else {
        val r = packageManager.resolveActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com")), PackageManager.MATCH_DEFAULT_ONLY)
        r?.activityInfo?.packageName == packageName
    }

    fun requestDefaultBrowser() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val rm = getSystemService(RoleManager::class.java)
            if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_BROWSER) && !rm.isRoleHeld(RoleManager.ROLE_BROWSER)) {
                try { roleLauncher.launch(rm.createRequestRoleIntent(RoleManager.ROLE_BROWSER)); return } catch (e: Exception) { }
            }
        }
        try { roleLauncher.launch(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS)) } catch (e: Exception) {
            try { startActivity(Intent(Settings.ACTION_SETTINGS)) } catch (e2: Exception) { }
        }
    }

    fun askNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notifPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    fun setImmersiveMode(on: Boolean) {
        val c = WindowInsetsControllerCompat(window, window.decorView)
        if (on) {
            c.hide(WindowInsetsCompat.Type.systemBars())
            c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        } else c.show(WindowInsetsCompat.Type.systemBars())
    }

    fun setLightBars(light: Boolean) {
        val c = WindowCompat.getInsetsController(window, window.decorView)
        c.isAppearanceLightStatusBars = light
        c.isAppearanceLightNavigationBars = light
    }

    companion object {
        var current: MainActivity? = null

        /** Opens dudu's player with every playable video of the tab, starting at [item]. */
        fun play(c: Context, item: MediaItem, tab: Tab?, startMs: Long = 0, reel: Boolean = false) {
            val arr = JSONArray().apply { put(item.toJson()) }
            val i = Intent(c, PlayerActivity::class.java)
                .putExtra("playlist", arr.toString()).putExtra("index", 0).putExtra("start", startMs)
                .putExtra("tab", tab?.id ?: -1L).putExtra("next", tab?.nextPageUrl).putExtra("reel", reel)
            tab?.playing = item
            if (c !is android.app.Activity) i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            c.startActivity(i)
        }

        /** Plays a download that has not finished: the part already on the phone first, the rest online. */
        fun playLive(c: Context, it: DItem) {
            val m = MediaItem(Hub.LIVE + it.id, "video", it.mime, title = it.name)
            val arr = JSONArray().apply { put(m.toJson()) }
            c.startActivity(Intent(c, PlayerActivity::class.java).putExtra("playlist", arr.toString()).putExtra("index", 0).putExtra("local", true))
        }

        fun playFile(c: Context, it: DItem) {
            val uri = Downloads.outputUri(it) ?: return
            val m = MediaItem(uri.toString(), if (it.isAudio) "audio" else "video", it.mime, title = it.name)
            val siblings = Downloads.items.filter { d -> d.status == DStatus.DONE && d.isVideo == it.isVideo && d.isAudio == it.isAudio }
                .mapNotNull { d -> Downloads.outputUri(d)?.let { u -> MediaItem(u.toString(), if (d.isAudio) "audio" else "video", d.mime, title = d.name) } }
            val list = siblings.ifEmpty { listOf(m) }
            val arr = JSONArray().apply { list.forEach { x -> put(x.toJson()) } }
            c.startActivity(Intent(c, PlayerActivity::class.java).putExtra("playlist", arr.toString())
                .putExtra("index", list.indexOfFirst { x -> x.url == m.url }.coerceAtLeast(0)).putExtra("local", true))
        }
    }
}

@Composable
fun AppRoot() {
    val act = MainActivity.current
    // play requests coming from the page
    LaunchedEffect(Ui.play) {
        val r = Ui.play ?: return@LaunchedEffect
        Ui.play = null
        if (System.currentTimeMillis() - r.at > 5000 || PlayerActivity.visible) return@LaunchedEffect
        act?.let { MainActivity.play(it, r.item, r.tab, r.startMs, r.reel) }
    }
    // the player reached the end of the playlist: open the next episode page and auto-play it
    LaunchedEffect(Ui.nextPage) {
        val (id, url) = Ui.nextPage ?: return@LaunchedEffect
        Ui.nextPage = null
        val t = Tabs.list.firstOrNull { it.id == id } ?: Tabs.current ?: return@LaunchedEffect
        Nav.reset()
        Tabs.select(t)
        t.autoPlayPending = true
        Tabs.load(t, url)
        Ui.toast(tr("جارِ فتح الحلقة التالية…"), R.drawable.ic_skip_forward)
    }
    val light = d.light
    LaunchedEffect(light) { act?.setLightBars(light) }

    if (!S.onboarded) {
        Onboarding()
        return
    }

    BackHandler(enabled = Nav.top != null) { Nav.back() }
    Box(Modifier.fillMaxSize()) {
        BrowserScreen()
        AnimatedContent(Nav.top, transitionSpec = { fadeIn() togetherWith fadeOut() }, label = "nav") { r ->
            if (r != null) AppBackground {
                when {
                    r == "tabs" -> TabsScreen()
                    r == "downloads" -> DownloadsScreen()
                    r == "history" -> HistoryScreen()
                    r == "bookmarks" -> BookmarksScreen()
                    r.startsWith("settings") -> SettingsRoute(r)
                }
            }
        }
    }
}
