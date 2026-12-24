package com.familya.app

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.coroutines.delay
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** The first version of the child's app that names its rights and brings its own updates. */
const val TELLS = 4

/** So long a phone that is awake needs at most to answer. */
private const val ANSWER = 15_000L

/** What a right on the child's phone is called here, what it is good for, and its picture. */
private fun rightOf(c: Context, key: String): Triple<String, String, Ico> {
    fun t(name: Int, use: Int, icon: Ico) = Triple(c.getString(name), c.getString(use), icon)
    return when (key) {
        "reader" -> t(R.string.g_reader, R.string.c_reader, Ico.Apps)
        "admin" -> t(R.string.g_admin, R.string.c_admin, Ico.Shield)
        "web" -> t(R.string.g_web, R.string.c_web, Ico.Web)
        "dns" -> t(R.string.g_dns, R.string.c_dns, Ico.Globe)
        "place" -> t(R.string.g_place, R.string.c_place, Ico.Place)
        "note" -> t(R.string.g_note, R.string.c_note, Ico.Bell)
        "battery" -> t(R.string.g_battery, R.string.c_battery, Ico.Battery)
        "saver" -> t(R.string.g_saver, R.string.c_saver, Ico.Battery)
        "auto" -> t(R.string.g_auto, R.string.c_auto, Ico.Refresh)
        "popups" -> t(R.string.g_popups, R.string.c_popups, Ico.Phone)
        "install" -> t(R.string.g_install, R.string.c_install, Ico.Load)
        else -> t(R.string.g_other, R.string.c_other, Ico.Gear)
    }
}

/** Every right of the child's phone as that phone itself tells it, and how to give back what is missing. */
@Composable
fun CheckPage(k: Child) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val words = LocalWords.current
    val c = LocalContext.current
    val work = rememberWork()
    val now by rememberNow(1_000)
    var asked by rememberSaveable { mutableLongStateOf(0) }
    fun ask() = work.run { asked = hub.call("check") { put("child", k.id) }.getValue("at").jsonPrimitive.double.toLong() }
    LaunchedEffect(k.id) { if (k.phone != null && asked == 0L) ask() }
    val st = k.status
    val heard = k.statusAt ?: 0
    val open = asked > heard
    val waits = work.busy != null || (open && now - asked < ANSWER)
    LaunchedEffect(open) {
        // the word that there is an answer can get lost on its way
        if (!open) return@LaunchedEffect
        delay(ANSWER * 2 / 3)
        hub.refresh()
    }
    Page(s(R.string.check), nav::back, foot = {
        if (k.phone == null) Btn(s(R.string.pair_phone), Modifier.fillMaxWidth(), Ico.Screen) { nav.go(P.Pair, k.id) }
        else Btn(s(R.string.check_now), Modifier.fillMaxWidth(), Ico.Refresh, busy = waits) { ask() }
    }) {
        val off = st?.rights.orEmpty().filterValues { it == "off" }.keys + st?.off.orEmpty()
        val (sign, title) = when {
            k.phone == null -> Sign.Wait to s(R.string.not_paired)
            open && !waits -> Sign.Wait to s(R.string.check_silent)
            off.any { it != "install" } -> Sign.Stop to s(R.string.off_title)
            st == null -> Sign.Wait to s(R.string.no_contact)
            else -> Sign.Ok to s(R.string.check_good)
        }
        Card(pad = 4f) {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                if (waits) Box(Modifier.size(10.mm), Alignment.Center) { Spinner(8f) } else SignMark(sign, 10f)
                Column(Modifier.weight(1f)) {
                    Txt(if (waits) s(R.string.checking) else title, Letter.Title)
                    if (heard > 0) Txt(s(R.string.last_contact, words.ago(heard, now)), color = Tone.ink2)
                }
            }
            if (k.phone != null && !waits && open) {
                Gap(2)
                Txt(s(R.string.check_silent_text), line = 1.5f)
            } else if (off.isNotEmpty()) {
                Gap(2)
                Txt(s(R.string.check_fix), line = 1.5f)
            }
        }
        TooOld(k, TELLS)
        val rights = st?.rights.orEmpty().ifEmpty { st?.off.orEmpty().associateWith { "off" } }
        if (k.phone != null && rights.isNotEmpty()) Lines {
            // what is missing stands on top
            rights.entries.sortedBy { (_, state) -> if (state == "off") 0 else if (state == "on") 2 else 1 }.forEachIndexed { i, (key, state) ->
                if (i > 0) Rule()
                val (name, use, icon) = rightOf(c, key)
                val word = when (state) { "on" -> null; "off" -> s(R.string.is_off) to Tone.stop; else -> s(R.string.is_opened) to Tone.ink }
                Line(name, if (state == "on" || state == "off") use else s(R.string.check_opened), icon, state = word, end = { SignMark(when (state) { "on" -> Sign.Ok; "off" -> Sign.Stop; else -> Sign.Wait }, 6f) })
            }
        }
    }
}

