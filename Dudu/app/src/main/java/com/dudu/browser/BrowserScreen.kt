package com.dudu.browser

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.animation.expandHorizontally
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.delay
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSession.ContentDelegate.ContextElement
import org.mozilla.geckoview.GeckoSession.PromptDelegate.AuthPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.ButtonPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.ChoicePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.ColorPrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.DateTimePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.SharePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.TextPrompt
import org.mozilla.geckoview.GeckoView

/** Browser-wide UI state. */
object B {
    var editing by mutableStateOf(false)
    var barShown by mutableStateOf(true)
    var revealed by mutableStateOf(false) // hidden-bar mode: shown by a swipe
}

fun share(c: Context, text: String, title: String = "") {
    val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text).putExtra(Intent.EXTRA_SUBJECT, title)
    try { c.startActivity(Intent.createChooser(i, tr("مشاركة")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { }
}

fun copy(c: Context, text: String) {
    c.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("dudu", text))
    Ui.toast(tr("تم النسخ"), R.drawable.ic_copy)
}

fun runTool(c: Context, id: String) {
    val t = Tabs.current
    when (id) {
        "back" -> t?.session?.goBack()
        "forward" -> t?.session?.goForward()
        "reload" -> if (t?.loading == true) t.session.stop() else if (t?.failed == true && Url.isWeb(t.url)) Tabs.load(t, t.url) else t?.session?.reload()
        "home" -> t?.let { Tabs.goHome(it) }
        "tabs" -> Nav.go("tabs")
        "downloads" -> Nav.go("downloads")
        "media" -> Ui.mediaSheet = true
        "share" -> t?.takeIf { Url.isWeb(it.url) }?.let { share(c, it.url, it.title) }
        "bookmark" -> t?.takeIf { Url.isWeb(it.url) }?.let {
            val on = Library.toggleBookmark(it.url, it.title)
            Ui.toast(if (on) tr("أُضيفت إلى المفضلة") else tr("أُزيلت من المفضلة"), R.drawable.ic_star)
        }
        "bookmarks" -> Nav.go("bookmarks")
        "history" -> Nav.go("history")
        "find" -> if (t != null && Url.isWeb(t.url)) Ui.find = true
        "desktop" -> t?.let { Tabs.setDesktop(it, !it.desktop) }
        "shield" -> Ui.siteSheet = true
        "newtab" -> { Tabs.create(); B.editing = true }
        "private" -> { Tabs.create(private = true); B.editing = true }
        "settings" -> Nav.go("settings")
    }
}

@Composable
fun BrowserScreen() {
    val tab = Tabs.current ?: return
    val ctx = LocalContext.current
    val act = MainActivity.current
    val bottom = S.barMode != 0
    val mode = S.barMode

    // auto hide on scroll
    var lastY by remember { mutableIntStateOf(0) }
    LaunchedEffect(tab.scrollY, mode) {
        val y = tab.scrollY
        if (mode == 2) {
            if (y - lastY > 30 && y > 120) B.barShown = false
            else if (lastY - y > 30 || y < 40) B.barShown = true
        } else B.barShown = true
        lastY = y
    }
    LaunchedEffect(tab.loading, tab.id) { if (tab.loading && mode == 2) B.barShown = true }
    LaunchedEffect(B.revealed, B.editing, Ui.menu) {
        if (B.revealed && !B.editing && !Ui.menu) { delay(5000); B.revealed = false }
    }
    LaunchedEffect(tab.fullscreen) { act?.setImmersiveMode(tab.fullscreen) }

    val showBars = !tab.fullscreen && when (mode) {
        2 -> B.barShown || B.editing
        3 -> B.revealed || B.editing || tab.isHome
        else -> true
    }

    BackHandler(enabled = Nav.top == null) {
        when {
            B.editing -> B.editing = false
            Ui.find -> { Ui.find = false; tab.session.finder.clear() }
            tab.fullscreen -> tab.session.exitFullScreen()
            tab.canBack -> tab.session.goBack()
            !tab.isHome && tab.private -> Tabs.close(tab)
            !tab.isHome -> Tabs.goHome(tab)
            else -> act?.moveTaskToBack(true)
        }
    }

    AppBackground {
        Column(Modifier.fillMaxSize().let { if (!tab.fullscreen) it.navigationBarsPadding().imePadding() else it }) {
            if (!tab.fullscreen) Spacer(Modifier.statusBarsPadding())
            if (!bottom) AnimatedVisibility(showBars, enter = expandVertically(), exit = shrinkVertically()) {
                Column { AddressBar(tab); ProgressLine2(tab) }
            }
            if (Ui.find && !bottom) FindBar(tab)
            Box(Modifier.weight(1f).fillMaxWidth()) {
                AndroidView(
                    factory = { c -> GeckoView(c).apply { setBackgroundColor(android.graphics.Color.WHITE) } },
                    update = { v ->
                        val s = tab.session
                        if (v.session !== s) {
                            if (!s.isOpen) s.open(Tabs.runtime)
                            v.releaseSession()
                            v.setSession(s)
                            s.setActive(true)
                        }
                    },
                    modifier = Modifier.fillMaxSize(),
                )
                if (tab.isHome && !tab.fullscreen) HomePage(tab)
                if (!tab.fullscreen) MediaFab(tab, Modifier.align(Alignment.BottomStart).padding(16.dp))
                if (mode == 3 && !showBars) SwipeEdge(Modifier.align(Alignment.BottomCenter))
                if (B.editing) Suggestions(tab)
                ToastHost(Modifier.align(Alignment.BottomCenter))
            }
            if (Ui.find && bottom) FindBar(tab)
            if (bottom) AnimatedVisibility(showBars, enter = slideInVertically { it } + fadeIn(), exit = slideOutVertically { it } + fadeOut()) {
                Column { ProgressLine2(tab); AddressBar(tab); if (!B.editing) Toolbar(tab, ctx) }
            } else AnimatedVisibility(showBars && !B.editing, enter = expandVertically(), exit = shrinkVertically()) { Toolbar(tab, ctx) }
        }
    }

    Sheets(tab)
}

@Composable
private fun ProgressLine2(tab: Tab) {
    Box(Modifier.fillMaxWidth().height(2.dp)) {
        if (tab.loading && tab.progress < 100) ProgressLine(tab.progress / 100f, height = 2.dp)
    }
}

@Composable
private fun SwipeEdge(modifier: Modifier) {
    Box(
        modifier.fillMaxWidth().height(26.dp).pointerInput(Unit) {
            var acc = 0f
            detectVerticalDragGestures(onDragStart = { acc = 0f }, onVerticalDrag = { _, dy -> acc += dy; if (acc < -24) B.revealed = true })
        },
        contentAlignment = Alignment.BottomCenter,
    ) {
        Box(Modifier.padding(bottom = 6.dp).width(54.dp).height(5.dp).clip(RoundedCornerShape(3.dp)).background(Color(0x66888888)))
    }
}

// ------------------------------------------------------------------ address bar

@Composable
fun AddressBar(tab: Tab) {
    val keyboard = LocalSoftwareKeyboardController.current
    val ctx = LocalContext.current
    val focus = remember { FocusRequester() }
    var field by remember { mutableStateOf(TextFieldValue("")) }
    LaunchedEffect(B.editing) {
        if (B.editing) {
            val u = if (Url.isWeb(tab.url)) tab.url else ""
            field = TextFieldValue(u, TextRange(0, u.length))
            delay(60)
            try { focus.requestFocus() } catch (e: Exception) { }
        }
    }
    QueryHolder.text = field.text

    Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        if (!B.editing) {
            ShieldChip(tab)
            Spacer(Modifier.width(8.dp))
        }
        Row(
            Modifier.weight(1f).height(46.dp).clip(RoundedCornerShape(23.dp)).background(d.s1)
                .border(1.dp, if (B.editing) d.acc else d.bd, RoundedCornerShape(23.dp))
                .clickable(enabled = !B.editing) { B.editing = true }
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (B.editing) {
                Ico(R.drawable.ic_search, 18.dp, d.mu)
                Spacer(Modifier.width(9.dp))
                Box(Modifier.weight(1f)) {
                    if (field.text.isEmpty()) Text(tr("ابحث في {0} أو اكتب رابطًا", ENGINES[S.engine.coerceIn(0, ENGINES.lastIndex)].name), style = ts(14, c = d.mu), maxLines = 1)
                    BasicTextField(
                        field, { field = it },
                        singleLine = true,
                        textStyle = ts(14, c = d.tx),
                        cursorBrush = SolidColor(d.acc),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go, autoCorrectEnabled = false),
                        keyboardActions = KeyboardActions(onGo = {
                            if (field.text.isNotBlank()) { Tabs.load(tab, field.text); B.editing = false; keyboard?.hide() }
                        }),
                        modifier = Modifier.fillMaxWidth().focusRequester(focus),
                    )
                }
                if (field.text.isNotEmpty()) Box(Modifier.size(30.dp).clip(CircleShape).clickable { field = TextFieldValue("") }, contentAlignment = Alignment.Center) {
                    Ico(R.drawable.ic_circle_x, 18.dp, d.mu)
                }
            } else {
                if (tab.private) { Ico(R.drawable.ic_eye_off, 16.dp, d.acc); Spacer(Modifier.width(6.dp)) }
                if (Url.isWeb(tab.url)) Ico(if (tab.secure) R.drawable.ic_lock else R.drawable.ic_lock_open, 15.dp, if (tab.secure) d.mint else d.red)
                else Ico(R.drawable.ic_search, 16.dp, d.mu)
                Spacer(Modifier.width(8.dp))
                Text(
                    if (Url.isWeb(tab.url)) Url.display(tab.url) else tr("ابحث أو اكتب رابطًا"),
                    style = ts(14, FontWeight.Medium, if (Url.isWeb(tab.url)) d.tx else d.mu),
                    maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f),
                )
                if (Url.isWeb(tab.url)) Box(Modifier.size(32.dp).clip(CircleShape).clickable { runTool(ctx, "reload") }, contentAlignment = Alignment.Center) {
                    Ico(if (tab.loading) R.drawable.ic_x else R.drawable.ic_rotate_cw, 17.dp, d.mu)
                }
            }
        }
        if (B.editing) {
            Spacer(Modifier.width(8.dp))
            Text(tr("إلغاء"), style = ts(14, FontWeight.SemiBold, d.acc), modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable { B.editing = false; keyboard?.hide() }.padding(8.dp))
        } else {
            Spacer(Modifier.width(8.dp))
            TabsCounter()
        }
    }
}

