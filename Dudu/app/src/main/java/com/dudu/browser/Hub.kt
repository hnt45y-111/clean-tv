package com.dudu.browser

import android.content.Context
import androidx.annotation.OptIn
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.Tracks
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.hls.HlsMediaSource
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.MergingMediaSource
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import androidx.media3.common.MediaItem as XItem

/**
 * dudu's one and only player (shown by the full screen player).
 */
@OptIn(UnstableApi::class)
object Hub {
    /** Address of a download that is still running, for the player. */
    const val LIVE = "dudu-dl://"
    private var exo: ExoPlayer? = null
    private lateinit var app: Context

    var items by mutableStateOf(listOf<MediaItem>())
    var index by mutableIntStateOf(0)
    var nextPage by mutableStateOf<String?>(null)
    var tabId = -1L
    var local = false
    var reel by mutableStateOf(false)

    var playing by mutableStateOf(false)
    var buffering by mutableStateOf(true)
    var ended by mutableStateOf(false)
    var error by mutableStateOf<String?>(null)
    var tracksVersion by mutableIntStateOf(0)
    var videoW by mutableIntStateOf(16)
    var videoH by mutableIntStateOf(9)
    /** First picture of the current video is on the surface. */
    var firstFrame by mutableStateOf(false)

    /** The full screen player is open. */
    var full by mutableStateOf(false)

    val current: MediaItem? get() = items.getOrNull(index)
    val active: Boolean get() = exo != null && items.isNotEmpty()

