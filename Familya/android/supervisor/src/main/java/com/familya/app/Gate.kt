package com.familya.app

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import androidx.activity.compose.BackHandler
import androidx.annotation.RequiresApi
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.LifecycleStartEffect
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.put
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/**
 * Keeps this app closed until whoever holds the phone types the PIN or shows a finger the phone knows. It closes with the screen, and half a
 * minute after the app was left.
 */
@Stable
class Gate(c: Context, private val up: () -> Long = SystemClock::elapsedRealtime) {
    private val box = c.getSharedPreferences("gate", Context.MODE_PRIVATE)

    /** A PIN is set. */
    var on by mutableStateOf(box.contains("pin"))
        private set

    /** The pages are hidden now. */
    var shut by mutableStateOf(on)
        private set
    private var fingers by mutableStateOf(box.getBoolean("finger", false))
    var finger: Boolean
        get() = fingers
        set(v) {
            fingers = v
            box.edit().putBoolean("finger", v).apply()
        }

    suspend fun set(pin: String) {
        val salt = ByteArray(16).also(SecureRandom()::nextBytes)
        val hash = hash(pin, salt)
        box.edit().putString("salt", text(salt)).putString("pin", text(hash)).remove("wrong").remove("last").apply()
        on = true
    }
    fun clear() {
        box.edit().clear().apply()
        on = false
        shut = false
        fingers = false
    }
    suspend fun check(pin: String): Boolean {
        val salt = box.getString("salt", null) ?: return false
        if (wait > 0) return false
        val ok = MessageDigest.isEqual(hash(pin, bytes(salt)), bytes(box.getString("pin", null) ?: return false))
        box.edit().putInt("wrong", if (ok) 0 else box.getInt("wrong", 0) + 1).putLong("last", up()).apply()
        return ok
    }

    /** Seconds until the next try. After five wrong ones the wait begins, and it doubles with every other one. */
    val wait: Int get() {
        val n = box.getInt("wrong", 0) - 5
        if (n < 0) return 0
        // by the counter that runs since the phone was switched on: moving its clock changes nothing, and switching it off starts the wait again
        val gone = up().let { t -> (t - box.getLong("last", 0)).let { if (it < 0) t else it } }
        return ((minOf(900_000L, 30_000L shl n.coerceAtMost(5)) - gone + 999) / 1000).toInt().coerceAtLeast(0)
    }

    fun open() {
        shut = false
    }
    private var left = 0L
    fun left(asleep: Boolean) {
        left = up()
        if (asleep) shut = on
    }
    fun back() {
        if (up() - left > AWAY) shut = on
    }

    companion object {
        const val DIGITS = 4
        private const val AWAY = 30_000L
        private fun text(b: ByteArray) = Base64.encodeToString(b, Base64.NO_WRAP)
        private fun bytes(s: String) = Base64.decode(s, Base64.NO_WRAP)
        private suspend fun hash(pin: String, salt: ByteArray): ByteArray = withContext(Dispatchers.Default) { SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(pin.toCharArray(), salt, 20_000, 256)).encoded }
    }
}
val Context.gate: Gate get() = (applicationContext as App).gate

/** The phone's own question for the finger or the face it knows. */
object Finger {
    /** This phone can ask, and somebody has shown it a finger before. */
    fun there(c: Context): Boolean = runCatching {
        when {
            Build.VERSION.SDK_INT >= 30 -> c.getSystemService(BiometricManager::class.java).canAuthenticate(BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS
            Build.VERSION.SDK_INT == 29 -> @Suppress("DEPRECATION") (c.getSystemService(BiometricManager::class.java).canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS)
            else -> false
        }
    }.getOrDefault(false)

    @RequiresApi(29)
    fun ask(a: Activity, onOk: () -> Unit): CancellationSignal {
        val stop = CancellationSignal()
        val b = BiometricPrompt.Builder(a).setTitle(a.getString(R.string.gate_open)).setNegativeButton(a.getString(R.string.gate_pin), a.mainExecutor) { _, _ -> }.setConfirmationRequired(false)
        if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BIOMETRIC_WEAK)
        b.build().authenticate(stop, a.mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = onOk()
            override fun onAuthenticationError(code: Int, text: CharSequence) {
                Log.i("Familya", "finger: $code")
            }
        })
        return stop
    }
}
private tailrec fun Context.page(): Activity? = this as? Activity ?: (this as? ContextWrapper)?.baseContext?.page()

