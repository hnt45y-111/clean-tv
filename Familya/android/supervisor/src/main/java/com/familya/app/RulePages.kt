package com.familya.app

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.put
import java.net.IDN

/** A page that edits part of the rules: the save button appears with the first change and leaves the page when it is done. */
@Composable
fun RulePage(k: Child, title: String, edited: Rules, keepOpen: Boolean = false, content: @Composable ColumnScope.() -> Unit) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val work = rememberWork()
    val saved = s(R.string.saved)
    Page(title, nav::back, foot = if (edited == k.policy) null else ({
        Btn(s(R.string.save), Modifier.fillMaxWidth(), busy = work.busy != null) {
            work.run(done = saved) {
                hub.call("rules") { put("child", k.id); put("policy", json.encodeToJsonElement(edited)) }
                if (!keepOpen) nav.back()
            }
        }
    }), content = content)
}

@Composable
fun Switch(title: String, on: Boolean, note: String? = null, icon: Ico? = null, onChange: (Boolean) -> Unit) = Line(title, note, icon, onClick = { onChange(!on) }, end = { Toggle(on, title, onChange = onChange) })

private fun shorter(m: Int) = if (m >= NO_LIMIT) 720 else (m - 15).coerceAtLeast(0)
private fun longer(m: Int) = if (m >= 720) NO_LIMIT else m + 15

@Composable
fun LimitPage(k: Child) {
    val words = LocalWords.current
    val hue = LocalHue.current
    var r by remember(k.policy) { mutableStateOf(k.policy) }
    var same by remember { mutableStateOf(k.policy.limit.min.distinct().size == 1) }
    fun set(l: Limit) { r = r.copy(limit = l) }
    RulePage(k, s(R.string.screen_time), r) {
        Lines { Switch(s(R.string.daily_limit), r.limit.on, s(R.string.daily_limit_note)) { set(r.limit.copy(on = it)) } }
        if (r.limit.on) {
            Lines {
                Switch(s(R.string.same_all), same) {
                    same = it
                    if (it) set(r.limit.copy(min = List(7) { r.limit.min[0] }))
                }
                if (!same) for (d in WEEK) {
                    Rule()
                    Row(Modifier.fillMaxWidth().padding(horizontal = 3.mm, vertical = 1.5.mm), Arrangement.spacedBy(2.mm), Alignment.CenterVertically) {
                        Txt(words.weekday(d), Letter.Card, modifier = Modifier.width(14.mm), lines = 1)
                        fun put(m: Int) = set(r.limit.copy(min = r.limit.min.toMutableList().also { it[d] = m }))
                        RoundBtn(Ico.Minus, s(R.string.less), back = hue.tint, front = hue.deep) { put(shorter(r.limit.min[d])) }
                        Txt(limitText(r.limit.min[d]), Letter.Text, modifier = Modifier.weight(1f), align = TextAlign.Center)
                        RoundBtn(Ico.Plus, s(R.string.more), back = hue.tint, front = hue.deep) { put(longer(r.limit.min[d])) }
                    }
                }
            }
            if (same) Card(pad = 4f) {
                Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(4.mm), Alignment.CenterHorizontally) {
                    val m = r.limit.min[0]
                    Figure(40f, hue.deep, hue.empty, if (m >= NO_LIMIT) 1f else m / 480f)
                    Stepper(limitText(m), { set(r.limit.copy(min = List(7) { shorter(m) })) }, { set(r.limit.copy(min = List(7) { longer(m) })) })
                    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.mm)) { for (h in 1..3) Chip(words.span(h * 60), m == h * 60, Modifier.weight(1f), side = 1f) { set(r.limit.copy(min = List(7) { h * 60 })) } }
                }
            }
        }
    }
}

/** The week begins on Sunday here, as at school. */
val WEEK = 0..6

/** Hours, minutes and half of the day as three wheels. */
@Composable
fun TimeWheels(value: Int, onValue: (Int) -> Unit) {
    var h by remember { mutableIntStateOf(value / 60 % 12) }
    var m by remember { mutableIntStateOf(value % 60 / 5) }
    var half by remember { mutableIntStateOf(value / 720) }
    fun tell() = onValue(half * 720 + h * 60 + m * 5)
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.mm), Alignment.CenterVertically) {
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Row(Modifier.weight(2f), Arrangement.spacedBy(1.mm), Alignment.CenterVertically) {
                Wheel(List(12) { "${if (it == 0) 12 else it}" }, h, Modifier.weight(1f)) { h = it; tell() }
                Txt(":", Letter.Title)
                Wheel(List(12) { (it * 5).toString().padStart(2, '0') }, m, Modifier.weight(1f)) { m = it; tell() }
            }
        }
        Wheel(listOf(s(R.string.am), s(R.string.pm)), half, Modifier.weight(1.1f)) { half = it; tell() }
    }
}

