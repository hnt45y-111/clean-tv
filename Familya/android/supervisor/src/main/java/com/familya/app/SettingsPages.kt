package com.familya.app

import android.os.Build
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.serialization.json.double
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.util.TimeZone

@Composable
fun SettingsPage(f: Family) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val c = LocalContext.current
    val stage = LocalStage.current
    val words = LocalWords.current
    var instant by remember { mutableStateOf(hub.instant) }
    Page(s(R.string.settings), bar = { Tabs(3) }) {
        Offline()
        AllowNotices()
        Lines {
            Line(f.me.name, f.me.email, lead = { Avatar(Orange, 10f, kid = false) }, onClick = { nav.go(P.Account) })
            Rule()
            Line(s(R.string.supervisors), words.join(f.admins.map { it.name }, names = true), Ico.People, onClick = { nav.go(P.People) })
            Rule()
            Line(s(R.string.log), s(R.string.log_note), Ico.Bell, onClick = { nav.go(P.Log) })
        }
        Lines {
            val t = s(R.string.instant)
            Line(t, s(R.string.instant_note), Ico.Refresh, end = { Toggle(instant, t) { instant = it; hub.instant = it } })
            Rule()
            Row(Modifier.fillMaxWidth().padding(horizontal = 3.mm, vertical = 2.mm), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                Tile(Ico.Globe)
                Chip("العربية", words.arabic, Modifier.weight(1f)) { if (!words.arabic) c.setLanguage("ar") }
                Chip("English", !words.arabic, Modifier.weight(1f)) { if (words.arabic) c.setLanguage("en") }
            }
            Rule()
            val here = TimeZone.getDefault().id
            Line(s(R.string.timezone), f.tz, Ico.Clock, onClick = if (here == f.tz) null else ({ stage.show { ZoneSheet(here) } }))
        }
        Lines {
            Line(s(R.string.gate), s(if (c.gate.on) R.string.is_on else R.string.off), Ico.Lock, onClick = { nav.go(P.Gate) })
            Rule()
            val new = f.newer() != null || f.children.any { f.newer(it) != null }
            Line(s(R.string.updates), if (new) s(R.string.update_there) else s(R.string.version, BuildConfig.VERSION_NAME), Ico.Load, onClick = { nav.go(P.Updates) })
            Rule()
            Line(s(R.string.about), icon = Ico.Info, onClick = { stage.show { About() } })
        }
    }
}

@Composable
private fun ColumnScope.ZoneSheet(here: String) {
    val hub = LocalHub.current
    val stage = LocalStage.current
    val work = rememberWork()
    Txt(s(R.string.timezone_ask, here), Letter.Title, align = TextAlign.Center)
    Txt(s(R.string.timezone_note), color = Tone.ink2, align = TextAlign.Center)
    Pair2(
        { Btn(s(R.string.save), it, Ico.Check, busy = work.busy != null) { work.run { hub.call("me") { put("tz", here) }; stage.hide() } } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}

@Composable
private fun ColumnScope.About() {
    val stage = LocalStage.current
    val c = LocalContext.current
    Wordmark(36f, LocalWords.current.arabic)
    Txt(s(R.string.version, BuildConfig.VERSION_NAME), color = Tone.ink2)
    Lines {
        Line(s(R.string.credit_map), "© OpenStreetMap contributors, ODbL", onClick = { c.site("https://www.openstreetmap.org/copyright") })
        Rule()
        Line(s(R.string.credit_font), "Baloo Bhaijaan 2, SIL Open Font License 1.1", onClick = { c.site("https://openfontlicense.org") })
    }
    Btn(s(R.string.back), Modifier.fillMaxWidth(), kind = Kind.Soft) { stage.hide() }
}

@Composable
fun PeoplePage(f: Family) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val stage = LocalStage.current
    val work = rememberWork()
    Page(s(R.string.supervisors), nav::back, foot = {
        Btn(s(R.string.add_supervisor), Modifier.fillMaxWidth(), Ico.Plus, busy = work.busy != null) {
            work.run {
                val r = hub.call("invite")
                val code = r.getValue("code").jsonPrimitive.content
                stage.show { InviteSheet(code) }
            }
        }
    }) {
        Lines {
            f.admins.forEachIndexed { i, a ->
                if (i > 0) Rule()
                val role = if (a.owner) s(R.string.owner) else null
                Line(a.name, listOfNotNull(a.email, role).joinToString("\n"), lead = { Avatar(Orange, 10f, kid = false) }, end = if (!f.me.owner || a.owner) null else ({
                    RoundBtn(Ico.Trash, s(R.string.remove), back = Tone.soft, front = Tone.ink) { stage.show { Sure(R.string.remove_supervisor, R.string.remove, Ico.Trash) { hub.call("admin-remove") { put("admin", a.id) } } } }
                }))
            }
        }
        Txt(s(R.string.supervisors_note), color = Tone.ink2)
    }
}

@Composable
private fun ColumnScope.InviteSheet(code: String) {
    val stage = LocalStage.current
    Txt(s(R.string.invite_code), color = Tone.ink2)
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) { Txt(code.take(4) + " " + code.drop(4), Letter.Num, LocalHue.current.text, lines = 1) }
    Txt(s(R.string.invite_note), align = TextAlign.Center)
    Btn(s(R.string.ok), Modifier.fillMaxWidth()) { stage.hide() }
}

