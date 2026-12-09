package com.dudu.browser

import android.content.Intent
import android.view.LayoutInflater
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.absoluteOffset
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

/**
 * dudu's player drawn right where the page's video is (like the site's own player),
 * a small floating player when the video is scrolled away.
 */
@OptIn(UnstableApi::class)
@Composable
fun BoxScope.InlinePlayer(tab: Tab, box: IntSize) {
    if (Hub.token == null || Hub.tabId != tab.id || Hub.full || !Hub.active) return
    val ctx = LocalContext.current
    val density = LocalDensity.current
    val r = Hub.rect
    val shown = Hub.shown

    // how much of the page video is on screen
    val frac = if (r == null || r.gone || r.w <= 0 || r.h <= 0 || box.height <= 0) 0f else {
        val vis = (minOf(r.y + r.h, box.height.toFloat()) - maxOf(r.y, 0f)).coerceAtLeast(0f)
        vis / r.h
    }
    val mini = shown && frac < 0.35f
    val ar = (Hub.videoW.toFloat() / Hub.videoH.coerceAtLeast(1)).coerceIn(0.5f, 2.4f)

    var controls by remember { mutableStateOf(true) }
    var touch by remember { mutableLongStateOf(0L) }
    var hint by remember { mutableStateOf<String?>(null) }
    var hintTick by remember { mutableIntStateOf(0) }
    LaunchedEffect(controls, touch, Hub.playing) { if (controls && Hub.playing) { delay(3000); controls = false } }
    LaunchedEffect(hintTick) { if (hintTick > 0) { delay(800); hint = null } }
    LaunchedEffect(shown) { if (shown) { controls = true; touch = System.currentTimeMillis() } }

    val place = when {
        // still loading under the page video: keep a tiny surface so the first picture can render
        !shown -> Modifier.align(Alignment.TopStart).size(2.dp)
        mini -> Modifier.align(Alignment.BottomEnd).padding(end = 12.dp, bottom = 84.dp).width(210.dp).aspectRatio(ar)
            .shadow(10.dp, RoundedCornerShape(14.dp)).clip(RoundedCornerShape(14.dp))
        else -> with(density) {
            Modifier.absoluteOffset { IntOffset(r!!.x.roundToInt(), r.y.roundToInt()) }.size(r!!.w.toDp(), r.h.toDp())
        }
    }

    Box(if (shown) place.background(Color.Black) else place) {
        AndroidView(
            factory = { c -> (LayoutInflater.from(c).inflate(R.layout.inline_player, null) as PlayerView).apply { player = Hub.player(c) } },
            update = { v -> if (v.player !== Hub.p) v.player = Hub.p },
            onRelease = { v -> v.player = null },
            modifier = Modifier.fillMaxSize(),
        )
        if (!shown) return@Box

        Box(
            Modifier.fillMaxSize().pointerInput(mini) {
                detectTapGestures(
                    onTap = { controls = !controls; touch = System.currentTimeMillis() },
                    onDoubleTap = { o ->
                        if (mini) { openFull(ctx); return@detectTapGestures }
                        val p = Hub.p ?: return@detectTapGestures
                        val fwd = o.x > size.width / 2
                        p.seekTo((p.currentPosition + if (fwd) 10_000 else -10_000).coerceAtLeast(0))
                        hint = if (fwd) "+10 ث" else "-10 ث"; hintTick++
                    },
                )
            }
        )
        if (Hub.buffering && Hub.error == null) CircularProgressIndicator(Modifier.align(Alignment.Center).size(30.dp), color = Color.White, strokeWidth = 2.5.dp)
        hint?.let { Text(it, style = ts(13, FontWeight.Bold, Color.White), modifier = Modifier.align(Alignment.Center).clip(RoundedCornerShape(12.dp)).background(Color(0x99000000)).padding(horizontal = 12.dp, vertical = 6.dp)) }

        Hub.error?.let { msg ->
            Column(Modifier.align(Alignment.Center).clip(RoundedCornerShape(14.dp)).background(Color(0xE6101218)).padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(msg, style = ts(12, FontWeight.SemiBold, Color.White))
                Text("إعادة المحاولة", style = ts(12, FontWeight.Bold, d.acc), modifier = Modifier.padding(top = 6.dp).clip(RoundedCornerShape(8.dp))
                    .clickable { Hub.play(Hub.index, Hub.p?.currentPosition ?: 0) }.padding(6.dp))
            }
        }

        if (controls || !Hub.playing) {
            Box(Modifier.fillMaxSize().background(Color(0x55000000)))
            // close: the video goes back to the site's player
            SmallBtn(R.drawable.ic_x, Modifier.align(Alignment.TopEnd).padding(6.dp)) { Hub.stop() }
            if (!mini) SmallBtn(R.drawable.ic_download, Modifier.align(Alignment.TopStart).padding(6.dp)) {
                (tab.playing ?: Hub.current)?.let { Ui.downloadFor = it }
            }
            Box(
                Modifier.align(Alignment.Center).size(if (mini) 40.dp else 52.dp).clip(CircleShape).background(Color(0x66000000))
                    .clickable {
                        val p = Hub.p ?: return@clickable
                        if (Hub.ended) { p.seekTo(0); p.play() } else if (p.isPlaying) p.pause() else p.play()
                        touch = System.currentTimeMillis()
                    },
                contentAlignment = Alignment.Center,
            ) { Ico(if (Hub.playing) R.drawable.ic_pause_fill else R.drawable.ic_play_fill, if (mini) 20.dp else 26.dp, Color.White) }
            if (mini) SmallBtn(R.drawable.ic_maximize, Modifier.align(Alignment.TopStart).padding(6.dp)) { openFull(ctx) }
            else SeekRow(Modifier.align(Alignment.BottomCenter)) { touch = System.currentTimeMillis() }
        }
    }
}

