package com.mishha.scan.ui

import android.graphics.*
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.res.ResourcesCompat
import androidx.navigation.NavHostController
import com.mishha.scan.R
import com.mishha.scan.core.*
import com.mishha.scan.image.Imaging
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.time.LocalDate
import java.time.format.DateTimeFormatter

object Signatures {
    fun list(stamp: Boolean): List<File> =
        (Storage.sigDir.listFiles()?.filter { it.isFile && it.name.startsWith(if (stamp) "stamp_" else "sig_") } ?: emptyList()).sortedByDescending { it.lastModified() }

    fun newFile(stamp: Boolean) = File(Storage.sigDir.apply { mkdirs() }, (if (stamp) "stamp_" else "sig_") + System.currentTimeMillis() + ".png")
}

/**
 * What was chosen to put on the page. [tag] tells the editor what it is: "sig", "stamp", "inbox:<number>",
 * "archived" or "number:<number>"; stamps and signatures are drawn as ink.
 */
data class Picked(val file: File, val tag: String) {
    val isSignature get() = tag == "sig"
    /** Width on the page, as a fraction of the page width. */
    val width get() = when {
        tag == "sig" -> 0.34f
        tag.startsWith("inbox") -> 0.30f
        tag == "archived" -> 0.19f
        tag.startsWith("number") -> 0.17f
        else -> 0.26f
    }
}

private fun lastBookNumber() = Prefs.raw().getString("bookNo", "").orEmpty()
private fun setLastBookNumber(n: String) = Prefs.raw().edit().putString("bookNo", n).apply()
private fun nextOf(n: String): String {
    val latin = n.map { if (it in '٠'..'٩') '0' + (it - '٠') else it }.joinToString("")
    val m = Regex("(\\d+)(?!.*\\d)").find(latin) ?: return ""
    return latin.replaceRange(m.range, ((m.value.toLongOrNull() ?: return "") + 1).toString().padStart(m.value.length, '0'))
}
/** Ink colour of the ready-made stamps: that of the newest incoming-mail stamp. */
private fun defaultInk() = Stamps.inboxList().firstOrNull()?.color ?: Ink.BLUE

@Composable
fun SignaturesScreen(nav: NavHostController) {
    var tick by remember { mutableIntStateOf(0) }
    var dialog by remember { mutableStateOf<String?>(null) }
    var editInbox by remember { mutableStateOf<InboxStamp?>(null) }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        AppBar(tr("التواقيع والأختام", "Signatures & stamps"), onBack = { nav.popBackStack() })
        SignatureGrid(tick, onDelete = { it.delete(); tick++ }, onDeleteInbox = { Stamps.deleteInbox(it); tick++ },
            onAddSig = { dialog = "sig" }, onAddStamp = { dialog = "stamp" }, onAddInbox = { editInbox = InboxStamp("", "") },
            onPick = null, onPickInbox = { editInbox = it }, onPickReady = {})
    }
    when (dialog) {
        "sig" -> SignaturePadDialog({ dialog = null }) { dialog = null; tick++ }
        "stamp" -> StampMakerDialog({ dialog = null }) { dialog = null; tick++ }
    }
    editInbox?.let { t -> InboxMakerDialog(t, { editInbox = null }) { editInbox = null; tick++ } }
}

