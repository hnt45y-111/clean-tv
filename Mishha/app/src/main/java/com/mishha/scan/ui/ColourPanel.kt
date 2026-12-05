package com.mishha.scan.ui

import android.graphics.Bitmap
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import com.mishha.scan.core.num
import com.mishha.scan.core.tr
import com.mishha.scan.image.Filters
import com.mishha.scan.image.Imaging
import com.mishha.scan.image.Quad
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.opencv.core.Mat
import java.io.File
import kotlin.math.roundToInt

/**
 * Filter chips plus the colour controls (brightness, contrast, saturation, sharpness).
 * [onPreview] is called while a slider moves, [onCommit] when a filter is chosen or a slider is released.
 */
@Composable
fun ColourPanel(filter: String, onPreview: (String) -> Unit, onDark: Boolean = false, onCommit: (String) -> Unit) {
    val base = Filters.base(filter)
    var adj by remember(filter) { mutableStateOf(Filters.adjustOf(filter)) }
    var open by remember { mutableStateOf(!Filters.adjustOf(filter).isNeutral) }
    val text = if (onDark) Color.White else MaterialTheme.colorScheme.onSurface
    val chipColors = FilterChipDefaults.filterChipColors(
        selectedContainerColor = Brand.Teal, selectedLabelColor = Brand.Navy, selectedLeadingIconColor = Brand.Navy,
        labelColor = text, iconColor = text)

    Column {
        LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                FilterChip(open, { open = !open }, { Text(tr("الألوان", "Colours")) },
                    leadingIcon = { Icon(Icons.Outlined.Tune, null, Modifier.size(18.dp)) }, colors = chipColors)
            }
            items(Filters.ALL) { f ->
                FilterChip(base == f, { onCommit(Filters.encode(f, adj)) }, { Text(filterName(f)) }, colors = chipColors)
            }
        }
        AnimatedVisibility(open) {
            Column(Modifier.padding(start = 16.dp, end = 16.dp, top = 4.dp)) {
                val binary = base == "bw"
                fun set(a: Filters.Adjust) { adj = a; onPreview(Filters.encode(base, a)) }
                val done = { onCommit(Filters.encode(base, adj)) }
                AdjustRow(Icons.Outlined.LightMode, tr("السطوع", "Brightness"), adj.brightness, -60, 60, text, { set(adj.copy(brightness = it)) }, done)
                AdjustRow(Icons.Outlined.Contrast, tr("التباين", "Contrast"), adj.contrast, -60, 60, text, { set(adj.copy(contrast = it)) }, done)
                if (!binary) {
                    AdjustRow(Icons.Outlined.Palette, tr("تشبّع الألوان", "Saturation"), adj.saturation, -100, 100, text, { set(adj.copy(saturation = it)) }, done)
                    AdjustRow(Icons.Outlined.Deblur, tr("الحدّة", "Sharpness"), adj.sharpness, 0, 100, text, { set(adj.copy(sharpness = it)) }, done)
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                    TextButton({ adj = Filters.Adjust(); onCommit(base) }, enabled = !adj.isNeutral) {
                        Icon(Icons.Outlined.RestartAlt, null, Modifier.size(18.dp)); Spacer(Modifier.width(6.dp))
                        Text(tr("إعادة الضبط", "Reset"))
                    }
                }
            }
        }
    }
}

@Composable
private fun AdjustRow(icon: ImageVector, label: String, value: Int, min: Int, max: Int, color: Color, onChange: (Int) -> Unit, onDone: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.height(40.dp)) {
        Icon(icon, null, Modifier.size(20.dp), tint = color)
        Text(label, Modifier.width(92.dp).padding(start = 8.dp), color = color, style = MaterialTheme.typography.bodySmall)
        Slider(value.toFloat(), { onChange(it.roundToInt()) }, Modifier.weight(1f), valueRange = min.toFloat()..max.toFloat(),
            onValueChangeFinished = onDone,
            colors = SliderDefaults.colors(thumbColor = Brand.Teal, activeTrackColor = Brand.Teal))
        Text((if (value > 0) "+" else "") + num(value), Modifier.width(40.dp), color = color,
            style = MaterialTheme.typography.labelMedium, textAlign = androidx.compose.ui.text.style.TextAlign.End)
    }
}

/**
 * Live preview of a page with [filter] (null = none). The base filter is rendered once on a small copy;
 * colour adjustments are then applied to that copy, so slider moves show at once.
 */
@Composable
fun rememberLivePreview(original: File?, quad: Quad?, rotation: Int, filter: String?): Bitmap? {
    var baseKey by remember { mutableStateOf<String?>(null) }
    var baseMat by remember { mutableStateOf<Mat?>(null) }
    var out by remember { mutableStateOf<Bitmap?>(null) }
    LaunchedEffect(original, quad, rotation, filter) {
        if (filter == null || original == null) { out = null; return@LaunchedEffect }
        val b = Filters.base(filter)
        val key = "${original.path}|$quad|$rotation|$b"
        val m = if (baseKey == key) baseMat else withContext(Dispatchers.Default) {
            runCatching { Imaging.previewBase(original, quad, rotation, b) }.getOrNull()
        }?.also { if (baseKey != key) { baseMat = it; baseKey = key } }   // old copies are freed by the GC: a job may still read them
        if (m == null) return@LaunchedEffect
        out = withContext(Dispatchers.Default) { runCatching { Imaging.previewAdjusted(m, Filters.adjustOf(filter), b == "bw") }.getOrNull() }
    }
    return if (filter == null) null else out
}