object QueryHolder { var text by mutableStateOf("") }

@Composable
private fun TabsCounter() {
    Box(
        Modifier.size(40.dp).clip(RoundedCornerShape(13.dp)).border(1.8.dp, d.tx, RoundedCornerShape(13.dp)).clickable { Nav.go("tabs") },
        contentAlignment = Alignment.Center,
    ) { Text(Tabs.list.size.let { if (it > 99) ":D" else it.toString() }, style = ts(14, FontWeight.Bold, d.tx)) }
}

@Composable
private fun ShieldChip(tab: Tab) {
    val exempt = S.isExempt(tab.url)
    val off = S.adLevel == 0 || exempt
    Row(
        Modifier.height(40.dp).clip(RoundedCornerShape(20.dp)).background(if (off) d.s1 else d.mintSoft)
            .border(1.dp, if (off) d.bd else d.mint.copy(alpha = .5f), RoundedCornerShape(20.dp))
            .clickable { Ui.siteSheet = true }.padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Ico(if (off) R.drawable.ic_shield_off else R.drawable.ic_shield_check, 18.dp, if (off) d.mu else d.mint)
        if (!off && tab.blocked > 0) {
            Spacer(Modifier.width(4.dp))
            Text(if (tab.blocked > 999) "999+" else tab.blocked.toString(), style = ts(12, FontWeight.Bold, d.mint))
        }
    }
}

