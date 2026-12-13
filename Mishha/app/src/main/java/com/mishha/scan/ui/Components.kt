package com.mishha.scan.ui

import android.graphics.Bitmap
import android.util.LruCache
import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.mishha.scan.R
import com.mishha.scan.core.License
import com.mishha.scan.core.tr
import com.mishha.scan.image.Imaging
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

// ---------------- messages ----------------

object Snack {
    val host = SnackbarHostState()
    var pending by mutableStateOf<String?>(null)
    fun show(msg: String) { pending = msg }
}

// ---------------- images ----------------

private val bitmapCache = object : LruCache<String, Bitmap>(((Runtime.getRuntime().maxMemory() / 8).toInt())) {
    override fun sizeOf(key: String, value: Bitmap) = value.byteCount
}

fun invalidateImage(file: File) { bitmapCache.snapshot().keys.filter { it.startsWith(file.path + "|") }.forEach { bitmapCache.remove(it) } }

@Composable
fun FileImage(file: File?, modifier: Modifier = Modifier, maxSide: Int = 600, contentScale: ContentScale = ContentScale.Crop, version: Any? = null,
              background: Color = MaterialTheme.colorScheme.surfaceVariant) {
    val key = file?.let { "${it.path}|${it.lastModified()}|$maxSide|$version" }
    var bmp by remember(key) { mutableStateOf(key?.let { bitmapCache.get(it) }) }
    LaunchedEffect(key) {
        if (bmp == null && file != null && file.exists()) {
            bmp = withContext(Dispatchers.IO) { runCatching { Imaging.load(file, maxSide) }.getOrNull() }?.also { bitmapCache.put(key!!, it) }
        }
    }
    Box(modifier.background(background)) {
        bmp?.let { Image(it.asImageBitmap(), null, Modifier.fillMaxSize(), contentScale = contentScale) }
    }
}

// ---------------- brand pieces ----------------

@Composable
fun LogoTile(size: Int = 44) {
    Box(Modifier.size(size.dp).clip(RoundedCornerShape((size * 0.26f).dp)).background(Brand.Navy), contentAlignment = Alignment.Center) {
        Image(painterResource(R.drawable.ic_logo_mark), null, Modifier.fillMaxSize().scale(1.45f))
    }
}


/** The turquoise scan line sweeping over an area. */
@Composable
fun ScanLineSweep(modifier: Modifier = Modifier, running: Boolean = true, durationMs: Int = 1400) {
    if (!running) return
    val t = rememberInfiniteTransition(label = "scan")
    val p by t.animateFloat(0f, 1f, infiniteRepeatable(tween(durationMs, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "p")
    Box(modifier.drawBehind {
        val y = size.height * p
        val glow = size.height * 0.12f
        drawRect(Brush.verticalGradient(listOf(Color.Transparent, Brand.ScanLine.copy(alpha = 0.35f)), startY = y - glow, endY = y), Offset(0f, y - glow), Size(size.width, glow))
        drawRect(Brand.ScanLine, Offset(0f, y - 1.5.dp.toPx()), Size(size.width, 3.dp.toPx()))
    })
}

@Composable
fun ProBadge(modifier: Modifier = Modifier) {
    Text("PRO", modifier.clip(RoundedCornerShape(6.dp)).background(Brand.Gold).padding(horizontal = 6.dp, vertical = 1.dp),
        color = Brand.Navy, fontSize = 10.sp, fontWeight = FontWeight.Bold)
}

// ---------------- structure ----------------

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppBar(title: String, onBack: (() -> Unit)? = null, subtitle: String? = null, actions: @Composable RowScope.() -> Unit = {}) {
    TopAppBar(
        title = {
            Column {
                Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleLarge)
                if (subtitle != null) Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
            }
        },
        navigationIcon = { if (onBack != null) IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, tr("رجوع", "Back")) } },
        actions = actions,
        colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.background)
    )
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier, action: (@Composable () -> Unit)? = null) {
    Row(modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
        action?.invoke()
    }
}

@Composable
fun Card(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier.clip(shape).background(MaterialTheme.colorScheme.surface)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, shape)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
        content = content
    )
}

