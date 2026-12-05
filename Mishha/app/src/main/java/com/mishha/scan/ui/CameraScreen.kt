package com.mishha.scan.ui

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.Settings
import android.util.Size
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.view.CameraController
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.navigation.NavHostController
import com.google.zxing.*
import com.google.zxing.common.HybridBinarizer
import com.mishha.scan.core.*
import com.mishha.scan.data.CodeItem
import com.mishha.scan.data.DraftPage
import com.mishha.scan.data.Repo
import com.mishha.scan.image.DocDetector
import com.mishha.scan.image.Imaging
import com.mishha.scan.image.PointF2
import com.mishha.scan.image.Quad
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.opencv.core.CvType
import org.opencv.core.Mat
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.math.max

@Composable
fun CameraScreen(nav: NavHostController, mode: String, repo: Repo) {
    val context = LocalContext.current
    var granted by remember { mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }
    var asked by remember { mutableStateOf(false) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it; asked = true }
    LaunchedEffect(Unit) { if (!granted) launcher.launch(Manifest.permission.CAMERA) }

    if (mode != "qr" && ScanSession.targetDocId == null && !Quota.canUse(Quota.Kind.SCAN)) {
        UpgradeDialog(tr("النسخة المجانية تسمح بـ ${num(Quota.FREE_SCANS)} مسحات يومياً. ارجع غداً أو رقِّ إلى Pro لمسح بلا حدود.",
            "The free version allows ${Quota.FREE_SCANS} scans a day. Come back tomorrow or upgrade to Pro for unlimited scans."),
            onDismiss = { nav.popBackStack() }, onUpgrade = { nav.navigate("pro") { popUpTo("home") } })
        return
    }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        if (granted) {
            if (mode == "qr") QrCamera(nav, repo) else DocCamera(nav, mode)
        } else {
            Column(Modifier.align(Alignment.Center).padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Outlined.NoPhotography, null, tint = Color.White, modifier = Modifier.size(56.dp))
                Spacer(Modifier.height(16.dp))
                Text(tr("نحتاج إذن الكاميرا للمسح", "Camera access is needed to scan"), color = Color.White, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
                Spacer(Modifier.height(8.dp))
                Text(tr("الصور تبقى على جهازك فقط.", "Photos stay on your device."), color = Brand.Muted, textAlign = TextAlign.Center)
                Spacer(Modifier.height(20.dp))
                Button({
                    if (asked) context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)))
                    else launcher.launch(Manifest.permission.CAMERA)
                }, colors = ButtonDefaults.buttonColors(containerColor = Brand.Teal, contentColor = Brand.Navy)) {
                    Text(if (asked) tr("فتح الإعدادات", "Open settings") else tr("السماح", "Allow"))
                }
            }
        }
        IconButton({ nav.popBackStack() }, Modifier.statusBarsPadding().padding(8.dp).align(Alignment.TopStart)) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, tr("رجوع", "Back"), tint = Color.White)
        }
    }
}

/** Maps a quad from the analysed frame to view pixels (PreviewView in FILL_CENTER). */
private fun mapQuad(q: Quad, rotation: Int, imgW: Int, imgH: Int, vw: Float, vh: Float): List<Offset> {
    val rotated = q.pts.map { p ->
        when (rotation) {
            90 -> PointF2(1 - p.y, p.x)
            180 -> PointF2(1 - p.x, 1 - p.y)
            270 -> PointF2(p.y, 1 - p.x)
            else -> p
        }
    }
    val (iw, ih) = if (rotation % 180 == 0) imgW.toFloat() to imgH.toFloat() else imgH.toFloat() to imgW.toFloat()
    val s = max(vw / iw, vh / ih)
    val ox = (vw - iw * s) / 2; val oy = (vh - ih * s) / 2
    return rotated.map { Offset((it.x * iw * s + ox).toFloat(), (it.y * ih * s + oy).toFloat()) }
}

private fun yPlaneMat(image: ImageProxy): Mat {
    val plane = image.planes[0]
    val w = image.width; val h = image.height
    val buf = plane.buffer.duplicate().apply { rewind() }
    val rowStride = plane.rowStride
    val data = ByteArray(w * h)
    if (rowStride == w) buf.get(data, 0, minOf(buf.remaining(), w * h))
    else for (r in 0 until h) { buf.position(r * rowStride); buf.get(data, r * w, w) }
    return Mat(h, w, CvType.CV_8UC1).apply { put(0, 0, data) }
}