@Composable
private fun SignatureGrid(
    tick: Int, onDelete: (File) -> Unit, onDeleteInbox: (InboxStamp) -> Unit,
    onAddSig: () -> Unit, onAddStamp: () -> Unit, onAddInbox: () -> Unit,
    onPick: ((Picked) -> Unit)?, onPickInbox: (InboxStamp) -> Unit, onPickReady: (String) -> Unit, only: Boolean? = null
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var t by remember { mutableIntStateOf(0) }
    val sigs = remember(tick, t) { if (only == true) emptyList() else Signatures.list(false) }
    val stamps = remember(tick, t) { if (only == false) emptyList() else Signatures.list(true) }
    val inbox = remember(tick, t) { if (only == false) emptyList() else Stamps.inboxList() }
    val importStamp = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        scope.launch {
            withContext(Dispatchers.IO) {
                runCatching {
                    val f = Imaging.importUri(context, uri, Storage.tmpDir)!!
                    val b = Imaging.load(f, 900)!!
                    // make the white paper transparent so the stamp sits on the page
                    val out = b.copy(Bitmap.Config.ARGB_8888, true); b.recycle()
                    val px = IntArray(out.width * out.height); out.getPixels(px, 0, out.width, 0, 0, out.width, out.height)
                    for (i in px.indices) { val c = px[i]; val l = (Color(c).red + Color(c).green + Color(c).blue) / 3f; if (l > 0.82f) px[i] = 0 }
                    out.setPixels(px, 0, out.width, 0, 0, out.width, out.height)
                    Imaging.savePng(out, Signatures.newFile(true)); out.recycle(); f.delete()
                }
            }
            t++
        }
    }
    LazyVerticalGrid(GridCells.Adaptive(150.dp), contentPadding = PaddingValues(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (only != true) {
            item(span = { androidx.compose.foundation.lazy.grid.GridItemSpan(maxLineSpan) }) { Text(tr("التواقيع", "Signatures"), style = MaterialTheme.typography.titleMedium) }
            items(sigs, key = { it.path }) { f -> SigTile(f, onDelete, onPick?.let { p -> { p(Picked(f, "sig")) } }) }
            item { AddTile(tr("توقيع جديد", "New signature"), Icons.Outlined.Draw, onAddSig) }
        }
        if (only != false) {
            item(span = { androidx.compose.foundation.lazy.grid.GridItemSpan(maxLineSpan) }) {
                Column {
                    Text(tr("ختم الوارد", "Incoming-mail stamp"), style = MaterialTheme.typography.titleMedium)
                    Text(tr("اسم الدائرة، وتاريخ يوم الختم بالأحمر، ورقم الوارد", "Department, the day of stamping in red, and the incoming number"),
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            items(inbox, key = { it.id }) { tpl ->
                val preview = remember(tpl) { Stamps.inboxPreview(context, tpl) }
                Card(Modifier.height(130.dp), onClick = { onPickInbox(tpl) }) {
                    Box(Modifier.fillMaxSize().background(Color.White)) {
                        FileImage(preview, Modifier.fillMaxSize().padding(10.dp).background(Color.White), 500, ContentScale.Fit, version = tpl, background = Color.White)
                        if (onPick == null) IconButton({ onDeleteInbox(tpl) }, Modifier.align(Alignment.TopEnd)) { Icon(Icons.Outlined.Delete, null, tint = Brand.Danger) }
                    }
                }
            }
            item { AddTile(tr("ختم وارد جديد", "New incoming stamp"), Icons.Outlined.MoveToInbox, onAddInbox) }

            item(span = { androidx.compose.foundation.lazy.grid.GridItemSpan(maxLineSpan) }) { Text(tr("أختام جاهزة", "Ready stamps"), style = MaterialTheme.typography.titleMedium) }
            item { ReadyTile(tr("أرشفت", "Archived"), Icons.Outlined.Inventory2) { onPickReady("archived") } }
            item { ReadyTile(tr("دائرة العدد", "Number circle"), Icons.Outlined.Tag) { onPickReady("number") } }

            item(span = { androidx.compose.foundation.lazy.grid.GridItemSpan(maxLineSpan) }) { Text(tr("أختام أخرى", "Other stamps"), style = MaterialTheme.typography.titleMedium) }
            items(stamps, key = { it.path }) { f -> SigTile(f, onDelete, onPick?.let { p -> { p(Picked(f, "stamp")) } }) }
            item { AddTile(tr("صنع ختم", "Make a stamp"), Icons.Outlined.Approval, onAddStamp) }
            item { AddTile(tr("ختم من صورة", "Stamp from photo"), Icons.Outlined.AddPhotoAlternate) { importStamp.launch("image/*") } }
        }
    }
}

@Composable
private fun SigTile(f: File, onDelete: (File) -> Unit, onPick: (() -> Unit)?) {
    Card(Modifier.height(110.dp), onClick = onPick ?: {}) {
        Box(Modifier.fillMaxSize().background(Color.White)) {
            FileImage(f, Modifier.fillMaxSize().padding(10.dp), 500, ContentScale.Fit, background = Color.White)
            if (onPick == null) IconButton({ onDelete(f) }, Modifier.align(Alignment.TopEnd)) { Icon(Icons.Outlined.Delete, null, tint = Brand.Danger) }
        }
    }
}

@Composable
private fun ReadyTile(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Card(Modifier.height(110.dp), onClick = onClick) {
        Column(Modifier.fillMaxSize().background(Color.White), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(54.dp).border(3.dp, Color(Ink.BLUE), RoundedCornerShape(8.dp)), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = Color(Ink.BLUE))
            }
            Spacer(Modifier.height(6.dp)); Text(label, style = MaterialTheme.typography.labelLarge, color = Color(Ink.BLUE))
        }
    }
}

@Composable
private fun AddTile(label: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Card(Modifier.height(110.dp), onClick = onClick) {
        Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(icon, null, tint = MaterialTheme.colorScheme.secondary); Spacer(Modifier.height(6.dp)); Text(label, style = MaterialTheme.typography.labelMedium)
        }
    }
}

