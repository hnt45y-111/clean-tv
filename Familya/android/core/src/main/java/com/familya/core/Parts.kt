package com.familya.core

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size as Area
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun Gap(mm: Number) = Spacer(Modifier.size(mm.mm))

/** Something that can be pressed; the caller shows the pressed state itself or gets a light shade. */
@Composable
fun Modifier.tap(enabled: Boolean = true, role: Role = Role.Button, label: String? = null, shade: Boolean = true, onClick: () -> Unit): Modifier {
    val touch = remember { MutableInteractionSource() }
    val pressed by touch.collectIsPressedAsState()
    return this.drawBehindTop(if (shade && pressed) Tone.ink.copy(alpha = .06f) else Color.Transparent)
        .clickable(touch, null, enabled, label, role, onClick)
}
private fun Modifier.drawBehindTop(c: Color) = if (c.alpha == 0f) this else this.then(Modifier.drawBehind { drawRect(c) })

enum class Kind { Main, Quiet, Ok, Soft, White, Dark, Stop }

/** The button of the identity: 11 mm high, 9 mm inside cards, corners 3 mm, a 4 mm icon beside the word. */
@Composable
fun Btn(label: String, modifier: Modifier = Modifier, icon: Ico? = null, kind: Kind = Kind.Main, height: Float = 11f, enabled: Boolean = true, busy: Boolean = false, onClick: () -> Unit) {
    val hue = LocalHue.current
    val touch = remember { MutableInteractionSource() }
    val pressed by touch.collectIsPressedAsState()
    val on = enabled && !busy
    val back = when {
        !enabled -> Tone.line
        else -> when (kind) {
            Kind.Main -> if (pressed) hue.text else hue.deep
            Kind.Quiet -> if (pressed) hue.empty else hue.tint
            Kind.Ok -> if (pressed) mix(Tone.ok, Tone.ink, .25f) else Tone.ok
            Kind.Soft -> if (pressed) Tone.line else Tone.soft
            Kind.White -> if (pressed) hue.tint else Tone.white
            Kind.Dark -> if (pressed) mix(hue.text, Tone.ink, .25f) else hue.text
            Kind.Stop -> if (pressed) mix(Tone.stop, Tone.ink, .25f) else Tone.stop
        }
    }
    val front = when {
        !enabled -> Tone.ink2
        kind == Kind.Quiet || kind == Kind.White -> hue.text
        kind == Kind.Soft -> Tone.ink
        else -> Tone.white
    }
    Row(
        modifier.defaultMinSize(minHeight = height.mm).clip(RoundedCornerShape(3.mm)).background(back).clickable(touch, null, on, null, Role.Button, onClick).padding(horizontal = .8.mm, vertical = 1.mm),
        Arrangement.spacedBy(1.2.mm, Alignment.CenterHorizontally), Alignment.CenterVertically,
    ) {
        if (busy) Spinner(4f, front) else if (icon != null) Icon(icon, 4f, front)
        Word(label, front)
    }
}

@Composable
fun Spinner(size: Float = 6f, color: Color = LocalHue.current.deep) {
    val turn by rememberInfiniteTransition(label = "wait").animateFloat(0f, 360f, infiniteRepeatable(tween(900, easing = LinearEasing)), label = "turn")
    Canvas(Modifier.size(size.mm).rotate(turn)) {
        val w = this.size.width / 12f
        drawArc(color, 0f, 250f, false, Offset(w, w), Area(this.size.width - 2 * w, this.size.height - 2 * w), style = Stroke(w * 1.2f, cap = StrokeCap.Round))
    }
}

/** Round button, 8 mm. */
@Composable
fun RoundBtn(icon: Ico, label: String, modifier: Modifier = Modifier, back: Color = LocalHue.current.deep, front: Color = Tone.white, onClick: () -> Unit) =
    Box(modifier.size(8.mm).clip(CircleShape).background(back).tap(label = label, onClick = onClick).semantics { contentDescription = label }, Alignment.Center) { Icon(icon, 5f, front) }

@Composable
fun Toggle(on: Boolean, label: String, modifier: Modifier = Modifier, enabled: Boolean = true, onChange: (Boolean) -> Unit) {
    val x by animateDpAsState(if (on) 6.mm else 0.mm, tween(140), label = "knob")
    Box(
        modifier.size(14.mm, 8.mm).clip(CircleShape).background(if (on) LocalHue.current.deep else Tone.line).tap(enabled, Role.Switch, shade = false) { onChange(!on) }
            .semantics { contentDescription = label; toggleableState = ToggleableState(on) },
    ) { Box(Modifier.offset(x = x).padding(1.mm).size(6.mm).background(Tone.white, CircleShape)) }
}