/** From – to: one of the two is on the wheels at a time. */
@Composable
fun ColumnScope.RangeSheet(title: String, first: String, second: String, from: Int, to: Int, onDone: (Int, Int) -> Unit) {
    val stage = LocalStage.current
    val words = LocalWords.current
    var a by remember { mutableIntStateOf(from) }
    var b by remember { mutableIntStateOf(to) }
    var end by remember { mutableStateOf(false) }
    Txt(title, Letter.Title, align = TextAlign.Center)
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.mm)) {
        for ((i, label) in listOf(first, second).withIndex()) Column(Modifier.weight(1f), Arrangement.spacedBy(1.mm), Alignment.CenterHorizontally) {
            Txt(label, color = Tone.ink2)
            Chip(words.clock(if (i == 0) a else b), end == (i == 1), Modifier.fillMaxWidth()) { end = i == 1 }
        }
    }
    key(end) { TimeWheels(if (end) b else a) { if (end) b = it else a = it } }
    Pair2(
        { Btn(s(R.string.ok), it, Ico.Check) { onDone(a, b); stage.hide() } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}

@Composable
fun SleepPage(k: Child) {
    val words = LocalWords.current
    val stage = LocalStage.current
    var r by remember(k.policy) { mutableStateOf(k.policy) }
    var same by remember { mutableStateOf(k.policy.sleep.days.distinct().size == 1) }
    fun set(d: List<List<Int>?>) { r = r.copy(sleep = r.sleep.copy(days = d)) }
    val title = s(R.string.sleep)
    val (goes, wakes) = s(R.string.goes_to_bed) to s(R.string.wakes_up)
    fun edit(now: List<Int>, name: String, onDone: (List<Int>) -> Unit) = stage.show { RangeSheet(name, goes, wakes, now[0], now[1]) { a, b -> onDone(listOf(a, b)) } }
    RulePage(k, title, r) {
        Lines { Switch(title, r.sleep.on, s(R.string.sleep_note)) { r = r.copy(sleep = r.sleep.copy(on = it)) } }
        if (r.sleep.on) Lines {
            val usual = r.sleep.days.firstNotNullOfOrNull { it } ?: listOf(1290, 420)
            Switch(s(R.string.same_night), same) {
                same = it
                if (it) set(List(7) { usual })
            }
            Rule()
            if (same) Line(s(R.string.every_night), s(R.string.from_to, words.clock(usual[0]), words.clock(usual[1])), onClick = { edit(usual, title) { t -> set(List(7) { t }) } })
            else for (d in WEEK) {
                if (d > 0) Rule()
                val name = s(R.string.night_of, words.weekday(d))
                val t = r.sleep.days[d]
                fun put(v: List<Int>?) = set(r.sleep.days.toMutableList().also { it[d] = v })
                Line(name, t?.let { s(R.string.from_to, words.clock(it[0]), words.clock(it[1])) } ?: s(R.string.no_bedtime), onClick = { edit(t ?: usual, name) { v -> put(v) } }, end = { Toggle(t != null, name) { put(if (it) usual else null) } })
            }
        }
        Txt(s(R.string.sleep_after), color = Tone.ink2)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun StudyPage(k: Child) {
    val nav = LocalNav.current
    val words = LocalWords.current
    val stage = LocalStage.current
    var r by remember(k.policy) { mutableStateOf(k.policy) }
    val title = s(R.string.study)
    val (from, to) = s(R.string.from) to s(R.string.to)
    RulePage(k, title, r) {
        val t = r.study
        Lines { Switch(title, t.on, s(R.string.study_note)) { r = r.copy(study = t.copy(on = it)) } }
        if (t.on) {
            Lines { Line(s(R.string.from_to, words.clock(t.from), words.clock(t.to)), s(R.string.study_time), Ico.Clock, onClick = { stage.show { RangeSheet(title, from, to, t.from, t.to) { a, b -> r = r.copy(study = r.study.copy(from = a, to = b)) } } }) }
            Heading(s(R.string.study_days))
            FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.mm), Arrangement.spacedBy(2.mm)) {
                for (d in WEEK) Chip(words.weekday(d), d in t.days, off = Tone.white) { r = r.copy(study = t.copy(days = if (d in t.days) t.days - d else (t.days + d).sorted())) }
            }
            Lines { Line(s(R.string.study_apps), s(R.string.study_apps_note), Ico.Apps, onClick = { nav.go(P.Apps, k.id) }) }
        }
    }
}

/** "https://www.Example.com/a" → example.com; null when it is not a site. */
fun site(raw: String): String? {
    val host = raw.trim().lowercase().substringAfter("://").substringBefore('/').substringBefore('?').substringBefore(':').removePrefix("www.").trim('.')
    val ascii = runCatching { IDN.toASCII(host) }.getOrNull() ?: return null
    return ascii.takeIf { Regex("^([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\\.)+[a-z0-9-]{2,63}$").matches(it) && it.length <= 120 }
}

@Composable
fun WebPage(k: Child) {
    var r by remember(k.policy) { mutableStateOf(k.policy) }
    val w = r.web
    fun set(v: Web) { r = r.copy(web = v) }
    RulePage(k, s(R.string.web), r) {
        Lines {
            Switch(s(R.string.web_family), w.on, s(R.string.web_family_note)) { set(w.copy(on = it)) }
            if (w.on) {
                Rule()
                Switch(s(R.string.web_safe), w.safe, s(R.string.web_safe_note)) { set(w.copy(safe = it)) }
                Rule()
                Switch(s(R.string.web_yt), w.yt, s(R.string.web_yt_note)) { set(w.copy(yt = it)) }
            }
        }
        if (w.on) {
            Sites(s(R.string.web_block), w.block, Sign.Stop) { set(w.copy(block = it, allow = w.allow - it.toSet())) }
            Sites(s(R.string.web_allow), w.allow, Sign.Ok) { set(w.copy(allow = it, block = w.block - it.toSet())) }
        }
    }
}

/** Short videos. The app they are in stays open. */
@Composable
fun ShortsPage(k: Child) {
    var r by remember(k.policy) { mutableStateOf(k.policy) }
    RulePage(k, s(R.string.shorts), r) {
        Lines { Switch(s(R.string.shorts_yt), "yt" in r.shorts, s(R.string.shorts_yt_note)) { on -> r = r.copy(shorts = if (on) r.shorts + "yt" else r.shorts - "yt") } }
        TooOld(k, TELLS)
    }
}

/** What the child's app has learned only with version [build] says so as long as an older one runs there. */
@Composable
fun TooOld(k: Child, build: Int) {
    val nav = LocalNav.current
    if (k.phone == null || (k.status?.build ?: 0) >= build) return
    Card(onClick = { nav.go(P.Updates) }) {
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
            SignMark(Sign.Wait, 7f)
            Txt(s(R.string.too_old), modifier = Modifier.weight(1f))
            Icon(Ico.Next, 4f, Tone.ink2)
        }
    }
}

@Composable
private fun Sites(title: String, list: List<String>, sign: Sign, onList: (List<String>) -> Unit) {
    val stage = LocalStage.current
    var text by remember { mutableStateOf("") }
    val wrong = s(R.string.not_a_site)
    val remove = s(R.string.remove)
    fun add() {
        if (text.isBlank()) return
        val d = site(text) ?: return stage.say(wrong)
        if (d !in list) onList((list + d).take(200))
        text = ""
    }
    Heading(title)
    Lines {
        for (d in list) {
            Line(d, lead = { SignMark(sign, 6f) }, end = { RoundBtn(Ico.Cross, remove, back = Tone.white, front = Tone.ink2) { onList(list - d) } })
            Rule()
        }
        Row(Modifier.padding(horizontal = 3.mm, vertical = 2.mm), Arrangement.spacedBy(2.mm), Alignment.CenterVertically) {
            Field(text, { text = it }, "example.com", Modifier.weight(1f), KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Done, autoCorrectEnabled = false), KeyboardActions { add() }, ltr = true)
            RoundBtn(Ico.Plus, s(R.string.add), onClick = ::add)
        }
    }
}
