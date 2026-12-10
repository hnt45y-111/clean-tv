package com.dudu.browser

import android.net.Uri
import android.util.Patterns
import java.net.URLEncoder

data class Engine(val name: String, val letter: String, val template: String, val color: Long)

val ENGINES = listOf(
    Engine("Google", "G", "https://www.google.com/search?q=%s", 0xFF4C7DFF),
    Engine("DuckDuckGo", "D", "https://duckduckgo.com/?q=%s", 0xFFFF7A3D),
    Engine("Bing", "B", "https://www.bing.com/search?q=%s", 0xFF22C7E8),
    Engine("Brave Search", "b", "https://search.brave.com/search?q=%s", 0xFFFF5C8A),
)

object Url {
    fun host(url: String?): String? = try {
        url?.let { Uri.parse(it).host?.lowercase()?.removePrefix("www.") }
    } catch (e: Exception) {
        null
    }

    /** Registrable-ish domain: last two labels (three for short second-level labels like co.uk / com.iq). */
    fun site(url: String?): String {
        val h = host(url) ?: return ""
        val p = h.split('.')
        if (p.size <= 2) return h
        val sld = p[p.size - 2]
        return if (sld.length <= 3 && p[p.size - 1].length <= 3) p.takeLast(3).joinToString(".") else p.takeLast(2).joinToString(".")
    }

    fun sameSite(a: String?, b: String?): Boolean {
        val x = site(a)
        return x.isNotEmpty() && x == site(b)
    }

    fun searchUrl(q: String): String {
        val e = ENGINES[S.engine.coerceIn(0, ENGINES.lastIndex)]
        return e.template.replace("%s", URLEncoder.encode(q, "UTF-8"))
    }

    /** Turns what the user typed into a URL to load. */
    fun fromInput(raw: String): String {
        val t = raw.trim()
        if (t.isEmpty()) return ""
        if (Regex("^[a-zA-Z][a-zA-Z0-9+.-]*://").containsMatchIn(t) || t.startsWith("about:") || t.startsWith("data:")) return t
        if (!t.contains(' ')) {
            if (t.startsWith("localhost") || Patterns.IP_ADDRESS.matcher(t.substringBefore('/').substringBefore(':')).matches()) return "http://${t}"
            if (Patterns.WEB_URL.matcher(t).matches() && t.contains('.')) return "https://${t}"
        }
        return searchUrl(t)
    }

    fun display(url: String): String {
        if (url.isEmpty()) return ""
        return try {
            val u = Uri.parse(url)
            if (u.scheme == "http" || u.scheme == "https") (u.host ?: url).removePrefix("www.") else url
        } catch (e: Exception) {
            url
        }
    }

    fun isWeb(url: String?) = url != null && (url.startsWith("http://") || url.startsWith("https://"))

    fun fileName(url: String): String {
        val last = try { Uri.parse(url).lastPathSegment } catch (e: Exception) { null }
        return last?.takeIf { it.isNotBlank() } ?: "file"
    }
}

fun formatBytes(b: Long): String {
    if (b < 0) return tr("؟")
    val units = arrayOf("B", "KB", "MB", "GB", "TB")
    var v = b.toDouble()
    var i = 0
    while (v >= 1024 && i < units.lastIndex) {
        v /= 1024
        i++
    }
    return if (i <= 1) "%.0f %s".format(java.util.Locale.US, v, units[i]) else "%.1f %s".format(java.util.Locale.US, v, units[i])
}

fun formatTime(ms: Long): String {
    if (ms < 0) return "--:--"
    val s = ms / 1000
    val h = s / 3600
    val m = (s % 3600) / 60
    val sec = s % 60
    return if (h > 0) "%d:%02d:%02d".format(java.util.Locale.US, h, m, sec) else "%02d:%02d".format(java.util.Locale.US, m, sec)
}

fun formatEta(sec: Long): String = when {
    sec < 0 -> ""
    sec < 60 -> tr("{0} ث", sec)
    sec < 3600 -> tr("{0} د {1} ث", sec / 60, sec % 60)
    else -> tr("{0} س {1} د", sec / 3600, (sec % 3600) / 60)
}
