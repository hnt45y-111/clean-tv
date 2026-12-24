package com.familya.kids

import android.content.Intent
import android.provider.Settings
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import com.familya.core.*
import com.familya.core.Size as Letter
import java.time.Instant

/** The first page of the app: the code that the supervisor's app shows for this child. */
@Composable
fun PairPage() {
    val hue = LocalHue.current
    val c = LocalContext.current
    val brain = LocalKids.current.brain
    val words = LocalWords.current
    val stage = LocalStage.current
    val work = rememberWork()
    var code by rememberSaveable { mutableStateOf("") }
    fun send() {
        if (code.length < 8) return stage.say(words.error("code"))
        work.run { brain.pair(code) }
    }
    Column(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(hue.light, hue.deep))).imePadding().safeDrawingPadding().padding(4.mm), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth(), Arrangement.End) { Chip(if (words.arabic) "English" else "العربية", false, off = Tone.white) { c.setLanguage(if (words.arabic) "en" else "ar") } }
        BoxWithConstraints(Modifier.weight(1f).fillMaxWidth(), Alignment.Center) {
            // with the keyboard open there is only room for a small mark
            val k = ((maxHeight / 1.mm - 6) / 66).coerceIn(0f, 1f)
            if (k > .2f) Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Mark(40 * k, Tone.white)
                if (k > .5f) {
                    Gap(8 * k)
                    Wordmark(40 * k, words.arabic, Tone.white)
                }
            }
        }
        Card(Modifier.column(), 4f) {
            Txt(s(R.string.pair_title), Letter.Title, modifier = Modifier.fillMaxWidth())
            Gap(1)
            Txt(s(R.string.pair_note), color = Tone.ink2)
            Gap(3)
            Field(code, { code = digits(it).filter(Char::isDigit).take(8) }, s(R.string.pair_hint), keyboard = NumberKeys.copy(imeAction = ImeAction.Done), actions = KeyboardActions { send() }, ltr = true)
            Gap(3)
            Btn(s(R.string.pair_go), Modifier.fillMaxWidth(), busy = work.busy, onClick = ::send)
        }
    }
}