@Composable
private fun DocCamera(nav: NavHostController, mode: String) {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val controller = remember {
        LifecycleCameraController(context).apply {
            setEnabledUseCases(CameraController.IMAGE_CAPTURE or CameraController.IMAGE_ANALYSIS)
            imageCaptureMode = ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY
            imageAnalysisResolutionSelector = ResolutionSelector.Builder()
                .setResolutionStrategy(ResolutionStrategy(Size(640, 480), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build()
        }
    }
    var viewSize by remember { mutableStateOf(Size(1, 1)) }
    var quad by remember { mutableStateOf<List<Offset>?>(null) }
    var capturing by remember { mutableStateOf(false) }
    var stableSince by remember { mutableLongStateOf(0L) }
    var auto by remember { mutableStateOf(Prefs.autoCapture) }
    var torch by remember { mutableStateOf(Prefs.flash) }
    val idMode = mode == "id"
    val count = ScanSession.pages.size

    val capture: () -> Unit = capture@{
        if (capturing) return@capture
        capturing = true
        val file = Storage.newTmp("jpg")
        controller.takePicture(ImageCapture.OutputFileOptions.Builder(file).build(), ContextCompat.getMainExecutor(context),
            object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(r: ImageCapture.OutputFileResults) {
                    scope.launch {
                        val corners = withContext(Dispatchers.Default) { runCatching { Imaging.detect(file) }.getOrNull() }
                        delay(650) // let the scan line finish its sweep
                        ScanSession.add(DraftPage(file, corners))
                        capturing = false; stableSince = 0L
                        if (idMode && ScanSession.pages.size >= 2) nav.navigate("review") { popUpTo("camera/id") { inclusive = true } }
                    }
                }
                override fun onError(e: ImageCaptureException) { capturing = false; Snack.show(tr("تعذّر الالتقاط، حاول مجدداً", "Capture failed, try again")) }
            })
    }

    DisposableEffect(owner) {
        val executor = Executors.newSingleThreadExecutor()
        var last: Quad? = null
        controller.setImageAnalysisAnalyzer(executor) { image ->
            try {
                val gray = yPlaneMat(image)
                val q = DocDetector.detect(gray, if (idMode) 0.05 else 0.10, refine = false)
                gray.release()
                val mapped = q?.let { mapQuad(it, image.imageInfo.rotationDegrees, image.width, image.height, viewSize.width.toFloat(), viewSize.height.toFloat()) }
                // stability for auto capture: corners move less than 2% between frames
                val now = System.currentTimeMillis()
                val stable = q != null && last != null && q.pts.zip(last!!.pts).all { (a, b) -> abs(a.x - b.x) < 0.02 && abs(a.y - b.y) < 0.02 }
                last = q
                ContextCompat.getMainExecutor(context).execute {
                    quad = mapped
                    stableSince = if (stable) (if (stableSince == 0L) now else stableSince) else 0L
                }
            } catch (_: Throwable) {
            } finally { image.close() }
        }
        controller.bindToLifecycle(owner)
        onDispose { controller.clearImageAnalysisAnalyzer(); controller.unbind(); executor.shutdown() }
    }
    LaunchedEffect(torch) { runCatching { controller.enableTorch(torch) } }
    LaunchedEffect(stableSince, auto, capturing) {
        if (auto && !capturing && stableSince > 0) {
            delay(1100)
            if (stableSince > 0 && !capturing && System.currentTimeMillis() - stableSince >= 1000) capture()
        }
    }

    val pickImages = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { uris: List<Uri> ->
        scope.launch {
            val pages = withContext(Dispatchers.IO) {
                uris.mapNotNull { u -> runCatching { Imaging.importUri(context, u, Storage.tmpDir) }.getOrNull() }
                    .map { f -> DraftPage(f, runCatching { Imaging.detect(f) }.getOrNull()) }
            }
            pages.forEach { ScanSession.add(it) }
            if (pages.isNotEmpty()) nav.navigate("review")
        }
    }

    Box(Modifier.fillMaxSize()) {
        AndroidView({ ctx -> PreviewView(ctx).apply { this.controller = controller; scaleType = PreviewView.ScaleType.FILL_CENTER } },
            Modifier.fillMaxSize().onSizeChanged { viewSize = Size(it.width.coerceAtLeast(1), it.height.coerceAtLeast(1)) })

        // detected outline
        Canvas(Modifier.fillMaxSize()) {
            val q = quad
            if (q != null) {
                val path = Path().apply { moveTo(q[0].x, q[0].y); q.drop(1).forEach { lineTo(it.x, it.y) }; close() }
                drawPath(path, Brand.Teal.copy(alpha = 0.18f))
                drawPath(path, Brand.ScanLine, style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
                q.forEach { drawCircle(Color.White, 6.dp.toPx(), it); drawCircle(Brand.Teal, 4.dp.toPx(), it) }
            } else if (idMode) {
                // card guide
                val w = size.width * 0.84f; val h = w / 1.586f
                val l = (size.width - w) / 2; val t = (size.height - h) / 2.3f
                drawRoundRect(Color.White.copy(alpha = 0.8f), Offset(l, t), androidx.compose.ui.geometry.Size(w, h),
                    androidx.compose.ui.geometry.CornerRadius(16.dp.toPx()), style = Stroke(2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(18f, 12f))))
            }
        }
        if (capturing) ScanLineSweep(Modifier.fillMaxSize(), durationMs = 600)

        // top bar
        Row(Modifier.statusBarsPadding().fillMaxWidth().padding(start = 56.dp, end = 8.dp, top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(
                when {
                    idMode && count == 0 -> tr("صوّر وجه البطاقة", "Capture the front side")
                    idMode -> tr("الآن ظهر البطاقة", "Now the back side")
                    quad != null && auto -> tr("ثبّت الجهاز… سيُلتقط تلقائياً", "Hold steady… capturing automatically")
                    quad != null -> tr("تم كشف الورقة", "Page detected")
                    else -> tr("وجّه الكاميرا نحو المستند", "Point the camera at the document")
                },
                color = Color.White, style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f)
                    .clip(RoundedCornerShape(12.dp)).background(Color.Black.copy(alpha = 0.45f)).padding(horizontal = 12.dp, vertical = 8.dp)
            )
            IconButton({ torch = !torch; Prefs.setFlash(torch) }) { Icon(if (torch) Icons.Filled.FlashOn else Icons.Filled.FlashOff, tr("الفلاش", "Flash"), tint = Color.White) }
        }

        // bottom controls
        Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth().background(Color.Black.copy(alpha = 0.55f)).navigationBarsPadding().padding(vertical = 14.dp)) {
            if (!idMode) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                FilterChip(auto, { auto = !auto; Prefs.setAutoCapture(auto) }, { Text(tr("التقاط تلقائي", "Auto capture")) },
                    leadingIcon = { Icon(if (auto) Icons.Default.Check else Icons.Default.TouchApp, null, Modifier.size(16.dp)) },
                    colors = FilterChipDefaults.filterChipColors(labelColor = Color.White, iconColor = Color.White, selectedContainerColor = Brand.Teal, selectedLabelColor = Brand.Navy, selectedLeadingIconColor = Brand.Navy))
            }
            Spacer(Modifier.height(10.dp))
            Row(Modifier.fillMaxWidth().padding(horizontal = 24.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                    IconButton({ pickImages.launch("image/*") }) { Icon(Icons.Outlined.PhotoLibrary, tr("من المعرض", "Gallery"), tint = Color.White, modifier = Modifier.size(28.dp)) }
                }
                // shutter
                Box(Modifier.size(78.dp).clip(CircleShape).border(4.dp, Color.White, CircleShape).padding(7.dp).clip(CircleShape)
                    .background(if (capturing) Brand.ScanLine else Color.White).clickable(enabled = !capturing) { capture() })
                Box(Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) {
                    if (count > 0) {
                        val last = ScanSession.pages.last()
                        Box(Modifier.size(56.dp).clickable { nav.navigate("review") }) {
                            FileImage(last.processed ?: last.original, Modifier.fillMaxSize().clip(RoundedCornerShape(10.dp)).border(2.dp, Color.White, RoundedCornerShape(10.dp)), 200)
                            Text(num(count), Modifier.align(Alignment.TopEnd).offset(6.dp, (-6).dp).clip(CircleShape).background(Brand.Teal).padding(horizontal = 7.dp, vertical = 1.dp),
                                color = Brand.Navy, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
            }
            if (idMode && count == 1) TextButton({ nav.navigate("review") }, Modifier.align(Alignment.CenterHorizontally)) {
                Text(tr("بدون ظهر، تابع", "No back side, continue"), color = Color.White)
            }
        }
    }
}


// ---------------- QR and barcodes ----------------

object Codes {
    private val hints = mapOf(
        DecodeHintType.TRY_HARDER to true,
        DecodeHintType.POSSIBLE_FORMATS to BarcodeFormat.values().toList(),
        DecodeHintType.CHARACTER_SET to "UTF-8"
    )

    fun decode(y: ByteArray, w: Int, h: Int, rotate: Boolean): Result? {
        val reader = MultiFormatReader().apply { setHints(hints) }
        val (data, dw, dh) = if (rotate) Triple(rotate90(y, w, h), h, w) else Triple(y, w, h)
        val src = PlanarYUVLuminanceSource(data, dw, dh, 0, 0, dw, dh, false)
        return try { reader.decodeWithState(BinaryBitmap(HybridBinarizer(src))) } catch (e: NotFoundException) {
            try { reader.decodeWithState(BinaryBitmap(HybridBinarizer(src.invert()))) } catch (e: Exception) { null }
        } catch (e: Exception) { null } finally { reader.reset() }
    }

    fun decodeBitmap(bmp: android.graphics.Bitmap): Result? {
        val w = bmp.width; val h = bmp.height
        val px = IntArray(w * h); bmp.getPixels(px, 0, w, 0, 0, w, h)
        val src = RGBLuminanceSource(w, h, px)
        val reader = MultiFormatReader().apply { setHints(hints) }
        return try { reader.decodeWithState(BinaryBitmap(HybridBinarizer(src))) } catch (e: Exception) { null }
    }

    private fun rotate90(d: ByteArray, w: Int, h: Int): ByteArray {
        val out = ByteArray(d.size)
        for (y in 0 until h) for (x in 0 until w) out[x * h + (h - 1 - y)] = d[y * w + x]
        return out
    }

    fun kind(r: Result): String {
        val t = r.text
        return when {
            t.startsWith("http://", true) || t.startsWith("https://", true) -> "url"
            t.startsWith("WIFI:", true) -> "wifi"
            t.startsWith("BEGIN:VCARD", true) || t.startsWith("MECARD:", true) -> "contact"
            t.startsWith("tel:", true) -> "phone"
            t.startsWith("mailto:", true) -> "email"
            else -> "text"
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun QrCamera(nav: NavHostController, repo: Repo) {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var result by remember { mutableStateOf<Result?>(null) }
    var torch by remember { mutableStateOf(false) }
    val controller = remember {
        LifecycleCameraController(context).apply {
            setEnabledUseCases(CameraController.IMAGE_ANALYSIS)
            imageAnalysisResolutionSelector = ResolutionSelector.Builder()
                .setResolutionStrategy(ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build()
        }
    }
    DisposableEffect(owner) {
        val ex = Executors.newSingleThreadExecutor()
        var frame = 0
        controller.setImageAnalysisAnalyzer(ex) { image ->
            try {
                if (result == null) {
                    val plane = image.planes[0]; val w = image.width; val h = image.height
                    val buf = plane.buffer.duplicate().apply { rewind() }
                    val data = ByteArray(w * h)
                    if (plane.rowStride == w) buf.get(data, 0, minOf(buf.remaining(), data.size)) else for (r in 0 until h) { buf.position(r * plane.rowStride); buf.get(data, r * w, w) }
                    frame++
                    val r = Codes.decode(data, w, h, rotate = frame % 2 == 0)
                    if (r != null) ContextCompat.getMainExecutor(context).execute {
                        if (result == null) {
                            result = r
                            scope.launch { repo.dao.insertCode(CodeItem(text = r.text, format = r.barcodeFormat.name)) }
                        }
                    }
                }
            } catch (_: Throwable) {} finally { image.close() }
        }
        controller.bindToLifecycle(owner)
        onDispose { controller.clearImageAnalysisAnalyzer(); controller.unbind(); ex.shutdown() }
    }
    LaunchedEffect(torch) { runCatching { controller.enableTorch(torch) } }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        scope.launch {
            val r = withContext(Dispatchers.IO) {
                runCatching {
                    val f = Imaging.importUri(context, uri, Storage.tmpDir)!!
                    val b = Imaging.load(f, 2000)!!
                    Codes.decodeBitmap(b).also { b.recycle(); f.delete() }
                }.getOrNull()
            }
            if (r != null) { result = r; repo.dao.insertCode(CodeItem(text = r.text, format = r.barcodeFormat.name)) }
            else Snack.show(tr("لم يُعثر على رمز في الصورة", "No code found in the image"))
        }
    }

    Box(Modifier.fillMaxSize()) {
        AndroidView({ ctx -> PreviewView(ctx).apply { this.controller = controller } }, Modifier.fillMaxSize())
        Box(Modifier.align(Alignment.Center).size(250.dp)) {
            Canvas(Modifier.fillMaxSize()) {
                val l = 34.dp.toPx(); val s = Stroke(5.dp.toPx(), cap = StrokeCap.Round)
                val w = size.width; val h = size.height
                listOf(
                    listOf(Offset(0f, l), Offset(0f, 0f), Offset(l, 0f)), listOf(Offset(w - l, 0f), Offset(w, 0f), Offset(w, l)),
                    listOf(Offset(w, h - l), Offset(w, h), Offset(w - l, h)), listOf(Offset(l, h), Offset(0f, h), Offset(0f, h - l))
                ).forEach { pts -> drawPath(Path().apply { moveTo(pts[0].x, pts[0].y); lineTo(pts[1].x, pts[1].y); lineTo(pts[2].x, pts[2].y) }, Brand.Teal, style = s) }
            }
            ScanLineSweep(Modifier.fillMaxSize().padding(8.dp), durationMs = 1600)
        }
        Text(tr("ضع الرمز داخل الإطار", "Place the code inside the frame"), color = Color.White, modifier = Modifier.align(Alignment.Center).offset(y = 160.dp))
        Row(Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(24.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            FilledTonalButton({ pick.launch("image/*") }) { Icon(Icons.Outlined.Image, null); Spacer(Modifier.width(6.dp)); Text(tr("من صورة", "From image")) }
            FilledTonalButton({ nav.navigate("codes") }) { Icon(Icons.Outlined.History, null); Spacer(Modifier.width(6.dp)); Text(tr("السجل", "History")) }
            FilledTonalIconButton({ torch = !torch }) { Icon(if (torch) Icons.Filled.FlashOn else Icons.Filled.FlashOff, null) }
        }
    }

    result?.let { r ->
        ModalBottomSheet(onDismissRequest = { result = null }) {
            CodeResult(r.text, r.barcodeFormat.name, Codes.kind(r))
            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
fun CodeResult(text: String, format: String, kind: String) {
    val context = LocalContext.current
    Column(Modifier.padding(horizontal = 24.dp)) {
        Text(when (kind) { "url" -> tr("رابط", "Link"); "wifi" -> tr("شبكة Wi-Fi", "Wi-Fi network"); "contact" -> tr("جهة اتصال", "Contact"); "phone" -> tr("رقم هاتف", "Phone"); "email" -> tr("بريد", "Email"); else -> tr("نص", "Text") } + " · " + format.replace('_', ' '),
            style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.secondary)
        Spacer(Modifier.height(8.dp))
        androidx.compose.foundation.text.selection.SelectionContainer {
            Text(text, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surfaceVariant).padding(14.dp))
        }
        Spacer(Modifier.height(14.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            FilledTonalButton({
                (context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("code", text))
                Snack.show(tr("تم النسخ", "Copied"))
            }) { Icon(Icons.Outlined.ContentCopy, null); Spacer(Modifier.width(6.dp)); Text(tr("نسخ", "Copy")) }
            if (kind in setOf("url", "phone", "email")) Button({
                runCatching { context.startActivity(Intent(if (kind == "phone") Intent.ACTION_DIAL else Intent.ACTION_VIEW, Uri.parse(text)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            }) { Icon(Icons.Outlined.OpenInNew, null); Spacer(Modifier.width(6.dp)); Text(tr("فتح", "Open")) }
            OutlinedButton({ Outputs.shareText(context, text) }) { Icon(Icons.Outlined.Share, null) }
        }
    }
}

@Composable
fun CodesScreen(nav: NavHostController, repo: Repo) {
    val codes by repo.dao.codes().collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    var open by remember { mutableStateOf<CodeItem?>(null) }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        AppBar(tr("سجل الرموز", "Scanned codes"), onBack = { nav.popBackStack() }) {
            if (codes.isNotEmpty()) IconButton({ scope.launch { repo.dao.clearCodes() } }) { Icon(Icons.Outlined.DeleteSweep, tr("مسح السجل", "Clear")) }
        }
        if (codes.isEmpty()) EmptyState(Icons.Outlined.QrCode2, tr("لا رموز بعد", "No codes yet"), tr("الرموز التي تمسحها تظهر هنا.", "Codes you scan appear here."))
        androidx.compose.foundation.lazy.LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(codes.size) { i ->
                val c = codes[i]
                Card(Modifier.fillMaxWidth(), onClick = { open = c }) {
                    Column(Modifier.padding(14.dp)) {
                        Text(c.text, maxLines = 2, style = MaterialTheme.typography.bodyMedium)
                        Text(c.format.replace('_', ' ') + " · " + formatDate(c.time), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
    open?.let { c ->
        @OptIn(ExperimentalMaterial3Api::class)
        ModalBottomSheet(onDismissRequest = { open = null }) {
            val kind = when {
                c.text.startsWith("http", true) -> "url"; c.text.startsWith("tel:", true) -> "phone"; c.text.startsWith("mailto:", true) -> "email"; else -> "text"
            }
            CodeResult(c.text, c.format, kind); Spacer(Modifier.height(24.dp))
        }
    }
}
