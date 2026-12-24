package com.familya.app

import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.put
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

@Serializable
data class UsageRow(val day: String, val pkg: String, val sec: Double)

@Serializable
data class Usage(val rows: List<UsageRow> = emptyList(), val names: Map<String, String> = emptyMap()) {
    /** Minutes of a whole day. */
    fun minutes(day: LocalDate) = ((rows.firstOrNull { it.pkg.isEmpty() && it.day == day.toString() }?.sec ?: 0.0) / 60).toInt()
    fun apps(day: LocalDate) = rows.filter { it.pkg.isNotEmpty() && it.day == day.toString() && it.sec >= 60 }.sortedByDescending { it.sec }
}

/** The lines behind the columns: at most four steps of a round number of hours or minutes. */
fun gridStep(top: Int): Int = listOf(15, 30, 60, 120, 180, 240, 360).first { top <= it * 4 || it == 360 }

@Composable
fun ReportPage(f: Family, first: String?) {
    val hub = LocalHub.current
    val c = LocalContext.current
    val words = LocalWords.current
    val now by rememberNow(60_000)
    var open by rememberSaveable { mutableStateOf(first ?: f.children.firstOrNull()?.id) }
    var back by rememberSaveable { mutableIntStateOf(0) }
    val k = f.child(open) ?: f.children.firstOrNull()
    Page(s(R.string.report), bar = { Tabs(1) }) {
        Offline()
        if (k == null) return@Page Empty(s(R.string.no_children_yet))
        Kids(f.children, k.id) { open = it.id; back = 0 }
        val (o, busy) = rememberAnswer("report", k.id, k.statusAt)
        val u = remember(o) { o?.let { runCatching { json.decodeFromJsonElement<Usage>(it) }.getOrNull() } }
        if (u == null) return@Page if (busy) Loading() else Empty(s(R.string.not_loaded))
        val today = Instant.ofEpochMilli(now).atZone(f.zone).toLocalDate()
        val day = today.minusDays(back.toLong())
        LaunchedEffect(k.id, o) { runCatching { Icons.load(c.applicationContext, hub, k.id, u.rows.filter { it.pkg.isNotEmpty() && it.sec >= 60 }.map { it.pkg }.distinct()) } }
        Look(hueOf(k.gender)) {
            Card(pad = 4f) {
                Txt(words.date(day, today), color = Tone.ink2)
                Txt(words.span(u.minutes(day)), Letter.Title)
                Gap(4)
                Columns(List(7) { today.minusDays(6L - it) }, u, 6 - back) { back = 6 - it }
                Gap(3)
                val week = (0L..6L).map { u.minutes(today.minusDays(it)) }.filter { it > 0 }
                val before = (7L..13L).map { u.minutes(today.minusDays(it)) }.filter { it > 0 }
                if (week.isNotEmpty()) Txt(s(R.string.daily_mean, words.span(week.average().toInt())) + if (before.size < 3) "" else "\n" + s(R.string.mean_before, words.span(before.average().toInt())), color = Tone.ink2)
            }
            val apps = u.apps(day)
            if (apps.isEmpty()) Empty(s(if (u.rows.isEmpty()) R.string.no_report else R.string.no_use_day))
            else {
                Heading(s(R.string.apps_of_day))
                Lines {
                    val most = apps.first().sec
                    apps.forEachIndexed { i, a ->
                        if (i > 0) Rule()
                        Row(Modifier.fillMaxWidth().padding(horizontal = 3.mm, vertical = 2.mm), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                            AppIcon(a.pkg)
                            Column(Modifier.weight(1f), Arrangement.spacedBy(1.mm)) {
                                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.mm), Alignment.CenterVertically) {
                                    Txt(u.names[a.pkg] ?: a.pkg, Letter.Card, modifier = Modifier.weight(1f), lines = 1)
                                    Txt(words.span((a.sec / 60).toInt()), Letter.Text)
                                }
                                Box(Modifier.fillMaxWidth((a.sec / most).toFloat().coerceIn(.02f, 1f)).height(1.4.mm).background(LocalHue.current.deep, CircleShape))
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Seven days as columns: one colour, the chosen day dark and the others light. A press anywhere in a day's strip chooses it. */
@Composable
private fun Columns(days: List<LocalDate>, u: Usage, open: Int, onOpen: (Int) -> Unit) {
    val words = LocalWords.current
    val hue = LocalHue.current
    val min = days.map(u::minutes)
    val step = gridStep(maxOf(min.max(), 45))
    val rows = ((min.max() + step - 1) / step).coerceAtLeast(2)
    val high = 32f
    Row(Modifier.fillMaxWidth()) {
        Box(Modifier.width(9.mm).height((high + 3).mm)) {
            for (i in 0..rows) Txt(words.axis(i * step), Letter.Min, Tone.ink2, Modifier.offset(y = (high - high * i / rows - .2f).mm), lines = 1)
        }
        Box(Modifier.weight(1f)) {
            Canvas(Modifier.fillMaxWidth().padding(top = 1.5.mm).height(high.mm)) {
                for (i in 0..rows) drawLine(Tone.line, Offset(0f, size.height * i / rows), Offset(size.width, size.height * i / rows), if (i == rows) 2f else 1f)
            }
            Row(Modifier.fillMaxWidth()) {
                days.forEachIndexed { i, d ->
                    val label = "${words.weekday(d.dayOfWeek.value % 7)}: ${words.span(min[i])}"
                    Column(Modifier.weight(1f).tap { onOpen(i) }.semantics { contentDescription = label; selected = i == open }, horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.padding(top = 1.5.mm).height(high.mm).fillMaxWidth(), Alignment.BottomCenter) {
                            if (min[i] > 0) Box(Modifier.width(3.8.mm).fillMaxHeight((min[i] / (rows * step).toFloat()).coerceAtLeast(.012f)).background(if (i == open) hue.deep else hue.light, RoundedCornerShape(topStart = .65.mm, topEnd = .65.mm)))
                        }
                        Gap(.8)
                        Txt(words.weekdayShort(d.dayOfWeek.value % 7), Letter.Min, if (i == open) Tone.ink else Tone.ink2, Modifier.wrapContentWidth(unbounded = true), align = TextAlign.Center)
                    }
                }
            }
        }
    }
}

// ---- the log ------------------------------------------------------------------------------------------
/** What happened, in words, and its icon. Who did it is told beside the time. */
fun eventText(c: Context, w: Words, e: Event): Pair<String, Ico> {
    fun t(id: Int, vararg a: Any) = c.getString(id, *a)
    val min = e.text("min")?.toDoubleOrNull()?.toInt() ?: 0
    val label = w.name(e.text("label") ?: "")
    return when (e.kind) {
        "join" -> t(R.string.e_join) to Ico.People
        "paired" -> t(R.string.e_paired, w.name(e.text("model") ?: "")) to Ico.Screen
        "unpaired" -> t(if (e.text("how") == "phone") R.string.e_unpaired_phone else R.string.e_unpaired) to Ico.Out
        "rules" -> t(R.string.e_rules, w.join((e.data["what"] as? JsonArray).orEmpty().map {
            t(when ((it as? JsonPrimitive)?.content) { "limit" -> R.string.screen_time; "sleep" -> R.string.sleep; "study" -> R.string.study; "approve" -> R.string.approve_new; "web" -> R.string.web; "shorts" -> R.string.shorts; "place" -> R.string.place; else -> R.string.protection })
        })) to Ico.Gear
        "lock" -> t(R.string.e_lock) to Ico.Lock
        "unlock" -> t(R.string.e_unlock) to Ico.Check
        "grant" -> t(R.string.e_grant, w.minutes(min)) to Ico.More
        "answer" -> t(if (e.text("ok") == "true") R.string.e_yes else R.string.e_no, if (e.text("ask") == "app") label else if (min > 0) w.minutes(min) else t(R.string.extra_time)) to Ico.Approve
        "app" -> t(R.string.e_app, label, t(when (e.text("mode")) { "no" -> R.string.m_no; "always" -> R.string.m_always; else -> R.string.m_ok })) to Ico.Apps
        "ask" -> t(R.string.e_ask, if (e.text("ask") == "app") label else w.minutes(min)) to Ico.More
        "app-new" -> t(R.string.e_app_new, label) to Ico.Apps
        "app-del" -> t(R.string.e_app_del, label) to Ico.Trash
        "up" -> t(R.string.e_up) to Ico.Refresh
        "off" -> t(R.string.e_off, guardName(c, e.text("what") ?: "")) to Ico.Warn
        "on" -> t(R.string.e_on, guardName(c, e.text("what") ?: "")) to Ico.Shield
        "code" -> when (e.text("use")) {
            "time" -> t(R.string.e_code_time, w.minutes(min))
            "leave" -> t(R.string.e_code_leave)
            else -> t(R.string.e_code)
        } to Ico.Key
        "clock" -> t(R.string.e_clock) to Ico.Clock
        "soon" -> t(R.string.e_soon, w.minutes(min)) to Ico.Clock
        "guard" -> t(if (e.text("what") == "remove") R.string.e_remove else R.string.e_guard) to Ico.Shield
        else -> e.kind to Ico.Info
    }
}

@Composable
fun LogPage(f: Family, k: Child?) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val words = LocalWords.current
    val now by rememberNow()
    var list by remember { mutableStateOf<List<Event>?>(null) }
    var end by remember { mutableStateOf(false) }
    val state = rememberLazyListState()
    suspend fun more(before: Double?) = runCatching {
        json.decodeFromJsonElement<List<Event>>(hub.call("log") { if (before != null) put("before", before.toLong()); if (k != null) put("child", k.id) }.getValue("events"))
    }.getOrNull()
    // new events come in at the top, older ones when the end of the list is near
    LaunchedEffect(f.last) {
        val new = more(null) ?: return@LaunchedEffect run { if (list == null) list = emptyList() }
        if (list == null) end = new.size < 60
        list = (new + list.orEmpty()).distinctBy { it.id }.sortedByDescending { it.id }
    }
    val near by remember { derivedStateOf { (state.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0) > (list?.size ?: 0) - 8 } }
    LaunchedEffect(near, list?.size) {
        val l = list
        if (!near || end || l.isNullOrEmpty()) return@LaunchedEffect
        val old = more(l.last().id.toDouble()) ?: return@LaunchedEffect
        end = old.size < 60
        list = (l + old).distinctBy { it.id }
    }
    Page(s(R.string.log), nav::back, scroll = false) {
        val l = list
        if (l == null) Loading() else if (l.isEmpty()) Empty(s(R.string.log_none))
        else LazyColumn(Modifier.fillMaxSize(), state, PaddingValues(bottom = 6.mm + WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding())) {
            itemsIndexed(l, { _, e -> e.id }) { i, e ->
                val day = words.date(e.at, now, f.zone)
                val firstOfDay = i == 0 || words.date(l[i - 1].at, now, f.zone) != day
                val lastOfDay = i == l.lastIndex || words.date(l[i + 1].at, now, f.zone) != day
                if (firstOfDay) Txt(day, Letter.Card, modifier = Modifier.padding(top = if (i == 0) 0.mm else 4.mm, bottom = 2.mm))
                Column(Modifier.background(Tone.white, RoundedCornerShape(topStart = if (firstOfDay) 4.mm else 0.mm, topEnd = if (firstOfDay) 4.mm else 0.mm, bottomStart = if (lastOfDay) 4.mm else 0.mm, bottomEnd = if (lastOfDay) 4.mm else 0.mm))) {
                    val kid = f.child(e.child)
                    val (text, icon) = eventText(LocalContext.current, words, e)
                    val who = listOfNotNull(if (k == null) kid?.name else null, words.clock(e.at, f.zone), e.text("by")?.let { s(R.string.by, words.name(it)) })
                    Line(text, words.join(who, names = true), icon, kid?.let { hueOf(it.gender) } ?: Orange)
                    if (!lastOfDay) Rule()
                }
            }
        }
    }
}
