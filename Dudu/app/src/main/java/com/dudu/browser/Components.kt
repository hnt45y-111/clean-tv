package com.dudu.browser

import android.graphics.BitmapFactory
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import java.io.File

val d: Dudu @Composable get() = LocalDudu.current

@Composable
fun Ico(res: Int, size: Dp = 22.dp, tint: Color = d.tx, modifier: Modifier = Modifier) =
    Icon(painterResource(if (L.rtl) res else MIRROR[res] ?: res), null, modifier.size(size), tint = tint)

/** Arrows are drawn for right-to-left; left-to-right languages get the opposite one. */
private val MIRROR = mapOf(
    R.drawable.ic_arrow_left to R.drawable.ic_arrow_right, R.drawable.ic_arrow_right to R.drawable.ic_arrow_left,
    R.drawable.ic_chevron_left to R.drawable.ic_chevron_right, R.drawable.ic_chevron_right to R.drawable.ic_chevron_left,
)

@Composable
fun Logo(size: Dp = 40.dp) = Image(painterResource(R.drawable.ic_logo), "dudu", Modifier.size(size))

@Composable
fun Wordmark(size: Int = 26) {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row {
            Text("du", style = ts(size, FontWeight.Bold, d.tx))
            Text("du", style = ts(size, FontWeight.Bold, d.mint))
        }
    }
}

/** Screen background chosen in Appearance (solid, gradient, picture or blurred picture). */
@Composable
fun AppBackground(modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    val c = d
    Box(modifier.fillMaxSize().background(c.bg)) {
        val path = S.bgImage
        val img = remember(path) {
            if (path.isEmpty() || !File(path).exists()) null else try {
                val o = BitmapFactory.Options().apply { inSampleSize = 2 }
                BitmapFactory.decodeFile(path, o)?.asImageBitmap()
            } catch (e: Throwable) { null }
        }
        when {
            (S.background == 2 || S.background == 3) && img != null -> {
                Image(img, null, Modifier.fillMaxSize().let { m -> if (S.background == 3 && canBlur) m.blur(28.dp) else m }, contentScale = ContentScale.Crop)
                Box(Modifier.fillMaxSize().background(c.bg.copy(alpha = if (S.background == 3) 0.45f else 0.62f)))
            }
            S.background == 3 -> Box(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(c.acc.copy(alpha = .35f), c.bg, c.mint.copy(alpha = .18f)))))
            S.background == 1 || S.background == 2 -> Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to c.acc.copy(alpha = if (c.light) .16f else .26f), 0.55f to c.bg)))
        }
        content()
    }
}