/**
 * Chooser used by the editor. Incoming-mail and number stamps ask for their number (and date) first.
 * [suggestNumber] is offered in the number circle (the incoming number already stamped on this document).
 */
@Composable
fun PickSignatureDialog(stamp: Boolean, nav: NavHostController, suggestNumber: String = "", onDismiss: () -> Unit, onPick: (Picked) -> Unit) {
    val context = LocalContext.current
    var tick by remember { mutableIntStateOf(0) }
    var make by remember { mutableStateOf<String?>(null) }
    var fillInbox by remember { mutableStateOf<InboxStamp?>(null) }
    var numberDialog by remember { mutableStateOf(false) }
    var wordDialog by remember { mutableStateOf(false) }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).fillMaxHeight(0.86f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.background)) {
            AppBar(if (stamp) tr("اختر ختماً", "Choose a stamp") else tr("اختر توقيعاً", "Choose a signature"), onBack = onDismiss)
            SignatureGrid(tick, onDelete = {}, onDeleteInbox = {}, onAddSig = { make = "sig" }, onAddStamp = { make = "stamp" }, onAddInbox = { make = "inbox" },
                onPick = onPick, onPickInbox = { fillInbox = it },
                onPickReady = { kind ->
                    if (kind == "archived") wordDialog = true else numberDialog = true
                }, only = stamp)
        }
    }
    when (make) {
        "sig" -> SignaturePadDialog({ make = null }) { make = null; onPick(Picked(it, "sig")) }
        "stamp" -> StampMakerDialog({ make = null }) { make = null; onPick(Picked(it, "stamp")) }
        "inbox" -> InboxMakerDialog(InboxStamp("", ""), { make = null }) { make = null; tick++; fillInbox = it }
    }
    fillInbox?.let { tpl -> InboxFillDialog(tpl, { fillInbox = null }) { f, number -> fillInbox = null; onPick(Picked(f, "inbox:${tpl.label}|$number")) } }
    if (wordDialog) WordStampDialog("أرشفت", { wordDialog = false }) { f -> wordDialog = false; onPick(Picked(f, "archived")) }
    if (numberDialog) NumberFillDialog(suggestNumber.ifBlank { nextOf(lastBookNumber()) }, { numberDialog = false }) { f, n -> numberDialog = false; onPick(Picked(f, "number:$n")) }
}