/** What the child sees most: how much time is left, one button to ask for more, and what comes next. */
@Composable
fun HomePage(k: Kid) {
    val kids = LocalKids.current
    val brain = kids.brain
    val hue = LocalHue.current
    val nav = LocalNav.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val c = LocalContext.current
    val now by rememberNow()
    val v = remember(now, k, brain.keep) { brain.verdict() }
    val missing = remember(now, k) { kids.device.missing() }
    val top = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val low = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    BoxWithConstraints(Modifier.fillMaxSize(), Alignment.TopCenter) {
        val tall = maxHeight / 1.mm
        val air = (top + low) / 1.mm
        val extra = if (missing.isEmpty()) 0f else 13f
        // the drawing is 151 mm high; the picture gives way on a shorter phone, the words never do
        val fit = ((tall - 81f - extra - (air - 8f).coerceAtLeast(0f)) / 70f).coerceIn(.4f, 1.15f)
        Column(Modifier.column().height(maxHeight).padding(horizontal = 4.mm).padding(top = maxOf(top + 2.mm, 8.mm), bottom = low + 4.mm), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.fillMaxWidth().heightIn(min = 8.4.mm), Arrangement.spacedBy(2.mm), Alignment.CenterVertically) {
                Txt(k.name, Letter.Title, modifier = Modifier.weight(1f), lines = 1)
                val about = s(R.string.day)
                Box(Modifier.clip(RoundedCornerShape(2.mm)).tap(label = about) { nav.go(P.Day) }.semantics { contentDescription = about }.padding(horizontal = .6.mm)) { Mark(8.4f, hue.deep) }
            }
            Spacer(Modifier.weight(1f))
            Box(Modifier.height((72 * fit).mm), Alignment.TopCenter) {
                Roof(25 * fit, 4 * fit, hue.deep)
                Figure(52.08f * fit, hue.deep, hue.empty, v.level, modifier = Modifier.align(Alignment.BottomCenter))
            }
            Gap(3)
            val left = v.left?.let { (it + 59) / 60 }
            if (!v.blocked && left != null) {
                Txt("$left", Letter.Num, hue.text, lines = 1, line = 1.1f)
                Txt(words.left(left), Letter.Card, align = TextAlign.Center)
            } else {
                Txt(Notes.state(c, v), Letter.Title, hue.text, align = TextAlign.Center)
                val note = when {
                    v.blocked -> Notes.nextLine(c, brain)
                    v.pass != null -> s(R.string.pass_until, words.clock(v.pass!!, k.zone))
                    else -> null
                }
                if (note != null) Txt(note, Letter.Card, align = TextAlign.Center)
            }
            Spacer(Modifier.weight(1f))
            val waiting = brain.waiting
            // extra time does not open a phone that a supervisor has locked
            if (waiting != null) Card(pad = 2f, onClick = { stage.show { AskSheet() } }) {
                Row(Modifier.fillMaxWidth().heightIn(min = 7.mm).padding(horizontal = 1.mm), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                    SignMark(Sign.Wait, 7f)
                    Column(Modifier.weight(1f)) {
                        Txt(s(R.string.asked_min, words.minutes(waiting.min ?: 0)), Letter.Card)
                        Txt(s(R.string.waits), color = Tone.ink2)
                    }
                }
            } else if (v.mode != Mode.LOCK) Btn(s(R.string.ask_more), Modifier.fillMaxWidth(), Ico.More) { stage.show { AskSheet() } }
            if (missing.isNotEmpty()) {
                Gap(2)
                Card(pad = 2f, onClick = { nav.go(P.Steps) }) {
                    Row(Modifier.fillMaxWidth().heightIn(min = 7.mm).padding(horizontal = 1.mm), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                        SignMark(Sign.Stop, 7f)
                        Column(Modifier.weight(1f)) {
                            Txt(s(R.string.off_title), Letter.Card)
                            Txt(s(R.string.off_text), color = Tone.ink2)
                        }
                        Icon(Ico.Next, 4f, Tone.ink2)
                    }
                }
            }
            Row(Modifier.heightIn(min = 14.mm), Arrangement.spacedBy(1.2.mm), Alignment.CenterVertically) {
                val next = if (v.blocked) null else Notes.nextLine(c, brain)
                if (next != null) {
                    Icon(if (Notes.studyNext(brain)) Ico.Book else Ico.Sleep, 4f)
                    Txt(next)
                }
            }
        }
    }
}

/** How many minutes, and why. */
@Composable
fun ColumnScope.AskSheet() {
    val brain = LocalKids.current.brain
    val stage = LocalStage.current
    val words = LocalWords.current
    val work = rememberWork()
    var min by remember { mutableIntStateOf(15) }
    var note by remember { mutableStateOf("") }
    val sent = s(R.string.asked)
    fun send() = work.run(sent) {
        brain.ask(min, note.trim())
        stage.hide()
    }
    Txt(s(R.string.ask_title), Letter.Title, align = TextAlign.Center)
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(1.mm)) { for (m in listOf(5, 15, 30, 60)) Chip(words.minutes(m), m == min, Modifier.weight(1f), side = 1f) { min = m } }
    Field(note, { note = it.take(120) }, s(R.string.ask_note), keyboard = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Send), actions = KeyboardActions { send() })
    Pair2(
        { Btn(s(R.string.send), it, Ico.More, busy = work.busy, onClick = ::send) },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}