@Composable
fun TopBar(title: String, onBack: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {}) {
    Row(
        Modifier.fillMaxWidth().statusBarsPadding().padding(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) {
            RoundBtn(R.drawable.ic_arrow_right, onBack)
            Spacer(Modifier.width(12.dp))
        }
        Text(title, style = ts(22, FontWeight.Bold, d.tx), modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
        actions()
    }
}

@Composable
fun RoundBtn(res: Int, onClick: () -> Unit, size: Dp = 42.dp, tint: Color = d.tx, bg: Color = d.s1, enabled: Boolean = true) {
    Box(
        Modifier.size(size).clip(CircleShape).background(bg).border(1.dp, d.bd, CircleShape)
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { Ico(res, size * 0.48f, if (enabled) tint else d.mu.copy(alpha = .5f)) }
}

@Composable
fun SectionTitle(text: String, action: String? = null, onAction: (() -> Unit)? = null) {
    Row(Modifier.fillMaxWidth().padding(start = 22.dp, end = 22.dp, top = 18.dp, bottom = 9.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, style = ts(15, FontWeight.SemiBold, d.tx), modifier = Modifier.weight(1f))
        if (action != null) Text(action, style = ts(13, FontWeight.Medium, d.acc), modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable { onAction?.invoke() }.padding(4.dp))
    }
}

@Composable
fun Group(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.padding(horizontal = 18.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(d.s1)
            .border(1.dp, d.bd, RoundedCornerShape(22.dp)),
        content = content,
    )
}

@Composable
fun Divider() = HorizontalDivider(color = d.bd, thickness = 1.dp)

@Composable
fun IconBox(res: Int, tint: Color = d.acc, bg: Color = d.accSoft, size: Dp = 38.dp) {
    Box(Modifier.size(size).clip(RoundedCornerShape(12.dp)).background(bg), contentAlignment = Alignment.Center) { Ico(res, size * 0.52f, tint) }
}

@Composable
fun SettingRow(
    icon: Int,
    title: String,
    sub: String? = null,
    onClick: (() -> Unit)? = null,
    trailing: @Composable (() -> Unit)? = null,
) {
    Row(
        Modifier.fillMaxWidth().let { if (onClick != null) it.clickable(onClick = onClick) else it }.padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconBox(icon)
        Spacer(Modifier.width(13.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = ts(14, FontWeight.SemiBold, d.tx))
            if (!sub.isNullOrEmpty()) Text(sub, style = ts(12, c = d.mu), modifier = Modifier.padding(top = 2.dp))
        }
        if (trailing != null) {
            Spacer(Modifier.width(8.dp))
            trailing()
        }
    }
}

@Composable
fun Chev() = Ico(R.drawable.ic_chevron_left, 20.dp, d.mu)

@Composable
fun DSwitch(checked: Boolean, onChange: (Boolean) -> Unit) {
    Switch(
        checked = checked, onCheckedChange = onChange,
        colors = SwitchDefaults.colors(
            checkedThumbColor = Color.White, checkedTrackColor = d.mint, checkedBorderColor = d.mint,
            uncheckedThumbColor = Color.White, uncheckedTrackColor = d.s2, uncheckedBorderColor = d.bd,
        ),
    )
}

@Composable
fun ValuePill(text: String, color: Color = d.tx) {
    Box(Modifier.clip(RoundedCornerShape(12.dp)).background(d.s2).border(1.dp, d.bd, RoundedCornerShape(12.dp)).padding(horizontal = 12.dp, vertical = 5.dp)) {
        Text(text, style = ts(13, FontWeight.Bold, color))
    }
}

@Composable
fun Chip(text: String, selected: Boolean, onClick: () -> Unit, icon: Int? = null) {
    Row(
        Modifier.clip(RoundedCornerShape(16.dp)).background(if (selected) d.acc else d.s1)
            .border(1.dp, if (selected) d.acc else d.bd, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick).padding(horizontal = 15.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Ico(icon, 16.dp, if (selected) Color.White else d.mu)
            Spacer(Modifier.width(6.dp))
        }
        Text(text, style = ts(13, FontWeight.Medium, if (selected) Color.White else d.mu))
    }
}

@Composable
fun PrimaryButton(text: String, modifier: Modifier = Modifier, icon: Int? = null, mint: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    val brush = if (mint) Brush.linearGradient(listOf(d.mint, d.mint.copy(green = d.mint.green * .82f)))
    else Brush.linearGradient(listOf(d.acc, d.acc2))
    Row(
        modifier.height(54.dp).clip(RoundedCornerShape(18.dp)).background(if (enabled) brush else Brush.linearGradient(listOf(d.s2, d.s2)))
            .clickable(enabled = enabled, onClick = onClick).padding(horizontal = 20.dp),
        horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
    ) {
        val fg = if (mint) Color(0xFF04281F) else Color.White
        if (icon != null) {
            Ico(icon, 20.dp, fg)
            Spacer(Modifier.width(9.dp))
        }
        Text(text, style = ts(15, FontWeight.Bold, fg))
    }
}

@Composable
fun GhostButton(text: String, modifier: Modifier = Modifier, icon: Int? = null, onClick: () -> Unit) {
    Row(
        modifier.height(50.dp).clip(RoundedCornerShape(16.dp)).background(d.s1).border(1.dp, d.bd, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick).padding(horizontal = 18.dp),
        horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Ico(icon, 18.dp, d.tx)
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = ts(14, FontWeight.SemiBold, d.tx))
    }
}

private val thumbColors = listOf(
    Color(0xFF4B3FBF) to Color(0xFF1D6E8C), Color(0xFFBF7A3F) to Color(0xFF8C1D5B), Color(0xFF3FBF8C) to Color(0xFF1D4E8C),
    Color(0xFFB8437A) to Color(0xFF5B3FBF), Color(0xFF555B7A) to Color(0xFF2B3047),
)

@Composable
fun Thumb(seed: String, icon: Int, modifier: Modifier = Modifier, badge: String? = null) {
    val (a, b) = thumbColors[(seed.hashCode() and 0x7fffffff) % thumbColors.size]
    Box(modifier.clip(RoundedCornerShape(14.dp)).background(Brush.linearGradient(listOf(a, b))), contentAlignment = Alignment.Center) {
        Ico(icon, 20.dp, Color.White)
        if (badge != null) Text(
            badge, style = ts(9, FontWeight.Medium, Color.White),
            modifier = Modifier.align(Alignment.BottomEnd).padding(5.dp).clip(RoundedCornerShape(6.dp)).background(Color(0xAA000000)).padding(horizontal = 5.dp, vertical = 1.dp),
        )
    }
}

@Composable
fun Card(modifier: Modifier = Modifier, selected: Boolean = false, onClick: (() -> Unit)? = null, padding: PaddingValues = PaddingValues(13.dp), content: @Composable RowScope.() -> Unit) {
    val shape = RoundedCornerShape(20.dp)
    Row(
        modifier.fillMaxWidth().clip(shape).background(if (selected) d.accSoft else d.s1)
            .border(BorderStroke(if (selected) 1.5.dp else 1.dp, if (selected) d.acc else d.bd), shape)
            .let { if (onClick != null) it.clickable(onClick = onClick) else it }.padding(padding),
        verticalAlignment = Alignment.CenterVertically,
        content = content,
    )
}

@Composable
fun Radio(selected: Boolean) {
    Box(
        Modifier.size(24.dp).clip(CircleShape).background(if (selected) d.acc else Color.Transparent)
            .border(2.dp, if (selected) d.acc else d.bd, CircleShape),
        contentAlignment = Alignment.Center,
    ) { if (selected) Ico(R.drawable.ic_check, 14.dp, Color.White) }
}

@Composable
fun Letter(text: String, size: Dp = 40.dp, bg: Color = d.accSoft, fg: Color = d.acc) {
    Box(Modifier.size(size).clip(CircleShape).background(bg), contentAlignment = Alignment.Center) {
        Text(text.take(1).uppercase(), style = ts((size.value * 0.42f).toInt(), FontWeight.Bold, fg))
    }
}

@Composable
fun ProgressLine(progress: Float, modifier: Modifier = Modifier, height: Dp = 6.dp) {
    Box(modifier.fillMaxWidth().height(height).clip(RoundedCornerShape(height)).background(d.s2)) {
        Box(Modifier.fillMaxWidth(progress.coerceIn(0f, 1f)).height(height).clip(RoundedCornerShape(height)).background(Brush.horizontalGradient(listOf(d.acc, d.mint))))
    }
}

val levelNames = listOf(tr("إيقاف"), tr("ضعيف"), tr("متوسط"), tr("قوي"))
val levelIcons = listOf(R.drawable.ic_shield_off, R.drawable.ic_shield, R.drawable.ic_shield_check, R.drawable.ic_shield_alert)
val levelDesc = listOf(
    tr("بدون أي حظر. المواقع تعمل كما هي."),
    tr("يمنع النوافذ المنبثقة والتوجيه التلقائي فقط. الأكثر توافقًا مع المواقع."),
    tr("ضعيف + حظر الإعلانات والمتتبعات المعروفة."),
    tr("متوسط + إخفاء عناصر الإعلانات وحظر أوسع. قد يكسر بعض المواقع."),
)
val levelTags = listOf(
    listOf(tr("بدون حماية")),
    listOf(tr("منبثقة"), tr("توجيه"), tr("تطبيقات")),
    listOf(tr("منبثقة"), tr("توجيه"), tr("إعلانات"), tr("متتبعات")),
    listOf(tr("كل ما سبق"), tr("عناصر الإعلان"), tr("مزعجات")),
)

@Composable
fun LevelPicker(level: Int, onPick: (Int) -> Unit) {
    Column(Modifier.padding(horizontal = 18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            for (i in 1..3) Box(
                Modifier.weight(1f).height(7.dp).clip(RoundedCornerShape(4.dp))
                    .background(if (i <= level) Brush.horizontalGradient(listOf(d.acc, d.mint)) else Brush.horizontalGradient(listOf(d.s2, d.s2)))
            )
        }
        for (i in 0..3) Card(selected = level == i, onClick = { onPick(i) }) {
            IconBox(levelIcons[i], size = 40.dp)
            Spacer(Modifier.width(13.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(levelNames[i], style = ts(15, FontWeight.SemiBold, d.tx))
                    if (i == 2) Text(
                        tr("موصى به"), style = ts(10, FontWeight.Bold, Color(0xFF04281F)),
                        modifier = Modifier.padding(start = 8.dp).clip(RoundedCornerShape(8.dp)).background(d.mint).padding(horizontal = 8.dp, vertical = 1.dp),
                    )
                }
                Text(levelDesc[i], style = ts(12, c = d.mu), modifier = Modifier.padding(top = 3.dp))
                Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    levelTags[i].forEach {
                        Text(it, style = ts(10, c = d.mu), modifier = Modifier.clip(RoundedCornerShape(9.dp)).background(d.s2).padding(horizontal = 9.dp, vertical = 3.dp))
                    }
                }
            }
            Spacer(Modifier.width(8.dp))
            Radio(level == i)
        }
    }
}
