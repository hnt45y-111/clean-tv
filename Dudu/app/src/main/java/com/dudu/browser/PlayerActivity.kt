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
import org.json.JSONArray
import androidx.media3.common.MediaItem as XItem

/** dudu's own full-screen player: download button, auto-play next and landscape full screen. */
@OptIn(UnstableApi::class)
class PlayerActivity : ComponentActivity() {
    private lateinit var player: ExoPlayer
    private var items by mutableStateOf(listOf<MediaItem>())
    private var index by mutableIntStateOf(0)
    private var nextPage by mutableStateOf<String?>(null)
    private var tabId = -1L
    private var local = false
    private var inPip by mutableStateOf(false)
    private var landscape by mutableStateOf(false)
    /** Reels mode: the page is a vertical video feed, swiping flips to the next video of the page. */
    private var reel by mutableStateOf(false)

    // playback state for the UI
    private var playing by mutableStateOf(false)
    private var buffering by mutableStateOf(true)
    private var ended by mutableStateOf(false)
    private var error by mutableStateOf<String?>(null)
    private var tracksVersion by mutableIntStateOf(0)
    private var videoW = 16
    private var videoH = 9

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        }
        immersive()
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_FULL_USER
        player = ExoPlayer.Builder(this)
            .setSeekBackIncrementMs(10_000).setSeekForwardIncrementMs(10_000)
            .setHandleAudioBecomingNoisy(true)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
            .build()
        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) { playing = isPlaying }
            override fun onPlaybackStateChanged(state: Int) {
                buffering = state == Player.STATE_BUFFERING
                ended = state == Player.STATE_ENDED
            }
            override fun onPlayerError(e: PlaybackException) {
                error = when (e.errorCode) {
                    PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS -> "الخادم رفض تشغيل الفيديو"
                    PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED, PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT -> "تحقق من اتصال الإنترنت"
                    PlaybackException.ERROR_CODE_DRM_UNSPECIFIED, PlaybackException.ERROR_CODE_DRM_SCHEME_UNSUPPORTED -> "هذا الفيديو محمي"
                    else -> "تعذّر تشغيل الفيديو"
                }
            }
            override fun onTracksChanged(tracks: Tracks) { tracksVersion++ }
            override fun onVideoSizeChanged(videoSize: androidx.media3.common.VideoSize) {
                if (videoSize.width > 0 && videoSize.height > 0) {
                    videoW = videoSize.width; videoH = videoSize.height
                    updatePip()
                }
            }
        })
        player.setPlaybackSpeed(S.playerSpeed.toFloatOrNull() ?: 1f)
        load(intent)
        setContent { DuduTheme { PlayerScreen() } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        savePosition()
        load(intent)
    }

    private fun load(intent: Intent) {
        local = false
        if (intent.action == Intent.ACTION_VIEW && intent.data != null) {
            val uri = intent.data!!
            local = true
            items = listOf(MediaItem(uri.toString(), MediaItem.kindFor(uri.toString(), intent.type ?: ""), intent.type ?: "", title = displayName(uri)))
            index = 0
            nextPage = null
            play(0, 0)
            return
        }
        val arr = try { JSONArray(intent.getStringExtra("playlist") ?: "[]") } catch (e: Exception) { JSONArray() }
        items = (0 until arr.length()).map { MediaItem.fromJson(arr.getJSONObject(it)) }
        local = intent.getBooleanExtra("local", false)
        reel = intent.getBooleanExtra("reel", false)
        nextPage = intent.getStringExtra("next")
        tabId = intent.getLongExtra("tab", -1)
        val i = intent.getIntExtra("index", 0).coerceIn(0, (items.size - 1).coerceAtLeast(0))
        if (items.isEmpty()) { finish(); return }
        play(i, intent.getLongExtra("start", 0))
    }

    private fun displayName(uri: Uri): String = try {
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null }
    } catch (e: Exception) { null } ?: uri.lastPathSegment ?: "فيديو"

    private fun play(i: Int, startMs: Long) {
        val item = items.getOrNull(i) ?: return
        index = i
        error = null
        ended = false
        val http = DefaultHttpDataSource.Factory()
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(20_000).setReadTimeoutMs(30_000)
            .setUserAgent(item.headers.entries.firstOrNull { it.key.equals("user-agent", true) }?.value ?: GECKO_UA)
            .setDefaultRequestProperties(item.headers.filterKeys { !it.equals("user-agent", true) && !it.equals("range", true) })
        val factory = DefaultMediaSourceFactory(DefaultDataSource.Factory(this, http))
        val b = XItem.Builder().setUri(item.url)
        when (item.kind) {
            "hls" -> b.setMimeType(MimeTypes.APPLICATION_M3U8)
            "dash" -> b.setMimeType(MimeTypes.APPLICATION_MPD)
        }
        player.setMediaSource(factory.createMediaSource(b.build()))
        player.prepare()
        val pos = if (startMs > 0) startMs else S.position(item.url)
        if (pos > 0) player.seekTo(pos)
        player.playWhenReady = true
    }

    private val hasNext get() = reel || index < items.lastIndex || (!nextPage.isNullOrEmpty() && !local)

    private fun reelStep(dir: Int) {
        val t = Tabs.list.firstOrNull { it.id == tabId } ?: Tabs.current ?: return
        savePosition(done = true)
        Shield.requestReel(t, dir)
    }

    /** The page started another video while the player is open (reels): show it here. */
    fun swap(item: MediaItem, next: String?) {
        runOnUiThread {
            savePosition()
            if (!next.isNullOrEmpty()) nextPage = next
            val i = items.indexOfFirst { it.url == item.url }
            if (i >= 0) { items = items.toMutableList().also { l -> l[i] = item }; play(i, 0) }
            else { items = items + item; play(items.lastIndex, 0) }
        }
    }

    private fun next() {
        if (reel) { reelStep(1); return }
        savePosition(done = true)
        if (index < items.lastIndex) play(index + 1, 0)
        else if (!nextPage.isNullOrEmpty()) {
            Ui.nextPage = tabId to nextPage!!
            finish()
        }
    }

    private fun prev() {
        if (reel) { reelStep(-1); return }
        if (player.currentPosition > 5000 || index == 0) player.seekTo(0) else play(index - 1, 0)
    }

    private fun savePosition(done: Boolean = false) {
        val item = items.getOrNull(index) ?: return
        val dur = player.duration
        val pos = player.currentPosition
        if (done || dur <= 0 || dur < 60_000 || pos > dur - 15_000) S.savePosition(item.url, 0) else S.savePosition(item.url, pos)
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
        val r = Rational(videoW, videoH).let { if (it.toFloat() > 2.39f) Rational(239, 100) else if (it.toFloat() < 0.42f) Rational(42, 100) else it }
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
        savePosition()
        if (!inPip) player.pause()
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        savePosition()
        player.release()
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
        LaunchedEffect(hintTick) { if (hintTick > 0) { delay(900); hint = null } }
        LaunchedEffect(ended) {
            if (ended && S.autoplayNext && hasNext) {
                countdown = 5
                while (countdown > 0) { delay(1000); if (countdown > 0) countdown-- }
                if (countdown == 0) { countdown = -1; next() }
            } else countdown = -1
        }
        BackHandler(enabled = landscape) { toggleLandscape() }

        val item = items.getOrNull(index)
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            AndroidView(
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        useController = false
                        this.player = this@PlayerActivity.player
                        setShutterBackgroundColor(android.graphics.Color.BLACK)
                        setKeepContentOnPlayerReset(true)
                    }
                },
                update = { it.resizeMode = resize },
                modifier = Modifier.fillMaxSize(),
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
                                        if (total < -140f) { showHint("التالي"); next() } else if (total > 140f) { showHint("السابق"); prev() }
                                    }
                                    seeking = null
                                },
                                onDrag = { change, drag ->
                                    change.consume()
                                    if (mode == 0) mode = if (kotlin.math.abs(drag.x) > kotlin.math.abs(drag.y)) 3 else if (reel) 4 else if (startX < size.width / 2) 1 else 2
                                    when (mode) {
                                        4 -> total += drag.y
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
                        PBtn(R.drawable.ic_x, 42) { finish() }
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


