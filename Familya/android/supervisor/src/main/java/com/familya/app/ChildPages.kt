package com.familya.app

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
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
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size as Area
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.serialization.json.double
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.time.Instant

/** Boy or girl: two figures in their colours. */
@Composable
private fun Gender(value: String, onValue: (String) -> Unit) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(4.mm)) {
    for (g in listOf("boy", "girl")) {
        val hue = hueOf(g)
        val on = value == g
        val name = s(if (g == "boy") R.string.boy else R.string.girl)
        Column(
            Modifier.weight(1f).clip(RoundedCornerShape(4.mm)).background(if (on) hue.deep else Tone.white).tap { onValue(g) }.semantics { contentDescription = name }.padding(top = 5.mm),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Txt(name, Letter.Title, if (on) Tone.white else hue.text)
            Gap(3)
            Figure(26f, if (on) Tone.white else hue.deep)
        }
    }
}

@Composable
fun AddPage() {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val work = rememberWork()
    var name by rememberSaveable { mutableStateOf("") }
    var gender by rememberSaveable { mutableStateOf("") }
    Look(if (gender.isEmpty()) Orange else hueOf(gender)) {
        Page(s(R.string.add_child), nav::back, foot = {
            Btn(s(R.string.next), Modifier.fillMaxWidth(), busy = work.busy != null) {
                if (name.isBlank() || gender.isEmpty()) return@Btn stage.say(words.error("missing"))
                work.run {
                    val id = hub.call("child-add") { put("name", name); put("gender", gender) }.getValue("child").jsonPrimitive.content
                    nav.back()
                    nav.go(P.Pair, id)
                }
            }
        }) {
            Field(name, { name = it.take(30) }, s(R.string.child_name), keyboard = KeyboardOptions(capitalization = KeyboardCapitalization.Words))
            Gender(gender) { gender = it }
            Txt(s(R.string.gender_note), color = Tone.ink2)
        }
    }
}

/** The code for the child's phone. The page closes by itself as soon as that phone has used it. */
@Composable
fun PairPage(k: Child) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val work = rememberWork()
    var code by rememberSaveable { mutableStateOf("") }
    var until by rememberSaveable { mutableLongStateOf(0) }
    val before = rememberSaveable { k.phone?.since ?: -1L }
    val now by rememberNow(1000)
    val left = ((until - now) / 1000).coerceAtLeast(0)
    fun fresh() = work.run {
        val r = hub.call("pair-code") { put("child", k.id) }
        code = r.getValue("code").jsonPrimitive.content
        until = r.getValue("until").jsonPrimitive.double.toLong()
    }
    LaunchedEffect(Unit) { if (left == 0L) fresh() }
    val paired = s(R.string.paired_now, words.name(k.name))
    LaunchedEffect(k.phone) {
        // a phone that was already connected when the page opened is not the new one
        if (k.phone != null && k.phone.since != before) {
            stage.say(paired)
            nav.leave(P.Pair)
            if (nav.top.page != P.Child) nav.go(P.Child, k.id)
        }
    }
    Page(s(R.string.pair_phone_of, words.name(k.name)), nav::back) {
        Card(pad = 4f) {
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Txt(s(R.string.pair_code), color = Tone.ink2)
                Box(Modifier.height(17.mm), Alignment.Center) {
                    when {
                        work.busy != null -> Spinner(8f)
                        left > 0 -> CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) { Txt(code.take(4) + " " + code.drop(4), Letter.Num, LocalHue.current.text, lines = 1) }
                        else -> Txt(s(R.string.code_over), Letter.Card, Tone.ink2)
                    }
                }
                if (left > 0 && work.busy == null) Txt(s(R.string.code_until, "${left / 60}:${(left % 60).toString().padStart(2, '0')}"), color = Tone.ink2)
                else if (work.busy == null) Btn(s(R.string.new_code), Modifier.fillMaxWidth(), Ico.Refresh, Kind.Quiet, 9f, onClick = ::fresh)
            }
        }
        Card(pad = 4f) {
            for ((i, t) in listOf(R.string.pair_1, R.string.pair_2, R.string.pair_3).withIndex()) {
                if (i > 0) Gap(3)
                Row(horizontalArrangement = Arrangement.spacedBy(3.mm)) {
                    Box(Modifier.size(7.mm).background(LocalHue.current.tint, CircleShape), Alignment.Center) { Txt("${i + 1}", Letter.Card, LocalHue.current.text) }
                    Txt(s(t), modifier = Modifier.weight(1f).padding(top = 1.mm))
                }
            }
        }
    }
}

