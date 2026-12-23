package com.familya.kids

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import com.familya.core.*
import com.familya.core.Size as Letter

/** An app that may be opened from a cover. */
class OpenApp(val pkg: String, val name: String, val picture: ImageBitmap?)

/** What the child can do on a cover. */
class CoverActs(val ask: () -> Unit = {}, val askApp: (String) -> Unit = {}, val back: () -> Unit = {}, val call: () -> Unit = {}, val code: () -> Unit = {}, val open: (String) -> Unit = {})

/** What a cover has to know besides itself. [asked]: a request already waits for the supervisor. */
class CoverFacts(val kid: Kid, val until: Long? = null, val app: OpenApp? = null, val open: List<OpenApp> = emptyList(), val asked: Boolean = false)

/** The full screen over a closed phone or a closed app: roof, one picture, one title, one line, and what can be done. */
@Composable
fun CoverPage(cover: Cover, f: CoverFacts, acts: CoverActs) {
    val c = LocalContext.current
    val words = remember(c) { Words(c) }
    val hue = hueOf(f.kid.gender)
    val night = cover is Cover.Rest && cover.mode == Mode.SLEEP
    val out = cover is Cover.Rest && cover.mode == Mode.LIMIT
    val opens = f.until?.let { s(if (cover is Cover.App) R.string.apps_at else R.string.opens_at, words.clock(it, f.kid.zone)) }
    val (title, text) = when (cover) {
        is Cover.Rest -> when (cover.mode) {
            Mode.LOCK -> s(R.string.c_lock) to s(R.string.c_lock_text)
            Mode.SLEEP -> s(R.string.c_sleep) to opens
            else -> s(R.string.c_limit) to s(R.string.c_limit_text)
        }
        is Cover.App -> when (cover.why) {
            Stop.STUDY -> s(R.string.c_study) to opens
            Stop.WAITING -> (f.app?.name ?: cover.pkg) to s(R.string.c_waiting)
            else -> (f.app?.name ?: cover.pkg) to s(if (f.asked) R.string.c_asked else R.string.c_blocked)
        }
        Cover.Page -> s(R.string.c_page) to s(R.string.c_page_text)
    }
    // the window follows the language of the phone, the page the language of the app
    CompositionLocalProvider(LocalLayoutDirection provides if (words.arabic) LayoutDirection.Rtl else LayoutDirection.Ltr) {
        Look(hue) {
            BoxWithConstraints(Modifier.fillMaxSize().background(if (night) Tone.ink else hue.deep), Alignment.TopCenter) {
                val tall = maxHeight / 1.mm
                val art = if (out) 72.7f else 50f
                // the drawing is 151 mm high; on a shorter phone the picture gets smaller, never the words
                val k = ((tall - (if (out) 79f else 90f)) / art).coerceIn(.45f, 1f)
                Column(Modifier.column().height(maxHeight).padding(horizontal = 4.mm), horizontalAlignment = Alignment.CenterHorizontally) {
                    Row(Modifier.fillMaxWidth().padding(top = 8.mm), Arrangement.spacedBy(2.mm), Alignment.CenterVertically) {
                        val soft = Tone.white.copy(alpha = .18f)
                        RoundBtn(Ico.Phone, s(R.string.call), back = soft, onClick = acts.call)
                        Row(Modifier.weight(1f).horizontalScroll(rememberScrollState()), Arrangement.spacedBy(2.mm)) {
                            for (a in f.open) a.picture?.let { Image(it, a.name, Modifier.size(8.mm).clip(CircleShape).tap { acts.open(a.pkg) }) }
                        }
                        RoundBtn(Ico.Key, s(R.string.code), back = soft, onClick = acts.code)
                    }
                    Gap(((tall - 151) / 2 + 12).coerceIn(2f, 24f))
                    Box(Modifier.height((art * k).mm), Alignment.TopCenter) {
                        Roof(25 * k, 4 * k, Tone.white)
                        if (out) Column(Modifier.align(Alignment.BottomCenter), horizontalAlignment = Alignment.CenterHorizontally) {
                            Figure(52.08f * k, Tone.white, mix(hue.deep, Tone.white, .28f), 0f)
                            Box(Modifier.size((32 * k).mm, .7.mm).background(Tone.white, CircleShape))
                        } else Box(Modifier.padding(top = (15 * k).mm)) {
                            when {
                                night -> Moon(32.4f * k, hue)
                                cover is Cover.App && cover.why != Stop.STUDY -> Box(Modifier.padding(top = (4 * k).mm).size((26 * k).mm).background(Tone.white, RoundedCornerShape((6 * k).mm)), Alignment.Center) {
                                    f.app?.picture?.let { Image(it, null, Modifier.size((19 * k).mm).clip(RoundedCornerShape((4 * k).mm))) } ?: Icon(Ico.Apps, 16 * k, hue.deep)
                                }
                                else -> Icon(if (cover == Cover.Page) Ico.Shield else if (cover is Cover.App) Ico.Book else Ico.Lock, 32.4f * k, Tone.white)
                            }
                        }
                    }
                    Gap(if (out) 8.9f else 14 * k)
                    Txt(title, Letter.Title, Tone.white, align = TextAlign.Center, lines = 2)
                    if (text != null) {
                        Gap(.9f)
                        Txt(text, Letter.Card, Tone.white, weight = if (night) FontWeight.Medium else FontWeight.Bold, align = TextAlign.Center)
                    }
                    Spacer(Modifier.weight(1f))
                    Column(Modifier.fillMaxWidth().padding(bottom = 8.mm), Arrangement.spacedBy(3.mm)) {
                        val back = s(R.string.back_home)
                        when {
                            out -> if (f.asked) Waits(s(R.string.c_wait_time)) else Btn(s(R.string.ask_more), Modifier.fillMaxWidth(), Ico.More, Kind.White, onClick = acts.ask)
                            cover is Cover.App && cover.why == Stop.BLOCKED -> {
                                if (!f.asked) Btn(s(R.string.ask_app), Modifier.fillMaxWidth(), Ico.Approve, Kind.White) { acts.askApp(cover.pkg) }
                                Btn(back, Modifier.fillMaxWidth(), Ico.Home, if (f.asked) Kind.White else Kind.Dark, onClick = acts.back)
                            }
                            cover is Cover.App -> Btn(back, Modifier.fillMaxWidth(), Ico.Home, Kind.White, onClick = acts.back)
                            cover == Cover.Page -> {
                                Btn(s(R.string.back), Modifier.fillMaxWidth(), kind = Kind.White, onClick = acts.back)
                                Btn(s(R.string.code), Modifier.fillMaxWidth(), Ico.Key, Kind.Dark, onClick = acts.code)
                            }
                        }
                    }
                }
            }
        }
    }
}

