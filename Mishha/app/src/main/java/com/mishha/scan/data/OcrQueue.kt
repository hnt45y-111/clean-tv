package com.mishha.scan.data

import android.content.Context
import android.util.Log
import com.mishha.scan.core.*
import com.mishha.scan.image.Imaging
import com.mishha.scan.ocr.Ocr
import com.mishha.scan.pdf.PdfDocs
import com.mishha.scan.pdf.PdfRender
import com.mishha.scan.pdf.PdfText
import com.mishha.scan.pdf.Word
import com.mishha.scan.pdf.Words
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.Channel
import java.io.File

/**
 * Background text recognition: reads every new document once (OCR for scans, the text layer or OCR for PDFs),
 * fills the search index and gives the document a smart name. Runs in the app process, one document at a time.
 */
object OcrQueue {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default + CoroutineExceptionHandler { _, e -> Log.e("Mishha", "ocr", e) })
    private val trigger = Channel<Unit>(Channel.CONFLATED)
    private var started = false

    /** id of the document being read, and progress 0..1 */
    var current by mutableStateOf<Long?>(null); private set
    var progress by mutableStateOf(0f); private set

    fun kick(context: Context) {
        if (!started) {
            started = true
            val app = context.applicationContext
            scope.launch { for (t in trigger) runPending(app) }
        }
        trigger.trySend(Unit)
    }

    private suspend fun runPending(context: Context) {
        val repo = Repo(context)
        while (true) {
            val doc = repo.dao.pendingOcr().firstOrNull() ?: break
            current = doc.id; progress = 0f
            val ok = runCatching { process(context, repo, doc) }.onFailure { Log.e("Mishha", "ocr ${doc.id}", it) }.isSuccess
            repo.dao.get(doc.id)?.let { repo.dao.update(it.copy(ocrState = if (ok) 1 else 2)) }
            current = null
        }
        Ocr.release()
    }

    /** Runs OCR on one document now (also used by the "read text" button). */
    suspend fun process(context: Context, repo: Repo, doc: Doc) {
        if (doc.kind == "pdf") processPdf(context, repo, doc) else processScan(context, repo, doc)
        repo.reindex(doc.id)
        val fresh = repo.dao.get(doc.id) ?: return
        if (Prefs.smartNaming && !fresh.named) {
            val text = repo.documentText(fresh)
            if (SmartNamer.kindOf(text) != null) repo.dao.update(fresh.copy(title = SmartNamer.name(text), named = true))
            repo.reindex(doc.id)
        }
    }

    private suspend fun processScan(context: Context, repo: Repo, doc: Doc) {
        val pages = repo.dao.pages(doc.id)
        for ((i, p) in pages.withIndex()) {
            progress = i.toFloat() / pages.size
            val img = File(p.imagePath)
            if (p.text.isNotBlank() && Words.fileFor(img).exists()) continue
            val bmp = Imaging.load(img, 3400) ?: continue
            val r = try { Ocr.recognize(context, bmp) } finally { bmp.recycle() }
            Words.save(img, r.words.map { Word(it.left, it.top, it.right, it.bottom, it.line, it.text) })
            repo.dao.updatePage(p.copy(text = r.text))
        }
        progress = 1f
    }

    private suspend fun processPdf(context: Context, repo: Repo, doc: Doc) {
        var file = File(doc.pdfPath ?: return)
        val sb = StringBuilder()
        val encrypted = withContext(Dispatchers.IO) { PdfDocs.isEncrypted(file) }
        var temp: File? = null
        if (encrypted) {
            // read after the user unlocks it in the reader
            val pass = Passwords.map[doc.id] ?: throw IllegalStateException("locked")
            temp = PdfDocs.decrypted(file, pass); file = temp
        }
        try { PdfDocs.open(file).use { pd ->
            val text = PdfText(pd)
            var renderer: PdfRender? = null
            try {
                val n = pd.numberOfPages
                for (i in 0 until n) {
                    progress = i.toFloat() / n
                    var pageText = runCatching { text.plainText(i) }.getOrDefault("")
                    if (pageText.count { !it.isWhitespace() } < 20) {
                        val r = renderer ?: PdfRender(file).also { renderer = it }
                        val (pw, _) = r.size(i)
                        val bmp = r.render(i, (pw * 2.8f).toInt())
                        pageText = try { Ocr.recognize(context, bmp).text } finally { bmp.recycle() }
                    }
                    if (sb.isNotEmpty()) sb.append("\n\n")
                    sb.append(pageText)
                }
            } finally { renderer?.close() }
        } } finally { temp?.delete() }
        repo.textFile(doc.id).writeText(sb.toString())
        progress = 1f
    }
}
