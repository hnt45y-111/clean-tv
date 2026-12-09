package com.dudu.browser

import org.json.JSONArray

/**
 * The videos of the X feeds the page has loaded (sent by the extension, in the page's order).
 * The player uses them to move to the next / previous video of a feed on its own.
 */
object XFeed {
    class Vid(val mid: String, val tweet: String, val text: String, val variants: List<Pair<String, Long>>, val hls: String?)

    private val byMid = LinkedHashMap<String, Vid>()
    /** Each response of the page is one batch, in order; the feed continues in later batches. */
    private val batches = ArrayDeque<List<String>>()

    @Synchronized
    fun add(list: JSONArray) {
        val mids = mutableListOf<String>()
        for (i in 0 until list.length()) {
            val o = list.optJSONObject(i) ?: continue
            val mid = o.optString("mid").takeIf { it.isNotEmpty() } ?: continue
            val vs = o.optJSONArray("variants") ?: continue
            val files = mutableListOf<Pair<String, Long>>()
            var hls: String? = null
            for (k in 0 until vs.length()) {
                val v = vs.optJSONObject(k) ?: continue
                val u = v.optString("url")
                if (!u.startsWith("http")) continue
                if (v.optString("type") == "video/mp4") files += u to v.optLong("bitrate") else if (v.optString("type").contains("mpegurl", true) && hls == null) hls = u
            }
            if (files.isEmpty() && hls == null) continue
            byMid.remove(mid)
            byMid[mid] = Vid(mid, o.optString("tweet"), o.optString("text"), files, hls)
            mids += mid
        }
        if (mids.isEmpty()) return
        batches.addLast(mids)
        while (batches.size > 60) batches.removeFirst()
        while (byMid.size > 1500) byMid.remove(byMid.keys.first())
    }

    @Synchronized
    fun item(mid: String, page: String): MediaItem? {
        val v = byMid[mid] ?: return null
        return LinkGrab.xItem(v.files(), v.hls, page, v.text.ifBlank { "X ${v.tweet.ifBlank { mid }}" })
    }

    private fun Vid.files() = variants

    @Synchronized
    fun tweetOf(mid: String): String? = byMid[mid]?.tweet?.takeIf { it.isNotEmpty() }

    /** The video [dir] steps away from [mid] in the latest feed that holds it. */
    @Synchronized
    fun neighbour(mid: String, dir: Int): String? {
        val list = batches.toList()
        for (b in list.indices.reversed()) {
            val i = list[b].indexOf(mid)
            if (i < 0) continue
            list[b].getOrNull(i + dir)?.let { return it }
            // the feed goes on in the batch the page loaded after (or before) this one
            if (dir > 0) for (n in b + 1 until list.size) list[n].firstOrNull { it != mid }?.let { return it }
            else for (n in b - 1 downTo 0) list[n].lastOrNull { it != mid }?.let { return it }
            return null
        }
        return null
    }
}