/** A request that waits, on a coloured page. */
@Composable
private fun Waits(text: String) = Row(Modifier.fillMaxWidth().heightIn(min = 11.mm), Arrangement.spacedBy(2.mm, Alignment.CenterHorizontally), Alignment.CenterVertically) {
    SignMark(Sign.Wait, 6f)
    Txt(text, Letter.Card, Tone.white)
}

private const val MOON = "M20.3 14.3A8.6 8.6 0 1 1 9.7 3.7A6.9 6.9 0 0 0 20.3 14.3Z"

/** The full moon shape in the child's light colour. */
@Composable
fun Moon(size: Float, hue: Hue) = Spacer(Modifier.size(size.mm).drawWithCache {
    val p = PathParser().parsePathString(MOON).toPath()
    onDrawBehind { scale(this.size.width / 24f, androidx.compose.ui.geometry.Offset.Zero) { drawPath(p, hue.light) } }
})

/** Lies on a small window that must not be used, a floating video for example. */
@Composable
fun SmallCover(kid: Kid) = Look(hueOf(kid.gender)) {
    Box(Modifier.fillMaxSize().background(LocalHue.current.deep).semantics { contentDescription = "" }, Alignment.Center) { Icon(Ico.Lock, 8f, Tone.white) }
}

/** A short word above the open app: the time is almost over, or an answer arrived. */
@Composable
fun Banner(kid: Kid, icon: Ico?, sign: Sign?, text: String) {
    val arabic = Words(LocalContext.current).arabic
    CompositionLocalProvider(LocalLayoutDirection provides if (arabic) LayoutDirection.Rtl else LayoutDirection.Ltr) {
        Look(hueOf(kid.gender)) {
            Box(Modifier.fillMaxWidth().padding(top = 8.mm, start = 4.mm, end = 4.mm), Alignment.Center) {
                Row(Modifier.background(Tone.ink, RoundedCornerShape(4.mm)).padding(horizontal = 4.mm, vertical = 3.mm), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                    if (sign != null) SignMark(sign, 6f) else if (icon != null) Icon(icon, 6f, LocalHue.current.light)
                    Txt(text, Letter.Card, Tone.white)
                }
            }
        }
    }
}
