package com.familya.app

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.time.Instant
import java.time.ZoneId

/** An answer that is asked for again whenever one of [again] changes; the last one stays visible meanwhile. The flag tells that nothing came yet. */
@Composable
fun rememberAnswer(action: String, child: String, vararg again: Any?): Pair<JsonObject?, Boolean> {
    val hub = LocalHub.current
    val key = "$action/$child"
    var busy by remember(key) { mutableStateOf(true) }
    LaunchedEffect(key, *again) {
        busy = true
        runCatching { hub.call(action) { put("child", child) } }.onSuccess { hub.kept[key] = it }
        busy = false
    }
    return hub.kept[key] to busy
}

@Composable
fun Loading() = Box(Modifier.fillMaxWidth().padding(vertical = 6.mm), Alignment.Center) { Spinner(8f) }

@Composable
fun Empty(text: String) = Card(pad = 4f) { Txt(text, color = Tone.ink2, align = TextAlign.Center, modifier = Modifier.fillMaxWidth()) }

/** The names of the children in a row, each in its own colour. */
@Composable
fun Kids(list: List<Child>, open: String?, onOpen: (Child) -> Unit) {
    if (list.size > 1) Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), Arrangement.spacedBy(2.mm)) {
        for (k in list) Chip(k.name, k.id == open, hue = hueOf(k.gender), off = Tone.white) { onOpen(k) }
    }
}

/** The map with every child on it, and the card of the one that is chosen. */
@Composable
fun MapPage(f: Family, first: String?) {
    val nav = LocalNav.current
    val view = remember { MapView() }
    val seen = f.children.filter { it.place != null }
    var open by rememberSaveable { mutableStateOf(first ?: seen.maxByOrNull { it.place!!.at }?.id ?: f.children.firstOrNull()?.id) }
    val k = f.child(open) ?: f.children.firstOrNull()
    LaunchedEffect(k?.id, k?.place, view.area.width > 0) { k?.place?.let { view.show(listOf(it)) } }
    Column(Modifier.fillMaxSize().background(LocalHue.current.tint)) {
        Box(Modifier.weight(1f).fillMaxWidth()) {
            TileMap(view, Modifier.fillMaxSize(), k?.place?.let { it to hueOf(k.gender) }) {
                for (c in seen.sortedBy { it.id == k?.id }) Pin(view, c.place!!, hueOf(c.gender), c.name, c.id == k?.id) { open = c.id }
            }
            Box(Modifier.statusBarsPadding().padding(3.mm)) { Kids(f.children, k?.id) { open = it.id } }
            ZoomButtons(view, Modifier.align(Alignment.BottomEnd).padding(3.mm))
        }
        Box(Modifier.column().align(Alignment.CenterHorizontally).padding(4.mm)) {
            if (k == null) Empty(s(R.string.no_children_yet))
            else Look(hueOf(k.gender)) {
                Card {
                    Line2(k, f.zone)
                    Gap(3)
                    Row(horizontalArrangement = Arrangement.spacedBy(3.mm)) {
                        LocateButton(k, Modifier.weight(1f))
                        Btn(s(R.string.history), Modifier.weight(1f), Ico.Clock, Kind.Quiet) { nav.go(P.Place, k.id) }
                    }
                }
            }
        }
        Tabs(2)
    }
}

/** Name, street and time of the last place. A press opens the map app of the phone. */
@Composable
private fun Line2(k: Child, zone: ZoneId) {
    val c = LocalContext.current
    val words = LocalWords.current
    val now by rememberNow()
    val p = k.place
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
        Avatar(LocalHue.current, 12f)
        Column(Modifier.weight(1f)) {
            Txt(k.name, Letter.Title, lines = 1)
            Txt(
                when {
                    !k.policy.place.on -> s(R.string.place_off)
                    p == null -> s(R.string.no_place)
                    else -> words.join(listOfNotNull(rememberStreet(p), words.ago(p.at, now)), names = true)
                },
                color = Tone.ink2,
            )
        }
        if (p != null) RoundBtn(Ico.Share, s(R.string.open_map), back = LocalHue.current.tint, front = LocalHue.current.deep) { c.openMap(p, k.name) }
    }
}

