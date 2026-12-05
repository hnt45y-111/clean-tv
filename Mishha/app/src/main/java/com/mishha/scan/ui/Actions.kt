package com.mishha.scan.ui

import android.content.Context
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.mishha.scan.convert.Converter
import com.mishha.scan.core.*
import com.mishha.scan.data.Doc
import com.mishha.scan.data.OcrQueue
import com.mishha.scan.data.Repo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

/** Finished files: "ready to export" with save / share / open. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ResultSheet(files: List<File>, onDismiss: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var saved by remember { mutableStateOf(false) }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.padding(horizontal = 24.dp).navigationBarsPadding().padding(bottom = 16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.CheckCircle, null, tint = Brand.Teal, modifier = Modifier.size(28.dp))
                Spacer(Modifier.width(10.dp))
                Text(if (saved) tr("تم الحفظ في التنزيلات/Mishha", "Saved to Downloads/Mishha") else tr("جاهز للتصدير", "Ready to export"), style = MaterialTheme.typography.titleMedium)
            }
            Spacer(Modifier.height(8.dp))
            files.take(6).forEach { f ->
                Text("• ${f.name}  (${formatSize(f.length())})", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (files.size > 6) Text("… +${num(files.size - 6)}", style = MaterialTheme.typography.bodySmall)
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                PrimaryButton(tr("حفظ", "Save"), Modifier.weight(1f), Icons.Outlined.Download, enabled = !saved) {
                    scope.launch {
                        val ok = withContext(Dispatchers.IO) { runCatching { files.forEach { Outputs.saveToDownloads(context, it) } }.isSuccess }
                        saved = ok
                        Snack.show(if (ok) tr("تم الحفظ", "Saved") else tr("تعذّر الحفظ", "Could not save"))
                    }
                }
                SecondaryButton(tr("مشاركة", "Share"), Modifier.weight(1f), Icons.Outlined.Share) { Outputs.share(context, files) }
            }
            if (files.size == 1) TextButton({ if (!Outputs.open(context, files[0])) Snack.show(tr("لا يوجد تطبيق لفتح هذا الملف", "No app can open this file")) },
                Modifier.align(Alignment.CenterHorizontally)) { Text(tr("فتح بتطبيق آخر", "Open with another app")) }
        }
    }
}

/** Export options for a document as PDF: password and watermark. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExportSheet(doc: Doc, repo: Repo, nav: NavHostController, onDismiss: () -> Unit, onResult: (List<File>) -> Unit) {
    val scope = rememberCoroutineScope()
    var usePass by remember { mutableStateOf(false) }
    var pass by remember { mutableStateOf("") }
    var useMark by remember { mutableStateOf(false) }
    var mark by remember { mutableStateOf(tr("سري", "CONFIDENTIAL")) }
    var busy by remember { mutableStateOf(false) }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.padding(horizontal = 24.dp).navigationBarsPadding().padding(bottom = 16.dp).verticalScroll(rememberScrollState())) {
            Text(tr("تصدير PDF", "Export PDF"), style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Lock, null); Spacer(Modifier.width(10.dp))
                Text(tr("حماية بكلمة سر", "Password protection"), Modifier.weight(1f)); Switch(usePass, { usePass = it })
            }
            if (usePass) OutlinedTextField(pass, { pass = it }, label = { Text(tr("كلمة السر", "Password")) }, singleLine = true,
                visualTransformation = PasswordVisualTransformation(), keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = KeyboardType.Password),
                shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
            if (doc.kind == "scan") {
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.BrandingWatermark, null); Spacer(Modifier.width(10.dp))
                    Text(tr("علامة مائية", "Watermark"), Modifier.weight(1f)); Switch(useMark, { useMark = it })
                }
                if (useMark) OutlinedTextField(mark, { mark = it }, label = { Text(tr("نص العلامة", "Watermark text")) }, singleLine = true,
                    shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
            }
            if (!License.isPro && doc.kind == "scan") {
                Spacer(Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable { nav.navigate("pro") }) {
                    ProBadge(); Spacer(Modifier.width(8.dp))
                    Text(tr("النسخة المجانية تضيف علامة صغيرة أسفل الصفحة", "The free version adds a small mark at the bottom"), style = MaterialTheme.typography.bodySmall)
                }
            }
            Spacer(Modifier.height(16.dp))
            PrimaryButton(tr("إنشاء PDF", "Create PDF"), Modifier.fillMaxWidth(), Icons.Outlined.PictureAsPdf, enabled = !busy && (!usePass || pass.length >= 4)) {
                busy = true
                scope.launch {
                    val f = runCatching { repo.exportPdf(doc, if (usePass) pass else null, if (useMark && doc.kind == "scan") mark else null) }.getOrNull()
                    busy = false
                    if (f != null) onResult(listOf(f)) else Snack.show(tr("تعذّر إنشاء الملف", "Could not create the file"))
                }
            }
            if (usePass && pass.length in 1..3) Text(tr("كلمة السر 4 أحرف على الأقل", "At least 4 characters"), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
        }
    }
    if (busy) BusyDialog(tr("جارٍ إنشاء PDF…", "Creating PDF…"))
}

data class ConvOption(val target: Converter.Target, val label: String, val icon: ImageVector)

fun convOptions() = listOf(
    ConvOption(Converter.Target.DOCX, "Word (docx)", Icons.Outlined.Description),
    ConvOption(Converter.Target.XLSX, "Excel (xlsx)", Icons.Outlined.TableChart),
    ConvOption(Converter.Target.PPTX, "PowerPoint (pptx)", Icons.Outlined.Slideshow),
    ConvOption(Converter.Target.JPG, tr("صور JPG", "JPG images"), Icons.Outlined.Image),
    ConvOption(Converter.Target.PNG, tr("صور PNG", "PNG images"), Icons.Outlined.Image),
    ConvOption(Converter.Target.TXT, tr("نص", "Text"), Icons.Outlined.TextSnippet)
)

/**
 * Converts a document; scans use their OCR (run first when missing).
 */
