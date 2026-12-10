package com.dudu.browser

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp

/**
 * "Share → dudu" from YouTube, TikTok, Instagram, X...: a small sheet over the other app to pick
 * the quality and start the download, without leaving that app. The download goes on in the background.
 */
class ShareActivity : ComponentActivity() {
    private var link by mutableStateOf("")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        read(intent)
        setContent { DuduTheme { Popup() } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        read(intent)
    }

    private fun read(i: Intent?) {
        val t = when (i?.action) {
            Intent.ACTION_SEND -> i.getStringExtra(Intent.EXTRA_TEXT) ?: i.getStringExtra(Intent.EXTRA_SUBJECT)
            Intent.ACTION_PROCESS_TEXT -> i.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()
            else -> i?.dataString
        }.orEmpty()
        link = Regex("https?://\\S+").find(t)?.value?.trimEnd('.', ',', ')', '»', '"') ?: t.trim()
        LinkGrab.prefetch(link)
    }

    private fun openInDudu() {
        startActivity(Intent(this, MainActivity::class.java).setAction(Intent.ACTION_VIEW).setData(Uri.parse(link)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }

    private fun started(msg: String) {
        Toast.makeText(this, "dudu: ${msg}", Toast.LENGTH_SHORT).show()
        finish()
    }

    @OptIn(ExperimentalMaterial3Api::class)
    @Composable
    private fun Popup() {
        var result by remember(link) { mutableStateOf<LinkGrab.Result?>(null) }
        var chosen by remember(link) { mutableStateOf<MediaItem?>(null) }
        LaunchedEffect(link) { result = if (link.isBlank()) LinkGrab.Result.Error(tr("لم يصل رابط")) else LinkGrab.resolve(link) }
        ModalBottomSheet(
            onDismissRequest = { finish() }, containerColor = d.bg,
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        ) {
            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = 18.dp)) {
                // the small dudu header: what was shared
                Row(Modifier.padding(start = 20.dp, end = 20.dp, bottom = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Logo(28.dp)
                    Spacer(Modifier.width(10.dp))
                    Text(LinkGrab.siteName(link), style = ts(13, FontWeight.SemiBold, d.mu), modifier = Modifier.weight(1f), maxLines = 1)
                    Text(tr("فتح في dudu"), style = ts(12, FontWeight.Bold, d.acc), modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable { openInDudu() }.padding(6.dp))
                }
                val pick = chosen
                when (val r = result) {
                    null -> Row(Modifier.fillMaxWidth().padding(28.dp), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(Modifier.size(22.dp), color = d.acc, strokeWidth = 2.5.dp)
                        Spacer(Modifier.width(12.dp))
                        Text(tr("جارِ التعرّف على الفيديو…"), style = ts(14, c = d.tx))
                    }
                    else -> when {
                        pick != null -> DownloadOptions(pick, { finish() }) { started(it) }
                        r is LinkGrab.Result.Found -> DownloadOptions(r.item, { finish() }) { started(it) }
                        r is LinkGrab.Result.Many -> MediaPicker(r.items, { m -> chosen = m }) { started(it) }
                        else -> Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Ico(R.drawable.ic_triangle_alert, 28.dp, d.red)
                            Text(
                                (r as? LinkGrab.Result.Error)?.msg ?: tr("لم أجد الفيديو في هذا الرابط مباشرة. افتحه في dudu وشغّله ليظهر زر التحميل"),
                                style = ts(14, FontWeight.Medium, d.tx), textAlign = TextAlign.Center, modifier = Modifier.padding(vertical = 10.dp),
                            )
                            PrimaryButton(tr("فتح في dudu"), Modifier.fillMaxWidth(), R.drawable.ic_download) { openInDudu() }
                        }
                    }
                }
            }
        }
    }
}