    fun player(c: Context): ExoPlayer {
        exo?.let { return it }
        app = c.applicationContext
        // start as soon as a quarter of a second is buffered: the page was already playing it
        val load = DefaultLoadControl.Builder()
            .setBufferDurationsMs(10_000, 50_000, 250, 1_200)
            .setPrioritizeTimeOverSizeThresholds(true)
            .build()
        val p = ExoPlayer.Builder(app)
            .setLoadControl(load)
            .setSeekBackIncrementMs(10_000).setSeekForwardIncrementMs(10_000)
            .setHandleAudioBecomingNoisy(true)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
            .build()
        p.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) { playing = isPlaying }
            override fun onPlaybackStateChanged(state: Int) {
                buffering = state == Player.STATE_BUFFERING
                ended = state == Player.STATE_ENDED
            }
            override fun onRenderedFirstFrame() { firstFrame = true }
            override fun onPlayerError(e: PlaybackException) {
                error = when (e.errorCode) {
                    PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS -> tr("الخادم رفض تشغيل الفيديو")
                    PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED, PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT -> tr("تحقق من اتصال الإنترنت")
                    PlaybackException.ERROR_CODE_DRM_UNSPECIFIED, PlaybackException.ERROR_CODE_DRM_SCHEME_UNSUPPORTED -> tr("هذا الفيديو محمي")
                    else -> tr("تعذّر تشغيل الفيديو")
                }
            }
            override fun onTracksChanged(tracks: Tracks) { tracksVersion++ }
            override fun onVideoSizeChanged(videoSize: VideoSize) {
                if (videoSize.width > 0 && videoSize.height > 0) { videoW = videoSize.width; videoH = videoSize.height }
            }
        })
        p.setPlaybackSpeed(S.playerSpeed.toFloatOrNull() ?: 1f)
        exo = p
        return p
    }

    val p: ExoPlayer? get() = exo

    /** Opens [list] at [i]. */
    fun open(c: Context, list: List<MediaItem>, i: Int, startMs: Long, tab: Long, next: String?, isLocal: Boolean, isReel: Boolean) {
        player(c)
        savePosition()
        items = list
        tabId = tab
        nextPage = next
        local = isLocal
        reel = isReel
        play(i.coerceIn(0, (list.size - 1).coerceAtLeast(0)), startMs)
    }

    fun play(i: Int, startMs: Long, autoStart: Boolean = true) {
        val pl = exo ?: return
        val item = items.getOrNull(i) ?: return
        index = i
        error = null
        ended = false
        firstFrame = false
        val http = DefaultHttpDataSource.Factory()
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(15_000).setReadTimeoutMs(25_000)
            .setUserAgent(item.headers.entries.firstOrNull { it.key.equals("user-agent", true) }?.value ?: GECKO_UA)
            .setDefaultRequestProperties(item.headers.filterKeys { !it.equals("user-agent", true) && !it.equals("range", true) })
        val factory = DefaultMediaSourceFactory(DefaultDataSource.Factory(app, http))
        val liveId = item.url.takeIf { u -> u.startsWith(LIVE) }?.removePrefix(LIVE)?.toLongOrNull()
        if (liveId != Downloads.watching) Downloads.unwatch(Downloads.watching)
        val live = liveId?.let { id -> Downloads.live(id) }
        val src = when (live) {
            // a download still running: what is on the phone plays from the phone, the rest from the internet
            is Downloads.Live.Pieces -> ProgressiveMediaSource.Factory(LiveSource.Factory(live.it)).createMediaSource(XItem.fromUri(item.url))
            is Downloads.Live.Playlist -> HlsMediaSource.Factory(DefaultDataSource.Factory(app, http.setDefaultRequestProperties(live.headers.filterKeys { !it.equals("user-agent", true) && !it.equals("range", true) })))
                .createMediaSource(XItem.Builder().setUri(android.net.Uri.fromFile(live.file)).setMimeType(MimeTypes.APPLICATION_M3U8).build())
            is Downloads.Live.Online -> {
                http.setDefaultRequestProperties(live.headers.filterKeys { !it.equals("user-agent", true) && !it.equals("range", true) })
                val b = XItem.Builder().setUri(live.url)
                when (live.kind) {
                    "hls" -> b.setMimeType(MimeTypes.APPLICATION_M3U8)
                    "dash" -> b.setMimeType(MimeTypes.APPLICATION_MPD)
                }
                withSound(factory, factory.createMediaSource(b.build()), live.audio)
            }
            null -> {
                val b = XItem.Builder().setUri(item.url)
                when (item.kind) {
                    "hls" -> b.setMimeType(MimeTypes.APPLICATION_M3U8)
                    "dash" -> b.setMimeType(MimeTypes.APPLICATION_MPD)
                }
                withSound(factory, factory.createMediaSource(b.build()), if (item.kind == "video") item.audio else "")
            }
        }
        pl.setMediaSource(src)
        val pos = if (startMs > 0) startMs else S.position(item.url)
        if (pos > 0) pl.seekTo(pos)
        pl.playWhenReady = autoStart
        pl.prepare()
    }

    /** Sites that send the sound as its own file: played together with the picture. */
    private fun withSound(f: DefaultMediaSourceFactory, video: MediaSource, audio: String): MediaSource =
        if (audio.isEmpty()) video else MergingMediaSource(video, f.createMediaSource(XItem.fromUri(audio)))

    val hasNext get() = reel || index < items.lastIndex || (!nextPage.isNullOrEmpty() && !local)

    /** The page started another video while the full player is open (reels): show it here. */
    fun swap(item: MediaItem, next: String?) {
        savePosition()
        if (!next.isNullOrEmpty()) nextPage = next
        val i = items.indexOfFirst { it.url == item.url }
        if (i >= 0) { items = items.toMutableList().also { l -> l[i] = item }; play(i, 0) }
        else { items = items + item; play(items.lastIndex, 0) }
    }

    /** Next video. Returns false when the next one is a new page (the caller leaves the player). */
    fun next(): Boolean {
        if (reel) { reelStep(1); return true }
        savePosition(done = true)
        if (index < items.lastIndex) { play(index + 1, 0); return true }
        if (!nextPage.isNullOrEmpty()) { Ui.nextPage = tabId to nextPage!!; stop(); return false }
        return true
    }

    fun prev() {
        if (reel) { reelStep(-1); return }
        val pl = exo ?: return
        if (pl.currentPosition > 5000 || index == 0) pl.seekTo(0) else play(index - 1, 0)
    }

    /** A short message for the full player (reels that could not move, ...). */
    var notice by mutableStateOf<String?>(null)
    var noticeTick by mutableIntStateOf(0)
    fun reelFailed() { notice = tr("تعذّر الانتقال، اسحب مرة أخرى"); noticeTick++ }

    private fun reelStep(dir: Int) {
        val t = Tabs.list.firstOrNull { it.id == tabId } ?: Tabs.current ?: return
        savePosition(done = true)
        // already seen in this direction: go back to it
        if (dir < 0 && index > 0) { play(index - 1, 0); Shield.requestReel(t, dir, quiet = true); return }
        if (dir > 0 && index < items.lastIndex) { play(index + 1, 0); Shield.requestReel(t, dir, quiet = true); return }
        // X: the next video of the feed is known from the data the page loaded
        val mid = current?.let { LinkGrab.xMediaId(it.url) ?: it.variants.firstNotNullOfOrNull { v -> LinkGrab.xMediaId(v.url) } }
        val nextMid = mid?.let { XFeed.neighbour(it, dir) }
        val item = nextMid?.let { XFeed.item(it, current?.pageUrl ?: t.url) }
        if (item != null) {
            if (dir > 0) { items = items + item; play(items.lastIndex, 0) }
            else { items = listOf(item) + items; play(0, 0) }
            Shield.requestReel(t, dir, quiet = true) // the page follows, and loads more of the feed
            return
        }
        Shield.requestReel(t, dir)
    }

    fun savePosition(done: Boolean = false) {
        val pl = exo ?: return
        val item = current ?: return
        val dur = pl.duration
        val pos = pl.currentPosition
        if (done || dur <= 0 || dur < 60_000 || pos > dur - 15_000) S.savePosition(item.url, 0) else S.savePosition(item.url, pos)
    }

    /** Closes the player everywhere. */
    fun stop() {
        savePosition()
        Downloads.unwatch(Downloads.watching)
        exo?.let { it.stop(); it.clearMediaItems() }
        items = emptyList()
        playing = false
        full = false
        reel = false
        error = null
    }

    fun pause() { exo?.pause() }
}