@Composable
fun ToolTile(icon: ImageVector, label: String, modifier: Modifier = Modifier, pro: Boolean = false, tint: Color = MaterialTheme.colorScheme.secondary, onClick: () -> Unit) {
    Card(modifier, onClick = onClick) {
        Box(Modifier.fillMaxWidth()) {
            Column(Modifier.fillMaxWidth().padding(vertical = 14.dp, horizontal = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Box(Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(tint.copy(alpha = 0.13f)), contentAlignment = Alignment.Center) {
                    Icon(icon, null, tint = tint, modifier = Modifier.size(24.dp))
                }
                Spacer(Modifier.height(8.dp))
                Text(label, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center, maxLines = 2, minLines = 2)
            }
            if (pro && !License.isPro) ProBadge(Modifier.align(Alignment.TopEnd).padding(8.dp))
        }
    }
}

@Composable
fun EmptyState(icon: ImageVector, title: String, body: String, modifier: Modifier = Modifier, action: (@Composable () -> Unit)? = null) {
    Column(modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(72.dp).clip(CircleShape).background(MaterialTheme.colorScheme.secondaryContainer), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = MaterialTheme.colorScheme.secondary, modifier = Modifier.size(34.dp))
        }
        Spacer(Modifier.height(16.dp))
        Text(title, style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        Text(body, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
        if (action != null) { Spacer(Modifier.height(16.dp)); action() }
    }
}

@Composable
fun PrimaryButton(text: String, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true, onClick: () -> Unit) {
    Button(onClick, modifier.heightIn(min = 52.dp), enabled = enabled, shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)) {
        if (icon != null) { Icon(icon, null, Modifier.size(20.dp)); Spacer(Modifier.width(8.dp)) }
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun SecondaryButton(text: String, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true, onClick: () -> Unit) {
    OutlinedButton(onClick, modifier.heightIn(min = 52.dp), enabled = enabled, shape = RoundedCornerShape(16.dp)) {
        if (icon != null) { Icon(icon, null, Modifier.size(20.dp)); Spacer(Modifier.width(8.dp)) }
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

// ---------------- dialogs ----------------

@Composable
fun BusyDialog(message: String, progress: Float? = null) {
    androidx.compose.ui.window.Dialog(onDismissRequest = {}) {
        Column(Modifier.clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).padding(24.dp).widthIn(min = 260.dp),
            horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(width = 120.dp, height = 84.dp).clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    repeat(4) { k -> Box(Modifier.fillMaxWidth(if (k % 2 == 0) 0.9f else 0.6f).height(6.dp).clip(CircleShape).background(MaterialTheme.colorScheme.outline)) }
                }
                ScanLineSweep(Modifier.matchParentSize(), durationMs = 900)
            }
            Spacer(Modifier.height(18.dp))
            Text(message, style = MaterialTheme.typography.titleSmall, textAlign = TextAlign.Center)
            if (progress != null) {
                Spacer(Modifier.height(12.dp))
                LinearProgressIndicator(progress = { progress.coerceIn(0f, 1f) }, Modifier.fillMaxWidth().clip(CircleShape), color = MaterialTheme.colorScheme.secondary)
            }
        }
    }
}

@Composable
fun InputDialog(title: String, initial: String = "", label: String = "", password: Boolean = false, confirm: String = tr("حفظ", "Save"),
                keyboard: KeyboardType = KeyboardType.Text, singleLine: Boolean = true, onDismiss: () -> Unit, onDone: (String) -> Unit) {
    var v by remember { mutableStateOf(initial) }
    var show by remember { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            OutlinedTextField(v, { v = it }, label = if (label.isNotEmpty()) ({ Text(label) }) else null, singleLine = singleLine,
                minLines = if (singleLine) 1 else 4,
                visualTransformation = if (password && !show) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
                keyboardOptions = KeyboardOptions(keyboardType = if (password) KeyboardType.Password else keyboard),
                trailingIcon = if (password) ({ IconButton({ show = !show }) { Icon(if (show) Icons.Default.VisibilityOff else Icons.Default.Visibility, null) } }) else null,
                shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth())
        },
        confirmButton = { TextButton({ onDone(v.trim()) }, enabled = v.isNotBlank()) { Text(confirm) } },
        dismissButton = { TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) } }
    )
}

@Composable
fun ConfirmDialog(title: String, body: String, confirm: String, danger: Boolean = false, onDismiss: () -> Unit, onConfirm: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss, title = { Text(title) }, text = { Text(body) },
        confirmButton = { TextButton(onConfirm) { Text(confirm, color = if (danger) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary) } },
        dismissButton = { TextButton(onDismiss) { Text(tr("إلغاء", "Cancel")) } }
    )
}

/** Shown when a free allowance is used up. */
@Composable
fun UpgradeDialog(message: String, onDismiss: () -> Unit, onUpgrade: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Default.WorkspacePremium, null, tint = Brand.Gold) },
        title = { Text(tr("انتهى رصيد اليوم", "Today's allowance is used")) },
        text = { Text(message) },
        confirmButton = { Button(onUpgrade, colors = ButtonDefaults.buttonColors(containerColor = Brand.Gold, contentColor = Brand.Navy)) { Text(tr("ترقية إلى Pro", "Upgrade to Pro")) } },
        dismissButton = { TextButton(onDismiss) { Text(tr("لاحقاً", "Later")) } }
    )
}