/** Four dots and the keys below them. [onPin] gets the four digits and says whether they were right. */
@Composable
private fun PinPad(word: String?, back: Color, wait: Int = 0, onFinger: (() -> Unit)? = null, onPin: suspend (String) -> Boolean) {
    val hue = LocalHue.current
    val scope = rememberCoroutineScope()
    var typed by remember { mutableStateOf("") }
    val erase = s(R.string.erase)
    val finger = s(R.string.finger)
    fun type(n: Int) {
        if (typed.length == Gate.DIGITS) return // these are being looked at
        typed += n
        if (typed.length == Gate.DIGITS) scope.launch {
            delay(120) // the last dot should be seen
            onPin(typed)
            typed = ""
        }
    }

    @Composable
    fun Key(label: String, picture: (@Composable () -> Unit)?, color: Color, go: () -> Unit) =
        Box(Modifier.size(14.mm).clip(CircleShape).background(color).tap(wait == 0, onClick = go).semantics { contentDescription = label }, Alignment.Center) { picture?.invoke() ?: Txt(label, Letter.Title, if (wait == 0) hue.text else Tone.ink2, lines = 1) }
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.semantics { contentDescription = "${typed.length}/${Gate.DIGITS}" }, Arrangement.spacedBy(3.mm)) { repeat(Gate.DIGITS) { i -> Box(Modifier.size(4.mm).background(if (i < typed.length) hue.deep else hue.empty, CircleShape)) } }
        Box(Modifier.heightIn(min = 11.mm), Alignment.Center) { if (word != null) Txt(word, color = Tone.stop, align = TextAlign.Center) }
        // digits stand on every phone in the same order
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Column(verticalArrangement = Arrangement.spacedBy(2.5.mm)) {
                for (line in listOf(1..3, 4..6, 7..9)) Row(horizontalArrangement = Arrangement.spacedBy(5.mm)) { for (n in line) Key("$n", null, back) { type(n) } }
                Row(horizontalArrangement = Arrangement.spacedBy(5.mm)) {
                    if (onFinger != null) Key(finger, { Icon(Ico.Finger, 7f, hue.deep) }, Color.Transparent, onFinger) else Spacer(Modifier.size(14.mm))
                    Key("0", null, back) { type(0) }
                    Key(erase, { Icon(Ico.Erase, 6f, if (typed.isEmpty()) Tone.ink2 else hue.deep) }, Color.Transparent) { typed = typed.dropLast(1) }
                }
            }
        }
    }
}

/** Looks every second how long the next try has to wait. */
@Composable
private fun rememberWait(gate: Gate, look: Int): Int {
    var wait by remember { mutableIntStateOf(gate.wait) }
    LaunchedEffect(look) {
        do {
            wait = gate.wait
            delay(500)
        } while (wait > 0)
    }
    return wait
}

