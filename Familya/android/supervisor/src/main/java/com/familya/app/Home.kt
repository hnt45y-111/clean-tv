package com.familya.app

import android.Manifest
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.serialization.json.put
import java.time.ZoneId
import java.util.UUID

@Composable
fun Tabs(open: Int) {
    val nav = LocalNav.current
    Bar(listOf(Ico.Home to s(R.string.tab_home), Ico.Report to s(R.string.tab_report), Ico.Place to s(R.string.tab_place), Ico.Gear to s(R.string.tab_settings)), open) { nav.tab(P.entries[it], nav.top.child) }
}

@Composable
fun HomePage(f: Family) {
    val nav = LocalNav.current
    val now by rememberNow(if (f.children.any { it.late }) 1_000 else 10_000)
    Page(s(R.string.devices), action = { RoundBtn(Ico.Plus, s(R.string.add_child)) { nav.go(P.Add) } }, bar = { Tabs(0) }) {
        Offline()
        AllowNotices()
        NewVersion(f)
        if (f.children.isEmpty()) NoChildren()
        for (k in f.children) ChildCard(f.zone, k, now)
        if (f.requests.isNotEmpty()) {
            Heading(s(if (f.requests.size == 1) R.string.new_request else R.string.new_requests))
            for (r in f.requests) f.child(r.child)?.let { RequestCard(r, it) }
        }
    }
}

/** A quiet line while the server cannot be reached; what is shown is then the last known state. */
@Composable
fun Offline() {
    val hub = LocalHub.current
    val trouble by hub.trouble.collectAsStateWithLifecycle()
    trouble?.let { code ->
        Card(onClick = { hub.refresh() }) {
            Row(horizontalArrangement = Arrangement.spacedBy(3.mm), verticalAlignment = Alignment.CenterVertically) {
                SignMark(Sign.Wait, 6f)
                Txt(LocalWords.current.error(code), Letter.Text, modifier = Modifier.weight(1f))
                Icon(Ico.Refresh, 5f, Tone.ink2)
            }
        }
    }
}