@Composable
private fun InkColors(selected: Int, colors: List<Int> = Ink.COLORS, onPick: (Int) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        colors.forEach { c ->
            Box(Modifier.size(32.dp).clip(CircleShape).background(Color(c)).border(if (c == selected) 3.dp else 0.dp, Brand.Teal, CircleShape).clickable { onPick(c) })
        }
    }
}

/** Creates or edits an incoming-mail stamp (department name, colours, digits). */
@Composable
fun InboxMakerDialog(initial: InboxStamp, onDismiss: () -> Unit, onSaved: (InboxStamp) -> Unit) {
    val context = LocalContext.current
    var name by remember { mutableStateOf(initial.name) }
    var color by remember { mutableIntStateOf(initial.color) }
    var dateColor by remember { mutableIntStateOf(initial.dateColor) }
    var arabic by remember { mutableStateOf(initial.arabicDigits) }
    var label by remember { mutableStateOf(initial.label) }
    var font by remember { mutableStateOf(initial.font) }
    var preview by remember { mutableStateOf<File?>(null) }
    val tpl = initial.copy(name = name, color = color, dateColor = dateColor, arabicDigits = arabic, label = label, font = font)
    LaunchedEffect(tpl) {
        kotlinx.coroutines.delay(200)
        preview = withContext(Dispatchers.IO) { Storage.newTmp("png").also { Stamps.renderInbox(context, tpl, LocalDate.now(), "", it, 7) } }
    }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).verticalScroll(rememberScrollState()).padding(16.dp)) {
            Text(tr("ختم الوارد", "Incoming-mail stamp"), style = MaterialTheme.typography.titleMedium)
            Box(Modifier.fillMaxWidth().height(190.dp).padding(vertical = 8.dp).background(Color.White, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                FileImage(preview, Modifier.fillMaxHeight().aspectRatio(1000f / 820f).background(Color.White), 700, ContentScale.Fit, background = Color.White)
            }
            OutlinedTextField(name, { name = it }, label = { Text(tr("اسم الدائرة", "Department name")) }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), maxLines = 2)
            Text(tr("التاريخ يُكتب تلقائياً يوم الختم، ورقم الوارد يُسأل عنه عند كل ختم.", "The date is filled in on the day of stamping; the number is asked each time."),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 8.dp)) {
                FilterChip(label == "وارد", { label = "وارد" }, { Text("وارد") })
                FilterChip(label == "صادر", { label = "صادر" }, { Text("صادر") })
                Spacer(Modifier.width(8.dp))
                FilterChip(arabic, { arabic = true }, { Text("١٢٣") })
                FilterChip(!arabic, { arabic = false }, { Text("123") })
            }
            FontPicker(font) { font = it }
            Text(tr("لون الحبر", "Ink colour"), style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(top = 8.dp, bottom = 4.dp))
            InkColors(color) { color = it }
            Text(tr("لون التاريخ", "Date colour"), style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(top = 8.dp, bottom = 4.dp))
            InkColors(dateColor) { dateColor = it }
            Row(Modifier.padding(top = 8.dp)) { Spacer(Modifier.weight(1f)); TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) }
                Button({ onSaved(Stamps.saveInbox(tpl)) }, enabled = name.isNotBlank()) { Text(tr("حفظ", "Save")) } }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun InboxFillDialog(tpl: InboxStamp, onDismiss: () -> Unit, onDone: (File, String) -> Unit) {
    val context = LocalContext.current
    var date by remember { mutableStateOf(LocalDate.now()) }
    var number by remember { mutableStateOf(tpl.nextNumber()) }
    var pickDate by remember { mutableStateOf(false) }
    var preview by remember { mutableStateOf<File?>(null) }
    LaunchedEffect(date, number) {
        kotlinx.coroutines.delay(150)
        preview = withContext(Dispatchers.IO) { Storage.newTmp("png").also { Stamps.renderInbox(context, tpl, date, number, it, 7) } }
    }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).padding(16.dp)) {
            Text(tr("ختم ${tpl.label}", "Stamp"), style = MaterialTheme.typography.titleMedium)
            Box(Modifier.fillMaxWidth().height(190.dp).padding(vertical = 8.dp).background(Color.White, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                FileImage(preview, Modifier.fillMaxHeight().aspectRatio(1000f / 820f).background(Color.White), 700, ContentScale.Fit, background = Color.White)
            }
            OutlinedTextField(number, { number = it.take(20) }, label = { Text(tr("رقم ال${tpl.label}", "Number")) }, singleLine = true,
                keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Number),
                modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            OutlinedButton({ pickDate = true }, Modifier.fillMaxWidth().padding(top = 8.dp)) {
                Icon(Icons.Outlined.CalendarMonth, null); Spacer(Modifier.width(8.dp))
                Text(tr("التاريخ: ", "Date: ") + num(date.dayOfMonth) + " / " + num(date.monthValue) + " / " + num(date.year))
            }
            Row(Modifier.padding(top = 8.dp)) { Spacer(Modifier.weight(1f)); TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) }
                Button({ onDone(Stamps.pressInbox(context, tpl, date, number.trim()), number.trim()) }) { Text(tr("اختم", "Stamp")) } }
        }
    }
    if (pickDate) {
        val state = rememberDatePickerState(initialSelectedDateMillis = date.atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli())
        DatePickerDialog(onDismissRequest = { pickDate = false }, confirmButton = {
            TextButton({
                state.selectedDateMillis?.let { date = java.time.Instant.ofEpochMilli(it).atZone(java.time.ZoneOffset.UTC).toLocalDate() }
                pickDate = false
            }) { Text(tr("تم", "OK")) }
        }, dismissButton = { TextButton({ pickDate = false }) { Text(tr("إلغاء", "Cancel")) } }) { DatePicker(state) }
    }
}

