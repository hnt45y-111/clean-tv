package com.familya.app

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.location.Address
import android.location.Geocoder
import android.net.Uri
import android.util.Log
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.absoluteOffset
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.AbsoluteAlignment
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import kotlinx.coroutines.supervisorScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import okhttp3.Cache
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.util.Locale
import kotlin.math.PI
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.log2
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

// ---- places -------------------------------------------------------------------------------------------
/** Metres between two places. */
fun metres(a: Spot, b: Spot): Double {
    val dy = Math.toRadians(b.lat - a.lat)
    val dx = Math.toRadians(b.lon - a.lon)
    val h = sin(dy / 2).pow(2) + cos(Math.toRadians(a.lat)) * cos(Math.toRadians(b.lat)) * sin(dx / 2).pow(2)
    return 2 * 6_371_000 * asin(sqrt(h.coerceIn(0.0, 1.0)))
}

/** Readings close together are one visit: from [from] to [to] around [spot]. */
data class Visit(val spot: Spot, val from: Long, val to: Long)

fun visits(places: List<Spot>): List<Visit> {
    val out = ArrayList<Visit>()
    for (p in places.sortedBy { it.at }) {
        val v = out.lastOrNull()
        val near = maxOf(150.0, minOf(600.0, maxOf(p.acc ?: 0f, v?.spot?.acc ?: 0f).toDouble()))
        // the better reading of a visit gives its place
        if (v != null && metres(v.spot, p) <= near) out[out.lastIndex] = v.copy(spot = if ((p.acc ?: 1e6f) < (v.spot.acc ?: 1e6f)) p else v.spot, to = p.at)
        else out += Visit(p, p.at, p.at)
    }
    return out
}

/** Street and district of a place, from the phone's own address service; null when it has none. */
object Streets {
    private val known = HashMap<String, String?>()
    private val gate = Semaphore(2)
    suspend fun name(c: Context, s: Spot): String? {
        val key = String.format(Locale.US, "%.4f,%.4f", s.lat, s.lon)
        synchronized(known) { if (key in known) return known[key] }
        if (!Geocoder.isPresent()) return null
        val found = gate.withPermit {
            withContext(Dispatchers.IO) {
                @Suppress("DEPRECATION")
                runCatching { Geocoder(c, c.resources.configuration.locales[0]).getFromLocation(s.lat, s.lon, 1)?.firstOrNull() }
            }
        }
        // no network now is not a lasting answer
        if (found.isFailure) return null
        return found.getOrNull()?.let(::words).also { synchronized(known) { known[key] = it } }
    }
    private fun words(a: Address): String? = listOfNotNull(a.thoroughfare, a.subLocality ?: a.subAdminArea, a.locality ?: a.adminArea).filter { it.isNotBlank() && '+' !in it }.distinct().take(3)
        .joinToString(if (Locale.getDefault().language == "ar") "، " else ", ").ifEmpty { a.getAddressLine(0)?.substringAfter("+")?.takeIf { it.isNotBlank() } }
}

@Composable
fun rememberStreet(s: Spot?): String? {
    val c = LocalContext.current
    return produceState<String?>(null, s) { value = s?.let { Streets.name(c, it) } }.value
}

