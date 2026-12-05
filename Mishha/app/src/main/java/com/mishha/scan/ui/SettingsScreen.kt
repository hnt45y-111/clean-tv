package com.mishha.scan.ui

import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.mishha.scan.BuildConfig
import com.mishha.scan.MainActivity
import com.mishha.scan.core.*
import com.mishha.scan.data.Backup
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Composable
fun SettingsScreen(nav: NavHostController) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf<String?>(null) }
    var confirmRestore by remember { mutableStateOf<Uri?>(null) }

    val backup = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        scope.launch {
            busy = tr("جارٍ إنشاء النسخة الاحتياطية…", "Creating backup…")
            val ok = withContext(Dispatchers.IO) { runCatching { Backup.write(context, uri) }.isSuccess }
            busy = null
            Snack.show(if (ok) tr("تم حفظ النسخة الاحتياطية", "Backup saved") else tr("تعذّر إنشاء النسخة", "Backup failed"))
        }
    }
    val restore = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? -> if (uri != null) confirmRestore = uri }

    Column(Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState()).padding(bottom = 96.dp)) {
        Text(tr("الإعدادات", "Settings"), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.padding(20.dp, 16.dp))

        ProCard(nav)

        Group(tr("المظهر واللغة", "Look & language")) {
            Choice(Icons.Outlined.DarkMode, tr("المظهر", "Theme"),
                listOf(ThemeMode.SYSTEM to tr("النظام", "System"), ThemeMode.LIGHT to tr("فاتح", "Light"), ThemeMode.DARK to tr("داكن", "Dark")), Prefs.theme) { Prefs.setTheme(it) }
            Choice(Icons.Outlined.Translate, tr("اللغة", "Language"),
                listOf(LangMode.AR to "العربية", LangMode.EN to "English", LangMode.SYSTEM to tr("النظام", "System")), Prefs.lang) { Prefs.setLang(it) }
        }
        Group(tr("الأمان", "Security")) {
            val activity = context as? MainActivity
            Toggle(Icons.Outlined.Fingerprint, tr("قفل التطبيق بالبصمة", "Lock the app with fingerprint"),
                tr("يُطلب عند الفتح وبعد 30 ثانية في الخلفية", "Asked on open and after 30 s in the background"), Prefs.appLock) { on ->
                if (!on) Prefs.setAppLock(false)
                else if (activity?.canUseBiometric() == true) activity.authenticate { ok -> if (ok) { Prefs.setAppLock(true); Snack.show(tr("تم تفعيل القفل", "Lock enabled")) } }
                else Snack.show(tr("فعّل بصمة أو رمز قفل للشاشة في إعدادات الجهاز أولاً", "Set up a fingerprint or screen lock in the phone settings first"))
            }
        }
        Group(tr("المسح", "Scanning")) {
            Toggle(Icons.Outlined.Camera, tr("التقاط تلقائي", "Auto capture"), tr("يلتقط عند ثبات الورقة", "Captures when the page is steady"), Prefs.autoCapture) { Prefs.setAutoCapture(it) }
            Choice(Icons.Outlined.Tune, tr("الفلتر الافتراضي", "Default filter"), com.mishha.scan.image.Filters.ALL.map { it to filterName(it) }, com.mishha.scan.image.Filters.base(Prefs.defaultFilter)) { Prefs.setDefaultFilter(com.mishha.scan.image.Filters.encode(it, com.mishha.scan.image.Filters.adjustOf(Prefs.defaultFilter))) }
            Toggle(Icons.Outlined.DriveFileRenameOutline, tr("تسمية ذكية", "Smart naming"), tr("مثل «فاتورة - 2026/12/05» من نص المستند", "e.g. “Invoice - 2026/12/05” from the text"), Prefs.smartNaming) { Prefs.setSmartNaming(it) }
        }
        Group(tr("قراءة النص (OCR)", "Text recognition (OCR)")) {
            Toggle(Icons.Outlined.ManageSearch, tr("قراءة تلقائية للبحث", "Read automatically for search"), tr("تعمل بالخلفية، على الجهاز", "Runs in the background, on the device"), Prefs.ocrAuto) { Prefs.setOcrAuto(it) }
            Choice(Icons.Outlined.HighQuality, tr("الدقة", "Accuracy"), listOf(true to tr("عالية (أبطأ)", "High (slower)"), false to tr("سريعة", "Fast")), Prefs.ocrAccurate) { Prefs.setOcrAccurate(it) }
        }
        Group(tr("التواقيع والأختام", "Signatures & stamps")) {
            Link(Icons.Outlined.Draw, tr("إدارة التواقيع والأختام", "Manage signatures & stamps")) { nav.navigate("signatures") }
            Link(Icons.Outlined.QrCode2, tr("سجل رموز QR", "QR history")) { nav.navigate("codes") }
        }
        Group(tr("النسخ الاحتياطي", "Backup")) {
            Text(tr("احفظ نسخة كاملة على الجهاز أو في Google Drive أو أي خدمة سحابية من نافذة الحفظ. اختياري، والتطبيق يعمل بدونه أوفلاين.",
                "Save a full copy on the phone, Google Drive or any cloud service from the save dialog. Optional: the app works offline without it."),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp))
            Link(Icons.Outlined.CloudUpload, tr("إنشاء نسخة احتياطية", "Create backup")) { backup.launch("Mishha-backup-${LocalDate.now()}.zip") }
            Link(Icons.Outlined.CloudDownload, tr("استعادة نسخة", "Restore backup")) { restore.launch(arrayOf("application/zip", "application/octet-stream")) }
        }
        Group(tr("حول", "About")) {
            Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                LogoTile(40); Spacer(Modifier.width(12.dp))
                Column {
                    Text(tr("مسحة", "Mishha Scan") + " " + BuildConfig.VERSION_NAME, style = MaterialTheme.typography.titleSmall)
                    Text(tr("كل شيء يحدث على جهازك. لا إنترنت، لا حسابات.", "Everything happens on your device. No internet, no accounts."),
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }

    confirmRestore?.let { uri ->
        ConfirmDialog(tr("استعادة النسخة؟", "Restore backup?"), tr("ستُستبدل المستندات الحالية بمحتوى النسخة، ثم يُعاد تشغيل التطبيق.", "Current documents are replaced by the backup, then the app restarts."),
            tr("استعادة", "Restore"), danger = true, onDismiss = { confirmRestore = null }) {
            confirmRestore = null
            scope.launch {
                busy = tr("جارٍ الاستعادة…", "Restoring…")
                val r = withContext(Dispatchers.IO) { runCatching { Backup.restore(context, uri) } }
                busy = null
                if (r.isSuccess) {
                    val i = context.packageManager.getLaunchIntentForPackage(context.packageName)!!.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK or Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(i); Runtime.getRuntime().exit(0)
                } else Snack.show(tr("الملف ليس نسخة احتياطية من مسحة", "This is not a Mishha backup"))
            }
        }
    }
    busy?.let { BusyDialog(it) }
}

@Composable
private fun ProCard(nav: NavHostController) {
    val pro = License.isPro
    Box(Modifier.fillMaxWidth().padding(horizontal = 16.dp).clip(RoundedCornerShape(22.dp))
        .background(Brush.linearGradient(listOf(Brand.Navy, Brand.NavySoft))).clickable { nav.navigate("pro") }.padding(18.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.WorkspacePremium, null, tint = Brand.Gold, modifier = Modifier.size(36.dp))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(if (pro) tr("مسحة Pro مفعّلة", "Mishha Pro is active") else tr("مسحة Pro", "Mishha Pro"), color = Color.White, style = MaterialTheme.typography.titleMedium)
                Text(if (pro) tr("حتى ", "Until ") + LocalDate.ofEpochDay(License.proUntil).let { if (it.year > 2100) tr("مدى الحياة", "lifetime") else it.format(DateTimeFormatter.ofPattern("yyyy/MM/dd")) }
                    else tr("مسح بلا حدود، OCR وتحويلات كاملة، بدون علامة", "Unlimited scans, full OCR and conversions, no mark"),
                    color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.bodySmall)
            }
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = Color.White)
        }
    }
}