private fun openFull(ctx: android.content.Context) {
    Hub.full = true
    ctx.startActivity(Intent(ctx, PlayerActivity::class.java).putExtra("attach", true))
}

@Composable
private fun SeekRow(modifier: Modifier, onTouch: () -> Unit) {
    val ctx = LocalContext.current
    var pos by remember { mutableLongStateOf(0L) }
    var dur by remember { mutableLongStateOf(0L) }
    var seeking by remember { mutableStateOf<Float?>(null) }
    LaunchedEffect(Unit) {
        while (true) {
            Hub.p?.let { pos = it.currentPosition; dur = it.duration.coerceAtLeast(0) }
            delay(250)
        }
    }
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row(modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
            val shown = seeking ?: pos.toFloat()
            Text(formatTime(shown.toLong()), style = ts(11, FontWeight.Medium, Color.White))
            Slider(
                value = if (dur > 0) shown.coerceIn(0f, dur.toFloat()) else 0f,
                onValueChange = { seeking = it; onTouch() },
                onValueChangeFinished = { seeking?.let { Hub.p?.seekTo(it.toLong()) }; seeking = null },
                valueRange = 0f..(if (dur > 0) dur.toFloat() else 1f),
                colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = d.mint, inactiveTrackColor = Color(0x55FFFFFF)),
                modifier = Modifier.weight(1f).height(28.dp).padding(horizontal = 6.dp),
            )
            Text(if (dur > 0) formatTime(dur) else "مباشر", style = ts(11, FontWeight.Medium, Color.White))
            Spacer(Modifier.width(4.dp))
            SmallBtn(R.drawable.ic_maximize, Modifier) { openFull(ctx) }
        }
    }
}

@Composable
private fun SmallBtn(res: Int, modifier: Modifier, onClick: () -> Unit) {
    Box(
        modifier.size(32.dp).clip(CircleShape).background(Color(0x77000000)).clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { Ico(res, 16.dp, Color.White) }
}