// ------------------------------------------------------------------ toolbar

@Composable
private fun Toolbar(tab: Tab, ctx: Context) {
    val tools = S.tools.mapNotNull { Tools.byId(it) }.take(Tools.MAX_IN_BAR)
    Row(Modifier.fillMaxWidth().height(54.dp).padding(horizontal = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        tools.forEach { tool ->
            val enabled = when (tool.id) {
                "back" -> tab.canBack || (!tab.isHome)
                "forward" -> tab.canForward
                "share", "bookmark", "find", "reload", "desktop" -> Url.isWeb(tab.url)
                else -> true
            }
            val active = when (tool.id) {
                "bookmark" -> Library.isBookmarked(tab.url)
                "desktop" -> tab.desktop
                else -> false
            }
            Box(Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(14.dp)).clickable(enabled = enabled) {
                if (tool.id == "back" && !tab.canBack) { if (tab.private) Tabs.close(tab) else Tabs.goHome(tab) } else runTool(ctx, tool.id)
            }, contentAlignment = Alignment.Center) {
                val icon = if (tool.id == "reload" && tab.loading) R.drawable.ic_x else tool.icon
                if (tool.id == "tabs") TabsCounterSmall()
                else Ico(icon, 23.dp, when { !enabled -> d.mu.copy(alpha = .4f); active -> d.acc; else -> d.tx })
                val badge = when (tool.id) {
                    "downloads" -> Downloads.running.takeIf { it > 0 }
                    "media" -> tab.media.count { it.playable }.takeIf { it > 0 }
                    else -> null
                }
                if (badge != null) Text(
                    badge.toString(), style = ts(9, FontWeight.Bold, Color.White),
                    modifier = Modifier.align(Alignment.TopCenter).padding(start = 22.dp, top = 6.dp).clip(CircleShape).background(if (tool.id == "media") d.mint else d.acc).padding(horizontal = 5.dp, vertical = 0.dp),
                )
            }
        }
        Box(Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(14.dp)).clickable { Ui.menu = true }, contentAlignment = Alignment.Center) {
            Ico(R.drawable.ic_ellipsis_vertical, 23.dp, d.tx)
        }
    }
}

@Composable
private fun TabsCounterSmall() {
    Box(Modifier.size(24.dp).clip(RoundedCornerShape(7.dp)).border(1.8.dp, d.tx, RoundedCornerShape(7.dp)), contentAlignment = Alignment.Center) {
        Text(Tabs.list.size.let { if (it > 99) "∞" else it.toString() }, style = ts(11, FontWeight.Bold, d.tx))
    }
}

// ------------------------------------------------------------------ suggestions

@Composable
private fun Suggestions(tab: Tab) {
    val q = QueryHolder.text
    val ctx = LocalContext.current
    val list = remember(q) { Library.suggestions(q) }
    Column(Modifier.fillMaxSize().background(d.bg)) {
        LazyColumn(Modifier.fillMaxSize()) {
            if (q.isNotBlank()) item {
                SuggestRow(R.drawable.ic_search, q, tr("بحث {0}", ENGINES[S.engine.coerceIn(0, ENGINES.lastIndex)].name)) { Tabs.load(tab, Url.searchUrl(q)); B.editing = false }
            }
            if (q.isBlank()) {
                item {
                    Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (Url.isWeb(tab.url)) {
                            Chip(tr("نسخ الرابط"), false, { copy(ctx, tab.url) }, R.drawable.ic_copy)
                            Chip(tr("مشاركة"), false, { share(ctx, tab.url, tab.title) }, R.drawable.ic_share_2)
                        }
                        Chip(tr("لصق وانتقال"), false, {
                            val c = ctx
                            val t = c.getSystemService(ClipboardManager::class.java)?.primaryClip?.getItemAt(0)?.coerceToText(c)?.toString()
                            if (!t.isNullOrBlank()) { Tabs.load(tab, t); B.editing = false }
                        }, R.drawable.ic_clapperboard)
                    }
                }
            }
            items(list, key = { it.url }) { e ->
                SuggestRow(if (Library.isBookmarked(e.url)) R.drawable.ic_star else R.drawable.ic_history, e.title.ifBlank { Url.display(e.url) }, Url.display(e.url)) {
                    Tabs.load(tab, e.url); B.editing = false
                }
            }
        }
    }
}