suspend fun convertDoc(context: Context, repo: Repo, doc: Doc, target: Converter.Target, password: String? = null, onProgress: (Float) -> Unit): List<File> {
    val outDir = File(Storage.tmpDir, "out_" + System.currentTimeMillis()).apply { mkdirs() }
    val base = Text.safeFileName(doc.title)
    return withContext(Dispatchers.IO) {
        if (doc.kind == "pdf") {
            val file = File(doc.pdfPath!!)
            when (target) {
                Converter.Target.JPG, Converter.Target.PNG -> Converter.pdfToImages(file, outDir, base, target, 200, password) { a, b -> onProgress(a.toFloat() / b) }
                else -> {
                    val layouts = Converter.pdfLayouts(context, file, password) { a, b -> onProgress(a.toFloat() / b * 0.9f) }
                    val out = File(outDir, "$base.${target.ext}")
                    Converter.write(target, layouts, doc.title, out); listOf(out)
                }
            }
        } else {
            val pages = repo.dao.pages(doc.id)
            when (target) {
                Converter.Target.JPG, Converter.Target.PNG -> pages.mapIndexed { i, p ->
                    val f = File(outDir, "$base-${i + 1}.${target.ext}")
                    val bmp = com.mishha.scan.image.Imaging.load(File(p.imagePath))!!
                    if (target == Converter.Target.PNG) com.mishha.scan.image.Imaging.savePng(bmp, f) else com.mishha.scan.image.Imaging.saveJpeg(bmp, f, 92)
                    bmp.recycle(); onProgress((i + 1f) / pages.size); f
                }
                else -> {
                    if (pages.any { !com.mishha.scan.pdf.Words.fileFor(File(it.imagePath)).exists() }) {
                        onProgress(0.05f)
                        OcrQueue.process(context, repo, doc)
                        repo.dao.get(doc.id)?.let { repo.dao.update(it.copy(ocrState = 1)) }
                    }
                    onProgress(0.9f)
                    val layouts = Converter.scanLayouts(repo.dao.pages(doc.id).map { File(it.imagePath) })
                    val out = File(outDir, "$base.${target.ext}")
                    Converter.write(target, layouts, doc.title, out); listOf(out)
                }
            }
        }
    }
}