/** Opens the place in the map app of the phone. */
fun Context.openMap(s: Spot, name: String) {
    val at = String.format(Locale.US, "%.6f,%.6f", s.lat, s.lon)
    runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("geo:$at?q=$at(${Uri.encode(name)})")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        .onFailure { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.openstreetmap.org/?mlat=${at.substringBefore(',')}&mlon=${at.substringAfter(',')}#map=17/${at.replace(',', '/')}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }
}

// ---- the map ------------------------------------------------------------------------------------------
internal data class Tile(val z: Int, val x: Int, val y: Int)

/** Pictures of the map, from OpenStreetMap. They stay on the phone as long as the server allows, so the same street is not asked for twice. */
internal object Tiles {
    val ready = mutableStateMapOf<Tile, ImageBitmap>()
    private var http: OkHttpClient? = null
    private val gate = Semaphore(4)

    /** Tests draw their own ground here. */
    var source: (Context, Tile) -> Bitmap? = ::fetch
    private fun client(c: Context) = http ?: Api.client.newBuilder().cache(Cache(File(c.cacheDir, "map"), 80L shl 20)).build().also { http = it }
    private fun fetch(c: Context, t: Tile): Bitmap? =
        client(c).newCall(Request.Builder().url("https://tile.openstreetmap.org/${t.z}/${t.x}/${t.y}.png").header("User-Agent", BuildConfig.MAP_AGENT).build()).execute().use { r ->
            if (r.isSuccessful) r.body?.bytes()?.let { BitmapFactory.decodeByteArray(it, 0, it.size) } else null.also { Log.i("Familya", "map: ${r.code}") }
        }
    suspend fun load(c: Context, t: Tile) {
        if (t in ready) return
        val b = gate.withPermit { withContext(Dispatchers.IO) { runCatching { source(c, t) }.getOrNull() } } ?: return
        ready[t] = b.asImageBitmap()
    }
    fun trim(keep: Set<Tile>) {
        if (ready.size > 160) (ready.keys.toList() - keep).take(80).forEach(ready::remove)
    }
}

private fun worldX(lon: Double) = (lon + 180) / 360
private fun worldY(lat: Double): Double {
    val s = sin(Math.toRadians(lat.coerceIn(-85.0, 85.0)))
    return .5 - ln((1 + s) / (1 - s)) / (4 * PI)
}

/** What the map shows: its middle in world units (0–1 from west to east and from north to south) and the zoom level. */
@Stable
class MapView {
    var x by mutableDoubleStateOf(worldX(44.4))
        private set
    var y by mutableDoubleStateOf(worldY(33.3))
        private set
    var zoom by mutableDoubleStateOf(6.0)
        private set
    internal var area by mutableStateOf(IntSize.Zero)
    internal var side = 512f

    /** The width of the whole world in pixels. */
    internal val world get() = side * 2.0.pow(zoom)
    fun point(s: Spot): Offset = Offset(((worldX(s.lon) - x) * world + area.width / 2.0).toFloat(), ((worldY(s.lat) - y) * world + area.height / 2.0).toFloat())

    /** Pixels of a distance on the ground at the place [s]. */
    fun pixels(s: Spot, metres: Float): Float = (metres / (40_075_017 * cos(Math.toRadians(s.lat))) * world).toFloat()
    fun drag(d: Offset) {
        x = (x - d.x / world).coerceIn(0.0, 1.0)
        y = (y - d.y / world).coerceIn(0.0, 1.0)
    }
    fun scale(f: Double, at: Offset = Offset(area.width / 2f, area.height / 2f)) {
        val z = (zoom + log2(f)).coerceIn(3.0, 18.5)
        val d = Offset(at.x - area.width / 2f, at.y - area.height / 2f)
        val (px, py) = x + d.x / world to y + d.y / world
        zoom = z
        x = px - d.x / world
        y = py - d.y / world
    }

    /** Puts all of [spots] on the screen; a single one is shown at street size. */
    fun show(spots: List<Spot>, close: Double = 16.0) {
        if (spots.isEmpty()) return
        val xs = spots.map { worldX(it.lon) }
        val ys = spots.map { worldY(it.lat) }
        x = (xs.min() + xs.max()) / 2
        y = (ys.min() + ys.max()) / 2
        val wide = maxOf((xs.max() - xs.min()) / area.width.coerceAtLeast(1), (ys.max() - ys.min()) / area.height.coerceAtLeast(1))
        zoom = if (wide <= 0) close else log2(.6 / (wide * side)).coerceIn(3.0, close)
    }
}

@Composable
fun TileMap(view: MapView, modifier: Modifier = Modifier, around: Pair<Spot, Hue>? = null, content: @Composable BoxScope.() -> Unit = {}) {
    val c = LocalContext.current.applicationContext
    view.side = with(LocalDensity.current) { 200.dp.toPx() }
    LaunchedEffect(view) {
        snapshotFlow { shownTiles(view) }.collectLatest { need ->
            supervisorScope { for (t in need) launch { Tiles.load(c, t) } }
            Tiles.trim(need.toSet())
        }
    }
    Box(
        modifier.clipToBounds().background(Tone.soft).onSizeChanged { view.area = it }
            .pointerInput(view) { detectTapGestures(onDoubleTap = { view.scale(2.0, it) }) }
            .pointerInput(view) {
                detectTransformGestures { at, pan, f, _ ->
                    view.drag(pan)
                    if (f != 1f) view.scale(f.toDouble(), at)
                }
            },
    ) {
        Canvas(Modifier.fillMaxSize().clearAndSetSemantics {}) {
            for (t in shownTiles(view)) {
                val n = 1 shl t.z
                val w = view.world / n
                val left = floor((t.x.toDouble() / n - view.x) * view.world + size.width / 2).toInt()
                val top = floor((t.y.toDouble() / n - view.y) * view.world + size.height / 2).toInt()
                val right = floor(((t.x + 1).toDouble() / n - view.x) * view.world + size.width / 2).toInt()
                val bottom = floor(((t.y + 1).toDouble() / n - view.y) * view.world + size.height / 2).toInt()
                val to = IntOffset(left, top)
                val area = IntSize(right - left, bottom - top)
                val b = Tiles.ready[t]
                if (b != null) drawImage(b, dstOffset = to, dstSize = area)
                // until it arrives, the same ground from a wider picture
                else for (up in 1..4) {
                    if (t.z < up) break
                    val big = Tiles.ready[Tile(t.z - up, t.x shr up, t.y shr up)] ?: continue
                    val part = big.width shr up
                    drawImage(big, IntOffset((t.x and ((1 shl up) - 1)) * part, (t.y and ((1 shl up) - 1)) * part), IntSize(part, part), to, area)
                    break
                }
                if (w < 1) break
            }
            around?.let { (s, hue) ->
                val r = view.pixels(s, s.acc ?: 0f)
                if (r > 12) {
                    drawCircle(hue.deep.copy(alpha = .16f), r, view.point(s))
                    drawCircle(hue.deep.copy(alpha = .5f), r, view.point(s), style = Stroke(2f, cap = StrokeCap.Round))
                }
            }
        }
        content()
        Box(Modifier.align(AbsoluteAlignment.BottomLeft).background(Tone.white.copy(alpha = .85f), RoundedCornerShape(topEnd = 1.5.mm, topStart = 1.5.mm)).tap { c.site("https://www.openstreetmap.org/copyright") }.padding(horizontal = 1.5.mm)) {
            Txt("\u200E© OpenStreetMap", Letter.Min)
        }
    }
}

fun Context.site(url: String) = runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }

private fun shownTiles(v: MapView): List<Tile> {
    if (v.area.width == 0) return emptyList()
    val z = v.zoom.roundToInt().coerceIn(2, 19)
    val n = 1 shl z
    val (hw, hh) = v.area.width / 2.0 / v.world to v.area.height / 2.0 / v.world
    val xs = floor((v.x - hw) * n).toInt().coerceAtLeast(0)..floor((v.x + hw) * n).toInt().coerceAtMost(n - 1)
    val ys = floor((v.y - hh) * n).toInt().coerceAtLeast(0)..floor((v.y + hh) * n).toInt().coerceAtMost(n - 1)
    // the middle first
    return xs.flatMap { x -> ys.map { y -> Tile(z, x, y) } }.sortedBy { (it.x + .5 - v.x * n).pow(2) + (it.y + .5 - v.y * n).pow(2) }
}

/** A child on the map: the avatar in a white drop whose tip is the place. */
@Composable
fun BoxScope.Pin(view: MapView, spot: Spot, hue: Hue, name: String, big: Boolean, onClick: () -> Unit) {
    val w = if (big) 13f else 10f
    val wide = w.mm
    val tall = (w * 1.24f).mm
    Box(
        Modifier.align(AbsoluteAlignment.TopLeft).absoluteOffset {
            val p = view.point(spot)
            IntOffset((p.x - wide.toPx() / 2).roundToInt(), (p.y - tall.toPx()).roundToInt())
        }.size(wide, tall).clip(RoundedCornerShape(wide / 2)).tap(label = name, shade = false, onClick = onClick),
        Alignment.TopCenter,
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val r = size.width / 2
            drawPath(Path().apply {
                moveTo(r - r * .62f, r * 1.7f)
                lineTo(r, size.height)
                lineTo(r + r * .62f, r * 1.7f)
                close()
            }, hue.deep)
            drawCircle(hue.deep, r, Offset(r, r))
            drawCircle(Tone.white, r * .86f, Offset(r, r))
        }
        Avatar(hue, w * .76f, modifier = Modifier.padding(top = (w * .12f).mm))
    }
}

/** Plus and minus for hands that do not pinch. */
@Composable
fun ZoomButtons(view: MapView, modifier: Modifier = Modifier) = Column(modifier, Arrangement.spacedBy(2.mm)) {
    RoundBtn(Ico.Plus, s(R.string.zoom_in), back = Tone.white, front = Tone.ink) { view.scale(2.0) }
    RoundBtn(Ico.Minus, s(R.string.zoom_out), back = Tone.white, front = Tone.ink) { view.scale(.5) }
}
