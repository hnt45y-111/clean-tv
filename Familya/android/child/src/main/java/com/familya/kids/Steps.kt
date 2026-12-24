package com.familya.kids

import android.Manifest
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.net.VpnService
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.lifecycle.compose.LifecycleResumeEffect
import com.familya.core.*
import com.familya.core.Size as Letter

/** One right the app needs: why, how, and the button that leads to it. */
private class Step(val key: String, val icon: Ico, val title: String, val right: Right, val text: String, val button: String, val other: Pair<String, () -> Unit>? = null, val go: () -> Unit) {
    val done get() = right != Right.Off
}

private fun Context.open(vararg ways: Intent) {
    // makers move their settings around; the first page that exists is taken
    for (i in ways) if (runCatching { startActivity(i) }.onFailure { Log.i("Familya", "step: ${it.javaClass.simpleName}") }.isSuccess) return
}
private fun Context.itself(action: String) = Intent(action, Uri.fromParts("package", packageName, null))

/** The rights this app needs, one after the other, each with its reason. It opens after pairing, and later when something is missing. */
@Composable
fun StepsPage(k: Kid, onBack: (() -> Unit)?) {
    val kids = LocalKids.current
    val stage = LocalStage.current
    val nav = LocalNav.current
    val c = LocalContext.current
    var round by remember { mutableIntStateOf(0) }
    val now by rememberNow(1_500) // most of these switches are in another app
    LifecycleResumeEffect(Unit) {
        round++
        onPauseOrDispose {}
    }
    val steps = steps(k, now + round) { round++ }
    val done = steps.count { it.done }
    var chosen by rememberSaveable { mutableStateOf<String?>(null) }
    val next = steps.firstOrNull { it.key == chosen && it.right != Right.On } ?: steps.firstOrNull { !it.done }
    fun finish() {
        kids.brain.ready()
        nav.home()
        Keeper.look(c)
    }
    Page(s(R.string.steps), onBack, action = { Txt(s(R.string.steps_done, "$done", "${steps.size}"), Letter.Card, LocalHue.current.text) }, foot = if (onBack != null) null else ({
        if (next == null) Btn(s(R.string.finish), Modifier.fillMaxWidth(), Ico.Check, onClick = ::finish)
        else Btn(s(R.string.finish), Modifier.fillMaxWidth(), kind = Kind.White) { stage.show { EarlySheet(::finish) } }
    })) {
        if (next == null) Card(pad = 4f) {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                SignMark(Sign.Ok, 10f)
                Txt(s(R.string.all_on), Letter.Title, modifier = Modifier.weight(1f))
            }
        } else Card(pad = 4f) {
            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm), Alignment.CenterVertically) {
                Tile(next.icon)
                Txt(next.title, Letter.Title, modifier = Modifier.weight(1f), line = 1.3f)
            }
            Gap(2)
            Txt(next.text, line = 1.5f)
            Gap(3)
            Btn(next.button, Modifier.fillMaxWidth(), onClick = next.go)
            next.other?.let { (text, go) ->
                Gap(2)
                Btn(text, Modifier.fillMaxWidth(), kind = Kind.Soft, onClick = go)
            }
        }
        Lines {
            steps.forEachIndexed { i, t ->
                if (i > 0) Rule()
                Line(
                    t.title, s(when (t.right) { Right.On -> R.string.is_on; Right.Off -> R.string.is_off; Right.Opened -> R.string.is_opened }), t.icon,
                    onClick = if (t.right == Right.On) null else ({ chosen = t.key }), end = { SignMark(if (t.done) Sign.Ok else Sign.Wait, 6f) },
                )
            }
        }
    }
}