@Composable
private fun NumberFillDialog(suggest: String, onDismiss: () -> Unit, onDone: (File, String) -> Unit) {
    val context = LocalContext.current
    var number by remember { mutableStateOf(suggest) }
    var color by remember { mutableIntStateOf(defaultInk()) }
    var arabic by remember { mutableStateOf(Stamps.inboxList().firstOrNull()?.arabicDigits ?: true) }
    var font by remember { mutableStateOf(StampFonts.last(context)) }
    var preview by remember { mutableStateOf<File?>(null) }
    LaunchedEffect(number, color, arabic, font) {
        kotlinx.coroutines.delay(150)
        preview = withContext(Dispatchers.IO) { Storage.newTmp("png").also { Stamps.pressNumber(context, number.trim(), color, arabic, font, it, 7) } }
    }
    ReadyStampDialog(tr("دائرة العدد", "Number circle"), preview, 1f, onDismiss, {
        val n = number.trim(); if (n.isNotEmpty()) setLastBookNumber(n); StampFonts.remember(context, font)
        onDone(Stamps.pressNumber(context, n, color, arabic, font), n)
    }) {
        OutlinedTextField(number, { number = it.take(16) }, label = { Text(tr("عدد الكتاب", "Letter number")) }, singleLine = true,
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Number),
            modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
        Row(Modifier.padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            FilterChip(arabic, { arabic = true }, { Text("١٢٣") }); FilterChip(!arabic, { arabic = false }, { Text("123") })
        }
        FontPicker(font) { font = it }
        Box(Modifier.padding(top = 8.dp)) { InkColors(color) { color = it } }
    }
}

/** The small «أرشفت» rectangle: font and colour, then stamp. */
@Composable
private fun WordStampDialog(word: String, onDismiss: () -> Unit, onDone: (File) -> Unit) {
    val context = LocalContext.current
    var color by remember { mutableIntStateOf(defaultInk()) }
    var font by remember { mutableStateOf(StampFonts.last(context)) }
    var preview by remember { mutableStateOf<File?>(null) }
    LaunchedEffect(color, font) {
        preview = withContext(Dispatchers.IO) { Storage.newTmp("png").also { Stamps.pressWord(context, word, color, font, it, 7) } }
    }
    ReadyStampDialog(word, preview, 760f / 300f, onDismiss, { StampFonts.remember(context, font); onDone(Stamps.pressWord(context, word, color, font)) }) {
        FontPicker(font) { font = it }
        Box(Modifier.padding(top = 8.dp)) { InkColors(color) { color = it } }
    }
}

