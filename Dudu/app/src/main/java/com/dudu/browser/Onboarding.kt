package com.dudu.browser

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

private const val STEPS = 7

/** First run: pick the settings step by step, the last step makes dudu the default browser. */
@Composable
fun Onboarding() {
    var step by rememberSaveable { mutableIntStateOf(0) }
    val act = MainActivity.current
    BackHandler(enabled = step > 0) { step-- }
    fun finish() {
        S.onboarded = true
        Shield.applyEngineBlocking(); Shield.pushConfig()
        act?.askNotifications()
    }
    AppBackground {
        Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding()) {
            // progress
            if (step > 0) Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                for (i in 1 until STEPS) {
                    Box(
                        Modifier.weight(1f).height(5.dp).padding(horizontal = 2.dp).clip(RoundedCornerShape(3.dp))
                            .background(if (i <= step) Brush.horizontalGradient(listOf(d.acc, d.mint)) else Brush.horizontalGradient(listOf(d.s2, d.s2)))
                    )
                }
                Spacer(Modifier.width(10.dp))
                Text("تخطي", style = ts(13, FontWeight.Medium, d.mu), modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(d.s1).clickable { step = STEPS - 1 }.padding(horizontal = 10.dp, vertical = 4.dp))
            }
            AnimatedContent(step, Modifier.weight(1f), transitionSpec = {
                val dir = if (targetState > initialState) -1 else 1 // RTL: next slides from the left
                slideInHorizontally { it * dir } togetherWith slideOutHorizontally { -it * dir }
            }, label = "onb") { s ->
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
                    when (s) {
                        0 -> Welcome()
                        1 -> { Head(R.drawable.ic_shield_check, "حظر الإعلانات", "اختر مستوى الحماية. يمكنك تغييره في أي وقت."); LevelPicker(S.adLevel) { S.adLevel = it } }
                        2 -> { Head(R.drawable.ic_palette, "المظهر", "اختر الوضع واللون والخلفية التي تناسبك."); AppearancePicker() }
                        3 -> { Head(R.drawable.ic_search, "محرك البحث", "Google هو الافتراضي، ويمكنك اختيار غيره."); EnginePicker() }
                        4 -> { Head(R.drawable.ic_panel_bottom, "شريط البحث", "أين تريد شريط البحث؟"); BarPicker() }
                        5 -> { Head(R.drawable.ic_clapperboard, "المشغل والتحميل", "عند تشغيل أي فيديو يفتح في مشغل dudu مع زر التحميل."); PlayerOptionsShort() }
                        else -> DefaultStep(act?.isDefaultBrowser() == true) { act?.requestDefaultBrowser() }
                    }
                }
            }
            Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (step in 1 until STEPS - 1) GhostButton("السابق", Modifier.weight(0.6f)) { step-- }
                when (step) {
                    0 -> PrimaryButton("لنبدأ", Modifier.weight(1f), R.drawable.ic_arrow_left) { step = 1 }
                    STEPS - 1 -> PrimaryButton(if (act?.isDefaultBrowser() == true) "ابدأ التصفح" else "لاحقًا، ابدأ التصفح", Modifier.weight(1f), R.drawable.ic_arrow_left, mint = act?.isDefaultBrowser() == true) { finish() }
                    else -> PrimaryButton("التالي", Modifier.weight(1f), R.drawable.ic_arrow_left) { step++ }
                }
            }
        }
    }
}

@Composable
private fun Welcome() {
    Column(Modifier.fillMaxWidth().padding(28.dp).padding(top = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Logo(110.dp)
        Spacer(Modifier.height(18.dp))
        Wordmark(46)
        Text("تصفّح، شاهد، حمّل… بسرعة وبدون إزعاج", style = ts(16, FontWeight.Medium, d.mu), textAlign = TextAlign.Center, modifier = Modifier.padding(top = 10.dp))
        Spacer(Modifier.height(34.dp))
        Feature(R.drawable.ic_zap, "تحميل فائق السرعة", "حتى 16 اتصالًا لكل ملف مع الاستئناف")
        Feature(R.drawable.ic_clapperboard, "مشغل كامل", "زر تحميل، التالي تلقائيًا، وشاشة كاملة بالعرض")
        Feature(R.drawable.ic_shield_check, "حظر ذكي", "إعلانات، نوافذ منبثقة، وتوجيه لمواقع مزعجة")
    }
}

@Composable
private fun Feature(icon: Int, title: String, sub: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        IconBox(icon, size = 46.dp)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = ts(15, FontWeight.SemiBold, d.tx))
            Text(sub, style = ts(12, c = d.mu))
        }
    }
}

@Composable
private fun Head(icon: Int, title: String, sub: String) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 10.dp)) {
        IconBox(icon, size = 52.dp)
        Text(title, style = ts(26, FontWeight.Bold, d.tx), modifier = Modifier.padding(top = 14.dp))
        Text(sub, style = ts(14, c = d.mu), modifier = Modifier.padding(top = 4.dp, bottom = 6.dp))
    }
}

@Composable
private fun PlayerOptionsShort() {
    Group(Modifier.padding(16.dp)) {
        SettingRow(R.drawable.ic_clapperboard, "فتح مشغل dudu تلقائيًا", "عند تشغيل أي فيديو") { DSwitch(S.autoOpenPlayer) { S.autoOpenPlayer = it } }
        Divider()
        SettingRow(R.drawable.ic_list_end, "تشغيل التالي تلقائيًا", "الحلقة التالية تبدأ وحدها") { DSwitch(S.autoplayNext) { S.autoplayNext = it } }
        Divider()
        SettingRow(R.drawable.ic_wifi, "التحميل عبر Wi-Fi فقط") { DSwitch(S.wifiOnly) { S.wifiOnly = it } }
    }
    SectionTitle("اتصالات التحميل لكل ملف")
    Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(8 to "عادي", 16 to "سريع", 24 to "أقصى").forEach { (n, l) -> Chip("$l · $n", S.connections == n, { S.connections = n }, R.drawable.ic_zap) }
    }
}

@Composable
private fun DefaultStep(isDefault: Boolean, request: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(24.dp).padding(top = 30.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(120.dp).clip(RoundedCornerShape(36.dp)).background(Brush.linearGradient(listOf(d.accSoft, d.mintSoft))), contentAlignment = Alignment.Center) { Logo(78.dp) }
        Text("اجعل dudu متصفحك الأساسي", style = ts(24, FontWeight.Bold, d.tx), textAlign = TextAlign.Center, modifier = Modifier.padding(top = 22.dp))
        Text("كل رابط تفتحه من أي تطبيق سيفتح في dudu مع الحماية والمشغل والتحميل السريع.", style = ts(14, c = d.mu), textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp))
        Spacer(Modifier.height(26.dp))
        if (isDefault) Row(Modifier.clip(RoundedCornerShape(18.dp)).background(d.mintSoft).padding(horizontal = 18.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Ico(R.drawable.ic_circle_check, 22.dp, d.mint)
            Spacer(Modifier.width(8.dp))
            Text("dudu هو متصفحك الأساسي الآن", style = ts(15, FontWeight.SemiBold, d.mint))
        } else PrimaryButton("تعيين كمتصفح أساسي", Modifier.fillMaxWidth(), R.drawable.ic_app_window, mint = true, onClick = request)
    }
}