@Composable
fun AllowNotices() {
    val c = LocalContext.current
    var ok by remember { mutableStateOf(Alerts.allowed(c)) }
    var asked by remember { mutableIntStateOf(0) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { ok = Alerts.allowed(c) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok = Alerts.allowed(c); asked++ }
    if (ok) return
    Card {
        Row(horizontalArrangement = Arrangement.spacedBy(3.mm)) {
            Tile(Ico.Bell)
            Column(Modifier.weight(1f)) {
                Txt(s(R.string.notices_title), Letter.Card)
                Txt(s(R.string.notices_text), color = Tone.ink2)
            }
        }
        Gap(3)
        Btn(s(R.string.turn_on), Modifier.fillMaxWidth(), kind = Kind.Quiet, height = 9f) {
            if (Build.VERSION.SDK_INT >= 33 && asked == 0) ask.launch(Manifest.permission.POST_NOTIFICATIONS)
            else c.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
    }
}

@Composable
private fun NoChildren() {
    val nav = LocalNav.current
    Card(pad = 4f) {
        Column(Modifier.fillMaxWidth().padding(top = 3.mm), horizontalAlignment = Alignment.CenterHorizontally) {
            Roof(22f, 3.5f, Orange.deep)
            Row(horizontalArrangement = Arrangement.spacedBy(3.mm), verticalAlignment = Alignment.Bottom) {
                Figure(17f, Pink.deep)
                Figure(24f, Orange.deep, kid = false)
                Figure(17f, Blue.deep)
            }
            Gap(5)
            Txt(s(R.string.no_children), Letter.Title, align = TextAlign.Center)
            Gap(1)
            Txt(s(R.string.no_children_text), color = Tone.ink2, align = TextAlign.Center)
            Gap(5)
            Btn(s(R.string.add_child), Modifier.fillMaxWidth(), Ico.Plus) { nav.go(P.Add) }
        }
    }
}

/** What the child's phone does now, in one short line, with a sign when it is not free. */
fun stateText(c: Context, w: Words, k: Child, v: Verdict, now: Long): Pair<Sign?, String> = when {
    k.phone == null -> Sign.Wait to c.getString(R.string.not_paired)
    // an order counts only when the phone itself says that it follows it
    k.late -> Sign.Wait to c.getString(
        if (now - k.want.lock < Hub.PATIENCE) (if (k.lock != null) R.string.st_locking else R.string.st_opening) else if (k.lock != null) R.string.st_locks_later else R.string.st_opens_later,
    )
    v.mode == Mode.LOCK -> Sign.Stop to c.getString(R.string.st_locked)
    k.status?.off?.contains("reader") == true -> Sign.Stop to c.getString(R.string.st_unprotected)
    v.mode == Mode.SLEEP -> Sign.Stop to c.getString(R.string.st_sleep)
    v.mode == Mode.STUDY -> Sign.Wait to c.getString(R.string.st_study)
    v.mode == Mode.LIMIT -> Sign.Stop to c.getString(R.string.st_limit)
    v.left == null -> null to c.getString(R.string.st_free)
    else -> null to c.getString(R.string.st_left, w.span((v.left!! + 59) / 60))
}

@Composable
fun ChildCard(zone: ZoneId, k: Child, now: Long) {
    val nav = LocalNav.current
    val words = LocalWords.current
    val stage = LocalStage.current
    val hub = LocalHub.current
    val work = rememberWork()
    val hue = hueOf(k.gender)
    val v = remember(k, now, zone) { k.verdict(zone, now) }
    val (sign, text) = stateText(LocalContext.current, words, k, v, now)
    Look(hue) {
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.mm)).background(Tone.white).tap { nav.go(if (k.phone == null) P.Pair else P.Child, k.id) }.padding(2.mm), Arrangement.spacedBy(3.mm)) {
            Box(Modifier.size(20.mm, 28.mm).background(hue.tint, RoundedCornerShape(2.mm)), Alignment.BottomCenter) { Figure(24.36f, hue.deep, hue.empty, if (k.phone == null) 0f else v.level) }
            Column(Modifier.weight(1f).heightIn(min = 28.mm).padding(end = 1.mm, bottom = 1.mm), Arrangement.SpaceBetween) {
                Column(Modifier.padding(top = 2.mm, bottom = 1.mm)) {
                    Txt(k.name, Letter.Title, lines = 1)
                    Row(Modifier.padding(top = .2.mm).heightIn(min = 6.mm), Arrangement.spacedBy(1.5.mm), Alignment.CenterVertically) {
                        if (sign != null) SignMark(sign, 4f)
                        Txt(text, color = Tone.ink2)
                    }
                }
                if (k.phone == null) Btn(s(R.string.pair_phone), Modifier.fillMaxWidth(), height = 9f) { nav.go(P.Pair, k.id) }
                else Row(horizontalArrangement = Arrangement.spacedBy(2.mm)) {
                    LockButton(k, Modifier.weight(1f), 9f, work, hub, stage)
                    Btn(s(R.string.time), Modifier.weight(1f), Ico.More, Kind.Quiet, 9f) { stage.show { MoreTime(k) } }
                }
            }
        }
    }
}

@Composable
fun LockButton(k: Child, modifier: Modifier, height: Float, work: Work, hub: Hub, stage: Stage) {
    val locked = k.lock != null
    Btn(s(if (locked) R.string.unlock else R.string.lock), modifier, if (locked) Ico.Check else Ico.Lock, height = height) {
        if (locked) work.beside { hub.lock(k.id, false) } else stage.show { AskLock(k) }
    }
}