/** Names of the protections on a child's phone, by what they do. */
fun guardName(c: Context, key: String): String = c.getString(
    when (key) {
        "reader" -> R.string.g_reader
        "admin" -> R.string.g_admin
        "web" -> R.string.g_web
        "place" -> R.string.g_place
        "note" -> R.string.g_note
        "battery" -> R.string.g_battery
        "dns" -> R.string.g_dns
        "saver" -> R.string.g_saver
        "auto" -> R.string.g_auto
        "popups" -> R.string.g_popups
        "install" -> R.string.g_install
        else -> R.string.g_other
    },
)

@Composable
fun ChildPage(f: Family, k: Child) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val words = LocalWords.current
    val stage = LocalStage.current
    val c = LocalContext.current
    val work = rememberWork()
    val hue = LocalHue.current
    val now by rememberNow(if (k.late) 1_000 else 10_000)
    val zone = f.zone
    val v = k.verdict(zone, now)
    val today = Instant.ofEpochMilli(now).atZone(zone).dayOfWeek.value % 7
    fun open(p: P) = nav.go(p, k.id)
    LaunchedEffect(k.id) { hub.refresh(fresh = true) }
    Page(k.name, nav::back) {
        Offline()
        Card {
            Row(horizontalArrangement = Arrangement.spacedBy(4.mm), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(22.mm, 32.mm).background(hue.tint, RoundedCornerShape(2.mm)), Alignment.BottomCenter) { Figure(28f, hue.deep, hue.empty, if (k.phone == null) 0f else v.level) }
                Column(Modifier.weight(1f)) {
                    val (sign, text) = stateText(c, words, k, v, now)
                    if (sign == null && v.left != null) {
                        Txt("${(v.left!! + 59) / 60}", Letter.Num, hue.text, lines = 1, line = 1.2f)
                        Txt(words.left((v.left!! + 59) / 60), Letter.Card)
                    } else {
                        if (sign != null) SignMark(sign, 7f)
                        Gap(1.5)
                        Txt(text, Letter.Title)
                    }
                    val note = when {
                        k.phone == null -> null
                        v.mode == Mode.LOCK && !k.lock?.by.isNullOrEmpty() -> s(R.string.locked_by, words.name(k.lock!!.by))
                        v.until != null && v.mode != Mode.LIMIT -> s(R.string.opens_at, words.clock(v.until!!, zone))
                        v.pass != null -> s(R.string.pass_until, words.clock(v.pass!!, zone))
                        else -> s(R.string.used_today, words.span(k.used(zone, now) / 60))
                    }
                    if (note != null) Txt(note, color = Tone.ink2)
                }
            }
            Gap(3)
            if (k.phone == null) Btn(s(R.string.pair_phone), Modifier.fillMaxWidth(), Ico.Screen) { open(P.Pair) }
            else Row(horizontalArrangement = Arrangement.spacedBy(3.mm)) {
                LockButton(k, Modifier.weight(1f), 11f, work, hub, stage)
                Btn(s(R.string.extra_time), Modifier.weight(1f), Ico.More, Kind.Quiet) { stage.show { MoreTime(k) } }
            }
        }
        val st = k.status
        if (k.phone != null && st != null && st.off.isNotEmpty()) Card(onClick = { open(P.Check) }) {
            Row(horizontalArrangement = Arrangement.spacedBy(3.mm)) {
                SignMark(Sign.Stop, 7f)
                Column(Modifier.weight(1f)) {
                    Txt(s(R.string.off_title), Letter.Card)
                    Txt(words.join(st.off.map { guardName(c, it) }), color = Tone.ink)
                    Txt(s(R.string.off_text), color = Tone.ink2)
                }
            }
        }
        if (k.phone != null) Card(onClick = { open(P.Device) }) {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(4.mm), Alignment.CenterVertically) {
                Fact(Ico.Clock, k.statusAt?.let { if (now - it < 7 * 60_000 && st?.screen == true) s(R.string.online) else words.ago(it, now) } ?: s(R.string.no_contact), Modifier.weight(1f))
                st?.battery?.let { Fact(Ico.Battery, "$it%" + if (st.charging) " +" else "") }
                Icon(Ico.Next, 4f, Tone.ink2)
            }
        }
        val p = k.policy
        val off = s(R.string.off)
        Lines {
            Line(s(R.string.screen_time), when {
                !p.limit.on -> s(R.string.no_limit)
                p.limit.min.distinct().size == 1 -> s(R.string.every_day, limitText(p.limit.min[0]))
                else -> s(R.string.today_is, limitText(p.limit.min[today]))
            }, Ico.Screen, onClick = { open(P.Limit) })
            Rule()
            val night = p.sleep.days[today]
            Line(s(R.string.sleep), if (!p.sleep.on) off else night?.let { s(R.string.from_to, words.clock(it[0]), words.clock(it[1])) } ?: s(R.string.no_bedtime), Ico.Sleep, onClick = { open(P.Sleep) })
            Rule()
            Line(s(R.string.study), if (!p.study.on) off else s(R.string.from_to, words.clock(p.study.from), words.clock(p.study.to)), Ico.Book, onClick = { open(P.Study) })
        }
        Lines {
            Line(s(R.string.apps), s(if (p.approve) R.string.apps_ask else R.string.apps_free), Ico.Apps, onClick = { open(P.Apps) })
            Rule()
            Line(s(R.string.shorts), s(if ("yt" in p.shorts) R.string.shorts_no else R.string.shorts_ok), Ico.Video, onClick = { open(P.Shorts) })
            Rule()
            Line(s(R.string.web), if (p.web.on) s(R.string.web_on) else off, Ico.Web, onClick = { open(P.Web) })
            Rule()
            Line(s(R.string.place), if (!p.place.on) off else k.place?.let { s(R.string.last_place, words.ago(it.at, now)) } ?: s(R.string.no_place), Ico.Place, onClick = { open(P.Place) })
        }
        Lines {
            Line(s(R.string.report), icon = Ico.Report, onClick = { nav.tab(P.Report, k.id) })
            Rule()
            Line(s(R.string.log), icon = Ico.Bell, onClick = { open(P.Log) })
            Rule()
            Line(s(R.string.code), s(R.string.code_short), Ico.Key, onClick = { open(P.Code) })
            Rule()
            Line(s(R.string.check), s(R.string.check_note), Ico.Shield, onClick = { open(P.Check) })
            Rule()
            Line(s(R.string.phone_and_name), k.phone?.model, Ico.Gear, onClick = { open(P.Device) })
        }
    }
}

