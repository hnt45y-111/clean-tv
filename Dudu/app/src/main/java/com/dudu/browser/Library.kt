package com.dudu.browser

import android.content.Context
import androidx.compose.runtime.mutableStateListOf
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class Entry(val url: String, val title: String, val time: Long)

/** History and bookmarks, stored as small JSON files. */
object Library {
    val history = mutableStateListOf<Entry>()
    val bookmarks = mutableStateListOf<Entry>()
    private lateinit var dir: File
    private val io = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var saveJob: Job? = null

    fun init(c: Context) {
        dir = c.filesDir
        history.addAll(load("history.json"))
        val b = load("bookmarks.json")
        if (b.isEmpty() && !File(dir, "bookmarks.json").exists()) {
            bookmarks.addAll(
                listOf(
                    Entry("https://www.google.com/", "Google", 0),
                    Entry("https://ar.wikipedia.org/", tr("ويكيبيديا"), 0),
                )
            )
        } else bookmarks.addAll(b)
    }

    private fun load(name: String): List<Entry> = try {
        val f = File(dir, name)
        if (!f.exists()) emptyList() else {
            val a = JSONArray(f.readText())
            (0 until a.length()).map {
                val o = a.getJSONObject(it)
                Entry(o.getString("u"), o.optString("t"), o.optLong("d"))
            }
        }
    } catch (e: Exception) {
        emptyList()
    }

    private fun write(name: String, list: List<Entry>) {
        val a = JSONArray()
        list.forEach { a.put(JSONObject().put("u", it.url).put("t", it.title).put("d", it.time)) }
        File(dir, "${name}.tmp").apply { writeText(a.toString()) }.renameTo(File(dir, name))
    }

    private fun save() {
        saveJob?.cancel()
        val h = history.toList()
        val b = bookmarks.toList()
        saveJob = io.launch {
            delay(800)
            write("history.json", h)
            write("bookmarks.json", b)
        }
    }

    fun visit(url: String, title: String) {
        if (!Url.isWeb(url)) return
        val i = history.indexOfFirst { it.url == url }
        if (i >= 0) history.removeAt(i)
        history.add(0, Entry(url, title.ifBlank { Url.display(url) }, System.currentTimeMillis()))
        while (history.size > 2000) history.removeAt(history.lastIndex)
        save()
    }

    fun updateTitle(url: String, title: String) {
        val i = history.indexOfFirst { it.url == url }
        if (i >= 0 && title.isNotBlank() && history[i].title != title) {
            history[i] = history[i].copy(title = title)
            save()
        }
    }

    fun isBookmarked(url: String) = bookmarks.any { it.url == url }

    fun toggleBookmark(url: String, title: String): Boolean {
        val i = bookmarks.indexOfFirst { it.url == url }
        val added = if (i >= 0) {
            bookmarks.removeAt(i); false
        } else {
            bookmarks.add(0, Entry(url, title.ifBlank { Url.display(url) }, System.currentTimeMillis())); true
        }
        save()
        return added
    }

    fun addBookmark(url: String, title: String) {
        if (isBookmarked(url)) return
        bookmarks.add(Entry(url, title.ifBlank { Url.display(url) }, System.currentTimeMillis()))
        save()
    }

    fun removeBookmark(e: Entry) {
        bookmarks.remove(e); save()
    }

    fun removeHistory(e: Entry) {
        history.remove(e); save()
    }

    fun clearHistory() {
        history.clear(); save()
    }

    fun suggestions(q: String): List<Entry> {
        if (q.isBlank()) return emptyList()
        val k = q.lowercase()
        return (bookmarks + history).asSequence()
            .filter { it.url.lowercase().contains(k) || it.title.lowercase().contains(k) }
            .distinctBy { it.url }.take(6).toList()
    }
}
