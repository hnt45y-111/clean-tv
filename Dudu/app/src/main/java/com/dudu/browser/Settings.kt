package com.dudu.browser

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import org.mozilla.geckoview.StorageController

@Composable
fun SettingsRoute(r: String) {
    when (r) {
        "settings/level" -> Page("حظر الإعلانات") {
            Text("اختر مستوى الحماية. يمكنك إيقافها لأي موقع من زر الدرع في شريط العنوان.", style = ts(13, c = d.mu), modifier = Modifier.padding(horizontal = 22.dp, vertical = 6.dp))
            LevelPicker(S.adLevel) { S.adLevel = it; Shield.applyEngineBlocking(); Shield.pushConfig() }
            SectionTitle("الإحصائيات")
            Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StatBox("إعلان ومتتبع", S.statAds.toString(), Modifier.weight(1f))
                StatBox("نافذة منبثقة", S.statPopups.toString(), Modifier.weight(1f))
                StatBox("توجيه مزعج", S.statRedirects.toString(), Modifier.weight(1f))
            }
            Group(Modifier.padding(16.dp)) {
                SettingRow(R.drawable.ic_hand, "المواقع المستثناة", "${S.exceptions.size} موقع", onClick = { Nav.go("settings/exceptions") }) { Chev() }
            }
        }
        "settings/exceptions" -> Page("المواقع المستثناة") {
            if (S.exceptions.isEmpty()) Text("لا توجد مواقع مستثناة. أوقف الحماية لموقع من زر الدرع.", style = ts(14, c = d.mu), modifier = Modifier.padding(22.dp))
            else Group(Modifier.padding(16.dp)) {
                S.exceptions.forEach { h ->
                    SettingRow(R.drawable.ic_globe, h) { RoundBtn(R.drawable.ic_trash_2, { S.toggleException(h); Shield.pushConfig() }, 36.dp, tint = d.red) }
                }
            }
        }
        "settings/appearance" -> Page("المظهر") { AppearancePicker() }
        "settings/engine" -> Page("محرك البحث") { EnginePicker() }
        "settings/bar" -> Page("شريط البحث") { BarPicker() }
        "settings/tools" -> Page("تخصيص الأدوات") { ToolsPicker() }
        "settings/player" -> Page("المشغل") { PlayerOptions() }
        "settings/downloads" -> Page("التحميل") { DownloadOptions() }
        "settings/about" -> Page("حول dudu") { About() }
        else -> SettingsHome()
    }
}

@Composable
private fun Page(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize()) {
        TopBar(title, { Nav.back() })
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).navigationBarsPadding().padding(bottom = 30.dp), content = content)
    }
}