@Composable
private fun ReadyStampDialog(title: String, preview: File?, aspect: Float, onDismiss: () -> Unit, onStamp: () -> Unit, content: @Composable ColumnScope.() -> Unit) {
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).verticalScroll(rememberScrollState()).padding(16.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Box(Modifier.fillMaxWidth().height(160.dp).padding(vertical = 8.dp).background(Color.White, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                FileImage(preview, Modifier.fillMaxHeight().aspectRatio(aspect).background(Color.White), 600, ContentScale.Fit, background = Color.White)
            }
            content()
            Row(Modifier.padding(top = 8.dp)) { Spacer(Modifier.weight(1f)); TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) }
                Button(onStamp) { Text(tr("اختم", "Stamp")) } }
        }
    }
}

/** A row of font samples to choose the stamp's lettering. */
@Composable
fun FontPicker(selected: String, onPick: (String) -> Unit) {
    Text(tr("الخط", "Font"), style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(top = 8.dp, bottom = 4.dp))
    androidx.compose.foundation.lazy.LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items(StampFonts.ALL.size) { i ->
            val f = StampFonts.ALL[i]
            val family = remember(f.key) { androidx.compose.ui.text.font.FontFamily(androidx.compose.ui.text.font.Font(f.res)) }
            val on = f.key == selected
            Column(Modifier.width(84.dp).clip(RoundedCornerShape(12.dp))
                .border(if (on) 2.dp else 1.dp, if (on) Brand.Teal else MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(12.dp))
                .background(if (on) Brand.Teal.copy(alpha = 0.08f) else Color.Transparent)
                .clickable { onPick(f.key) }.padding(vertical = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("ختم ١٢", fontFamily = family, fontSize = 22.sp, color = Color(Ink.BLUE), maxLines = 1)
                Text(tr(f.ar, f.en), style = MaterialTheme.typography.labelSmall, maxLines = 1)
            }
        }
    }
}

@Composable
fun SignaturePadDialog(onDismiss: () -> Unit, onSaved: (File) -> Unit) {
    val strokes = remember { mutableStateListOf<List<Offset>>() }
    var current by remember { mutableStateOf<List<Offset>>(emptyList()) }
    var color by remember { mutableIntStateOf(0xFF0B1F3A.toInt()) }
    var width by remember { mutableFloatStateOf(6f) }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.96f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).padding(16.dp)) {
            Text(tr("وقّع داخل المربع", "Sign inside the box"), style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(10.dp))
            Box(Modifier.fillMaxWidth().height(240.dp).clip(RoundedCornerShape(16.dp)).background(Color.White).border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(16.dp))) {
                Canvas(Modifier.fillMaxSize().pointerInput(Unit) {
                    detectDragGestures(onDragStart = { current = listOf(it) }, onDragEnd = { strokes += current; current = emptyList() }) { c, _ -> current = current + c.position }
                }) {
                    // the same smooth, speed-sensitive pen as the saved signature
                    val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }
                    drawIntoCanvasCompat { c ->
                        (strokes + listOf(current)).forEach { s -> for (seg in Stamps.penSegments(s, width)) { p.strokeWidth = seg.width; c.drawPath(seg.path, p) } }
                    }
                }
                Box(Modifier.align(Alignment.BottomCenter).padding(bottom = 40.dp).fillMaxWidth(0.8f).height(1.dp).background(MaterialTheme.colorScheme.outline))
            }
            Spacer(Modifier.height(10.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(0xFF0B1F3A.toInt(), 0xFF000000.toInt(), Ink.BLUE, 0xFF0D47A1.toInt(), Ink.GREEN).forEach { c ->
                    Box(Modifier.size(30.dp).clip(CircleShape).background(Color(c)).border(if (c == color) 3.dp else 0.dp, Brand.Teal, CircleShape).clickable { color = c })
                }
                Slider(width, { width = it }, valueRange = 3f..12f, modifier = Modifier.weight(1f))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton({ strokes.clear() }) { Text(tr("مسح", "Clear")) }
                TextButton({ if (strokes.isNotEmpty()) strokes.removeAt(strokes.lastIndex) }, enabled = strokes.isNotEmpty()) { Text(tr("تراجع", "Undo")) }
                Spacer(Modifier.weight(1f))
                TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) }
                Button({ val f = Signatures.newFile(false); if (Stamps.saveSignature(strokes.toList(), color, width, f)) onSaved(f) }, enabled = strokes.isNotEmpty()) { Text(tr("حفظ", "Save")) }
            }
        }
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawIntoCanvasCompat(block: (android.graphics.Canvas) -> Unit) {
    drawContext.canvas.nativeCanvas.let(block)
}