/** The rules of today in plain words, so nothing about them is a secret. */
@Composable
fun DayPage(k: Kid) {
    val brain = LocalKids.current.brain
    val nav = LocalNav.current
    val words = LocalWords.current
    val c = LocalContext.current
    val now by rememberNow()
    val v = remember(now, k, brain.keep) { brain.verdict() }
    val p = k.policy
    val today = Instant.ofEpochMilli(now).atZone(k.zone).dayOfWeek.value % 7
    Page(s(R.string.day), nav::back) {
        Lines {
            val total = v.total
            Line(s(R.string.screen_time), when { total == null -> s(R.string.no_limit); total == 0 -> s(R.string.closed_day); else -> words.span(total / 60) } + "\n" + s(R.string.used_today, words.span(brain.used() / 60)), Ico.Screen)
            if (p.sleep.on) {
                Rule()
                Line(s(R.string.c_sleep), p.sleep.days.getOrNull(today)?.let { s(R.string.from_to, words.clock(it[0]), words.clock(it[1])) } ?: s(R.string.no_bedtime), Ico.Sleep)
            }
            if (p.study.on && today in p.study.days) {
                Rule()
                Line(s(R.string.c_study), s(R.string.from_to, words.clock(p.study.from), words.clock(p.study.to)), Ico.Book)
            }
            if (p.approve) {
                Rule()
                Line(s(R.string.new_apps), s(R.string.new_apps_t), Ico.Approve)
            }
            if ("yt" in p.shorts) {
                Rule()
                Line(s(R.string.shorts), s(R.string.shorts_t), Ico.Video)
            }
            if (p.web.on) {
                Rule()
                Line(s(R.string.web), s(R.string.web_t), Ico.Web)
            }
        }
        Lines {
            Line(s(R.string.seen), icon = Ico.Eye, onClick = { nav.go(P.Seen) })
            Rule()
            Line(s(R.string.section), s(R.string.section_t), Ico.Key, onClick = { nav.go(P.Code) })
            Rule()
            Row(Modifier.fillMaxWidth().padding(horizontal = 3.mm, vertical = 2.mm), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                Tile(Ico.Globe)
                Chip("العربية", words.arabic, Modifier.weight(1f)) { if (!words.arabic) c.setLanguage("ar") }
                Chip("English", !words.arabic, Modifier.weight(1f)) { if (words.arabic) c.setLanguage("en") }
            }
        }
        Txt(s(R.string.version, BuildConfig.VERSION_NAME), Letter.Min, Tone.ink2, Modifier.fillMaxWidth(), align = TextAlign.Center)
    }
}

/** Nothing is watched in secret: this page says what the family sees and what nobody sees. */
@Composable
fun SeenPage(k: Kid) {
    val nav = LocalNav.current
    val words = LocalWords.current
    @Composable
    fun list(title: String, sign: Sign, items: List<String>) = Card(pad = 4f) {
        Txt(title, Letter.Card)
        for (t in items) {
            Gap(3)
            Row(horizontalArrangement = Arrangement.spacedBy(3.mm)) {
                SignMark(sign, 5f)
                Txt(t, modifier = Modifier.weight(1f).padding(top = .4.mm))
            }
        }
    }
    Page(s(R.string.seen), nav::back) {
        list(s(R.string.seen_yes), Sign.Ok, listOfNotNull(
            s(R.string.y_use), s(R.string.y_apps), if (k.policy.place.on) s(R.string.y_place, words.span(k.policy.place.every)) else s(R.string.y_place_ask), s(R.string.y_asks), s(R.string.y_state),
        ))
        list(s(R.string.seen_no), Sign.Stop, listOf(s(R.string.n_talk), s(R.string.n_files), s(R.string.n_keys), s(R.string.n_sites)))
    }
}

