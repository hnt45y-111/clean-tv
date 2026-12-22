package com.familya.app

import android.content.Context
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.Image
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import com.familya.core.*
import com.familya.core.Size as Letter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import java.io.File

@Serializable
data class AppRow(val pkg: String, val label: String, val mode: String = "ok", val study: Boolean = false, val icon: Boolean = false, val added: Ms = 0, val week: Double = 0.0)

/** Pictures of the apps, kept on this phone after the first time. */
object Icons {
    val ready = mutableStateMapOf<String, ImageBitmap>()
    private fun file(c: Context, pkg: String) = File(File(c.cacheDir, "icons").apply { mkdirs() }, "$pkg.png")
    suspend fun load(c: Context, hub: Hub, child: String, pkgs: List<String>) {
        val missing = ArrayList<String>()
        for (p in pkgs) if (p !in ready) {
            val b = withContext(Dispatchers.IO) { runCatching { BitmapFactory.decodeFile(file(c, p).path) }.getOrNull() }
            if (b != null) ready[p] = b.asImageBitmap() else missing += p
        }
        for (part in missing.chunked(40)) {
            val o = hub.call("icons") { put("child", child); put("pkgs", buildJsonArray { part.forEach { add(JsonPrimitive(it)) } }) }.getValue("icons").jsonObject
            for ((p, v) in o) {
                val bytes = runCatching { Base64.decode((v as JsonPrimitive).content, Base64.DEFAULT) }.getOrNull() ?: continue
                val b = withContext(Dispatchers.IO) { BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.also { runCatching { file(c, p).writeBytes(bytes) } } } ?: continue
                ready[p] = b.asImageBitmap()
            }
        }
    }
}

@Composable
fun AppIcon(pkg: String) {
    val b = Icons.ready[pkg]
    if (b == null) Tile(Ico.Apps, back = Tone.soft, front = Tone.ink2)
    else Image(b, null, Modifier.size(10.mm).clip(RoundedCornerShape(2.mm)))
}

private fun signOf(mode: String) = when (mode) { "no" -> Sign.Stop; "wait" -> Sign.Wait; else -> Sign.Ok }
private fun wordOf(mode: String) = when (mode) { "no" -> R.string.m_no; "wait" -> R.string.m_wait; "always" -> R.string.m_always; else -> R.string.m_ok }

@Composable
fun AppsPage(k: Child) {
    val nav = LocalNav.current
    val hub = LocalHub.current
    val c = LocalContext.current
    val stage = LocalStage.current
    val words = LocalWords.current
    val work = rememberWork()
    fun read(o: JsonObject) = json.decodeFromJsonElement<List<AppRow>>(o.getValue("apps"))
    var list by remember { mutableStateOf(hub.kept["apps/${k.id}"]?.let { runCatching { read(it) }.getOrNull() }) }
    var find by rememberSaveable { mutableStateOf("") }
    var show by rememberSaveable { mutableIntStateOf(0) }
    val waiting = hub.family.value?.requests?.count { it.child == k.id && it.kind == "app" }
    LaunchedEffect(k.id, waiting, k.statusAt) {
        runCatching { hub.call("apps") { put("child", k.id) }.also { hub.kept["apps/${k.id}"] = it }.let(::read) }.onSuccess { l ->
            list = l
            runCatching { Icons.load(c.applicationContext, hub, k.id, l.filter { it.icon }.map { it.pkg }) }
        }.onFailure { if (list == null) list = emptyList() }
    }
    fun set(a: AppRow) {
        val old = list
        list = list?.map { if (it.pkg == a.pkg) a else it }
        work.run {
            runCatching { hub.call("app-set") { put("child", k.id); put("pkg", a.pkg); put("mode", a.mode); put("study", a.study) } }.onFailure { list = old }.getOrThrow()
        }
    }
    val filters = listOf(R.string.f_all, R.string.f_no, R.string.f_always, R.string.f_study)
    val shown = list?.filter {
        when (show) { 1 -> it.mode == "no" || it.mode == "wait"; 2 -> it.mode == "always"; 3 -> it.study; else -> true } && (find.isBlank() || it.label.contains(find.trim(), true))
    }?.sortedWith(compareBy<AppRow> { if (it.mode == "wait") 0 else 1 }.thenByDescending { it.week }.thenBy { it.label.lowercase() })
    Page(s(R.string.apps), nav::back, scroll = false) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 6.mm + WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()), verticalArrangement = Arrangement.spacedBy(2.mm)) {
            item {
                Lines {
                    val t = s(R.string.approve_new)
                    Line(t, s(R.string.approve_note), end = {
                        Toggle(k.policy.approve, t, enabled = work.busy == null) { on -> work.run { hub.call("rules") { put("child", k.id); put("policy", json.encodeToJsonElement(k.policy.copy(approve = on))) } } }
                    })
                }
            }
            item { Field(find, { find = it }, s(R.string.find_app), keyboard = KeyboardOptions(imeAction = ImeAction.Search), end = { Icon(Ico.Find, 5f, Tone.ink2) }) }
            item { Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), Arrangement.spacedBy(2.mm)) { filters.forEachIndexed { i, t -> Chip(s(t), show == i, off = Tone.white) { show = i } } } }
            when {
                shown == null -> item { Row(Modifier.fillMaxWidth(), Arrangement.Center) { Spinner(8f) } }
                shown.isEmpty() -> item { Card { Txt(s(if (list!!.isEmpty()) R.string.apps_none_yet else R.string.apps_none), color = Tone.ink2, align = TextAlign.Center, modifier = Modifier.fillMaxWidth()) } }
                else -> items(shown, { it.pkg }) { a ->
                    Card(pad = 0f) {
                        val used = if (a.week >= 60) words.span((a.week / 60).toInt()) else null
                        Line(a.label, words.join(listOfNotNull(s(wordOf(a.mode)), if (a.study) s(R.string.m_study) else null, used?.let { s(R.string.this_week, it) })), lead = { AppIcon(a.pkg) }, end = { SignMark(signOf(a.mode), 5f) }, onClick = {
                            stage.show { AppSheet(a) { set(it) } }
                        })
                    }
                }
            }
        }
    }
}

@Composable
private fun ColumnScope.AppSheet(app: AppRow, onSet: (AppRow) -> Unit) {
    val stage = LocalStage.current
    var a by remember { mutableStateOf(app) }
    AppIcon(a.pkg)
    Txt(a.label, Letter.Title, align = TextAlign.Center, lines = 2)
    Lines {
        for ((i, m) in listOf("ok", "no", "always").withIndex()) {
            if (i > 0) Rule()
            Line(s(wordOf(m)), s(when (m) { "ok" -> R.string.m_ok_note; "no" -> R.string.m_no_note; else -> R.string.m_always_note }), onClick = { a = a.copy(mode = m) }, end = { if (a.mode == m) SignMark(signOf(m), 6f) })
        }
        Rule()
        val t = s(R.string.m_study)
        Line(t, end = { Toggle(a.study, t) { a = a.copy(study = it) } })
    }
    Pair2(
        { Btn(s(R.string.save), it, Ico.Check, enabled = a != app && a.mode != "wait") { onSet(a); stage.hide() } },
        { Btn(s(R.string.back), it, kind = Kind.Soft) { stage.hide() } },
    )
}