@Composable
private fun Group(title: String, content: @Composable ColumnScope.() -> Unit) {
    Text(title, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.secondary, modifier = Modifier.padding(start = 24.dp, end = 24.dp, top = 20.dp, bottom = 6.dp))
    Card(Modifier.fillMaxWidth().padding(horizontal = 16.dp)) { content() }
}

@Composable
private fun Toggle(icon: ImageVector, title: String, sub: String?, value: Boolean, onChange: (Boolean) -> Unit) {
    ListItem(headlineContent = { Text(title) }, supportingContent = sub?.let { { Text(it) } }, leadingContent = { Icon(icon, null) },
        trailingContent = { Switch(value, onChange, colors = SwitchDefaults.colors(checkedTrackColor = Brand.Teal)) },
        colors = ListItemDefaults.colors(containerColor = Color.Transparent), modifier = Modifier.clickable { onChange(!value) })
}

@Composable
private fun <T> Choice(icon: ImageVector, title: String, options: List<Pair<T, String>>, value: T, onPick: (T) -> Unit) {
    var open by remember { mutableStateOf(false) }
    ListItem(headlineContent = { Text(title) }, supportingContent = { Text(options.firstOrNull { it.first == value }?.second.orEmpty()) },
        leadingContent = { Icon(icon, null) }, colors = ListItemDefaults.colors(containerColor = Color.Transparent), modifier = Modifier.clickable { open = true })
    if (open) AlertDialog(onDismissRequest = { open = false }, title = { Text(title) }, text = {
        Column { options.forEach { (v, l) -> Row(Modifier.fillMaxWidth().clickable { onPick(v); open = false }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            RadioButton(v == value, { onPick(v); open = false }); Text(l) } } }
    }, confirmButton = { TextButton({ open = false }) { Text(tr("إغلاق", "Close")) } })
}