@Composable
private fun SuggestRow(icon: Int, title: String, sub: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 18.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
        IconBox(icon, d.mu, d.s1, 36.dp)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = ts(14, FontWeight.Medium, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(sub, style = ts(12, c = d.mu), maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Ico(R.drawable.ic_arrow_up, 16.dp, d.mu)
    }
}

// ------------------------------------------------------------------ find in page

@Composable
private fun FindBar(tab: Tab) {
    var q by remember { mutableStateOf("") }
    var result by remember { mutableStateOf("") }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { delay(80); try { focus.requestFocus() } catch (e: Exception) { } }
    fun find(back: Boolean) {
        if (q.isEmpty()) { tab.session.finder.clear(); result = ""; return }
        tab.session.finder.find(q, if (back) GeckoSession.FINDER_FIND_BACKWARDS else 0).accept { r ->
            result = if (r != null && r.total > 0) "${r.current}/${r.total}" else "0/0"
        }
    }
    DisposableEffect(Unit) { onDispose { tab.session.finder.clear() } }
    Row(Modifier.fillMaxWidth().background(d.s1).padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Ico(R.drawable.ic_text_search, 18.dp, d.mu)
        Spacer(Modifier.width(8.dp))
        Box(Modifier.weight(1f)) {
            if (q.isEmpty()) Text(tr("بحث في الصفحة"), style = ts(14, c = d.mu))
            BasicTextField(q, { q = it; find(false) }, singleLine = true, textStyle = ts(14, c = d.tx), cursorBrush = SolidColor(d.acc),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { find(false) }),
                modifier = Modifier.fillMaxWidth().focusRequester(focus))
        }
        Text(result, style = ts(12, c = d.mu))
        RoundBtn(R.drawable.ic_chevron_up, { find(true) }, 36.dp)
        Spacer(Modifier.width(4.dp))
        RoundBtn(R.drawable.ic_chevron_down, { find(false) }, 36.dp)
        Spacer(Modifier.width(4.dp))
        RoundBtn(R.drawable.ic_x, { Ui.find = false }, 36.dp)
    }
}

// ------------------------------------------------------------------ media

