package com.dudu.browser

import android.app.PictureInPictureParams
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.util.Rational
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.annotation.OptIn
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.graphics.graphicsLayer
import org.json.JSONArray
import androidx.media3.common.MediaItem as XItem

/** dudu's full-screen player. It shows [Hub]'s player, the same one used inside the page. */
@OptIn(UnstableApi::class)
class PlayerActivity : ComponentActivity() {
    private val player: ExoPlayer get() = Hub.player(this)
    private val items get() = Hub.items
    private val index get() = Hub.index
    private val local get() = Hub.local
    private val reel get() = Hub.reel
    private val playing get() = Hub.playing
    private val buffering get() = Hub.buffering
    private val ended get() = Hub.ended
    private val error get() = Hub.error
    private val tracksVersion get() = Hub.tracksVersion
    private val hasNext get() = Hub.hasNext
    private var inPip by mutableStateOf(false)
    private var landscape by mutableStateOf(false)
    /** Leaving back to the player inside the page: keep playing. */
    private var toInline = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        }
        immersive()
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_FULL_USER
        player
        Hub.full = true
        load(intent)
        setContent {
            DuduTheme {
                val w = Hub.videoW; val h = Hub.videoH; val p = Hub.playing
                LaunchedEffect(w, h, p) { updatePip() }
                PlayerScreen()
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        toInline = false
        Hub.full = true
        load(intent)
    }

    private fun load(intent: Intent) {
        if (intent.getBooleanExtra("attach", false)) {
            if (!Hub.active) finish()
            return
        }
        if (intent.action == Intent.ACTION_VIEW && intent.data != null) {
            val uri = intent.data!!
            val m = MediaItem(uri.toString(), MediaItem.kindFor(uri.toString(), intent.type ?: ""), intent.type ?: "", title = displayName(uri))
            Hub.open(this, listOf(m), 0, 0, -1, null, isLocal = true, isReel = false)
            return
        }
        val arr = try { JSONArray(intent.getStringExtra("playlist") ?: "[]") } catch (e: Exception) { JSONArray() }
        val list = (0 until arr.length()).map { MediaItem.fromJson(arr.getJSONObject(it)) }
        if (list.isEmpty()) { finish(); return }
        Hub.open(
            this, list, intent.getIntExtra("index", 0), intent.getLongExtra("start", 0), intent.getLongExtra("tab", -1),
            intent.getStringExtra("next"), intent.getBooleanExtra("local", false), intent.getBooleanExtra("reel", false),
        )
    }

    private fun displayName(uri: Uri): String = try {
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
    } catch (e: Exception) { null } ?: uri.lastPathSegment ?: "فيديو"

    private fun play(i: Int, startMs: Long) = Hub.play(i, startMs)
    private fun next() { if (!Hub.next()) finish() }
    private fun prev() = Hub.prev()

    /** Back: return to the video inside the page when it came from there. */
    private fun leave() {
        if (Hub.token != null && !Hub.reel && Hub.active) { toInline = true; Hub.full = false }
        finish()
    }

    private fun immersive() {
        val c = WindowInsetsControllerCompat(window, window.decorView)
        c.hide(WindowInsetsCompat.Type.systemBars())
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    private fun toggleLandscape() {
        landscape = !landscape
        requestedOrientation = if (landscape) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
    }

    private fun pipParams(): PictureInPictureParams? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null
        val r = Rational(Hub.videoW, Hub.videoH).let { if (it.toFloat() > 2.39f) Rational(239, 100) else if (it.toFloat() < 0.42f) Rational(42, 100) else it }
        val b = PictureInPictureParams.Builder().setAspectRatio(r)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) b.setAutoEnterEnabled(playing).setSeamlessResizeEnabled(true)
        return b.build()
    }

    private fun updatePip() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) try { pipParams()?.let { setPictureInPictureParams(it) } } catch (e: Exception) { }
    }

    fun enterPip() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) try { pipParams()?.let { enterPictureInPictureMode(it) } } catch (e: Exception) { }
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        if (playing && Build.VERSION.SDK_INT in Build.VERSION_CODES.O until Build.VERSION_CODES.S) enterPip()
    }

    override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        inPip = isInPictureInPictureMode
        visible = !isInPictureInPictureMode
    }

    override fun onStart() {
        super.onStart()
        instance = this
        visible = !isInPictureInPictureMode
    }

    override fun onStop() {
        super.onStop()
        visible = false
        Hub.savePosition()
        if (!inPip && !toInline) Hub.pause()
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        if (toInline) Hub.full = false else Hub.stop()
        super.onDestroy()
    }

    // ------------------------------------------------------------------ UI

    @kotlin.OptIn(ExperimentalMaterial3Api::class)
    @Composable
    private fun PlayerScreen() {
        var controls by remember { mutableStateOf(true) }
        var locked by remember { mutableStateOf(false) }
        var pos by remember { mutableLongStateOf(0L) }
        var dur by remember { mutableLongStateOf(0L) }
        var buffered by remember { mutableLongStateOf(0L) }
        var seeking by remember { mutableStateOf<Float?>(null) }
        var resize by remember { mutableIntStateOf(AspectRatioFrameLayout.RESIZE_MODE_FIT) }
        var hint by remember { mutableStateOf<String?>(null) }
        var hintTick by remember { mutableIntStateOf(0) }
        fun showHint(t: String) { hint = t; hintTick++ }
        var sheet by remember { mutableStateOf<String?>(null) }
        var lastTouch by remember { mutableLongStateOf(System.currentTimeMillis()) }
        var countdown by remember { mutableIntStateOf(-1) }
        val audio = remember { getSystemService(Context.AUDIO_SERVICE) as AudioManager }

        LaunchedEffect(Unit) {
            while (true) {
                pos = player.currentPosition
                dur = player.duration.coerceAtLeast(0)
                buffered = player.bufferedPosition
                delay(250)
            }
        }
        LaunchedEffect(controls, lastTouch, playing, sheet) {
            if (controls && playing && sheet == null) {
                delay(3500)
                controls = false
            }
        }
        LaunchedEffect(hintTick) { if (hintTick > 0) { delay(if (hint == Hub.notice) 1800 else 900); hint = null } }
        LaunchedEffect(Hub.noticeTick) { if (Hub.noticeTick > 0) Hub.notice?.let { showHint(it) } }
        LaunchedEffect(ended) {
            if (ended && S.autoplayNext && hasNext) {
                countdown = 5
                while (countdown > 0) { delay(1000); if (countdown > 0) countdown-- }
                if (countdown == 0) { countdown = -1; next() }
            } else countdown = -1
        }
        BackHandler { if (landscape) toggleLandscape() else leave() }

        val item = items.getOrNull(index)
        // reels: the video follows the finger and the next one slides in, like the sites' own feeds
        val slide = remember { androidx.compose.animation.core.Animatable(0f) }
        val slideScope = androidx.compose.runtime.rememberCoroutineScope()
        var boxH by remember { mutableIntStateOf(1) }
        fun flip(dir: Int) { // dir 1: next (goes up), -1: previous (goes down)
            slideScope.launch {
                val h = boxH.toFloat()
                slide.animateTo(-dir * h, androidx.compose.animation.core.tween(170, easing = androidx.compose.animation.core.FastOutLinearInEasing))
                if (dir > 0) next() else prev()
                slide.snapTo(dir * h)
                slide.animateTo(0f, androidx.compose.animation.core.tween(260, easing = androidx.compose.animation.core.LinearOutSlowInEasing))
            }
        }
        Box(Modifier.fillMaxSize().background(Color.Black).onSizeChanged { boxH = it.height.coerceAtLeast(1) }) {
            // the neighbouring "card" seen while dragging
            if (reel && slide.value != 0f) {
                val h = boxH.toFloat()
                Box(
                    Modifier.fillMaxSize().graphicsLayer { translationY = if (slide.value < 0) slide.value + h else slide.value - h }.background(Color(0xFF0B0C12)),
                    contentAlignment = Alignment.Center,
                ) { CircularProgressIndicator(Modifier.size(34.dp), color = Color(0x88FFFFFF), strokeWidth = 2.5.dp) }
            }
            AndroidView(
                factory = { ctx ->
                    // a TextureView surface, so the picture can move with the finger
                    (android.view.LayoutInflater.from(ctx).inflate(R.layout.inline_player, null) as PlayerView).apply {
                        this.player = this@PlayerActivity.player
                    }
                },
                update = { it.resizeMode = resize; it.setKeepContentOnPlayerReset(!reel) },
                modifier = Modifier.fillMaxSize().graphicsLayer { translationY = slide.value },
            )

            if (!inPip) {
                // gestures: tap, double tap to seek, drag for brightness / volume / seek
                Box(
                    Modifier.fillMaxSize()
                        .pointerInput(locked) {
                            detectTapGestures(
                                onTap = { controls = !controls; lastTouch = System.currentTimeMillis() },
                                onDoubleTap = { o ->
                                    if (locked) return@detectTapGestures
                                    val forward = o.x > size.width / 2
                                    player.seekTo((player.currentPosition + if (forward) 10_000 else -10_000).coerceAtLeast(0))
                                    showHint(if (forward) "+10 ث" else "-10 ث")
                                },
                            )
                        }
                        .pointerInput(locked) {
                            if (locked) return@pointerInput
                            var mode = 0
                            var startX = 0f
                            var startPos = 0L
                            var acc = 0f
                            var total = 0f
                            detectDragGestures(
                                onDragStart = { o -> mode = 0; startX = o.x; startPos = player.currentPosition; acc = 0f; total = 0f },
                                onDragEnd = {
                                    if (mode == 3) seeking?.let { s -> player.seekTo(s.toLong()) }
                                    if (mode == 4) {
                                        val far = boxH * 0.18f
                                        if (total < -far) flip(1)
                                        else if (total > far && (index > 0 || reel)) flip(-1)
                                        else slideScope.launch { slide.animateTo(0f, androidx.compose.animation.core.spring(dampingRatio = 0.8f)) }
                                    }
                                    seeking = null
                                },
                                onDrag = { change, drag ->
                                    change.consume()
                                    if (mode == 0) mode = if (kotlin.math.abs(drag.x) > kotlin.math.abs(drag.y)) 3 else if (reel) 4 else if (startX < size.width / 2) 1 else 2
                                    when (mode) {
                                        4 -> { total += drag.y; slideScope.launch { slide.snapTo(total) } }
                                        1 -> { // brightness (left)
                                            val lp = window.attributes
                                            val cur = if (lp.screenBrightness < 0) 0.5f else lp.screenBrightness
                                            val v = (cur - drag.y / size.height).coerceIn(0.02f, 1f)
                                            window.attributes = lp.apply { screenBrightness = v }
                                            showHint("السطوع ${(v * 100).toInt()}%")
                                        }
                                        2 -> { // volume (right)
                                            acc -= drag.y
                                            val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
                                            val step = size.height / (max * 1.6f)
                                            if (kotlin.math.abs(acc) > step) {
                                                val dir = if (acc > 0) AudioManager.ADJUST_RAISE else AudioManager.ADJUST_LOWER
                                                audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, dir, 0)
                                                acc = 0f
                                            }
                                            showHint("الصوت ${audio.getStreamVolume(AudioManager.STREAM_MUSIC) * 100 / max}%")
                                        }
                                        3 -> {
                                            val d0 = player.duration
                                            if (d0 > 0) {
                                                val target = (startPos + (change.position.x - startX) / size.width * minOf(d0, 600_000L)).coerceIn(0f, d0.toFloat())
                                                seeking = target
                                                showHint(formatTime(target.toLong()))
                                            }
                                        }
                                    }
                                },
                            )
                        }
                )
            }

            if (buffering && error == null) CircularProgressIndicator(Modifier.align(Alignment.Center).size(46.dp), color = d.acc, strokeWidth = 3.dp)

            hint?.let {
                Text(it, style = ts(16, FontWeight.Bold, Color.White), modifier = Modifier.align(Alignment.Center).clip(RoundedCornerShape(16.dp)).background(Color(0x99000000)).padding(horizontal = 18.dp, vertical = 10.dp))
            }

            // the site's own buttons for this video (like, repost, save) + share, down the right side
            LaunchedEffect(item?.url) { Hub.acts = null; if (!local && item != null) { delay(400); Hub.act("state") } }
            if (!inPip && !locked && !local && item != null && (controls || reel)) {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                    Column(
                        Modifier.align(Alignment.CenterEnd).padding(end = 10.dp, top = 60.dp),
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        val a = Hub.acts.orEmpty()
                        if ("like" in a) SideBtn(if (a["like"] == true) R.drawable.ic_heart_fill else R.drawable.ic_heart, "إعجاب", if (a["like"] == true) Color(0xFFFF4D6D) else Color.White) { Hub.act("like") }
                        if ("repost" in a) SideBtn(R.drawable.ic_repeat_2, "إعادة نشر", if (a["repost"] == true) d.mint else Color.White) { Hub.act("repost") }
                        if ("save" in a) SideBtn(if (a["save"] == true) R.drawable.ic_bookmark_fill else R.drawable.ic_bookmark, "حفظ", if (a["save"] == true) Color(0xFFFFC145) else Color.White) { Hub.act("save") }
                        SideBtn(R.drawable.ic_share_2, "مشاركة", Color.White) {
                            val link = Hub.actsLink.ifBlank { item.pageUrl.ifBlank { item.url } }
                            startActivity(android.content.Intent.createChooser(
                                android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT, link), "مشاركة",
                            ))
                        }
                    }
                }
            }

            if (!inPip) AnimatedVisibility(controls, enter = fadeIn(), exit = fadeOut()) {
                if (locked) {
                    Box(Modifier.fillMaxSize()) {
                        Box(Modifier.align(Alignment.CenterStart).padding(24.dp)) {
                            PBtn(R.drawable.ic_lock, 48) { locked = false }
                        }
                    }
                } else Box(Modifier.fillMaxSize()) {
                    Box(Modifier.fillMaxWidth().height(140.dp).background(Brush.verticalGradient(listOf(Color(0xCC000000), Color.Transparent))))
                    Box(Modifier.fillMaxWidth().height(170.dp).align(Alignment.BottomCenter).background(Brush.verticalGradient(listOf(Color.Transparent, Color(0xDD000000)))))

                    // top bar
                    Row(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        PBtn(R.drawable.ic_x, 42) { finish() } // closes everything
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(item?.displayName ?: "", style = ts(14, FontWeight.SemiBold, Color.White), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            if (items.size > 1 && !reel) Text("${index + 1} / ${items.size}", style = ts(11, c = Color(0xFFCCCCDD)))
                        }
                        // auto play next toggle
                        Row(
                            Modifier.clip(RoundedCornerShape(18.dp)).background(if (S.autoplayNext) d.accSoft else Color(0x66000000))
                                .border(1.dp, if (S.autoplayNext) d.acc else Color(0x55FFFFFF), RoundedCornerShape(18.dp))
                                .clickable { S.autoplayNext = !S.autoplayNext; lastTouch = System.currentTimeMillis() }
                                .padding(horizontal = 11.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Ico(R.drawable.ic_list_end, 16.dp, Color.White)
                            Spacer(Modifier.width(5.dp))
                            Text(if (S.autoplayNext) "التالي تلقائي" else "التالي يدوي", style = ts(11, FontWeight.Medium, Color.White))
                        }
                        if (!local) {
                            Spacer(Modifier.width(8.dp))
                            Row(
                                Modifier.clip(RoundedCornerShape(19.dp)).background(d.mint).clickable {
                                    sheet = "download"
                                }.padding(horizontal = 14.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Ico(R.drawable.ic_download, 16.dp, Color(0xFF04281F))
                                Spacer(Modifier.width(5.dp))
                                Text("تحميل", style = ts(13, FontWeight.Bold, Color(0xFF04281F)))
                            }
                        }
                    }

                    // center controls (always left-to-right like every player)
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                        Row(Modifier.align(Alignment.Center), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                            PBtn(R.drawable.ic_skip_back, 44, enabled = index > 0 || pos > 5000) { prev() }
                            PBtn(R.drawable.ic_rewind, 48) { player.seekBack(); showHint("-10 ث") }
                            Box(
                                Modifier.size(72.dp).clip(CircleShape).background(Color(0x33FFFFFF)).border(1.5.dp, Color(0x66FFFFFF), CircleShape)
                                    .clickable { if (ended) { player.seekTo(0); player.play() } else if (player.isPlaying) player.pause() else player.play(); lastTouch = System.currentTimeMillis() },
                                contentAlignment = Alignment.Center,
                            ) { Ico(if (playing) R.drawable.ic_pause_fill else R.drawable.ic_play_fill, 32.dp, Color.White) }
                            PBtn(R.drawable.ic_fast_forward, 48) { player.seekForward(); showHint("+10 ث") }
                            PBtn(R.drawable.ic_skip_forward, 44, enabled = hasNext) { next() }
                        }
                    }

                    // bottom: seek bar + tools
                    Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().padding(horizontal = 16.dp, vertical = 8.dp)) {
                        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                            Column {
                                val shown = seeking ?: pos.toFloat()
                                Slider(
                                    value = if (dur > 0) shown.coerceIn(0f, dur.toFloat()) else 0f,
                                    onValueChange = { seeking = it; lastTouch = System.currentTimeMillis() },
                                    onValueChangeFinished = { seeking?.let { player.seekTo(it.toLong()) }; seeking = null },
                                    valueRange = 0f..(if (dur > 0) dur.toFloat() else 1f),
                                    colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = d.mint, inactiveTrackColor = Color(0x55FFFFFF)),
                                    modifier = Modifier.height(30.dp),
                                )
                                Row(Modifier.fillMaxWidth()) {
                                    Text(formatTime(shown.toLong()), style = ts(12, c = Color(0xFFE6E8F4)))
                                    Spacer(Modifier.weight(1f))
                                    Text(if (dur > 0) formatTime(dur) else "مباشر", style = ts(12, c = Color(0xFFE6E8F4)))
                                }
                            }
                        }
                        Row(Modifier.fillMaxWidth().padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            PBtn(R.drawable.ic_lock, 40) { locked = true }
                            Spacer(Modifier.width(8.dp))
                            PBtn(R.drawable.ic_scaling, 40) {
                                resize = when (resize) {
                                    AspectRatioFrameLayout.RESIZE_MODE_FIT -> AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                                    AspectRatioFrameLayout.RESIZE_MODE_ZOOM -> AspectRatioFrameLayout.RESIZE_MODE_FILL
                                    else -> AspectRatioFrameLayout.RESIZE_MODE_FIT
                                }
                                showHint(when (resize) { AspectRatioFrameLayout.RESIZE_MODE_ZOOM -> "تكبير"; AspectRatioFrameLayout.RESIZE_MODE_FILL -> "ملء الشاشة"; else -> "ملاءمة" })
                            }
                            Spacer(Modifier.width(8.dp))
                            PBtn(R.drawable.ic_sliders_horizontal, 40) { sheet = "options" }
                            Spacer(Modifier.weight(1f))
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                PBtn(R.drawable.ic_picture_in_picture_2, 40) { enterPip() }
                                Spacer(Modifier.width(8.dp))
                            }
                            // landscape full screen
                            Row(
                                Modifier.clip(RoundedCornerShape(20.dp)).background(d.acc).clickable { toggleLandscape() }.padding(horizontal = 14.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Ico(if (landscape) R.drawable.ic_minimize else R.drawable.ic_maximize, 17.dp, Color.White)
                                Spacer(Modifier.width(6.dp))
                                Text(if (landscape) "عمودي" else "شاشة كاملة", style = ts(12, FontWeight.Bold, Color.White))
                            }
                        }
                    }
                }
            }

            // error
            error?.let { msg ->
                Column(Modifier.align(Alignment.Center).clip(RoundedCornerShape(22.dp)).background(Color(0xE6101218)).padding(22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Ico(R.drawable.ic_triangle_alert, 30.dp, d.red)
                    Text(msg, style = ts(15, FontWeight.SemiBold, Color.White), modifier = Modifier.padding(top = 10.dp))
                    Row(Modifier.padding(top = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        PrimaryButton("إعادة المحاولة", icon = R.drawable.ic_refresh_cw) { play(index, player.currentPosition) }
                        if (hasNext) GhostButton("التالي") { next() }
                    }
                }
            }

            // auto play next countdown
            if (countdown > 0 && !inPip) {
                val nextTitle = items.getOrNull(index + 1)?.displayName ?: "الحلقة التالية من الموقع"
                Column(
                    Modifier.align(Alignment.BottomEnd).navigationBarsPadding().padding(20.dp).widthIn(max = 320.dp)
                        .clip(RoundedCornerShape(20.dp)).background(Color(0xEE12151F)).border(1.dp, d.bd, RoundedCornerShape(20.dp)).padding(16.dp)
                ) {
                    Text("التالي خلال $countdown", style = ts(13, FontWeight.SemiBold, d.mint))
                    Text(nextTitle, style = ts(14, FontWeight.SemiBold, Color.White), maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 4.dp))
                    Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        PrimaryButton("تشغيل الآن", Modifier.weight(1f), R.drawable.ic_skip_forward) { countdown = -1; next() }
                        GhostButton("إلغاء", Modifier.weight(0.7f)) { countdown = -2 }
                    }
                }
            }
        }

        // sheets
        if (sheet != null) {
            ModalBottomSheet(onDismissRequest = { sheet = null }, containerColor = d.s1) {
                Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
                    if (sheet == "download") {
                        item?.let { m ->
                            DownloadOptions(m.copy(title = m.title.ifBlank { m.displayName }), { sheet = null }) { msg ->
                                Toast.makeText(this@PlayerActivity, msg, Toast.LENGTH_SHORT).show()
                            }
                        }
                    } else OptionsSheet { sheet = null }
                }
            }
        }
    }

    @Composable
    private fun OptionsSheet(close: () -> Unit) {
        @Suppress("UNUSED_VARIABLE") val v = tracksVersion
        val video = player.currentTracks.groups.filter { it.type == C.TRACK_TYPE_VIDEO }
        val text = player.currentTracks.groups.filter { it.type == C.TRACK_TYPE_TEXT }
        val audioT = player.currentTracks.groups.filter { it.type == C.TRACK_TYPE_AUDIO }
        val params = player.trackSelectionParameters

        SectionTitle("الجودة")
        Row(Modifier.padding(horizontal = 18.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val auto = !params.overrides.keys.any { it.type == C.TRACK_TYPE_VIDEO }
            Chip("تلقائي", auto, {
                player.trackSelectionParameters = params.buildUpon().clearOverridesOfType(C.TRACK_TYPE_VIDEO).build(); close()
            })
        }
        val options = video.flatMap { g -> (0 until g.length).filter { g.isTrackSupported(it) }.map { i -> g to i } }
            .sortedByDescending { (g, i) -> g.getTrackFormat(i).height }
        FlowChips(options.map { (g, i) ->
            val f = g.getTrackFormat(i)
            Triple(if (f.height > 0) "${f.height}p" else "${f.bitrate / 1000}k", g.isTrackSelected(i) && params.overrides.keys.any { it.type == C.TRACK_TYPE_VIDEO }) {
                player.trackSelectionParameters = params.buildUpon().setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, i)).build(); close()
            }
        })

        SectionTitle("السرعة")
        FlowChips(listOf(0.5f, 0.75f, 1f, 1.25f, 1.5f, 2f).map { sp ->
            Triple("${if (sp % 1f == 0f) sp.toInt().toString() else sp.toString()}x", player.playbackParameters.speed == sp) {
                player.setPlaybackSpeed(sp); S.playerSpeed = sp.toString(); close()
            }
        })

        if (text.isNotEmpty()) {
            SectionTitle("الترجمة")
            val off = params.disabledTrackTypes.contains(C.TRACK_TYPE_TEXT)
            FlowChips(listOf(Triple("إيقاف", off) {
                player.trackSelectionParameters = params.buildUpon().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true).build(); close()
            }) + text.flatMap { g -> (0 until g.length).map { i -> g to i } }.map { (g, i) ->
                val f = g.getTrackFormat(i)
                Triple(f.label ?: f.language ?: "ترجمة ${i + 1}", !off && g.isTrackSelected(i)) {
                    player.trackSelectionParameters = params.buildUpon().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false)
                        .setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, i)).build(); close()
                }
            })
        }
        if (audioT.size + audioT.sumOf { it.length } > 2) {
            SectionTitle("الصوت")
            FlowChips(audioT.flatMap { g -> (0 until g.length).map { i -> g to i } }.map { (g, i) ->
                val f = g.getTrackFormat(i)
                Triple(f.label ?: f.language ?: "صوت ${i + 1}", g.isTrackSelected(i)) {
                    player.trackSelectionParameters = params.buildUpon().setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, i)).build(); close()
                }
            })
        }
        SectionTitle("تشغيل")
        Group {
            SettingRow(R.drawable.ic_list_end, "تشغيل التالي تلقائيًا", "بعد انتهاء الفيديو يبدأ التالي") { DSwitch(S.autoplayNext) { S.autoplayNext = it } }
        }
    }

    @Composable
    private fun FlowChips(chips: List<Triple<String, Boolean, () -> Unit>>) {
        androidx.compose.foundation.layout.FlowRow(
            Modifier.padding(horizontal = 18.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp),
        ) { chips.forEach { (t, sel, on) -> Chip(t, sel, on) } }
    }

    @Composable
    private fun PBtn(res: Int, size: Int, enabled: Boolean = true, onClick: () -> Unit) {
        Box(
            Modifier.size(size.dp).clip(CircleShape).background(Color(0x66000000)).clickable(enabled = enabled, onClick = onClick),
            contentAlignment = Alignment.Center,
        ) { Ico(res, (size * 0.46f).dp, if (enabled) Color.White else Color(0x66FFFFFF)) }
    }

    companion object {
        /** True while the player is on screen: page play requests are not re-opened then. */
        @Volatile var visible = false
        @Volatile var instance: PlayerActivity? = null
    }
}

/** A round button with a small label under it (the sites' side buttons). */
@Composable
private fun SideBtn(icon: Int, label: String, tint: Color, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.clip(RoundedCornerShape(14.dp)).clickable(onClick = onClick).padding(4.dp)) {
        Box(Modifier.size(44.dp).clip(CircleShape).background(Color(0x4D000000)), contentAlignment = Alignment.Center) { Ico(icon, 24.dp, tint) }
        Text(label, style = ts(10, FontWeight.SemiBold, Color.White), modifier = Modifier.padding(top = 3.dp))
    }
}