@Composable
private fun Link(icon: ImageVector, title: String, onClick: () -> Unit) {
    ListItem(headlineContent = { Text(title) }, leadingContent = { Icon(icon, null) }, trailingContent = { Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null) },
        colors = ListItemDefaults.colors(containerColor = Color.Transparent), modifier = Modifier.clickable(onClick = onClick))
}

@Composable
fun ProScreen(nav: NavHostController) {
    var code by remember { mutableStateOf("") }
    var plan by remember { mutableStateOf("year") }
    Column(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).statusBarsPadding().verticalScroll(rememberScrollState())) {
        AppBar("Pro", onBack = { nav.popBackStack() })
        Column(Modifier.padding(horizontal = 20.dp)) {
            Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Brush.linearGradient(listOf(Brand.Navy, Brand.NavySoft))).padding(22.dp)) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        LogoTile(48); Spacer(Modifier.width(12.dp))
                        Text(tr("مسحة Pro", "Mishha Pro"), color = Color.White, style = MaterialTheme.typography.headlineSmall)
                        Spacer(Modifier.width(8.dp)); ProBadge()
                    }
                    Spacer(Modifier.height(14.dp))
                    listOf(
                        tr("مسح بلا حدود يومية", "Unlimited daily scans"),
                        tr("OCR كامل: نسخ ومشاركة النص بلا حدود", "Full OCR: copy and share text without limits"),
                        tr("تحويلات Word وExcel وPowerPoint كاملة", "Full Word, Excel and PowerPoint conversions"),
                        tr("بدون علامة «مسحة» على الملفات", "No Mishha mark on your files"),
                        tr("بدون إعلانات، دائماً", "No ads, ever")
                    ).forEach { f ->
                        Row(Modifier.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.CheckCircle, null, tint = Brand.Gold, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(10.dp))
                            Text(f, color = Color.White, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
            Spacer(Modifier.height(18.dp))
            if (License.isPro) {
                StatusLine(tr("Pro مفعّل حتى ", "Pro is active until ") + LocalDate.ofEpochDay(License.proUntil).let { if (it.year > 2100) tr("مدى الحياة", "lifetime") else it.format(DateTimeFormatter.ofPattern("yyyy/MM/dd")) }, null)
                Spacer(Modifier.height(12.dp))
            }
            Text(tr("الاشتراك", "Plans"), style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                PlanCard(tr("شهري", "Monthly"), tr("شهر كامل", "One month"), plan == "month", Modifier.weight(1f)) { plan = "month" }
                PlanCard(tr("سنوي", "Yearly"), tr("الأوفر: 12 شهراً", "Best value: 12 months"), plan == "year", Modifier.weight(1f)) { plan = "year" }
            }
            Spacer(Modifier.height(10.dp))
            Text(tr("الاشتراك يتم بكود تفعيل تحصل عليه بعد الدفع من البائع المعتمد. التفعيل يعمل بدون إنترنت.",
                "Subscriptions use an activation code you receive after paying an authorised seller. Activation works offline."),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(18.dp))
            Text(tr("كود التفعيل", "Activation code"), style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(code, { code = it.uppercase() }, placeholder = { Text("MSH-XXXXX-XXXXX-XXXXX") }, singleLine = true,
                modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(16.dp))
            Spacer(Modifier.height(12.dp))
            Button({
                when (val r = License.activate(code)) {
                    is License.Result.Ok -> { Snack.show(tr("تم تفعيل Pro", "Pro activated")); code = "" }
                    License.Result.Used -> Snack.show(tr("هذا الكود مستخدم على هذا الجهاز", "This code was already used on this device"))
                    License.Result.Expired -> Snack.show(tr("انتهت صلاحية الكود", "This code has expired"))
                    License.Result.Invalid -> Snack.show(tr("الكود غير صحيح", "Invalid code"))
                }
            }, Modifier.fillMaxWidth().height(54.dp), enabled = code.count { it.isLetterOrDigit() } >= 15, shape = RoundedCornerShape(16.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Brand.Gold, contentColor = Brand.Navy)) { Text(tr("تفعيل", "Activate"), fontWeight = FontWeight.Bold) }
            Spacer(Modifier.height(32.dp))
        }
    }
}

@Composable
private fun PlanCard(title: String, sub: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
    Column(modifier.clip(RoundedCornerShape(18.dp)).background(if (selected) Brand.Gold.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surface)
        .then(Modifier.clickable(onClick = onClick)).padding(16.dp)) {
        Text(title, style = MaterialTheme.typography.titleMedium, color = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurface)
        Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (selected) { Spacer(Modifier.height(6.dp)); Icon(Icons.Filled.CheckCircle, null, tint = Brand.Gold) }
    }
}