/** The download button at the bottom of the page: only there while the page has a video or file. */
@Composable
private fun MediaFab(tab: Tab, modifier: Modifier) {
    val ctx = LocalContext.current
    val n = tab.media.count { it.playable }
    val yt = YouTube.id(tab.url) != null
    val canPlay = !yt && (tab.playing != null || n > 0)
    AnimatedVisibility((n > 0 || tab.playing != null || yt) && !B.editing, modifier = modifier, enter = fadeIn() + slideInVertically { it }, exit = fadeOut()) {
        Row(Modifier.height(48.dp).clip(RoundedCornerShape(24.dp)).background(d.mint), verticalAlignment = Alignment.CenterVertically) {
            if (canPlay) {
                Row(
                    Modifier.fillMaxHeight().clickable { (tab.playing ?: Shield.best(tab))?.let { MainActivity.play(ctx, it, tab) } }.padding(start = 16.dp, end = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Ico(R.drawable.ic_play_fill, 18.dp, Color(0xFF04281F))
                    Spacer(Modifier.width(6.dp))
                    Text(tr("تشغيل"), style = ts(14, FontWeight.Bold, Color(0xFF04281F)))
                }
                Box(Modifier.width(1.dp).height(26.dp).background(Color(0x3304281F)))
            }
            Row(
                Modifier.fillMaxHeight().clickable {
                    if (yt) { Ui.downloadFor = MediaItem(tab.url, "youtube", pageUrl = tab.url, title = tab.title.removeSuffix(" - YouTube")); return@clickable }
                    // the video on screen now, not one watched earlier on this page
                    Shield.currentVideo(tab) { now ->
                        val list = tab.media.filter { it.playable }
                        when {
                            now != null -> Ui.downloadFor = now
                            list.size == 1 -> Ui.downloadFor = list[0]
                            list.isEmpty() && tab.playing != null -> Ui.downloadFor = tab.playing
                            else -> Ui.mediaSheet = true
                        }
                    }
                }.padding(start = if (canPlay) 12.dp else 18.dp, end = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Ico(R.drawable.ic_download, 18.dp, Color(0xFF04281F))
                Spacer(Modifier.width(6.dp))
                Text(if (n > 1 && tab.playing == null && !yt) tr("تحميل ({0})", n) else tr("تحميل"), style = ts(14, FontWeight.Bold, Color(0xFF04281F)))
            }
        }
    }
}

@Composable
private fun ToastHost(modifier: Modifier) {
    val t = Ui.toast
    LaunchedEffect(t?.id) { if (t != null) { delay(if (t.action != null) 4500 else 2600); if (Ui.toast?.id == t.id) Ui.toast = null } }
    AnimatedVisibility(t != null, modifier = modifier.padding(bottom = 76.dp, start = 16.dp, end = 16.dp), enter = fadeIn() + slideInVertically { it / 2 }, exit = fadeOut()) {
        val m = t ?: return@AnimatedVisibility
        Row(
            Modifier.widthIn(max = 460.dp).clip(RoundedCornerShape(18.dp)).background(if (d.light) Color(0xFF1B1E2B) else d.s2)
                .border(1.dp, d.bd, RoundedCornerShape(18.dp)).padding(start = 14.dp, end = 8.dp, top = 8.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Ico(m.icon, 18.dp, d.mint)
            Spacer(Modifier.width(10.dp))
            Text(m.text, style = ts(13, FontWeight.Medium, Color.White), modifier = Modifier.weight(1f, false).padding(vertical = 6.dp), maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (m.action != null) {
                Spacer(Modifier.width(8.dp))
                Text(m.action, style = ts(13, FontWeight.Bold, d.acc), modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable { Ui.toast = null; m.onAction?.invoke() }.padding(horizontal = 10.dp, vertical = 6.dp))
            }
        }
    }
}

// ------------------------------------------------------------------ sheets & dialogs

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DSheet(onDismiss: () -> Unit, content: @Composable ColumnScope.() -> Unit) {
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = d.bg, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = 18.dp), content = content)
    }
}

@Composable
private fun Sheets(tab: Tab) {
    val ctx = LocalContext.current
    if (Ui.menu) MenuSheet(tab, ctx)
    if (Ui.mediaSheet) MediaSheet(tab, ctx)
    if (Ui.siteSheet) SiteSheet(tab)
    Ui.context?.let { ContextSheet(it, ctx) }
    Ui.downloadAsk?.let { DownloadAskSheet(it, ctx) }
    Ui.pickFrom?.let { l ->
        DSheet({ Ui.pickFrom = null }) {
            MediaPicker(l, { m -> Ui.pickFrom = null; Ui.downloadFor = m }) { msg -> Ui.toast(msg, R.drawable.ic_download, tr("عرض")) { Nav.go("downloads") } }
        }
    }
    Ui.downloadFor?.let { m ->
        DSheet({ Ui.downloadFor = null }) {
            DownloadOptions(m, { Ui.downloadFor = null }) { msg -> Ui.toast(msg, R.drawable.ic_download, tr("عرض")) { Nav.go("downloads") } }
        }
    }
    Ui.external?.let { uri ->
        AlertDialog(
            onDismissRequest = { Ui.external = null }, containerColor = d.s1,
            title = { Text(tr("فتح في تطبيق آخر؟"), style = ts(17, FontWeight.Bold, d.tx)) },
            text = { Text(tr("هذه الصفحة تريد فتح تطبيق خارج dudu."), style = ts(14, c = d.mu)) },
            confirmButton = {
                TextButton({
                    Ui.external = null
                    try {
                        val i = Intent.parseUri(uri, Intent.URI_INTENT_SCHEME).addCategory(Intent.CATEGORY_BROWSABLE).setComponent(null)
                        i.selector = null
                        ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (e: Exception) {
                        val fb = try { Intent.parseUri(uri, Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url") } catch (e2: Exception) { null }
                        if (fb != null) Tabs.load(tab, fb) else Ui.toast(tr("لا يوجد تطبيق لفتح هذا الرابط"), R.drawable.ic_triangle_alert)
                    }
                }) { Text(tr("فتح"), style = ts(14, FontWeight.Bold, d.acc)) }
            },
            dismissButton = { TextButton({ Ui.external = null }) { Text(tr("إلغاء"), style = ts(14, c = d.mu)) } },
        )
    }
    Ui.prompt?.let { PromptDialog(it, ctx) }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MenuSheet(tab: Tab, ctx: Context) {
    DSheet({ Ui.menu = false }) {
        // stats line
        Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Logo(34.dp)
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Wordmark(20)
                Text(tr("الحماية: {0} · حُظر {1}", levelNames[S.adLevel], S.statAds + S.statPopups + S.statRedirects), style = ts(12, c = d.mu))
            }
            RoundBtn(R.drawable.ic_settings, { Ui.menu = false; Nav.go("settings") })
        }
        val inBar = S.tools.toSet()
        val rest = Tools.ALL.filter { it.id !in inBar }
        FlowRow(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp), maxItemsInEachRow = 4) {
            (rest + Tools.ALL.filter { it.id in inBar }).forEach { tool ->
                val active = (tool.id == "bookmark" && Library.isBookmarked(tab.url)) || (tool.id == "desktop" && tab.desktop)
                Column(
                    Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).clickable { Ui.menu = false; runTool(ctx, tool.id) }.padding(vertical = 10.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(Modifier.size(50.dp).clip(RoundedCornerShape(16.dp)).background(if (active) d.accSoft else d.s1).border(1.dp, if (active) d.acc else d.bd, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                        Ico(tool.icon, 22.dp, if (active) d.acc else d.tx)
                    }
                    Text(tool.label, style = ts(11, FontWeight.Medium, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp, start = 2.dp, end = 2.dp))
                }
            }
        }
        Row(Modifier.padding(horizontal = 18.dp)) {
            GhostButton(tr("تخصيص الأدوات"), Modifier.fillMaxWidth(), R.drawable.ic_pencil) { Ui.menu = false; Nav.go("settings/tools") }
        }
    }
}

@Composable
private fun MediaSheet(tab: Tab, ctx: Context) {
    DSheet({ Ui.mediaSheet = false }) {
        Text(tr("الفيديوهات المكتشفة"), style = ts(19, FontWeight.Bold, d.tx), modifier = Modifier.padding(horizontal = 20.dp))
        Text(Url.display(tab.url), style = ts(12, c = d.mu), modifier = Modifier.padding(horizontal = 20.dp, vertical = 2.dp))
        val list = tab.media.toList().sortedByDescending { if (it.kind == "hls" && it.variants.isNotEmpty()) Long.MAX_VALUE else it.size }
        if (list.isEmpty()) {
            Column(Modifier.fillMaxWidth().padding(40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Ico(R.drawable.ic_film, 34.dp, d.mu)
                Text(tr("شغّل الفيديو في الصفحة وسيظهر هنا"), style = ts(14, c = d.mu), modifier = Modifier.padding(top = 10.dp))
            }
        }
        Spacer(Modifier.height(8.dp))
        list.forEach { m ->
            Column(Modifier.padding(horizontal = 16.dp, vertical = 5.dp).fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(d.s1).border(1.dp, d.bd, RoundedCornerShape(20.dp)).padding(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Thumb(m.url, if (m.kind == "audio") R.drawable.ic_music else R.drawable.ic_play, Modifier.size(width = 74.dp, height = 52.dp), m.badge)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(m.displayName, style = ts(14, FontWeight.SemiBold, d.tx), maxLines = 2, overflow = TextOverflow.Ellipsis)
                        val info = listOfNotNull(
                            m.variants.maxByOrNull { it.height }?.label?.let { tr("حتى {0}", it) },
                            m.size.takeIf { it > 0 }?.let { formatBytes(it) },
                            m.variants.size.takeIf { it > 1 }?.let { tr("{0} جودات", it) },
                        ).joinToString(" · ")
                        if (info.isNotEmpty()) Text(info, style = ts(12, c = d.mu), modifier = Modifier.padding(top = 2.dp))
                    }
                }
                Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (m.playable) PrimaryButton(tr("تشغيل"), Modifier.weight(1f).height(44.dp), R.drawable.ic_play) {
                        Ui.mediaSheet = false; MainActivity.play(ctx, m, tab)
                    }
                    PrimaryButton(tr("تحميل"), Modifier.weight(1f).height(44.dp), R.drawable.ic_download, mint = true) {
                        Ui.mediaSheet = false; Ui.downloadFor = m
                    }
                }
            }
        }
    }
}

@Composable
private fun SiteSheet(tab: Tab) {
    val host = Url.host(tab.url) ?: ""
    val exempt = S.isExempt(tab.url)
    DSheet({ Ui.siteSheet = false }) {
        Row(Modifier.padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
            IconBox(if (exempt || S.adLevel == 0) R.drawable.ic_shield_off else R.drawable.ic_shield_check, if (exempt) d.mu else d.mint, if (exempt) d.s1 else d.mintSoft, 46.dp)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(host.ifEmpty { "dudu" }, style = ts(17, FontWeight.Bold, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(if (exempt) tr("الحماية متوقفة لهذا الموقع") else tr("الحماية: {0}", levelNames[S.adLevel]), style = ts(12, c = d.mu))
            }
        }
        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            StatBox(tr("في هذه الصفحة"), tab.blocked.toString(), Modifier.weight(1f))
            StatBox(tr("منبثقة"), S.statPopups.toString(), Modifier.weight(1f))
            StatBox(tr("توجيه"), S.statRedirects.toString(), Modifier.weight(1f))
        }
        if (host.isNotEmpty()) Group(Modifier.padding(horizontal = 16.dp)) {
            SettingRow(R.drawable.ic_shield_off, tr("إيقاف الحماية لهذا الموقع"), tr("مفيد إذا كان الموقع لا يعمل بشكل صحيح")) {
                DSwitch(exempt) { S.toggleException(Url.site(tab.url).ifEmpty { host }); Shield.pushConfig(); tab.session.reload() }
            }
        }
        SectionTitle(tr("مستوى الحماية العام"))
        LevelPicker(S.adLevel) { S.adLevel = it; Shield.applyEngineBlocking(); Shield.pushConfig(); tab.session.reload() }
    }
}

@Composable
fun StatBox(label: String, value: String, modifier: Modifier = Modifier) {
    Column(modifier.clip(RoundedCornerShape(18.dp)).background(d.s1).border(1.dp, d.bd, RoundedCornerShape(18.dp)).padding(vertical = 13.dp, horizontal = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(value, style = ts(20, FontWeight.Bold, d.tx))
        Text(label, style = ts(11, c = d.mu), maxLines = 1)
    }
}

@Composable
private fun ContextSheet(r: ContextReq, ctx: Context) {
    val el = r.el
    val link = el.linkUri
    val src = el.srcUri
    fun close() { Ui.context = null }
    DSheet(::close) {
        Text((el.title ?: el.altText ?: link ?: src ?: "").trim().take(120).ifEmpty { tr("رابط") }, style = ts(15, FontWeight.SemiBold, d.tx), maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(horizontal = 20.dp))
        Text(Url.display(link ?: src ?: ""), style = ts(12, c = d.mu), maxLines = 1, modifier = Modifier.padding(horizontal = 20.dp, vertical = 2.dp))
        Spacer(Modifier.height(8.dp))
        Group(Modifier.padding(horizontal = 16.dp)) {
            if (link != null) {
                SettingRow(R.drawable.ic_plus, tr("فتح في تبويب جديد"), onClick = { close(); Tabs.create(link, r.tab.private, select = false); Ui.toast(tr("فُتح في تبويب جديد"), R.drawable.ic_layers, tr("عرض")) { Tabs.list.lastOrNull()?.let { Tabs.select(it) } } })
                SettingRow(R.drawable.ic_eye_off, tr("فتح في تبويب خفي"), onClick = { close(); Tabs.create(link, private = true) })
                SettingRow(R.drawable.ic_copy, tr("نسخ الرابط"), onClick = { close(); copy(ctx, link) })
                SettingRow(R.drawable.ic_share_2, tr("مشاركة الرابط"), onClick = { close(); share(ctx, link) })
                SettingRow(R.drawable.ic_download, tr("تحميل الرابط"), onClick = { close(); Downloads.enqueueUrl(link, headers = mapOf("Referer" to r.tab.url), page = r.tab.url); Ui.toast(tr("بدأ التحميل"), R.drawable.ic_download, tr("عرض")) { Nav.go("downloads") } })
            }
            if (src != null) when (el.type) {
                ContextElement.TYPE_IMAGE -> {
                    SettingRow(R.drawable.ic_image, tr("فتح الصورة"), onClick = { close(); Tabs.create(src, r.tab.private) })
                    SettingRow(R.drawable.ic_download, tr("تحميل الصورة"), onClick = { close(); Downloads.enqueueUrl(src, headers = mapOf("Referer" to r.tab.url), page = r.tab.url); Ui.toast(tr("بدأ التحميل"), R.drawable.ic_download) })
                    SettingRow(R.drawable.ic_copy, tr("نسخ رابط الصورة"), onClick = { close(); copy(ctx, src) })
                }
                ContextElement.TYPE_VIDEO, ContextElement.TYPE_AUDIO -> {
                    val m = r.tab.media.firstOrNull { it.url == src } ?: MediaItem(src, if (el.type == ContextElement.TYPE_AUDIO) "audio" else MediaItem.kindFor(src), headers = mapOf("Referer" to r.tab.url), pageUrl = r.tab.url, title = r.tab.title)
                    SettingRow(R.drawable.ic_play, tr("تشغيل في مشغل dudu"), onClick = { close(); MainActivity.play(ctx, m, r.tab) })
                    SettingRow(R.drawable.ic_download, tr("تحميل (اختيار الجودة)"), onClick = { close(); Ui.downloadFor = m })
                    SettingRow(R.drawable.ic_copy, tr("نسخ الرابط"), onClick = { close(); copy(ctx, src) })
                }
                else -> {}
            }
        }
    }
}

@Composable
private fun DownloadAskSheet(m: MediaItem, ctx: Context) {
    var name by remember(m.url) { mutableStateOf(m.fileName.ifBlank { Url.fileName(m.url) }) }
    DSheet({ Ui.downloadAsk = null }) {
        Row(Modifier.padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
            IconBox(if (m.kind == "hls" || m.mime.startsWith("video")) R.drawable.ic_film else R.drawable.ic_file, d.mint, d.mintSoft, 48.dp)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(tr("تحميل ملف"), style = ts(18, FontWeight.Bold, d.tx))
                Text(listOfNotNull(m.size.takeIf { it > 0 }?.let { formatBytes(it) }, Url.display(m.url)).joinToString(" · "), style = ts(12, c = d.mu), maxLines = 1)
            }
        }
        OutlinedTextField(
            name, { name = it }, singleLine = true, textStyle = ts(14, c = d.tx),
            label = { Text(tr("اسم الملف"), style = ts(12)) },
            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = d.acc, unfocusedBorderColor = d.bd, focusedLabelColor = d.acc, unfocusedLabelColor = d.mu, cursorColor = d.acc),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth().padding(16.dp),
        )
        Text(tr("السرعة: {0} اتصالات متوازية", S.connections), style = ts(12, c = d.mu), modifier = Modifier.padding(horizontal = 20.dp))
        Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            PrimaryButton(tr("تحميل"), Modifier.weight(1f), R.drawable.ic_download, mint = true) {
                Downloads.enqueue(m.copy(fileName = name.ifBlank { m.fileName }))
                Ui.downloadAsk = null
                Ui.toast(tr("بدأ التحميل"), R.drawable.ic_download, tr("عرض")) { Nav.go("downloads") }
            }
            if (m.playable) GhostButton(tr("تشغيل"), Modifier.weight(0.7f), R.drawable.ic_play) { Ui.downloadAsk = null; MainActivity.play(ctx, m, Tabs.current) }
            else GhostButton(tr("إلغاء"), Modifier.weight(0.6f)) { Ui.downloadAsk = null }
        }
    }
}