@Composable
private fun Fact(icon: Ico, text: String, modifier: Modifier = Modifier) = Row(modifier, Arrangement.spacedBy(1.5.mm), Alignment.CenterVertically) {
    Icon(icon, 5f)
    Txt(text)
}

@Composable
fun limitText(min: Int): String = if (min >= NO_LIMIT) s(R.string.no_limit) else if (min == 0) s(R.string.closed_day) else LocalWords.current.span(min)

/** The six digits that open the supervisor's part of the child's phone, with the time they still have. */
@Composable
fun CodePage(k: Child) {
    val nav = LocalNav.current
    val now by rememberNow(500)
    val hue = LocalHue.current
    val code = remember(k.secret, now / Code.STEP) { Code.now(k.secret, now) }
    val rest = 1f - (now % Code.STEP) / Code.STEP.toFloat()
    Page(s(R.string.code), nav::back) {
        Card(pad = 4f) {
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) { Txt(code.take(3) + " " + code.drop(3), Letter.Num, hue.text, lines = 1) }
                Gap(2)
                Box(Modifier.fillMaxWidth().height(2.mm).drawBehind {
                    val y = size.height / 2
                    drawLine(hue.empty, Offset(y, y), Offset(size.width - y, y), size.height, StrokeCap.Round)
                    if (rest > .01f) drawLine(hue.deep, Offset(size.width - y, y), Offset(size.width - y - (size.width - 2 * y) * rest, y), size.height, StrokeCap.Round)
                })
            }
        }
        Txt(s(R.string.code_text, LocalWords.current.name(k.name)), line = 1.5f)
        Txt(s(R.string.code_text2), color = Tone.ink2, line = 1.5f)
    }
}

