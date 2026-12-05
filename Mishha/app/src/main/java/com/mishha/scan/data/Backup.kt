package com.mishha.scan.data

import android.content.Context
import android.net.Uri
import com.mishha.scan.core.Storage
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/**
 * Backup of everything (database, pages, signatures, settings) to a single zip the user saves anywhere:
 * the phone, a memory card, or a cloud drive (Google Drive, OneDrive...) through the system file picker.
 */
object Backup {
    fun write(context: Context, uri: Uri) {
        val db = AppDb.get(context)
        db.openHelper.writableDatabase.query("PRAGMA wal_checkpoint(FULL)").use { it.moveToFirst() }
        val dbFile = context.getDatabasePath(AppDb.NAME)
        val prefs = File(context.applicationInfo.dataDir, "shared_prefs/mishha.xml")
        context.contentResolver.openOutputStream(uri)?.use { os ->
            ZipOutputStream(os.buffered()).use { z ->
                fun add(f: File, name: String) {
                    if (!f.exists()) return
                    if (f.isDirectory) { f.listFiles()?.forEach { add(it, "$name/${it.name}") }; return }
                    z.putNextEntry(ZipEntry(name)); f.inputStream().use { it.copyTo(z) }; z.closeEntry()
                }
                add(dbFile, "db/${AppDb.NAME}")
                add(prefs, "prefs/mishha.xml")
                add(Storage.docsDir, "docs")
                add(Storage.sigDir, "signatures")
                z.putNextEntry(ZipEntry("mishha-backup.txt")); z.write("Mishha Scan backup v1\nroot=${Storage.root.absolutePath}\n".toByteArray()); z.closeEntry()
            }
        } ?: error("cannot write")
    }

    /** Restores a backup; the app must restart afterwards. Paths inside the archive are checked. */
    fun restore(context: Context, uri: Uri) {
        val stage = File(context.cacheDir, "restore").apply { deleteRecursively(); mkdirs() }
        var valid = false
        var oldRoot: String? = null
        context.contentResolver.openInputStream(uri)?.use { input ->
            ZipInputStream(input.buffered()).use { z ->
                while (true) {
                    val e = z.nextEntry ?: break
                    val out = File(stage, e.name)
                    if (!out.canonicalPath.startsWith(stage.canonicalPath + File.separator)) continue
                    if (e.name == "mishha-backup.txt") valid = true
                    if (e.isDirectory) { out.mkdirs(); continue }
                    out.parentFile?.mkdirs(); out.outputStream().use { z.copyTo(it) }
                    if (e.name == "mishha-backup.txt") oldRoot = out.readLines().firstOrNull { it.startsWith("root=") }?.removePrefix("root=")
                }
            }
        } ?: error("cannot read")
        require(valid) { "not a Mishha backup" }
        AppDb.close()
        val dbFile = context.getDatabasePath(AppDb.NAME)
        listOf(dbFile, File(dbFile.path + "-wal"), File(dbFile.path + "-shm")).forEach { it.delete() }
        File(stage, "db/${AppDb.NAME}").copyTo(dbFile, overwrite = true)
        File(stage, "prefs/mishha.xml").takeIf { it.exists() }?.copyTo(File(context.applicationInfo.dataDir, "shared_prefs/mishha.xml"), overwrite = true)
        // page paths in the database are absolute: keep them valid by restoring to the same places
        Storage.docsDir.deleteRecursively(); Storage.sigDir.deleteRecursively()
        File(stage, "docs").takeIf { it.exists() }?.copyRecursively(Storage.docsDir, overwrite = true)
        File(stage, "signatures").takeIf { it.exists() }?.copyRecursively(Storage.sigDir, overwrite = true)
        stage.deleteRecursively()
        // the backup may come from another device or user profile: point stored paths to this one
        val newRoot = Storage.root.absolutePath
        val old = oldRoot
        if (old != null && old != newRoot) {
            val db = AppDb.get(context).openHelper.writableDatabase
            for ((table, col) in listOf("docs" to "pdfPath", "docs" to "thumbPath", "pages" to "imagePath", "pages" to "originalPath")) {
                db.execSQL("UPDATE $table SET $col = REPLACE($col, ?, ?) WHERE $col IS NOT NULL", arrayOf(old, newRoot))
            }
        }
    }
}