/** Asks the child's phone for its place now and waits up to a minute for the answer. */
@Composable
fun LocateButton(k: Child, modifier: Modifier = Modifier) {
    val hub = LocalHub.current
    val stage = LocalStage.current
    val work = rememberWork()
    val now by rememberNow(1000)
    var asked by rememberSaveable(k.id) { mutableLongStateOf(0) }
    val waiting = asked > 0 && (k.place?.at ?: 0) < asked - 30_000 && now - asked < 60_000
    val late = s(R.string.locate_late)
    LaunchedEffect(waiting) {
        if (!waiting && asked > 0) {
            if ((k.place?.at ?: 0) < asked - 30_000) stage.say(late)
            asked = 0
        }
    }
    // the line may be down: look for the answer a few times
    LaunchedEffect(waiting, now / 10_000) { if (waiting) hub.refresh() }
    Btn(s(R.string.locate), modifier, Ico.Place, busy = waiting || work.busy != null, enabled = k.phone != null && k.policy.place.on) {
        work.run { asked = hub.call("locate") { put("child", k.id) }.getValue("at").jsonPrimitive.double.toLong() }
    }
}

@Composable
fun PlacePage(f: Family, k: Child) {
    val words = LocalWords.current
    val stage = LocalStage.current
    val now by rememberNow()
    var r by remember(k.policy) { mutableStateOf(k.policy) }
    var back by rememberSaveable { mutableStateOf(0) }
    val title = s(R.string.place)
    RulePage(k, title, r, keepOpen = true) {
        Lines {
            Switch(title, r.place.on, s(R.string.place_note)) { r = r.copy(place = r.place.copy(on = it)) }
            if (r.place.on) {
                Rule()
                Column(Modifier.padding(horizontal = 3.mm, vertical = 2.mm), Arrangement.spacedBy(2.mm)) {
                    Txt(s(R.string.place_every), Letter.Card)
                    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.mm)) { for (m in listOf(15, 30, 60)) Chip(words.span(m), r.place.every == m, Modifier.weight(1f), side = 1f) { r = r.copy(place = r.place.copy(every = m)) } }
                }
            }
        }
        val (o, busy) = rememberAnswer("places", k.id, k.place)
        val all = remember(o) { o?.let { runCatching { visits(json.decodeFromJsonElement<List<Spot>>(it.getValue("places"))) }.getOrNull() } }
        Heading(s(R.string.places_before))
        val today = Instant.ofEpochMilli(now).atZone(f.zone).toLocalDate()
        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), Arrangement.spacedBy(2.mm)) {
            for (i in 0..6) Chip(if (i == 0) s(R.string.today) else if (i == 1) s(R.string.yesterday) else words.weekday(today.minusDays(i.toLong()).dayOfWeek.value % 7), back == i, off = Tone.white) { back = i }
        }
        val from = today.minusDays(back.toLong()).atStartOfDay(f.zone).toInstant().toEpochMilli()
        val to = today.minusDays(back - 1L).atStartOfDay(f.zone).toInstant().toEpochMilli()
        val shown = all?.filter { it.to >= from && it.from < to }?.reversed()
        when {
            shown == null -> if (busy) Loading() else Empty(s(R.string.not_loaded))
            shown.isEmpty() -> Empty(s(R.string.no_places_day))
            else -> Lines {
                shown.forEachIndexed { i, v ->
                    if (i > 0) Rule()
                    val time = if (v.to - v.from < 60_000) words.clock(v.from, f.zone) else s(R.string.from_to, words.clock(maxOf(v.from, from), f.zone), words.clock(minOf(v.to, to - 60_000), f.zone))
                    val street = rememberStreet(v.spot)
                    Line(street ?: time, if (street == null) null else time, Ico.Place, onClick = { stage.show { SpotSheet(k, v.spot, street ?: k.name, time) } })
                }
            }
        }
    }
}

@Composable
private fun ColumnScope.SpotSheet(k: Child, spot: Spot, title: String, time: String) {
    val c = LocalContext.current
    val stage = LocalStage.current
    val view = remember { MapView() }
    val hue = hueOf(k.gender)
    LaunchedEffect(view.area.width > 0) { view.show(listOf(spot)) }
    Look(hue) {
        TileMap(view, Modifier.fillMaxWidth().height(62.mm).clip(RoundedCornerShape(4.mm)), spot to hue) { Pin(view, spot, hue, k.name, true) {} }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Txt(title, Letter.Card, align = TextAlign.Center)
            if (time != title) Txt(time, color = Tone.ink2, align = TextAlign.Center)
        }
        Pair2(
            { Btn(s(R.string.open_map), it, Ico.Share) { c.openMap(spot, k.name) } },
            { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
        )
    }
}