@Composable
private fun SettingsHome() {
    val act = MainActivity.current
    val ctx = LocalContext.current
    var clear by remember { mutableStateOf(false) }
    Page("الإعدادات") {
        // default browser banner
        if (act != null && !act.isDefaultBrowser()) Row(
            Modifier.padding(16.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brush.linearGradient(listOf(d.acc, d.acc2)))
                .clickable { act.requestDefaultBrowser() }.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Logo(42.dp)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text("اجعل dudu متصفحك الأساسي", style = ts(15, FontWeight.Bold, Color.White))
                Text("لتفتح الروابط مباشرة مع الحماية", style = ts(12, c = Color(0xDDFFFFFF)))
            }
            Ico(R.drawable.ic_chevron_left, 20.dp, Color.White)
        }
        SectionTitle("الحماية")
        Group(Modifier.padding(horizontal = 16.dp)) {
            SettingRow(levelIcons[S.adLevel], "حظر الإعلانات والمنبثقات", levelDesc[S.adLevel], onClick = { Nav.go("settings/level") }) { ValuePill(levelNames[S.adLevel], d.acc) }
            Divider()
            SettingRow(R.drawable.ic_hand, "المواقع المستثناة", "${S.exceptions.size} موقع", onClick = { Nav.go("settings/exceptions") }) { Chev() }
        }
        SectionTitle("الشكل والتصفح")
        Group(Modifier.padding(horizontal = 16.dp)) {
            SettingRow(R.drawable.ic_palette, "المظهر", "${themeNames[S.themeMode]} · ${ACCENTS[S.accent.coerceIn(0, ACCENTS.lastIndex)].name}", onClick = { Nav.go("settings/appearance") }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_search, "محرك البحث", ENGINES[S.engine.coerceIn(0, ENGINES.lastIndex)].name, onClick = { Nav.go("settings/engine") }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_panel_bottom, "شريط البحث", barNames[S.barMode], onClick = { Nav.go("settings/bar") }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_blocks, "تخصيص الأدوات", "${S.tools.size} في الشريط", onClick = { Nav.go("settings/tools") }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_layers, "استعادة التبويبات", "فتح التبويبات السابقة عند التشغيل") { DSwitch(S.restoreTabs) { S.restoreTabs = it; if (it) Tabs.saveState() else S.savedTabs = emptyList() } }
        }
        SectionTitle("الفيديو والتحميل")
        Group(Modifier.padding(horizontal = 16.dp)) {
            SettingRow(R.drawable.ic_clapperboard, "المشغل", if (S.autoOpenPlayer) "يفتح تلقائيًا عند التشغيل" else "يدوي", onClick = { Nav.go("settings/player") }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_zap, "التحميل", "${S.connections} اتصالات · ${S.parallelDownloads} ملفات معًا" + if (S.accelerate) " · المسرّع" else "", onClick = { Nav.go("settings/downloads") }) { Chev() }
        }
        SectionTitle("البيانات")
        Group(Modifier.padding(horizontal = 16.dp)) {
            SettingRow(R.drawable.ic_history, "السجل", "${Library.history.size} صفحة", onClick = { Nav.go("history") }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_bookmark, "المفضلة", "${Library.bookmarks.size} موقع", onClick = { Nav.go("bookmarks") }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_eraser, "مسح بيانات التصفح", "الكوكيز، الذاكرة المؤقتة، السجل", onClick = { clear = true }) { Chev() }
        }
        SectionTitle("عام")
        Group(Modifier.padding(horizontal = 16.dp)) {
            SettingRow(R.drawable.ic_app_window, "المتصفح الافتراضي", if (act?.isDefaultBrowser() == true) "dudu هو المتصفح الأساسي" else "غير مفعّل", onClick = { act?.requestDefaultBrowser() }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_sparkles, "إعادة التهيئة", "تشغيل خطوات الإعداد الأولى من جديد", onClick = { Nav.reset(); S.onboarded = false }) { Chev() }
            Divider()
            SettingRow(R.drawable.ic_info, "حول dudu", "الإصدار ${appVersion(ctx)}", onClick = { Nav.go("settings/about") }) { Chev() }
        }
    }
    if (clear) ClearDialog { clear = false }
}

private fun appVersion(c: android.content.Context) = try { c.packageManager.getPackageInfo(c.packageName, 0).versionName ?: "1.0" } catch (e: Exception) { "1.0" }

@Composable
private fun ClearDialog(close: () -> Unit) {
    var history by remember { mutableStateOf(true) }
    var cookies by remember { mutableStateOf(true) }
    var cache by remember { mutableStateOf(true) }
    AlertDialog(
        onDismissRequest = close, containerColor = d.s1,
        title = { Text("مسح بيانات التصفح", style = ts(17, FontWeight.Bold, d.tx)) },
        text = {
            Column {
                CheckRow("السجل", history) { history = it }
                CheckRow("الكوكيز وبيانات المواقع", cookies) { cookies = it }
                CheckRow("الصور والملفات المؤقتة", cache) { cache = it }
            }
        },
        confirmButton = {
            TextButton({
                if (history) Library.clearHistory()
                var flags = 0L
                if (cookies) flags = flags or StorageController.ClearFlags.COOKIES or StorageController.ClearFlags.DOM_STORAGES or StorageController.ClearFlags.SITE_DATA or StorageController.ClearFlags.AUTH_SESSIONS
                if (cache) flags = flags or StorageController.ClearFlags.ALL_CACHES
                if (flags != 0L) Tabs.runtime.storageController.clearData(flags)
                Ui.toast("تم المسح", R.drawable.ic_circle_check)
                close()
            }) { Text("مسح", style = ts(14, FontWeight.Bold, d.red)) }
        },
        dismissButton = { TextButton(close) { Text("إلغاء", style = ts(14, c = d.mu)) } },
    )
}