@Composable
private fun ColumnScope.EarlySheet(finish: () -> Unit) {
    val stage = LocalStage.current
    Txt(s(R.string.finish_early), Letter.Title, align = TextAlign.Center)
    Txt(s(R.string.finish_note), color = Tone.ink2, align = TextAlign.Center)
    Pair2(
        { Btn(s(R.string.finish), it) { stage.hide(); finish() } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}

/** [look] changes whenever the phone should be asked again. */
@Composable
private fun steps(k: Kid, look: Long, again: () -> Unit): List<Step> {
    val device = LocalKids.current.device
    val words = LocalWords.current
    val c = LocalContext.current
    val app = words.name(s(R.string.app_name))
    val on = s(R.string.turn_on)
    val info = { c.open(c.itself(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)) }

    // a question that was refused twice is not shown any more; then only the page of the app helps
    var asked by remember { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    val rights = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        again()
        if (r[asked] == false && c.page()?.shouldShowRequestPermissionRationale(asked) == false) info()
    }
    val page = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        Filter.follow(c)
        again()
    }
    fun ask(vararg p: String) {
        asked = p[0]
        rights.launch(arrayOf(*p))
    }

    @Composable
    fun of(x: Shield): Step {
        val right = remember(look, k) { device.right(x) }
        val done = right != Right.Off
        return when (x) {
            Shield.Note -> Step(x.key, x.ico, s(R.string.g_note), right, s(R.string.s_note), on) {
                if (Build.VERSION.SDK_INT >= 33 && !device.granted(Manifest.permission.POST_NOTIFICATIONS)) ask(Manifest.permission.POST_NOTIFICATIONS)
                else c.open(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.packageName), c.itself(Settings.ACTION_APPLICATION_DETAILS_SETTINGS))
            }
            Shield.Reader -> {
                val state = remember(look) { device.restricted() }
                // Android names the closed switch in its own words; the same words are used here so that they can be found
                val allow = remember { device.phrase("app_restricted_settings_lockscreen_title") }
                if (state == AppOpsManager.MODE_IGNORED && !done) Step(x.key, x.ico, s(R.string.g_reader), right, s(R.string.s_closed_2, words.name(allow ?: s(R.string.s_allow))), s(R.string.app_info), go = info)
                else {
                    val list = remember { device.phrase("user_installed_services_category_title") }
                    val turnOn = {
                        val name = ComponentName(c, Guard::class.java).flattenToString()
                        c.open(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).putExtra(":settings:fragment_args_key", name).putExtra(":settings:show_fragment_args", Bundle().apply { putString(":settings:fragment_args_key", name) }), Intent(Settings.ACTION_SETTINGS))
                        tried = true
                    }
                    // back again without success: either the message came, or the switch was not touched
                    if (state == null && tried && !done) return Step(x.key, x.ico, s(R.string.g_reader), right, s(R.string.s_closed_3, words.name(allow ?: s(R.string.s_allow))), s(R.string.app_info), on to turnOn, info)
                    val how = when {
                        state != AppOpsManager.MODE_ALLOWED -> s(R.string.s_closed_1, app) // newer versions only decide when the switch is touched
                        list != null -> s(R.string.s_reader_in, words.name(list), app)
                        else -> s(R.string.s_reader_how, app)
                    }
                    Step(x.key, x.ico, s(R.string.g_reader), right, s(R.string.s_reader) + "\n" + how, on, go = turnOn)
                }
            }
            Shield.Admin -> {
                val why = s(R.string.s_admin)
                Step(x.key, x.ico, s(R.string.g_admin), right, why, on) {
                    runCatching { page.launch(Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, device.admin).putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, why)) }.onFailure { c.open(Intent(Settings.ACTION_SECURITY_SETTINGS)) }
                }
            }
            Shield.Web -> Step(x.key, x.ico, s(R.string.g_web), right, s(R.string.s_web), on) {
                val i = runCatching { VpnService.prepare(c) }.getOrNull()
                if (i != null) runCatching { page.launch(i) } else {
                    Filter.follow(c)
                    again()
                }
            }
            Shield.Dns -> Step(x.key, x.ico, s(R.string.g_dns), right, s(R.string.s_dns), s(R.string.open)) { c.open(Intent("android.settings.PRIVATE_DNS_SETTINGS"), Intent(Settings.ACTION_WIRELESS_SETTINGS), Intent(Settings.ACTION_SETTINGS)) }
            Shield.Place -> {
                val fine = remember(look) { device.granted(Manifest.permission.ACCESS_FINE_LOCATION) }
                val always = remember(look) { Build.VERSION.SDK_INT < 29 || device.granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION) }
                val choice = if (Build.VERSION.SDK_INT >= 30) remember { c.packageManager.backgroundPermissionOptionLabel.toString() } else s(R.string.s_always)
                when {
                    !fine -> Step(x.key, x.ico, s(R.string.g_place), right, s(R.string.s_place), on) { ask(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION) }
                    !always -> Step(x.key, x.ico, s(R.string.g_place), right, s(R.string.s_place_always, words.name(choice)), s(R.string.go_on)) { if (Build.VERSION.SDK_INT >= 29) ask(Manifest.permission.ACCESS_BACKGROUND_LOCATION) }
                    else -> Step(x.key, x.ico, s(R.string.g_place), right, s(R.string.s_place_switch), on) { c.open(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)) }
                }
            }
            Shield.Battery -> Step(x.key, x.ico, s(R.string.g_battery), right, s(if (device.ownList) R.string.s_battery_own else R.string.s_battery), on) {
                c.open(*listOfNotNull(if (right == Right.Opened) device.saver() else null, device.askBattery(), Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)).toTypedArray())
                device.batteryAsked()
            }
        }
    }
    val order = listOf(Shield.Note, Shield.Reader, Shield.Admin, Shield.Web, Shield.Dns, Shield.Place, Shield.Battery)
    val needed = remember(look, k) { device.needed(k.policy) }
    val list = order.filter { it in needed }.map { of(it) }.toMutableList()
    val open = s(R.string.open)
    for (e in remember(look, k) { device.extras() }) {
        val (icon, title, text) = when (e.key) {
            "saver" -> Triple(Ico.Battery, s(R.string.s_saver), s(R.string.s_saver_text))
            "auto" -> Triple(Ico.Refresh, s(R.string.s_auto), s(R.string.s_auto_text, app))
            "install" -> Triple(Ico.Load, s(R.string.s_install), s(R.string.s_install_text, app))
            else -> Triple(Ico.Phone, s(R.string.s_popups), s(R.string.s_popups_text))
        }
        list += Step(e.key, icon, title, e.right, text, open) {
            c.open(e.way, c.itself(Settings.ACTION_APPLICATION_DETAILS_SETTINGS))
            device.opened(e.key)
            again()
        }
    }
    return list
}
