package com.mishha.scan.data

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.mishha.scan.core.*
import com.mishha.scan.image.Imaging
import com.mishha.scan.image.Quad
import com.mishha.scan.pdf.ExportOptions
import com.mishha.scan.pdf.PdfDocs
import com.mishha.scan.pdf.PdfMaker
import com.mishha.scan.pdf.PdfRender
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/** A page of a scan session before it is saved. */
data class DraftPage(
    val original: File,
    val corners: Quad?,
    val rotation: Int = 0,
    val filter: String = Prefs.defaultFilter,
    val processed: File? = null
)

const val ARCHIVE_FOLDER = "الكتب المؤرشفة"

class Repo(private val context: Context) {
    val dao = AppDb.get(context).dao()

    // ---------- create ----------

    suspend fun saveScan(pages: List<DraftPage>, title: String? = null, folderId: Long? = null): Long = withContext(Dispatchers.IO) {
        val name = title ?: SmartNamer.defaultName()
        val docId = dao.insert(Doc(title = name, folderId = folderId, ocrState = if (Prefs.ocrAuto) 0 else 3))
        val dir = Storage.docDir(docId)
        val rows = pages.mapIndexed { i, p ->
            val orig = File(dir, "orig_${i}_${System.nanoTime() % 100000}.jpg")
            p.original.copyTo(orig, overwrite = true)
            val img = File(dir, "page_${i}_${System.nanoTime() % 100000}.jpg")
            if (p.processed != null && p.processed.exists()) p.processed.copyTo(img, overwrite = true)
            else Imaging.processPage(orig, p.corners, p.rotation, p.filter, img)
            Page(docId = docId, position = i, imagePath = img.path, originalPath = orig.path, filter = p.filter, rotation = p.rotation, corners = p.corners?.toCsv())
        }
        dao.insertPages(rows)
        refreshMeta(docId)
        Quota.consume(Quota.Kind.SCAN)
        dao.insertFts(DocFts(docId, Text.searchFold(name), ""))
        OcrQueue.kick(context)
        docId
    }

    suspend fun importPdf(uri: Uri): Long = withContext(Dispatchers.IO) {
        val name = displayName(uri)?.substringBeforeLast('.') ?: tr("ملف PDF", "PDF file")
        val docId = dao.insert(Doc(title = name, kind = "pdf", ocrState = 0, named = true))
        val dir = Storage.docDir(docId)
        val f = File(dir, "document.pdf")
        context.contentResolver.openInputStream(uri)?.use { i -> f.outputStream().use { i.copyTo(it, 1 shl 16) } } ?: error("cannot read")
        dao.update(dao.get(docId)!!.copy(pdfPath = f.path))
        refreshMeta(docId)
        dao.insertFts(DocFts(docId, Text.searchFold(name), ""))
        OcrQueue.kick(context)
        docId
    }

    suspend fun addPdfFile(file: File, title: String, folderId: Long? = null): Long = withContext(Dispatchers.IO) {
        val docId = dao.insert(Doc(title = title, kind = "pdf", ocrState = 0, named = true, folderId = folderId))
        val f = File(Storage.docDir(docId), "document.pdf")
        file.copyTo(f, overwrite = true)
        dao.update(dao.get(docId)!!.copy(pdfPath = f.path))
        refreshMeta(docId)
        dao.insertFts(DocFts(docId, Text.searchFold(title), ""))
        OcrQueue.kick(context)
        docId
    }