@Composable
private fun CheckRow(text: String, on: Boolean, set: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable { set(!on) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Radio(on)
        Spacer(Modifier.width(12.dp))
        Text(text, style = ts(14, c = d.tx))
    }
}

// ------------------------------------------------------------------ shared pickers (used by onboarding too)

val themeNames = listOf("داكن", "فاتح", "أسود AMOLED", "حسب النظام")
val themeIcons = listOf(R.drawable.ic_moon, R.drawable.ic_sun, R.drawable.ic_smartphone, R.drawable.ic_sparkles)
val bgNames = listOf("لون ثابت", "تدرّج", "صورة", "ضبابي")
val barNames = listOf("في الأعلى", "في الأسفل", "يختفي عند التمرير", "مخفي · يظهر بالسحب")
private val barDesc = listOf(
    "شريط العنوان أعلى الشاشة والأدوات في الأسفل",
    "كل شيء في الأسفل قريب من إبهامك",
    "يختفي عند النزول في الصفحة ويعود عند الصعود",
    "شاشة كاملة للصفحة، اسحب من الأسفل لإظهاره",
)
private val barIcons = listOf(R.drawable.ic_panel_top, R.drawable.ic_panel_bottom, R.drawable.ic_arrow_down, R.drawable.ic_eye_off)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AppearancePicker() {
    val act = MainActivity.current
    SectionTitle("الوضع")
    Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        themeNames.forEachIndexed { i, n ->
            val p = palette(i, S.accent, true)
            Column(
                Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(d.s1)
                    .border(if (S.themeMode == i) 2.dp else 1.dp, if (S.themeMode == i) d.acc else d.bd, RoundedCornerShape(18.dp))
                    .clickable { S.themeMode = i }.padding(8.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(Modifier.fillMaxWidth().height(58.dp).clip(RoundedCornerShape(12.dp)).background(if (i == 3) Brush.horizontalGradient(listOf(palette(0, S.accent, true).bg, palette(1, S.accent, false).bg)) else Brush.linearGradient(listOf(p.bg, p.bg))).border(1.dp, d.bd, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.width(34.dp).height(6.dp).clip(RoundedCornerShape(3.dp)).background(p.acc))
                        Spacer(Modifier.height(5.dp))
                        Box(Modifier.width(24.dp).height(5.dp).clip(RoundedCornerShape(3.dp)).background(p.mu.copy(alpha = .6f)))
                    }
                }
                Text(n, style = ts(11, FontWeight.Medium, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp))
            }
        }
    }
    SectionTitle("لون التطبيق")
    FlowRow(Modifier.padding(horizontal = 16.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp), maxItemsInEachRow = 4) {
        ACCENTS.forEachIndexed { i, a ->
            val sel = S.accent == i
            Row(
                Modifier.weight(1f).clip(RoundedCornerShape(16.dp)).background(d.s1).border(if (sel) 2.dp else 1.dp, if (sel) a.a else d.bd, RoundedCornerShape(16.dp))
                    .clickable { S.accent = i }.padding(horizontal = 9.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(Brush.linearGradient(listOf(a.a, a.b))), contentAlignment = Alignment.Center) {
                    if (sel) Ico(R.drawable.ic_check, 14.dp, Color.White)
                }
                Spacer(Modifier.width(6.dp))
                Text(a.name, style = ts(11, FontWeight.Medium, d.tx), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
    SectionTitle("الخلفية")
    Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        bgNames.forEachIndexed { i, n ->
            val sel = S.background == i
            Column(
                Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(d.s1).border(if (sel) 2.dp else 1.dp, if (sel) d.acc else d.bd, RoundedCornerShape(18.dp))
                    .clickable {
                        if ((i == 2 || i == 3) && S.bgImage.isEmpty()) { S.background = i; act?.pickBackground() } else S.background = i
                    }.padding(8.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                val brush = when (i) {
                    0 -> Brush.linearGradient(listOf(d.bg, d.bg))
                    1 -> Brush.verticalGradient(listOf(d.acc.copy(alpha = .45f), d.bg))
                    2 -> Brush.linearGradient(listOf(Color(0xFF3B6E8C), Color(0xFFBF7A3F), Color(0xFF4B3FBF)))
                    else -> Brush.linearGradient(listOf(d.acc.copy(alpha = .5f), d.bg, d.mint.copy(alpha = .35f)))
                }
                Box(Modifier.fillMaxWidth().height(58.dp).clip(RoundedCornerShape(12.dp)).background(brush).border(1.dp, d.bd, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                    if (i == 2) Ico(R.drawable.ic_image, 20.dp, Color.White)
                }
                Text(n, style = ts(11, FontWeight.Medium, d.tx), modifier = Modifier.padding(top = 6.dp))
            }
        }
    }
    if (S.background >= 2) Row(Modifier.padding(16.dp)) {
        GhostButton(if (S.bgImage.isEmpty()) "اختيار صورة" else "تغيير الصورة", Modifier.fillMaxWidth(), R.drawable.ic_image) { act?.pickBackground() }
    }
}

@Composable
fun EnginePicker() {
    Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        ENGINES.forEachIndexed { i, e ->
            Card(selected = S.engine == i, onClick = { S.engine = i }) {
                Letter(e.name, 42.dp)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(e.name, style = ts(15, FontWeight.SemiBold, d.tx))
                    Text(engineDesc.getOrElse(i) { "" }, style = ts(12, c = d.mu))
                }
                Radio(S.engine == i)
            }
        }
    }
}

private val engineDesc = listOf("الأشهر والأدق نتائج", "بحث خاص بدون تتبع", "من مايكروسوفت", "مستقل ويحترم الخصوصية")

@Composable
fun BarPicker() {
    Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        barNames.forEachIndexed { i, n ->
            Card(selected = S.barMode == i, onClick = { S.barMode = i; B.barShown = true }) {
                BarPreview(i)
                Spacer(Modifier.width(13.dp))
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Ico(barIcons[i], 16.dp, d.acc); Spacer(Modifier.width(6.dp))
                        Text(n, style = ts(15, FontWeight.SemiBold, d.tx))
                    }
                    Text(barDesc[i], style = ts(12, c = d.mu), modifier = Modifier.padding(top = 3.dp))
                }
                Radio(S.barMode == i)
            }
        }
    }
}