/** What lies over all pages while the app is closed. What was open below stays as it was. */
@Composable
fun GateCover(gate: Gate) {
    val c = LocalContext.current
    val hub = LocalHub.current
    val stage = remember { Stage() }
    val focus = LocalFocusManager.current
    var tries by remember { mutableIntStateOf(0) }
    var wrong by remember { mutableStateOf(false) }
    val wait = rememberWait(gate, tries)
    LaunchedEffect(Unit) { focus.clearFocus(true) }
    BackHandler { c.page()?.moveTaskToBack(true) }
    val there = remember { Finger.there(c) } && gate.finger
    var asking by remember { mutableStateOf<CancellationSignal?>(null) }
    fun finger() {
        asking?.cancel()
        asking = if (Build.VERSION.SDK_INT >= 29) c.page()?.let { a -> Finger.ask(a, gate::open) } else null
    }
    LifecycleResumeEffect(there) {
        // once each time the app comes back; after that only when it is asked for
        if (there && asking == null) finger()
        onPauseOrDispose {}
    }
    LifecycleStartEffect(there) {
        onStopOrDispose {
            asking?.cancel()
            asking = null
        }
    }
    CompositionLocalProvider(LocalStage provides stage) {
        Box(Modifier.fillMaxSize().background(LocalHue.current.tint).pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }) {
            Column(
                Modifier.align(Alignment.Center).column().verticalScroll(rememberScrollState()).statusBarsPadding().navigationBarsPadding().padding(horizontal = 4.mm, vertical = 6.mm),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Tile(Ico.Lock, back = Tone.white)
                Gap(4)
                Txt(s(R.string.gate_type), Letter.Title, align = TextAlign.Center)
                Gap(5)
                PinPad(if (wait > 0) s(R.string.gate_wait, wait) else if (wrong) s(R.string.gate_wrong) else null, Tone.white, wait, if (there) ::finger else null) { pin ->
                    val ok = gate.check(pin)
                    wrong = !ok
                    tries++
                    if (ok) gate.open()
                    ok
                }
                Gap(5)
                Btn(s(R.string.gate_forgot), Modifier.fillMaxWidth(), kind = Kind.White, height = 9f) {
                    stage.show { Confirm(R.string.gate_forgot, R.string.gate_off, Kind.Main) { pass -> hub.call("prove") { put("password", pass) }; gate.clear() } }
                }
            }
            StageLayer(stage)
        }
    }
}

/** The lock of this app: a PIN, and the finger if the phone knows one. */
@Composable
fun GatePage() {
    val nav = LocalNav.current
    val c = LocalContext.current
    val stage = LocalStage.current
    val gate = remember { c.gate }
    val there = remember { Finger.there(c) }
    val saved = s(R.string.saved)
    fun turn() {
        if (gate.on) stage.show { AskPin(gate) { gate.clear(); stage.hide() } }
        else stage.show { NewPin(gate) { gate.finger = there; stage.hide(); stage.say(saved) } }
    }
    Page(s(R.string.gate), nav::back) {
        Lines {
            Switch(s(R.string.gate), gate.on, s(R.string.gate_note), Ico.Lock) { turn() }
            if (gate.on) {
                Rule()
                if (there) {
                    Switch(s(R.string.gate_finger), gate.finger, s(R.string.gate_finger_note), Ico.Finger) { gate.finger = it }
                    Rule()
                }
                Line(s(R.string.gate_change), icon = Ico.Key, onClick = { stage.show { AskPin(gate) { stage.show { NewPin(gate) { stage.hide(); stage.say(saved) } } } } })
            }
        }
        Txt(s(R.string.gate_when), color = Tone.ink2)
        Txt(s(R.string.gate_lost), color = Tone.ink2)
    }
}

/** The new PIN, twice. */
@Composable
private fun ColumnScope.NewPin(gate: Gate, onDone: () -> Unit) {
    var first by remember { mutableStateOf<String?>(null) }
    var differs by remember { mutableStateOf(false) }
    Txt(s(if (first == null) R.string.gate_new else R.string.gate_again), Letter.Title, align = TextAlign.Center)
    PinPad(if (differs) s(R.string.gate_differs) else null, LocalHue.current.tint) { pin ->
        differs = first != null && first != pin
        if (first == pin) {
            gate.set(pin)
            onDone()
        } else first = if (first == null) pin else null
        !differs
    }
}

/** The PIN that holds now, before it is changed or taken away. */
@Composable
private fun ColumnScope.AskPin(gate: Gate, onRight: () -> Unit) {
    var tries by remember { mutableIntStateOf(0) }
    var wrong by remember { mutableStateOf(false) }
    val wait = rememberWait(gate, tries)
    Txt(s(R.string.gate_type), Letter.Title, align = TextAlign.Center)
    PinPad(if (wait > 0) s(R.string.gate_wait, wait) else if (wrong) s(R.string.gate_wrong) else null, LocalHue.current.tint, wait) { pin ->
        val ok = gate.check(pin)
        wrong = !ok
        tries++
        if (ok) onRight()
        ok
    }
}