    fun displayName(uri: Uri): String? = runCatching {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0) else null
        }
    }.getOrNull() ?: uri.lastPathSegment?.substringAfterLast('/')

    /** Updates page count, size and thumbnail. */
    suspend fun refreshMeta(docId: Long) = withContext(Dispatchers.IO) {
        val doc = dao.get(docId) ?: return@withContext
        val dir = Storage.docDir(docId)
        val thumb = File(dir, "thumb.jpg")
        if (doc.kind == "pdf" && doc.pdfPath != null) {
            val f = File(doc.pdfPath)
            val count = runCatching { PdfRender(f).use { r -> r.render(0, 360).let { b -> Imaging.saveJpeg(b, thumb, 80); b.recycle() }; r.pageCount } }
                .getOrElse { runCatching { PdfDocs.pageCount(f) }.getOrDefault(0) }
            dao.update(doc.copy(pageCount = count, thumbPath = if (thumb.exists()) thumb.path else null, sizeBytes = f.length(), updatedAt = System.currentTimeMillis()))
        } else {
            val pages = dao.pages(docId)
            pages.firstOrNull()?.let { Imaging.thumbnail(File(it.imagePath), thumb) }
            val size = pages.sumOf { File(it.imagePath).length() }
            dao.update(doc.copy(pageCount = pages.size, thumbPath = if (thumb.exists() && pages.isNotEmpty()) thumb.path else null, sizeBytes = size, updatedAt = System.currentTimeMillis()))
        }
    }

    // ---------- edit ----------

    suspend fun rename(doc: Doc, title: String) {
        dao.update(doc.copy(title = title, named = true, updatedAt = System.currentTimeMillis()))
        reindex(doc.id)
    }

    suspend fun delete(doc: Doc) = withContext(Dispatchers.IO) {
        dao.deleteFts(doc.id)
        dao.delete(doc)
        File(Storage.docsDir, doc.id.toString()).deleteRecursively()
        dao.pruneTags()
    }

    suspend fun move(doc: Doc, folderId: Long?) = dao.update(doc.copy(folderId = folderId))

    /** The «الكتب المؤرشفة» folder, made the first time it is needed. */
    suspend fun archiveFolder(): Long = withContext(Dispatchers.IO) {
        dao.folderByName(ARCHIVE_FOLDER)?.id ?: dao.insertFolder(Folder(name = ARCHIVE_FOLDER))
    }

    /**
     * A letter that was stamped or signed goes to the archive; with an incoming number it is named after it
     * («وارد ١٢٥»).
     */
    suspend fun archive(docId: Long, title: String?) = withContext(Dispatchers.IO) {
        val folder = archiveFolder()
        val d = dao.get(docId) ?: return@withContext
        dao.update(d.copy(folderId = folder, title = title ?: d.title, named = d.named || title != null, updatedAt = System.currentTimeMillis()))
        if (title != null) reindex(docId)
    }
    suspend fun toggleFavorite(doc: Doc) = dao.update(doc.copy(favorite = !doc.favorite))

    suspend fun addTag(docId: Long, name: String) {
        val n = name.trim().removePrefix("#").take(30); if (n.isEmpty()) return
        val id = dao.tagByName(n)?.id ?: dao.insertTag(Tag(name = n)).takeIf { it > 0 } ?: dao.tagByName(n)!!.id
        dao.tagDoc(DocTag(docId, id)); reindex(docId)
    }
    suspend fun removeTag(docId: Long, tag: Tag) { dao.untagDoc(docId, tag.id); dao.pruneTags(); reindex(docId) }

    suspend fun reorderPages(pages: List<Page>) = withContext(Dispatchers.IO) {
        dao.updatePages(pages.mapIndexed { i, p -> p.copy(position = i) })
        pages.firstOrNull()?.let { refreshMeta(it.docId) }
    }

    suspend fun deletePage(page: Page) = withContext(Dispatchers.IO) {
        dao.deletePage(page)
        File(page.imagePath).delete(); page.originalPath?.let { File(it).delete() }
        com.mishha.scan.pdf.Words.fileFor(File(page.imagePath)).delete()
        reorderPages(dao.pages(page.docId))
        reindex(page.docId)
    }

    suspend fun rotatePage(page: Page, delta: Int = 90) = withContext(Dispatchers.IO) {
        val rot = (page.rotation + delta) % 360
        val orig = page.originalPath?.let { File(it) }
        if (orig != null && orig.exists()) Imaging.processPage(orig, Quad.fromCsv(page.corners), rot, page.filter, File(page.imagePath))
        else Imaging.rotateFile(File(page.imagePath), delta)
        com.mishha.scan.pdf.Words.fileFor(File(page.imagePath)).delete()
        dao.updatePage(page.copy(rotation = rot))
        refreshMeta(page.docId)
    }

    suspend fun reprocessPage(page: Page, corners: Quad?, rotation: Int, filter: String) = withContext(Dispatchers.IO) {
        val orig = page.originalPath?.let { File(it) } ?: return@withContext
        Imaging.processPage(orig, corners, rotation, filter, File(page.imagePath))
        dao.updatePage(page.copy(corners = corners?.toCsv(), rotation = rotation, filter = filter))
        refreshMeta(page.docId)
    }

    suspend fun addPages(docId: Long, pages: List<DraftPage>) = withContext(Dispatchers.IO) {
        val start = dao.pages(docId).size
        val dir = Storage.docDir(docId)
        val rows = pages.mapIndexed { k, p ->
            val i = start + k
            val orig = File(dir, "orig_${i}_${System.nanoTime() % 100000}.jpg"); p.original.copyTo(orig, true)
            val img = File(dir, "page_${i}_${System.nanoTime() % 100000}.jpg")
            if (p.processed != null && p.processed.exists()) p.processed.copyTo(img, true) else Imaging.processPage(orig, p.corners, p.rotation, p.filter, img)
            Page(docId = docId, position = i, imagePath = img.path, originalPath = orig.path, filter = p.filter, rotation = p.rotation, corners = p.corners?.toCsv())
        }
        dao.insertPages(rows)
        dao.get(docId)?.let { dao.update(it.copy(ocrState = if (Prefs.ocrAuto) 0 else it.ocrState)) }
        refreshMeta(docId); OcrQueue.kick(context)
    }

    /** Rebuilds the search entry of a document (title, tags and all page text). */
    suspend fun reindex(docId: Long) = withContext(Dispatchers.IO) {
        val doc = dao.get(docId) ?: return@withContext
        val text = documentText(doc)
        dao.insertFts(DocFts(docId, Text.searchFold(doc.title), Text.searchFold(text)))
    }

    fun textFile(docId: Long) = File(Storage.docDir(docId), "text.txt")

    suspend fun documentText(doc: Doc): String = withContext(Dispatchers.IO) {
        if (doc.kind == "pdf") textFile(doc.id).takeIf { it.exists() }?.readText().orEmpty()
        else dao.pages(doc.id).joinToString("\n\n") { it.text }
    }

    // ---------- export ----------

    /** A PDF of the document in the cache (scans are assembled; imported PDFs are copied). */
    suspend fun exportPdf(doc: Doc, password: String? = null, watermark: String? = null): File = withContext(Dispatchers.IO) {
        val out = File(Storage.tmpDir.apply { mkdirs() }, Text.safeFileName(doc.title) + ".pdf")
        if (doc.kind == "pdf" && doc.pdfPath != null) {
            val src = File(doc.pdfPath)
            when {
                password != null -> PdfDocs.protect(src, out, password)
                else -> src.copyTo(out, overwrite = true)
            }
        } else {
            val pages = dao.pages(doc.id).map { File(it.imagePath) }
            PdfMaker.fromImages(context, pages, out, ExportOptions(password = password, watermarkText = watermark, brandMark = !License.isPro))
        }
        out
    }

    suspend fun search(query: String): Set<Long> = withContext(Dispatchers.IO) {
        val q = Text.ftsQuery(query) ?: return@withContext emptySet()
        runCatching { dao.search(q).toSet() }.getOrDefault(emptySet())
    }
}