/** Picks a target and runs the conversion with quota checks. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ConvertSheet(doc: Doc, repo: Repo, nav: NavHostController, password: String? = null, onDismiss: () -> Unit, onResult: (List<File>) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var progress by remember { mutableStateOf<Float?>(null) }
    var upgrade by remember { mutableStateOf(false) }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.navigationBarsPadding().padding(bottom = 16.dp)) {
            Text(tr("تحويل إلى", "Convert to"), style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(horizontal = 24.dp))
            Text(tr("الجداول تصير جداول فعلية، والعربية تبقى من اليمين لليسار.", "Tables become real tables; Arabic stays right-to-left."),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(horizontal = 24.dp, vertical = 4.dp))
            convOptions().forEach { o ->
                val office = o.target in setOf(Converter.Target.DOCX, Converter.Target.XLSX, Converter.Target.PPTX, Converter.Target.TXT)
                ListItem(headlineContent = { Text(o.label) }, leadingContent = { Icon(o.icon, null) },
                    trailingContent = { if (office && !License.isPro) ProBadge() },
                    colors = ListItemDefaults.colors(containerColor = androidx.compose.ui.graphics.Color.Transparent),
                    modifier = Modifier.clickable {
                        if (office && !Quota.canUse(Quota.Kind.CONVERT)) { upgrade = true; return@clickable }
                        progress = 0f
                        scope.launch {
                            val r = runCatching { convertDoc(context, repo, doc, o.target, password) { progress = it } }
                            progress = null
                            r.onSuccess { if (office) Quota.consume(Quota.Kind.CONVERT); onResult(it) }
                                .onFailure { Snack.show(tr("تعذّر التحويل: ", "Conversion failed: ") + (it.message ?: "")) }
                        }
                    })
            }
            if (!License.isPro) Text(tr("المجاني: ${num(Quota.remaining(Quota.Kind.CONVERT))} تحويلات متبقية اليوم", "Free: ${Quota.remaining(Quota.Kind.CONVERT)} conversions left today"),
                style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(horizontal = 24.dp, vertical = 8.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
    progress?.let { BusyDialog(tr("جارٍ التحويل…", "Converting…"), it) }
    if (upgrade) UpgradeDialog(tr("استخدمت تحويلات اليوم المجانية (${num(Quota.FREE_CONVERSIONS)}). Pro يفتح التحويلات كاملة بلا حدود.",
        "You used today's free conversions (${Quota.FREE_CONVERSIONS}). Pro unlocks unlimited conversions."), { upgrade = false }) { upgrade = false; nav.navigate("pro") }
}

/** Shows the recognised text with copy/share. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TextSheet(title: String, text: String, nav: NavHostController, onDismiss: () -> Unit) {
    val context = LocalContext.current
    var upgrade by remember { mutableStateOf(false) }
    val guard: (() -> Unit) -> Unit = { action -> if (Quota.canUse(Quota.Kind.OCR)) { Quota.consume(Quota.Kind.OCR); action() } else upgrade = true }
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(Modifier.padding(horizontal = 20.dp).navigationBarsPadding().padding(bottom = 12.dp)) {
            Text(tr("النص المستخرج", "Extracted text"), style = MaterialTheme.typography.titleLarge)
            Text(title, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(10.dp))
            Box(Modifier.weight(1f, fill = false).heightIn(max = 420.dp).fillMaxWidth()) {
                androidx.compose.foundation.text.selection.SelectionContainer {
                    Text(text.ifBlank { tr("لم يُعثر على نص بعد.", "No text found yet.") }, Modifier.verticalScroll(rememberScrollState()),
                        style = MaterialTheme.typography.bodyLarge)
                }
            }
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                PrimaryButton(tr("نسخ الكل", "Copy all"), Modifier.weight(1f), Icons.Outlined.ContentCopy, enabled = text.isNotBlank()) {
                    guard {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                        cm.setPrimaryClip(android.content.ClipData.newPlainText(title, text)); Snack.show(tr("تم النسخ", "Copied"))
                    }
                }
                SecondaryButton(tr("مشاركة", "Share"), Modifier.weight(1f), Icons.Outlined.Share, enabled = text.isNotBlank()) { guard { Outputs.shareText(context, text) } }
            }
            if (!License.isPro) Text(tr("المجاني: ${num(Quota.remaining(Quota.Kind.OCR))} عمليات نسخ/مشاركة نص متبقية اليوم", "Free: ${Quota.remaining(Quota.Kind.OCR)} text copies left today"),
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 8.dp))
        }
    }
    if (upgrade) UpgradeDialog(tr("استخدمت حصة اليوم من نسخ النص. Pro يفتح OCR كاملاً.", "You used today's text allowance. Pro unlocks full OCR."), { upgrade = false }) { upgrade = false; nav.navigate("pro") }
}
