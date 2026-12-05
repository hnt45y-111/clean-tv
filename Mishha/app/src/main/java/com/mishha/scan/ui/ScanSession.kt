package com.mishha.scan.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.mishha.scan.core.Storage
import com.mishha.scan.data.DraftPage
import com.mishha.scan.image.Filters
import com.mishha.scan.image.Imaging
import kotlinx.coroutines.*
import java.io.File

/** Pages of the scan in progress (before they are saved as a document). */
object ScanSession {
    val pages = mutableStateListOf<DraftPage>()
    /** "doc" or "id" */
    var mode by mutableStateOf("doc")
    /** when adding pages to an existing document */
    var targetDocId: Long? = null
    val processing = mutableStateMapOf<File, Boolean>()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val jobs = HashMap<File, Job>()

    fun reset() {
        pages.clear(); mode = "doc"; targetDocId = null
    }

    fun add(p: DraftPage) { pages += p; process(pages.size - 1) }

    fun update(index: Int, p: DraftPage) {
        if (index !in pages.indices) return
        pages[index] = p.copy(processed = null); process(index)
    }

    /** Renders the cropped, filtered page in the background. */
    fun process(index: Int) {
        val p = pages.getOrNull(index) ?: return
        val key = p.original
        jobs[key]?.cancel()
        processing[key] = true
        jobs[key] = scope.launch {
            val out = Storage.newTmp("jpg")
            val ok = runCatching { Imaging.processPage(p.original, p.corners, p.rotation, p.filter, out) }.getOrDefault(false)
            withContext(Dispatchers.Main) {
                val i = pages.indexOfFirst { it.original == key }
                if (ok && i >= 0 && pages[i].filter == p.filter && pages[i].rotation == p.rotation && pages[i].corners == p.corners) pages[i] = pages[i].copy(processed = out)
                processing.remove(key)
            }
        }
    }

    fun allProcessed() = pages.all { it.processed != null }

    /** ID mode: both sides on one A4 page. */
    fun composeIdCard(): File? {
        val front = pages.getOrNull(0)?.processed ?: return null
        val back = pages.getOrNull(1)?.processed
        val fb = Imaging.load(front) ?: return null
        val fm = Imaging.toRgbMat(fb); fb.recycle()
        val bm = back?.let { Imaging.load(it) }?.let { b -> Imaging.toRgbMat(b).also { b.recycle() } }
        val page = Filters.idCardPage(fm, bm)
        fm.release(); bm?.release()
        val bmp = Imaging.toBitmap(page); page.release()
        val out = Storage.newTmp("jpg")
        Imaging.saveJpeg(bmp, out, 92); bmp.recycle()
        return out
    }
}