/** The part of the app that belongs to the supervisor. It opens with the code from the supervisor's own app, also without a connection. */
@Composable
fun CodePage(k: Kid) {
    val brain = LocalKids.current.brain
    val nav = LocalNav.current
    val words = LocalWords.current
    val now by rememberNow(1_000)
    if (remember(now, brain.keep) { brain.inside }) return Section(k, now)
    var code by remember { mutableStateOf("") }
    var wrong by remember { mutableStateOf(false) }
    val pause = remember(now, wrong) { brain.pause }
    fun send() {
        if (code.length < 6) return
        wrong = brain.enter(code) != Brain.Try.OK
        code = ""
    }
    Page(s(R.string.section), nav::back) {
        Card(pad = 4f) {
            Txt(s(R.string.code_note), line = 1.5f)
            Gap(3)
            Field(code, {
                code = digits(it).filter(Char::isDigit).take(6)
                if (code.isNotEmpty()) wrong = false
                if (code.length == 6) send()
            }, s(R.string.code_hint), keyboard = NumberKeys.copy(imeAction = ImeAction.Done), actions = KeyboardActions { send() }, ltr = true, error = wrong)
            if (pause > 0 || wrong) {
                Gap(2)
                Row(horizontalArrangement = Arrangement.spacedBy(2.mm), verticalAlignment = Alignment.CenterVertically) {
                    SignMark(Sign.Stop, 5f)
                    Txt(if (pause > 0) s(R.string.code_wait, words.minutes(pause)) else s(R.string.code_wrong), Letter.Card, modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun Section(k: Kid, now: Long) {
    val kids = LocalKids.current
    val brain = kids.brain
    val nav = LocalNav.current
    val words = LocalWords.current
    val stage = LocalStage.current
    val c = LocalContext.current
    val v = remember(now, k, brain.keep) { brain.verdict() }
    val missing = remember(now, k) { kids.device.missing() }
    var min by rememberSaveable { mutableIntStateOf(15) }
    val added = s(R.string.added)
    val opened = s(R.string.unlocked)
    Page(s(R.string.section), nav::back, foot = {
        val left = ((brain.keep.free - now) / 60_000 + 1).toInt().coerceIn(1, 10)
        Txt(s(R.string.closes_in, words.minutes(left)), color = Tone.ink2, modifier = Modifier.fillMaxWidth(), align = TextAlign.Center)
        Btn(s(R.string.close), Modifier.fillMaxWidth(), Ico.Lock) { brain.close(); nav.home() }
    }) {
        if (v.mode == Mode.LOCK) Card {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                Tile(Ico.Lock)
                Txt(s(R.string.c_lock), Letter.Card, modifier = Modifier.weight(1f))
                Btn(s(R.string.unlock), Modifier.weight(1f), height = 9f) { brain.unlock(); stage.say(opened) }
            }
        }
        Card {
            Txt(s(R.string.extra), Letter.Card)
            Gap(3)
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(2.mm)) { for (m in listOf(15, 30, 60)) Chip(words.minutes(m), m == min, Modifier.weight(1f), side = 1f) { min = m } }
            Gap(3)
            Btn(s(R.string.add), Modifier.fillMaxWidth(), Ico.More, height = 9f) { brain.give(min); stage.say(added) }
        }
        Lines {
            Line(s(R.string.steps), if (missing.isEmpty()) s(R.string.all_on) else s(R.string.off_title), Ico.Shield, onClick = { nav.go(P.Steps) })
            Rule()
            Line(s(R.string.phone_settings), s(R.string.phone_settings_t), Ico.Gear, onClick = { runCatching { c.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } })
            Rule()
            RenewLine(k)
            Line(s(R.string.leave), s(R.string.leave_t), Ico.Out, onClick = { stage.show { LeaveSheet() } })
        }
    }
}

/** The new version can also be fetched here, with the phone in the hand. */
@Composable
private fun RenewLine(k: Kid) {
    val c = LocalContext.current
    val fresh = LocalKids.current.fresh
    val r = fresh.renewal
    val new = k.release?.takeIf { it.code > BuildConfig.VERSION_CODE } ?: return
    val work = rememberWork()
    Line(
        s(R.string.renew), if (r.busy) s(R.string.renewing, (r.part * 100).toInt()) else s(R.string.renew_to, new.name), Ico.Load,
        onClick = if (r.busy || work.busy) null else ({ if (r.allowed) work.run { fresh.bring() } else runCatching { c.startActivity(r.way().addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }),
    )
    Rule()
}

@Composable
private fun ColumnScope.LeaveSheet() {
    val brain = LocalKids.current.brain
    val stage = LocalStage.current
    val work = rememberWork()
    // without a connection the server does not hear of it; then it is asked once more
    var alone by remember { mutableStateOf(false) }
    Txt(s(if (alone) R.string.leave_alone else R.string.leave_sure), Letter.Title, align = TextAlign.Center, modifier = Modifier.padding(bottom = 3.mm))
    Pair2(
        {
            Btn(s(R.string.leave_go), it, Ico.Out, Kind.Stop, busy = work.busy) {
                work.run {
                    if (alone || runCatching { brain.leave() }.isSuccess) {
                        brain.leave(true)
                        stage.hide()
                    } else alone = true
                }
            }
        },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}
