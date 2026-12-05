package com.mishha.scan.core

import android.content.Context
import java.io.File
import java.util.UUID

/** Where the app keeps its files (all private to the app). */
object Storage {
    lateinit var root: File; private set
    lateinit var cache: File; private set

    fun init(context: Context) {
        root = context.filesDir
        cache = context.cacheDir
        listOf(docsDir, sigDir, tmpDir).forEach { it.mkdirs() }
    }

    val docsDir get() = File(root, "docs")
    val sigDir get() = File(root, "signatures")
    val tmpDir get() = File(cache, "tmp")
    val tessDir get() = File(root, "tessdata")

    fun docDir(docId: Long) = File(docsDir, docId.toString()).apply { mkdirs() }

    fun newTmp(ext: String) = File(tmpDir.apply { mkdirs() }, UUID.randomUUID().toString() + "." + ext)

    fun newIn(dir: File, ext: String) = File(dir.apply { mkdirs() }, UUID.randomUUID().toString().take(12) + "." + ext)

    fun clearTmp() { tmpDir.listFiles()?.forEach { if (System.currentTimeMillis() - it.lastModified() > 3_600_000) it.deleteRecursively() } }
}