@Composable
private fun PromptDialog(req: PromptReq, ctx: Context) {
    var text by remember(req) { mutableStateOf(req.default) }
    var pass by remember(req) { mutableStateOf("") }
    val p = req.prompt
    val fieldColors = OutlinedTextFieldDefaults.colors(focusedBorderColor = d.acc, unfocusedBorderColor = d.bd, cursorColor = d.acc, focusedLabelColor = d.acc, unfocusedLabelColor = d.mu)

    if (req.kind == "choice") {
        val cp = p as ChoicePrompt
        val multi = cp.type == ChoicePrompt.Type.MULTIPLE
        val flat = remember(req) {
            val out = mutableListOf<ChoicePrompt.Choice>()
            fun walk(a: Array<ChoicePrompt.Choice>?) { a?.forEach { c -> if (c.items != null) { out.add(c); walk(c.items) } else out.add(c) } }
            walk(cp.choices); out
        }
        val selected = remember(req) { androidx.compose.runtime.mutableStateListOf<String>().apply { addAll(flat.filter { it.selected }.map { it.id }) } }
        DSheet({ Prompts.dismiss(req) }) {
            if (req.title.isNotBlank()) Text(req.title, style = ts(17, FontWeight.Bold, d.tx), modifier = Modifier.padding(horizontal = 20.dp, vertical = 6.dp))
            flat.forEach { c ->
                if (c.separator) androidx.compose.material3.HorizontalDivider(color = d.bd, modifier = Modifier.padding(vertical = 4.dp))
                else if (c.items != null) Text(c.label, style = ts(12, FontWeight.Bold, d.mu), modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp))
                else Row(
                    Modifier.fillMaxWidth().clickable(enabled = !c.disabled) {
                        if (multi) { if (c.id in selected) selected.remove(c.id) else selected.add(c.id) }
                        else Prompts.answer(req, cp.confirm(c))
                    }.padding(horizontal = 20.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(c.label, style = ts(15, c = if (c.disabled) d.mu else d.tx), modifier = Modifier.weight(1f))
                    Radio(if (multi) c.id in selected else c.selected)
                }
            }
            if (multi) PrimaryButton(tr("تم"), Modifier.fillMaxWidth().padding(16.dp)) {
                Prompts.answer(req, cp.confirm(flat.filter { it.id in selected }.toTypedArray()))
            }
        }
        return
    }

    AlertDialog(
        onDismissRequest = { Prompts.dismiss(req) }, containerColor = d.s1,
        title = {
            Text(
                when (req.kind) { "auth" -> tr("تسجيل الدخول"); "share" -> tr("مشاركة"); else -> req.title.ifBlank { Url.display(Tabs.current?.url ?: "") } },
                style = ts(17, FontWeight.Bold, d.tx),
            )
        },
        text = {
            Column {
                if (req.message.isNotBlank() && req.kind != "date" && req.kind != "color") Text(req.message, style = ts(14, c = d.mu), modifier = Modifier.padding(bottom = 8.dp))
                when (req.kind) {
                    "text", "date", "color" -> OutlinedTextField(text, { text = it }, singleLine = true, textStyle = ts(14, c = d.tx), colors = fieldColors,
                        placeholder = { if (req.kind != "text") Text(req.message, style = ts(13, c = d.mu)) }, modifier = Modifier.fillMaxWidth())
                    "auth" -> {
                        val ap = p as AuthPrompt
                        if ((ap.authOptions.flags and AuthPrompt.AuthOptions.Flags.ONLY_PASSWORD) == 0) {
                            OutlinedTextField(text, { text = it }, singleLine = true, label = { Text(tr("اسم المستخدم")) }, textStyle = ts(14, c = d.tx), colors = fieldColors, modifier = Modifier.fillMaxWidth())
                            Spacer(Modifier.height(8.dp))
                        }
                        OutlinedTextField(pass, { pass = it }, singleLine = true, label = { Text(tr("كلمة المرور")) }, textStyle = ts(14, c = d.tx), colors = fieldColors,
                            visualTransformation = PasswordVisualTransformation(), modifier = Modifier.fillMaxWidth())
                    }
                }
            }
        },
        confirmButton = {
            TextButton({
                val resp = when (req.kind) {
                    "confirm" -> (p as ButtonPrompt).confirm(ButtonPrompt.Type.POSITIVE)
                    "text" -> (p as TextPrompt).confirm(text)
                    "date" -> (p as DateTimePrompt).confirm(text)
                    "color" -> (p as ColorPrompt).confirm(text)
                    "auth" -> {
                        val ap = p as AuthPrompt
                        if ((ap.authOptions.flags and AuthPrompt.AuthOptions.Flags.ONLY_PASSWORD) != 0) ap.confirm(pass) else ap.confirm(text, pass)
                    }
                    "share" -> {
                        share(ctx, req.default.ifBlank { req.message }, req.title)
                        (p as SharePrompt).confirm(SharePrompt.Result.SUCCESS)
                    }
                    else -> p.dismiss()
                }
                Prompts.answer(req, resp)
            }) { Text(if (req.kind == "share") tr("مشاركة") else tr("موافق"), style = ts(14, FontWeight.Bold, d.acc)) }
        },
        dismissButton = {
            if (req.kind != "alert") TextButton({
                if (req.kind == "confirm") Prompts.answer(req, (p as ButtonPrompt).confirm(ButtonPrompt.Type.NEGATIVE)) else Prompts.dismiss(req)
            }) { Text(tr("إلغاء"), style = ts(14, c = d.mu)) }
        },
    )
}