@Composable
private fun BarPreview(mode: Int) {
    Column(Modifier.size(width = 44.dp, height = 70.dp).clip(RoundedCornerShape(10.dp)).background(d.bg).border(1.5.dp, d.bd, RoundedCornerShape(10.dp)).padding(4.dp)) {
        val bar = @Composable { Box(Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)).background(d.acc)) }
        val dash = @Composable { Box(Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)).border(1.dp, d.acc, RoundedCornerShape(4.dp))) }
        if (mode == 0) bar()
        Spacer(Modifier.weight(1f))
        when (mode) {
            1 -> bar()
            2 -> dash()
            3 -> Box(Modifier.align(Alignment.CenterHorizontally).width(16.dp).height(3.dp).clip(RoundedCornerShape(2.dp)).background(d.mu))
        }
    }
}

@Composable
fun ToolsPicker() {
    val inBar = S.tools
    Text("اختر حتى ${Tools.MAX_IN_BAR} أدوات للشريط السفلي، والباقي يظهر في القائمة.", style = ts(13, c = d.mu), modifier = Modifier.padding(horizontal = 22.dp, vertical = 6.dp))
    // live preview
    Row(
        Modifier.padding(16.dp).fillMaxWidth().height(54.dp).clip(RoundedCornerShape(18.dp)).background(d.s1).border(1.dp, d.bd, RoundedCornerShape(18.dp)).padding(horizontal = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        inBar.mapNotNull { Tools.byId(it) }.forEach { Box(Modifier.weight(1f), contentAlignment = Alignment.Center) { Ico(it.icon, 22.dp, d.tx) } }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) { Ico(R.drawable.ic_ellipsis_vertical, 22.dp, d.mu) }
    }
    SectionTitle("في الشريط (${inBar.size}/${Tools.MAX_IN_BAR})", "الافتراضي") { S.tools = Tools.DEFAULT }
    Group(Modifier.padding(horizontal = 16.dp)) {
        inBar.forEachIndexed { i, id ->
            val t = Tools.byId(id) ?: return@forEachIndexed
            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconBox(t.icon, size = 36.dp)
                Spacer(Modifier.width(12.dp))
                Text(t.label, style = ts(14, FontWeight.Medium, d.tx), modifier = Modifier.weight(1f))
                RoundBtn(R.drawable.ic_arrow_up, { if (i > 0) S.tools = inBar.toMutableList().apply { add(i - 1, removeAt(i)) } }, 34.dp, enabled = i > 0)
                Spacer(Modifier.width(6.dp))
                RoundBtn(R.drawable.ic_arrow_down, { if (i < inBar.lastIndex) S.tools = inBar.toMutableList().apply { add(i + 1, removeAt(i)) } }, 34.dp, enabled = i < inBar.lastIndex)
                Spacer(Modifier.width(6.dp))
                RoundBtn(R.drawable.ic_x, { S.tools = inBar - id }, 34.dp, tint = d.red)
            }
        }
    }
    SectionTitle("أدوات متاحة")
    Group(Modifier.padding(horizontal = 16.dp)) {
        Tools.ALL.filter { it.id !in inBar }.forEach { t ->
            val full = inBar.size >= Tools.MAX_IN_BAR
            Row(Modifier.fillMaxWidth().clickable(enabled = !full) { S.tools = inBar + t.id }.padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                IconBox(t.icon, d.mu, d.s2, 36.dp)
                Spacer(Modifier.width(12.dp))
                Text(t.label, style = ts(14, FontWeight.Medium, d.tx), modifier = Modifier.weight(1f))
                Ico(R.drawable.ic_plus, 20.dp, if (full) d.mu.copy(alpha = .4f) else d.acc)
            }
        }
    }
}