/** A choice, 8 mm high. */
@Composable
fun Chip(label: String, on: Boolean, modifier: Modifier = Modifier, hue: Hue = LocalHue.current, off: Color = hue.tint, side: Float = 3f, onClick: () -> Unit) =
    Box(
        modifier.defaultMinSize(minHeight = 8.mm).clip(CircleShape).background(if (on) hue.deep else off).tap(onClick = onClick).semantics { role = Role.Tab; selected = on }.padding(horizontal = side.mm),
        Alignment.Center,
    ) { Word(label, if (on) Tone.white else hue.text, 1) }

@Composable
fun Card(modifier: Modifier = Modifier, pad: Float = 3f, back: Color = Tone.white, onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) =
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(4.mm)).background(back).then(if (onClick != null) Modifier.tap(onClick = onClick) else Modifier).padding(pad.mm), content = content)

/** An icon on a coloured tile, 10 mm, as in the request card. */
@Composable
fun Tile(icon: Ico, hue: Hue = LocalHue.current, back: Color = hue.tint, front: Color = hue.deep) = Box(Modifier.size(10.mm).background(back, RoundedCornerShape(2.mm)), Alignment.Center) { Icon(icon, 6f, front) }

/** One line of a list card: tile, title, a word about its state, note, and whatever stands at the end. */
@Composable
fun Line(title: String, note: String? = null, icon: Ico? = null, hue: Hue = LocalHue.current, lead: (@Composable () -> Unit)? = null, onClick: (() -> Unit)? = null, noteColor: Color = Tone.ink2, state: Pair<String, Color>? = null, end: (@Composable () -> Unit)? = null) =
    Row(
        Modifier.fillMaxWidth().then(if (onClick != null) Modifier.tap(onClick = onClick) else Modifier).padding(horizontal = 3.mm, vertical = 2.mm).heightIn(min = 10.mm),
        Arrangement.spacedBy(3.mm), Alignment.CenterVertically,
    ) {
        if (lead != null) lead() else if (icon != null) Tile(icon, hue)
        Column(Modifier.weight(1f)) {
            Txt(title, Size.Card)
            if (state != null) Txt(state.first, Size.Text, state.second)
            if (!note.isNullOrEmpty()) Txt(note, Size.Text, noteColor)
        }
        if (end != null) end() else if (onClick != null) Icon(Ico.Next, 4f, Tone.ink2)
    }

@Composable
fun Rule() = Box(Modifier.fillMaxWidth().padding(horizontal = 3.mm).height(.25.mm).background(Tone.line))

/** A white card made of lines. */
@Composable
fun Lines(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) = Card(modifier, 0f) { Gap(1); content(); Gap(1) }

@Composable
fun Heading(text: String) = Txt(text, Size.Card, modifier = Modifier.fillMaxWidth().padding(top = 3.7.mm), lines = 1, line = .7f)

/** The field of the identity: 11 mm, coloured frame while it is being filled in. */
@Composable
fun Field(
    value: String, onValue: (String) -> Unit, hint: String, modifier: Modifier = Modifier, keyboard: KeyboardOptions = KeyboardOptions.Default, actions: KeyboardActions = KeyboardActions.Default,
    secret: Boolean = false, ltr: Boolean = false, error: Boolean = false, align: TextAlign = TextAlign.Start, end: (@Composable () -> Unit)? = null,
) {
    val touch = remember { MutableInteractionSource() }
    val focused by touch.collectIsFocusedAsState()
    var shown by remember { mutableStateOf(false) }
    val frame = if (error) Tone.stop else if (focused) LocalHue.current.deep else Tone.line
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    // an address, a password or a code always reads from left to right, but stands on the side of the language
    val turned = ltr && value.isNotEmpty()
    val side = if (turned && align == TextAlign.Start) (if (rtl) TextAlign.Right else TextAlign.Left) else align
    BasicTextField(
        value, onValue, modifier.fillMaxWidth(), singleLine = true, interactionSource = touch, cursorBrush = SolidColor(LocalHue.current.deep), keyboardOptions = keyboard, keyboardActions = actions,
        textStyle = style(Size.Card.mm, FontWeight.Medium, Tone.ink, side).let { if (turned) it.copy(textDirection = TextDirection.Ltr) else it }, visualTransformation = if (secret && !shown) PasswordVisualTransformation() else VisualTransformation.None,
    ) { inner ->
        Row(
            Modifier.heightIn(min = 11.mm).background(Tone.white, RoundedCornerShape(3.mm)).border(.5.mm, frame, RoundedCornerShape(3.mm)).padding(horizontal = 3.mm), Arrangement.spacedBy(2.mm), Alignment.CenterVertically,
        ) {
            Box(Modifier.weight(1f)) {
                if (value.isEmpty()) Txt(hint, Size.Card, Tone.ink2, Modifier.fillMaxWidth(), FontWeight.Medium, align, 1)
                Box(Modifier.snug(Size.Card.mm)) { inner() }
            }
            if (secret) Box(Modifier.size(8.mm).clip(CircleShape).tap { shown = !shown }, Alignment.Center) { Icon(Ico.Eye, 5f, if (shown) LocalHue.current.deep else Tone.ink2, label = hint) }
            end?.invoke()
        }
    }
}
val EmailKeys = KeyboardOptions(keyboardType = KeyboardType.Email, autoCorrectEnabled = false)
val PasswordKeys = KeyboardOptions(keyboardType = KeyboardType.Password, autoCorrectEnabled = false)
val NumberKeys = KeyboardOptions(keyboardType = KeyboardType.Number)