@Composable
private fun ColumnScope.AskLock(k: Child) {
    val stage = LocalStage.current
    val hub = LocalHub.current
    val work = rememberWork()
    Txt(s(R.string.lock_now, LocalWords.current.name(k.name)), Letter.Title, align = TextAlign.Center, modifier = Modifier.padding(bottom = 3.mm))
    Pair2(
        { Btn(s(R.string.lock), it, Ico.Lock) { work.beside { hub.lock(k.id, true) }; stage.hide() } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}

@Composable
private fun Minutes(list: List<Int>, value: Int, onValue: (Int) -> Unit) {
    val words = LocalWords.current
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(1.mm)) { for (m in list) Chip(words.span(m), m == value, Modifier.weight(1f), side = 1f) { onValue(m) } }
}

@Composable
fun Stepper(text: String, less: () -> Unit, more: () -> Unit, modifier: Modifier = Modifier) = Row(modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
    RoundBtn(Ico.Minus, s(R.string.less), back = LocalHue.current.tint, front = LocalHue.current.deep, onClick = less)
    Txt(text, Letter.Title, align = TextAlign.Center, modifier = Modifier.weight(1f), lines = 1)
    RoundBtn(Ico.Plus, s(R.string.more), back = LocalHue.current.tint, front = LocalHue.current.deep, onClick = more)
}

@Composable
fun ColumnScope.MoreTime(k: Child) {
    val stage = LocalStage.current
    val hub = LocalHub.current
    val words = LocalWords.current
    val work = rememberWork()
    var min by remember { mutableIntStateOf(15) }
    val id = remember { UUID.randomUUID().toString() }
    val done = s(R.string.time_added)
    Portrait(k)
    Txt(s(R.string.more_time_for, words.name(k.name)), Letter.Title, align = TextAlign.Center)
    Minutes(listOf(5, 15, 30, 60), min) { min = it }
    Pair2(
        { Btn(s(R.string.add), it, Ico.Plus, busy = work.busy != null) { work.run(done = done) { hub.call("grant") { put("child", k.id); put("min", min); put("id", id) }; stage.hide() } } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}

/** The small picture above a question about one child, 20 × 22 mm. */
@Composable
private fun Portrait(k: Child) {
    val hue = hueOf(k.gender)
    Box(Modifier.size(20.mm, 22.mm).background(hue.tint, RoundedCornerShape(4.mm)), Alignment.BottomCenter) { Figure(19.74f, hue.deep, hue.empty, .1f) }
}

/** The words of a request: who wants what, and why. */
fun askText(c: Context, w: Words, r: Ask, k: Child): Pair<String, String> {
    val name = w.name(k.name)
    val title = when {
        r.kind == "time" -> c.getString(if (k.girl) R.string.ask_time_girl else R.string.ask_time_boy, name, w.minutes(r.min ?: 15), (r.min ?: 15).toString())
        r.fresh == false -> c.getString(if (k.girl) R.string.ask_open_girl else R.string.ask_open_boy, name)
        else -> c.getString(if (k.girl) R.string.ask_app_girl else R.string.ask_app_boy, name)
    }
    val note = w.join(listOfNotNull(if (r.kind == "app") w.name(r.label ?: r.pkg ?: "") else null, r.note), names = true)
    return title to note
}

@Composable
fun RequestCard(r: Ask, k: Child) {
    val hub = LocalHub.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val work = rememberWork()
    val hue = hueOf(k.gender)
    val now by rememberNow()
    val (title, note) = askText(LocalContext.current, words, r, k)
    Card(onClick = if (r.kind == "time") ({ stage.show { AskSheet(r, k) } }) else null) {
        Row(horizontalArrangement = Arrangement.spacedBy(3.mm), verticalAlignment = Alignment.CenterVertically) {
            Tile(if (r.kind == "time") Ico.More else Ico.Approve, hue)
            Column(Modifier.weight(1f), Arrangement.spacedBy(1.mm)) {
                Txt(title, Letter.Card)
                Txt(note.ifEmpty { words.ago(r.at, now) }, color = Tone.ink2, lines = 3)
            }
        }
        Gap(4)
        Row(horizontalArrangement = Arrangement.spacedBy(2.mm)) {
            Btn(s(R.string.allow), Modifier.weight(1f), kind = Kind.Ok, height = 9f, busy = work.busy == "yes") { work.run("yes") { hub.call("answer") { put("request", r.id); put("ok", true) } } }
            Btn(s(R.string.deny), Modifier.weight(1f), kind = Kind.Soft, height = 9f, busy = work.busy == "no") { work.run("no") { hub.call("answer") { put("request", r.id); put("ok", false) } } }
        }
    }
}

@Composable
private fun ColumnScope.AskSheet(r: Ask, k: Child) {
    val hub = LocalHub.current
    val stage = LocalStage.current
    val work = rememberWork()
    var min by remember { mutableIntStateOf(r.min ?: 15) }
    Portrait(k)
    Txt(s(if (k.girl) R.string.wants_time_girl else R.string.wants_time_boy, LocalWords.current.name(k.name)), Letter.Title, align = TextAlign.Center)
    r.note?.let { Txt(it, color = Tone.ink2, align = TextAlign.Center) }
    Minutes((listOf(5, 15, 30) + (r.min ?: 15)).distinct().sorted(), min) { min = it }
    Pair2(
        { Btn(s(R.string.allow), it, Ico.Check, Kind.Ok, busy = work.busy == "yes") { work.run("yes") { hub.call("answer") { put("request", r.id); put("ok", true); put("min", min) }; stage.hide() } } },
        { Btn(s(R.string.deny), it, Ico.Cross, Kind.Soft, busy = work.busy == "no") { work.run("no") { hub.call("answer") { put("request", r.id); put("ok", false) }; stage.hide() } } },
    )
}