@Composable
fun PlayerOptions() {
    Group(Modifier.padding(16.dp)) {
        SettingRow(R.drawable.ic_clapperboard, "مشغل dudu هو الأساسي", "يشتغل الفيديو بمكانه في الصفحة بمشغل dudu فورًا") { DSwitch(S.autoOpenPlayer) { S.autoOpenPlayer = it; Shield.pushConfig() } }
        Divider()
        SettingRow(R.drawable.ic_list_end, "تشغيل التالي تلقائيًا", "ينتقل للفيديو أو الحلقة التالية بعد 5 ثوانٍ") { DSwitch(S.autoplayNext) { S.autoplayNext = it } }
    }
    SectionTitle("سرعة التشغيل الافتراضية")
    Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("0.75", "1.0", "1.25", "1.5", "2.0").forEach { sp -> Chip("${sp.removeSuffix(".0")}x", S.playerSpeed == sp, { S.playerSpeed = sp }) }
    }
    SectionTitle("داخل المشغل")
    Group(Modifier.padding(horizontal = 16.dp)) {
        SettingRow(R.drawable.ic_download, "زر التحميل", "مع اختيار الجودة")
        Divider()
        SettingRow(R.drawable.ic_skip_forward, "التالي والسابق", "مع العدّ التنازلي للتالي")
        Divider()
        SettingRow(R.drawable.ic_maximize, "شاشة كاملة بالعرض", "زر واحد للتدوير")
        Divider()
        SettingRow(R.drawable.ic_hand, "الإيماءات", "نقرتان للتقديم ±10ث، السحب يسارًا للسطوع ويمينًا للصوت")
    }
}