// ---- pages --------------------------------------------------------------------------------------------
/** Side margins 4 mm; on tablets the column stays as wide as the drawn phone. */
@Composable
fun Modifier.column(): Modifier = this.fillMaxWidth().widthIn(max = 84.mm)

@Composable
fun Page(
    title: String, onBack: (() -> Unit)? = null, back: Color = LocalHue.current.tint, action: (@Composable RowScope.() -> Unit)? = null, bar: (@Composable () -> Unit)? = null,
    scroll: Boolean = true, foot: (@Composable ColumnScope.() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit,
) = Column(Modifier.fillMaxSize().background(back).then(if (scroll && bar == null && foot == null) Modifier.behindButtons(back) else Modifier).imePadding(), horizontalAlignment = Alignment.CenterHorizontally) {
    val top = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    Row(Modifier.column().padding(start = 4.mm, end = 4.mm, top = top + 3.mm, bottom = 4.mm).heightIn(min = 8.mm), Arrangement.spacedBy(2.mm), Alignment.CenterVertically) {
        if (onBack != null) RoundBtn(Ico.Back, androidx.compose.ui.res.stringResource(R.string.back), back = Tone.white, front = LocalHue.current.deep, onClick = onBack)
        Txt(title, Size.Title, modifier = Modifier.weight(1f), lines = 2, line = 1.4f)
        action?.invoke(this)
    }
    Column(
        Modifier.weight(1f).column().then(if (scroll) Modifier.verticalScroll(rememberScrollState()) else Modifier).padding(horizontal = 4.mm).padding(bottom = if (scroll) 6.mm else 0.mm)
            .then(if (bar == null && foot == null && scroll) Modifier.navigationBarsPadding() else Modifier),
        Arrangement.spacedBy(4.mm), content = content,
    )
    if (foot != null) Column(Modifier.column().padding(horizontal = 4.mm).padding(top = 2.mm, bottom = 4.mm).navigationBarsPadding(), Arrangement.spacedBy(2.mm), content = foot)
    bar?.invoke()
}

/** A page scrolls under the thin line of new phones; under three buttons its content would be hard to read, so it fades there. */
@Composable
private fun Modifier.behindButtons(back: Color): Modifier {
    val high = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    return if (high < 40.dp) this else drawWithContent {
        drawContent()
        drawRect(back.copy(alpha = .94f), Offset(0f, size.height - high.toPx()), Area(size.width, high.toPx()))
    }
}

/** The bottom bar: 14 mm, a 12 × 10 mm pill marks the open page. */
@Composable
fun Bar(items: List<Pair<Ico, String>>, open: Int, onOpen: (Int) -> Unit) = Box(Modifier.fillMaxWidth().background(Tone.white).navigationBarsPadding(), Alignment.Center) {
    Row(Modifier.column().height(14.mm).padding(horizontal = 4.mm), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        items.forEachIndexed { i, (icon, label) ->
            Box(
                Modifier.size(12.mm, 10.mm).clip(RoundedCornerShape(5.mm)).background(if (i == open) LocalHue.current.tint else Color.Transparent).tap(role = Role.Tab) { onOpen(i) }.semantics { contentDescription = label; selected = i == open },
                Alignment.Center,
            ) { Icon(icon, 6f, if (i == open) LocalHue.current.deep else Tone.ink2) }
        }
    }
}

// ---- the panel from below, and short messages ------------------------------------------------------------
@Stable
class Stage {
    internal var sheet by mutableStateOf<(@Composable ColumnScope.() -> Unit)?>(null)
    internal var open by mutableStateOf(false)
    internal var word by mutableStateOf("")
    internal var tick by mutableStateOf(0)
    fun show(content: @Composable ColumnScope.() -> Unit) {
        sheet = content
        open = true
    }
    fun hide() {
        open = false
    }
    fun say(text: String) {
        word = text
        tick++
    }
}
val LocalStage = staticCompositionLocalOf { Stage() }

@Composable
fun BoxScope.StageLayer(stage: Stage) {
    AnimatedVisibility(stage.open, enter = fadeIn(tween(160)), exit = fadeOut(tween(160))) {
        BackHandler { stage.hide() }
        Box(Modifier.fillMaxSize().background(Tone.ink.copy(alpha = .45f)).tap(shade = false) { stage.hide() })
    }
    AnimatedVisibility(stage.open, Modifier.align(Alignment.BottomCenter), enter = slideInVertically(tween(220)) { it }, exit = slideOutVertically(tween(180)) { it }) {
        Panel { stage.sheet?.invoke(this) }
    }
    var shown by remember { mutableStateOf(false) }
    LaunchedEffect(stage.tick) {
        if (stage.tick == 0) return@LaunchedEffect
        shown = true
        delay(2800)
        shown = false
    }
    AnimatedVisibility(shown, Modifier.align(Alignment.BottomCenter), enter = fadeIn(tween(140)) + slideInVertically(tween(180)) { it / 2 }, exit = fadeOut(tween(200))) {
        Box(Modifier.imePadding().navigationBarsPadding().padding(start = 4.mm, end = 4.mm, bottom = 17.mm).background(Tone.ink, RoundedCornerShape(3.mm)).padding(horizontal = 4.mm, vertical = 2.mm)) { Txt(stage.word, Size.Card, Tone.white, align = TextAlign.Center) }
    }
}

/** The panel itself: corners 6 mm, a small handle, 3 mm at the sides. */
@Composable
fun Panel(content: @Composable ColumnScope.() -> Unit) = Column(
    Modifier.column().heightIn(max = 130.mm).clip(RoundedCornerShape(topStart = 6.mm, topEnd = 6.mm)).background(Tone.white).tap(shade = false) {}.imePadding().navigationBarsPadding().padding(horizontal = 3.mm).padding(top = 2.5.mm, bottom = 4.mm),
    Arrangement.spacedBy(4.mm), Alignment.CenterHorizontally,
) {
    Box(Modifier.size(12.mm, 1.2.mm).background(Tone.line, CircleShape))
    content()
}

/** Two buttons side by side at the foot of a panel. */
@Composable
fun Pair2(first: @Composable (Modifier) -> Unit, second: @Composable (Modifier) -> Unit) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(3.mm)) {
    first(Modifier.weight(1f))
    second(Modifier.weight(1f))
}