// ---- new versions ---------------------------------------------------------------------------------------------
/** The version this phone could have, or null when it has the newest. */
fun Family.newer(): Version? = release.app?.takeIf { it.code > BuildConfig.VERSION_CODE }

/** The version a child's phone could have. One whose app does not tell its number cannot bring it by itself. */
fun Family.newer(k: Child): Version? = release.kids?.takeIf { v -> k.phone != null && (k.status?.build ?: 0).let { it in TELLS until v.code } }

/** Says on the first page that there is something new. */
@Composable
fun NewVersion(f: Family) {
    val nav = LocalNav.current
    if (f.newer() == null && f.children.none { k -> f.newer(k).let { it != null && k.want.update < it.code } }) return
    Card(onClick = { nav.go(P.Updates) }) {
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
            Tile(Ico.Load)
            Column(Modifier.weight(1f)) {
                Txt(s(R.string.update_there), Letter.Card)
                Txt(s(R.string.update_see), color = Tone.ink2)
            }
            Icon(Ico.Next, 4f, Tone.ink2)
        }
    }
}

/** The new versions of both apps, brought from here to all phones. */
@Composable
fun UpdatesPage(f: Family) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val c = LocalContext.current
    val work = rememberWork()
    val r = remember { (c.applicationContext as App).renewal }
    LaunchedEffect(Unit) { hub.refresh() }
    Page(s(R.string.updates), nav::back) {
        Offline()
        val mine = f.newer()
        Card {
            Head(Orange, s(R.string.this_phone), s(R.string.version, BuildConfig.VERSION_NAME), if (mine == null) Sign.Ok else null)
            if (mine == null) return@Card
            Gap(3)
            if (r.busy) Progress(if (r.step == Renewal.Step.Load) r.part else 1f)
            else Btn(s(R.string.update_to, mine.name), Modifier.fillMaxWidth(), Ico.Load, busy = work.busy == "me") {
                if (r.allowed) work.run("me") { r.run(json.decodeFromJsonElement(hub.call("update"))) } else stage.show { AllowInstall(r) }
            }
            Gap(2)
            val trouble = r.trouble
            if (trouble != null) Txt(words.error(trouble), color = Tone.stop) else Txt(s(R.string.update_closes), color = Tone.ink2)
        }
        for (k in f.children) if (k.phone != null) Look(hueOf(k.gender)) {
            val new = f.newer(k)
            val have = k.status?.build ?: 0
            val asked = new != null && k.want.update >= new.code
            val state = k.status?.update
            Card {
                val version = (k.status?.app ?: k.phone.app)?.let { s(R.string.version, it) }
                Head(LocalHue.current, k.name, version, when { have < TELLS -> null; new == null -> Sign.Ok; asked -> if (state == "fail" || state == "right") Sign.Stop else Sign.Wait; else -> null })
                if (new == null && have >= TELLS) return@Card
                val word = when {
                    have < TELLS -> s(R.string.update_by_hand)
                    !asked -> null
                    state == "load" -> s(R.string.update_loads)
                    state == "ask" -> s(R.string.update_asks)
                    state == "right" -> s(R.string.update_right)
                    state == "fail" -> s(R.string.update_fails)
                    else -> s(R.string.update_waits)
                }
                if (word != null) {
                    Gap(2)
                    Txt(word, line = 1.5f)
                }
                if (new != null && (!asked || state == "fail" || state == "right" || state == "ask")) {
                    Gap(3)
                    Btn(if (asked) s(R.string.try_again) else s(R.string.update_to, new.name), Modifier.fillMaxWidth(), Ico.Load, if (asked) Kind.Quiet else Kind.Main, busy = work.busy == k.id) { work.run(k.id) { hub.call("child-update") { put("child", k.id) } } }
                }
            }
        }
    }
}

@Composable
private fun Head(hue: Hue, name: String, version: String?, sign: Sign?) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
    Tile(Ico.Screen, hue)
    Column(Modifier.weight(1f)) {
        Txt(name, Letter.Card)
        if (version != null) Txt(version, color = Tone.ink2)
    }
    if (sign != null) SignMark(sign, 6f)
}

@Composable
private fun Progress(part: Float) = Column(horizontalAlignment = Alignment.CenterHorizontally) {
    Box(Modifier.fillMaxWidth().height(2.mm).background(LocalHue.current.empty, CircleShape)) { Box(Modifier.fillMaxWidth(part.coerceIn(.02f, 1f)).fillMaxHeight().background(LocalHue.current.deep, CircleShape)) }
    Gap(2)
    Txt("${(part * 100).toInt()}%", Letter.Card, LocalHue.current.text)
}

/** Android gives this right only on a page of its own. */
@Composable
private fun ColumnScope.AllowInstall(r: Renewal) {
    val stage = LocalStage.current
    val c = LocalContext.current
    Txt(s(R.string.update_allow), Letter.Title, align = TextAlign.Center)
    Txt(s(R.string.update_allow_text, LocalWords.current.name(s(R.string.app_name))), align = TextAlign.Center, line = 1.5f)
    Pair2(
        { Btn(s(R.string.next), it) { stage.hide(); runCatching { c.startActivity(r.way()) } } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}