/** Name and colour of the child, its phone, and the ways out. */
@Composable
fun DevicePage(k: Child) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val work = rememberWork()
    val now by rememberNow()
    var name by rememberSaveable { mutableStateOf(k.name) }
    var gender by rememberSaveable { mutableStateOf(k.gender) }
    val saved = s(R.string.saved)
    val changed = name.isNotBlank() && (name.trim() != k.name || gender != k.gender)
    Page(s(R.string.phone_and_name), nav::back, foot = if (!changed) null else ({
        Btn(s(R.string.save), Modifier.fillMaxWidth(), busy = work.busy != null) { work.run(done = saved) { hub.call("child-edit") { put("child", k.id); put("name", name); put("gender", gender) } } }
    })) {
        Field(name, { name = it.take(30) }, s(R.string.child_name))
        Gender(gender) { gender = it }
        Lines {
            Switch(s(R.string.guard_rule), k.policy.guard, s(R.string.guard_note)) { on -> work.run(done = saved) { hub.call("rules") { put("child", k.id); put("policy", json.encodeToJsonElement(k.policy.copy(guard = on))) } } }
        }
        Lines {
            val p = k.phone
            Line(p?.model ?: s(R.string.not_paired), p?.let { listOfNotNull(it.android?.let { a -> "Android $a" }, s(R.string.last_contact, words.ago(k.statusAt ?: it.seen, now))).joinToString("\n") }, Ico.Screen)
            Rule()
            Line(s(if (p == null) R.string.pair_phone else R.string.pair_other), icon = Ico.Refresh, onClick = { nav.go(P.Pair, k.id) })
            if (p != null) {
                Rule()
                Line(s(R.string.unpair), s(R.string.unpair_note), Ico.Out, onClick = { stage.show { Sure(R.string.unpair_sure, R.string.unpair, Ico.Out) { hub.call("unpair") { put("child", k.id) } } } })
            }
            Rule()
            Line(s(R.string.remove_child), s(R.string.remove_note), Ico.Trash, onClick = { stage.show { Sure(R.string.remove_sure, R.string.remove, Ico.Trash) { hub.call("child-remove") { put("child", k.id) } } } })
        }
    }
}

/** Asks once more before something that cannot be taken back. */
@Composable
fun ColumnScope.Sure(question: Int, button: Int, icon: Ico, job: suspend () -> Unit) {
    val stage = LocalStage.current
    val work = rememberWork()
    Txt(s(question), Letter.Title, align = TextAlign.Center, modifier = Modifier.padding(bottom = 3.mm))
    Pair2(
        { Btn(s(button), it, icon, Kind.Stop, busy = work.busy != null) { work.run { job(); stage.hide() } } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}