@Composable
fun AccountPage(f: Family) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val stage = LocalStage.current
    val work = rememberWork()
    var name by rememberSaveable { mutableStateOf(f.me.name) }
    var recovery by rememberSaveable { mutableStateOf<String?>(null) }
    val saved = s(R.string.saved)
    recovery?.let { return RecoveryPage(it) { recovery = null } }
    Page(s(R.string.account), nav::back, foot = if (name.isBlank() || name.trim() == f.me.name) null else ({
        Btn(s(R.string.save), Modifier.fillMaxWidth(), busy = work.busy != null) { work.run(done = saved) { hub.call("me") { put("name", name) } } }
    })) {
        Field(name, { name = it.take(30) }, s(R.string.your_name))
        Txt(f.me.email, color = Tone.ink2)
        Lines {
            Line(s(R.string.change_password), icon = Ico.Lock, onClick = { stage.show { PasswordSheet() } })
            Rule()
            Line(s(R.string.new_recovery), s(R.string.new_recovery_note), Ico.Key, onClick = { stage.show { Confirm(R.string.new_recovery, R.string.ok, Kind.Main) { pass -> recovery = hub.call("recovery") { put("password", pass) }.getValue("recovery").jsonPrimitive.content } } })
        }
        Lines {
            Line(s(R.string.sign_out), icon = Ico.Out, onClick = { stage.show { Sure(R.string.sign_out_sure, R.string.sign_out, Ico.Out) { runCatching { hub.call("logout") }; hub.forget() } } })
            Rule()
            Line(s(R.string.delete_account), s(if (f.me.owner) R.string.delete_owner_note else R.string.delete_note), Ico.Trash, onClick = { stage.show { Confirm(R.string.delete_account, R.string.remove, Kind.Stop) { pass -> hub.call("account-delete") { put("password", pass) }; hub.forget() } } })
        }
    }
}

@Composable
private fun ColumnScope.PasswordSheet() {
    val hub = LocalHub.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val work = rememberWork()
    var old by remember { mutableStateOf("") }
    var new by remember { mutableStateOf("") }
    val done = s(R.string.password_changed)
    Txt(s(R.string.change_password), Letter.Title)
    Field(old, { old = it }, s(R.string.old_password), keyboard = PasswordKeys, secret = true, ltr = true)
    Field(new, { new = it }, s(R.string.new_password), keyboard = PasswordKeys, secret = true, ltr = true)
    Pair2(
        { Btn(s(R.string.save), it, Ico.Check, busy = work.busy != null) { if (new.length < 8) stage.say(words.error("password")) else work.run(done = done) { password { hub.call("password") { put("old", old); put("password", new) } }; stage.hide() } } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}

/** A wrong password here has nothing to do with the e-mail address. */
private suspend fun <T> password(job: suspend () -> T): T = try {
    job()
} catch (e: ApiError) {
    throw if (e.code == "wrong") ApiError("oldpass") else e
}

/** Something that needs the password once more. */
@Composable
internal fun ColumnScope.Confirm(title: Int, button: Int, kind: Kind, job: suspend (String) -> Unit) {
    val stage = LocalStage.current
    val work = rememberWork()
    var pass by remember { mutableStateOf("") }
    Txt(s(title), Letter.Title, align = TextAlign.Center)
    Txt(s(R.string.type_password), color = Tone.ink2, align = TextAlign.Center)
    Field(pass, { pass = it }, s(R.string.password), keyboard = PasswordKeys, secret = true, ltr = true)
    Pair2(
        { Btn(s(button), it, kind = kind, enabled = pass.isNotEmpty(), busy = work.busy != null) { work.run { password { job(pass) }; stage.hide() } } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}