@Composable
fun StampMakerDialog(onDismiss: () -> Unit, onSaved: (File) -> Unit) {
    val context = LocalContext.current
    var l1 by remember { mutableStateOf("") }
    var l2 by remember { mutableStateOf("") }
    var round by remember { mutableStateOf(true) }
    var date by remember { mutableStateOf(true) }
    var arabic by remember { mutableStateOf(true) }
    var color by remember { mutableIntStateOf(Ink.BLUE) }
    var font by remember { mutableStateOf(StampFonts.last(context)) }
    var preview by remember { mutableStateOf<File?>(null) }
    LaunchedEffect(l1, l2, round, date, color, arabic, font) {
        kotlinx.coroutines.delay(250)
        preview = withContext(Dispatchers.IO) { Storage.newTmp("png").also { Stamps.makeClassic(context, listOf(l1.ifBlank { tr("اسم الجهة", "Organisation") }, l2), round, color, date, arabic, it, 7, font) } }
    }
    Dialog(onDismiss, DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth(0.94f).clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).verticalScroll(rememberScrollState()).padding(16.dp)) {
            Text(tr("صنع ختم", "Make a stamp"), style = MaterialTheme.typography.titleMedium)
            Box(Modifier.fillMaxWidth().height(190.dp).padding(vertical = 8.dp).background(Color.White, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                FileImage(preview, Modifier.fillMaxHeight().aspectRatio(if (round) 1f else 1000f / 600f).background(Color.White), 700, ContentScale.Fit, background = Color.White)
            }
            OutlinedTextField(l1, { l1 = it }, label = { Text(if (round) tr("الاسم حول الدائرة", "Name around the ring") else tr("الاسم أو الجهة", "Name or organisation")) }, singleLine = true, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            OutlinedTextField(l2, { l2 = it }, label = { Text(if (round) tr("نص الوسط (اختياري)", "Centre text (optional)") else tr("سطر ثانٍ (اختياري)", "Second line (optional)")) }, singleLine = true, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 8.dp)) {
                FilterChip(round, { round = true }, { Text(tr("دائري", "Round")) })
                FilterChip(!round, { round = false }, { Text(tr("مستطيل", "Rectangle")) })
                FilterChip(date, { date = !date }, { Text(tr("التاريخ", "Date")) })
                if (date) FilterChip(arabic, { arabic = !arabic }, { Text(if (arabic) "١٢٣" else "123") })
            }
            FontPicker(font) { font = it }
            Box(Modifier.padding(vertical = 8.dp)) { InkColors(color) { color = it } }
            Row { Spacer(Modifier.weight(1f)); TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) }
                Button({ val f = Signatures.newFile(true); Stamps.makeClassic(context, listOf(l1, l2), round, color, date, arabic, f, font = font); StampFonts.remember(context, font); onSaved(f) }, enabled = l1.isNotBlank()) { Text(tr("حفظ", "Save")) } }
        }
    }
}