@Composable
fun DownloadOptions() {
    Group(Modifier.padding(16.dp)) {
        SettingRow(R.drawable.ic_zap, "مسرّع التحميل", if (S.accelerate) "مفعّل: يستغل كامل سرعة الإنترنت" else "متوقف") { DSwitch(S.accelerate) { S.accelerate = it } }
    }
    Column(Modifier.padding(horizontal = 22.dp).padding(bottom = 6.dp)) {
        Text("كيف يعمل؟", style = ts(13, FontWeight.SemiBold, d.tx))
        listOf(
            "يقسّم الملف إلى قطع أصغر ويحمّلها معًا من عدة اتصالات.",
            "يزيد عدد الاتصالات تدريجيًا (حتى 32) ما دامت السرعة ترتفع، ويتوقف عن الزيادة عندما يمتلئ خط الإنترنت أو يحدّ الخادم.",
            "يراقب كل اتصال؛ الاتصال الأبطأ بكثير من البقية يُقطع ويُفتح بدله اتصال جديد (غالبًا عبر مسار أسرع).",
            "في النهاية يحمّل آخر القطع من اتصالين معًا ويأخذ الأسرع، فلا ينتظر الملف قطعة واحدة بطيئة.",
            "في فيديوهات البث (m3u8 وغيرها) يضاعف عدد الأجزاء التي تُحمّل معًا.",
        ).forEach { t -> Text("•  $t", style = ts(12, c = d.mu), modifier = Modifier.padding(top = 4.dp)) }
        Text("لا يتجاوز سرعة باقتك؛ هو يقرّب التحميل منها قدر الإمكان. قد يستهلك البطارية والبيانات أكثر قليلًا.", style = ts(12, FontWeight.Medium, d.acc), modifier = Modifier.padding(top = 6.dp))
    }
    SectionTitle("اتصالات لكل ملف: ${S.connections}")
    Text("كلما زاد العدد زادت السرعة. بعض الخوادم تحدّ من الاتصالات.", style = ts(12, c = d.mu), modifier = Modifier.padding(horizontal = 22.dp))
    Slider(
        S.connections.toFloat(), { S.connections = it.toInt() }, valueRange = 1f..32f, steps = 30,
        colors = SliderDefaults.colors(thumbColor = d.acc, activeTrackColor = d.acc, inactiveTrackColor = d.s2),
        modifier = Modifier.padding(horizontal = 18.dp),
    )
    SectionTitle("تحميلات في نفس الوقت: ${S.parallelDownloads}")
    Slider(
        S.parallelDownloads.toFloat(), { S.parallelDownloads = it.toInt() }, valueRange = 1f..6f, steps = 4,
        colors = SliderDefaults.colors(thumbColor = d.acc, activeTrackColor = d.acc, inactiveTrackColor = d.s2),
        modifier = Modifier.padding(horizontal = 18.dp),
    )
    Group(Modifier.padding(16.dp)) {
        SettingRow(R.drawable.ic_wifi, "التحميل عبر Wi-Fi فقط", "يتوقف مؤقتًا على بيانات الهاتف") { DSwitch(S.wifiOnly) { S.wifiOnly = it; Downloads.schedule() } }
        Divider()
        SettingRow(R.drawable.ic_folder_down, "مكان الحفظ", "Download/dudu")
    }
}

@Composable
private fun About() {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Logo(84.dp)
        Spacer(Modifier.height(10.dp))
        Wordmark(34)
        Text("الإصدار ${appVersion(ctx)}", style = ts(13, c = d.mu), modifier = Modifier.padding(top = 4.dp))
        Text("متصفح ومدير تحميل سريع مع مشغل فيديو كامل وحماية من الإعلانات والتوجيه المزعج.", style = ts(14, c = d.tx), modifier = Modifier.padding(top = 16.dp))
    }
    SectionTitle("مبني على")
    Group(Modifier.padding(horizontal = 16.dp)) {
        SettingRow(R.drawable.ic_globe, "GeckoView", "محرك Mozilla · MPL 2.0", onClick = { open(ctx, "https://mozilla.github.io/geckoview/") })
        Divider()
        SettingRow(R.drawable.ic_shield, "Ghostery Adblocker + قوائم uBlock Origin", "MPL 2.0 · GPLv3 · CC BY-SA", onClick = { open(ctx, "https://github.com/ghostery/adblocker") })
        Divider()
        SettingRow(R.drawable.ic_film, "AndroidX Media3", "Apache 2.0")
        Divider()
        SettingRow(R.drawable.ic_file_text, "IBM Plex Sans Arabic · Lucide", "OFL 1.1 · ISC")
    }
}

private fun open(ctx: android.content.Context, url: String) {
    Nav.reset()
    Tabs.create(url)
}

@Suppress("unused")
private fun external(ctx: android.content.Context, url: String) = try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: Exception) { }