// ---- choosing a time -------------------------------------------------------------------------------------
@Composable
fun Wheel(items: List<String>, index: Int, modifier: Modifier = Modifier, row: Float = 9f, onIndex: (Int) -> Unit) {
    val list = rememberLazyListState(index)
    val scope = rememberCoroutineScope()
    val report by rememberUpdatedState(onIndex)
    val mid by remember { derivedStateOf { list.firstVisibleItemIndex + if (list.firstVisibleItemScrollOffset * 2 > (list.layoutInfo.visibleItemsInfo.firstOrNull()?.size ?: Int.MAX_VALUE / 4)) 1 else 0 } }
    LaunchedEffect(mid) { if (mid in items.indices) report(mid) }
    Box(modifier.height((row * 3).mm), Alignment.Center) {
        Box(Modifier.fillMaxWidth().height(row.mm).background(LocalHue.current.tint, RoundedCornerShape(3.mm)))
        LazyColumn(Modifier.fillMaxSize(), list, PaddingValues(vertical = row.mm), flingBehavior = rememberSnapFlingBehavior(list)) {
            items(items.size) { i ->
                Box(Modifier.fillMaxWidth().height(row.mm).tap(shade = false) { scope.launch { list.animateScrollToItem(i) } }, Alignment.Center) {
                    Txt(items[i], if (i == mid) Size.Title else Size.Card, if (i == mid) LocalHue.current.text else Tone.ink2, align = TextAlign.Center, lines = 1)
                }
            }
        }
    }
}
