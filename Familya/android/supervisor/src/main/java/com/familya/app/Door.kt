package com.familya.app

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.os.Build
import android.os.PersistableBundle
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.serialization.json.put
import java.util.TimeZone

/** Everything before the family opens: welcome, new account, sign in, join with an invitation, forgotten password, recovery code. */
@Composable
fun Door() {
    var mode by rememberSaveable { mutableStateOf("welcome") }
    var recovery by rememberSaveable { mutableStateOf<String?>(null) }
    val hub = LocalHub.current
    recovery?.let { return RecoveryPage(it) { hub.open() } }
    BackHandler(mode != "welcome") { mode = if (mode == "recover") "login" else "welcome" }
    if (mode == "welcome") Welcome { mode = it }
    else DoorForm(mode, { mode = it }) { if (it == null) hub.open() else recovery = it }
}

@Composable
private fun Welcome(go: (String) -> Unit) {
    val hue = LocalHue.current
    val c = LocalContext.current
    val arabic = LocalWords.current.arabic
    Column(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(hue.light, hue.deep))).safeDrawingPadding().padding(4.mm), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth(), Arrangement.End) { Chip(if (arabic) "English" else "العربية", false, off = Tone.white) { c.setLanguage(if (arabic) "en" else "ar") } }
        Spacer(Modifier.weight(1f))
        Mark(40f, Tone.white)
        Gap(8)
        Wordmark(40f, arabic, Tone.white)
        Spacer(Modifier.weight(1.2f))
        Column(Modifier.column(), Arrangement.spacedBy(3.mm)) {
            Btn(s(R.string.new_account), Modifier.fillMaxWidth(), kind = Kind.White) { go("signup") }
            Pair2({ Btn(s(R.string.have_account), it, kind = Kind.Dark) { go("login") } }, { Btn(s(R.string.have_invite), it, kind = Kind.Dark) { go("join") } })
        }
    }
}

@Composable
private fun DoorForm(mode: String, go: (String) -> Unit, onIn: (String?) -> Unit) {
    val hub = LocalHub.current
    val words = LocalWords.current
    val stage = LocalStage.current
    val work = rememberWork()
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var pass by rememberSaveable { mutableStateOf("") }
    var code by rememberSaveable { mutableStateOf("") }
    fun send() {
        val wrong = when {
            mode in listOf("signup", "join") && name.isBlank() || mode in listOf("join", "recover") && code.isBlank() -> "missing"
            !email.contains('@') -> "email"
            pass.length < 8 && mode != "login" -> "password"
            pass.isEmpty() -> "missing"
            else -> null
        }
        if (wrong != null) return stage.say(words.error(wrong))
        work.run {
            onIn(hub.enter(mode) {
                put("email", email)
                put("password", pass)
                if (mode == "signup" || mode == "join") put("name", name)
                if (mode == "join" || mode == "recover") put("code", code)
                if (mode == "signup") put("tz", TimeZone.getDefault().id)
            })
        }
    }
    val title = when (mode) { "signup" -> R.string.new_account; "login" -> R.string.sign_in; "join" -> R.string.join_family; else -> R.string.forgot }
    val button = when (mode) { "signup" -> R.string.create; "login" -> R.string.enter; "join" -> R.string.join; else -> R.string.save }
    val next = KeyboardOptions(imeAction = ImeAction.Next)
    Page(s(title), { go(if (mode == "recover") "login" else "welcome") }, foot = { Btn(s(button), Modifier.fillMaxWidth(), busy = work.busy != null, onClick = ::send) }) {
        when (mode) {
            "signup" -> Txt(s(R.string.signup_note), color = Tone.ink2)
            "join" -> Txt(s(R.string.join_note), color = Tone.ink2)
            "recover" -> Txt(s(R.string.recover_note), color = Tone.ink2)
        }
        if (mode == "join") Field(code, { code = digits(it).filter(Char::isDigit).take(8) }, s(R.string.invite_code), keyboard = NumberKeys.copy(imeAction = ImeAction.Next), ltr = true)
        if (mode == "signup" || mode == "join") Field(name, { name = it.take(30) }, s(R.string.your_name), keyboard = next.copy(capitalization = KeyboardCapitalization.Words))
        Field(email, { email = it.trim().take(120) }, s(R.string.email), keyboard = EmailKeys.copy(imeAction = ImeAction.Next), ltr = true)
        if (mode == "recover") Field(code, { code = it.uppercase().take(20) }, s(R.string.recovery_code), keyboard = next.copy(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false), ltr = true)
        Field(pass, { pass = it.take(100) }, s(if (mode == "login") R.string.password else R.string.new_password), keyboard = PasswordKeys.copy(imeAction = ImeAction.Done), actions = KeyboardActions { send() }, secret = true, ltr = true)
        if (mode == "login") Btn(s(R.string.forgot), Modifier.fillMaxWidth(), kind = Kind.White) { go("recover") }
    }
}

/** Shown once after the account is made: without e-mail service this code is the only way back into a forgotten account. */
@Composable
fun RecoveryPage(code: String, onDone: () -> Unit) {
    val c = LocalContext.current
    val stage = LocalStage.current
    val copied = s(R.string.copied)
    val text = s(R.string.recovery_share, code)
    BackHandler {}
    Page(s(R.string.recovery_code), foot = { Btn(s(R.string.saved_it), Modifier.fillMaxWidth(), Ico.Check, onClick = onDone) }) {
        Card(pad = 4f) {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) { Box(Modifier.fillMaxWidth().padding(vertical = 4.mm), Alignment.Center) { Txt(code, Letter.Title, LocalHue.current.text, align = TextAlign.Center, lines = 1) } }
            Pair2(
                {
                    Btn(s(R.string.copy), it, Ico.Copy, Kind.Quiet, 9f) {
                        val clip = ClipData.newPlainText("", code)
                        if (Build.VERSION.SDK_INT >= 24) clip.description.extras = PersistableBundle().apply { putBoolean("android.content.extra.IS_SENSITIVE", true) }
                        c.getSystemService(ClipboardManager::class.java).setPrimaryClip(clip)
                        stage.say(copied)
                    }
                },
                { Btn(s(R.string.share), it, Ico.Share, Kind.Quiet, 9f) { c.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)) } },
            )
        }
        Txt(s(R.string.recovery_note), line = 1.5f)
    }
}

@Composable
fun Waiting() {
    val hub = LocalHub.current
    Column(Modifier.fillMaxSize(), Arrangement.spacedBy(4.mm, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        Spinner(10f)
        Btn(s(R.string.try_again), kind = Kind.White) { hub.refresh() }
    }
}
