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
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.common.MediaItem as XItem

/** Where the page video sits on screen, in GeckoView pixels. */
data class VRect(val x: Float, val y: Float, val w: Float, val h: Float, val gone: Boolean = false)

/**
 * dudu's one and only player. The same ExoPlayer is shown inside the page (in place of the
 * site's player) and in the full screen player, so switching never reloads or restarts.
 */
@OptIn(UnstableApi::class)
object Hub {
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

    // ---- inline (in the page) state
    /** Token of the page video the inline player replaces, null when not inline. */
    var token by mutableStateOf<String?>(null)
    var rect by mutableStateOf<VRect?>(null)
    /** The page has handed the video over: the inline player is on screen. */
    var shown by mutableStateOf(false)
    /** The full screen player is open on top. */
    var full by mutableStateOf(false)
    /** Called once the inline player can take over the page video (first frame ready). */
    private var onReady: ((Boolean) -> Unit)? = null
    private var syncFrom: Pair<Long, Long>? = null // (page time ms, wall clock at that time)

    val current: MediaItem? get() = items.getOrNull(index)
    val active: Boolean get() = exo != null && items.isNotEmpty()

    fun player(c: Context): ExoPlayer {
        exo?.let { return it }
        app = c.applicationContext
        // start as soon as half a second is buffered: the page was already playing it
        val load = DefaultLoadControl.Builder()
            .setBufferDurationsMs(15_000, 50_000, 400, 1_500)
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
                if (state == Player.STATE_READY) ready()
            }
            override fun onRenderedFirstFrame() { firstFrame = true; ready() }
            override fun onPlayerError(e: PlaybackException) {
                error = when (e.errorCode) {
                    PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS -> "الخادم رفض تشغيل الفيديو"
                    PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED, PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT -> "تحقق من اتصال الإنترنت"
                    PlaybackException.ERROR_CODE_DRM_UNSPECIFIED, PlaybackException.ERROR_CODE_DRM_SCHEME_UNSUPPORTED -> "هذا الفيديو محمي"
                    else -> "تعذّر تشغيل الفيديو"
                }
                // the page still has its own player: give the video back instead of showing an error
                onReady?.let { cb -> onReady = null; cb(false) }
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

    /** Inline: ready when the video has a picture (or is audio only). */
    private val main = android.os.Handler(android.os.Looper.getMainLooper())

    private fun ready(force: Boolean = false) {
        val cb = onReady ?: return
        val pl = exo ?: return
        if (pl.playbackState != Player.STATE_READY) return
        val hasVideo = pl.currentTracks.groups.any { it.type == C.TRACK_TYPE_VIDEO && it.isSelected }
        if (hasVideo && !firstFrame && !force) {
            // some devices only draw the first picture once playing: do not wait for it for long
            main.postDelayed({ if (onReady === cb) ready(force = true) }, 700)
            return
        }
        // catch up with the page: it kept playing while we were loading
        syncFrom?.let { (t, at) ->
            syncFrom = null
            val want = t + (System.currentTimeMillis() - at)
            val d = pl.duration
            if (want - pl.currentPosition > 700 && (d <= 0 || want < d - 1000)) {
                pl.seekTo(want)
                return // ready() runs again once the seek has data
            }
        }
        onReady = null
        pl.playWhenReady = true
        cb(true)
    }

    /**
     * Opens [list] at [i]. With [inlineToken] the video is prepared silently and [ready] is called
     * when it can replace the page video (true) or failed (false).
     */
    fun open(
        c: Context, list: List<MediaItem>, i: Int, startMs: Long, tab: Long, next: String?, isLocal: Boolean, isReel: Boolean,
        inlineToken: String? = null, ready: ((Boolean) -> Unit)? = null,
    ) {
        player(c)
        savePosition()
        releasePage(keepToken = inlineToken)
        items = list
        tabId = tab
        nextPage = next
        local = isLocal
        reel = isReel
        token = inlineToken
        shown = false
        rect = inlineToken?.let { t -> Shield.lastRect?.takeIf { it.first == t }?.second }
        onReady = if (inlineToken != null) ready else null
        syncFrom = if (inlineToken != null && startMs > 0) startMs to System.currentTimeMillis() else null
        play(i.coerceIn(0, (list.size - 1).coerceAtLeast(0)), startMs, autoStart = inlineToken == null)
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
        val b = XItem.Builder().setUri(item.url)
        when (item.kind) {
            "hls" -> b.setMimeType(MimeTypes.APPLICATION_M3U8)
            "dash" -> b.setMimeType(MimeTypes.APPLICATION_MPD)
        }
        pl.setMediaSource(factory.createMediaSource(b.build()))
        val pos = if (startMs > 0) startMs else S.position(item.url)
        if (pos > 0) pl.seekTo(pos)
        pl.playWhenReady = autoStart
        pl.prepare()
    }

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

    // ---- the site's own buttons for the playing video (like, repost, save): state from the page
    /** null: not known (yet); otherwise the buttons the page has, and whether each is on. */
    var acts by mutableStateOf<Map<String, Boolean>?>(null)
    var actsLink by mutableStateOf("")

    private fun target(): Pair<String, String> {
        val c = current ?: return "" to ""
        val mid = LinkGrab.xMediaId(c.url) ?: c.variants.firstNotNullOfOrNull { LinkGrab.xMediaId(it.url) } ?: ""
        val tweet = XFeed.tweetOf(mid) ?: Regex("/status/(\\d+)").find(c.pageUrl)?.groupValues?.get(1) ?: ""
        return mid to tweet
    }

    /** Presses the site's button for the playing video ("like", "repost", "save") or just asks ("state"). */
    fun act(what: String) {
        val t = Tabs.list.firstOrNull { it.id == tabId } ?: return
        val (mid, tweet) = target()
        if (what != "state") acts = acts?.let { m -> m + (what to !(m[what] ?: false)) } // show it at once
        Shield.requestAction(t, what, mid, tweet)
    }

    /** A short message for the full player (reels that could not move, ...). */
    var notice by mutableStateOf<String?>(null)
    var noticeTick by mutableIntStateOf(0)
    fun reelFailed() { notice = "تعذّر الانتقال، اسحب مرة أخرى"; noticeTick++ }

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

    /** Gives the video back to the page player, at the second we reached. */
    private fun releasePage(keepToken: String? = null) {
        val t = token ?: return
        if (t == keepToken) return
        val pos = exo?.currentPosition ?: 0
        Shield.releasePage(t, if (shown) pos else -1)
        val cb = onReady
        onReady = null
        token = null
        shown = false
        rect = null
        cb?.invoke(false)
    }

    /** Closes the player everywhere. */
    fun stop() {
        savePosition()
        releasePage()
        exo?.let { it.stop(); it.clearMediaItems() }
        items = emptyList()
        playing = false
        full = false
        reel = false
        error = null
    }

    fun pause() { exo?.pause() }
}
