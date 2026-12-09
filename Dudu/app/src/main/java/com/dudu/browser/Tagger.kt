package com.dudu.browser

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer

/** Writes the title, artist and cover picture into MP3 (ID3v2.3) and M4A (iTunes tags) files. */
object Tagger {

    /** Any picture (JPEG, PNG, WebP) as a square-ish JPEG of at most [max] px. */
    fun jpeg(bytes: ByteArray, max: Int = 800): ByteArray? = try {
        val b = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        if (b == null) null else {
            val k = minOf(1f, max.toFloat() / maxOf(b.width, b.height))
            val s = if (k < 1f) Bitmap.createScaledBitmap(b, (b.width * k).toInt(), (b.height * k).toInt(), true) else b
            ByteArrayOutputStream().also { o -> s.compress(Bitmap.CompressFormat.JPEG, 90, o) }.toByteArray()
        }
    } catch (e: Throwable) { null }

    fun tag(f: File, title: String, artist: String, cover: ByteArray?): Boolean = try {
        when (f.extension.lowercase()) {
            "mp3" -> { mp3(f, title, artist, cover); true }
            "m4a", "mp4" -> m4a(f, title, artist, cover)
            else -> false
        }
    } catch (e: Exception) { false }

    // ---------------- MP3: an ID3v2.3 tag in front of the audio ----------------

    private fun mp3(f: File, title: String, artist: String, cover: ByteArray?) {
        val frames = ByteArrayOutputStream()
        fun frame(id: String, body: ByteArray) {
            frames.write(id.toByteArray(Charsets.ISO_8859_1))
            frames.write(ByteBuffer.allocate(4).putInt(body.size).array())
            frames.write(byteArrayOf(0, 0))
            frames.write(body)
        }
        // text as UTF-16 with BOM (encoding 1): Arabic titles survive in every player
        fun text(s: String) = byteArrayOf(1) + byteArrayOf(0xFF.toByte(), 0xFE.toByte()) + s.toByteArray(Charsets.UTF_16LE)
        if (title.isNotBlank()) frame("TIT2", text(title))
        if (artist.isNotBlank()) frame("TPE1", text(artist))
        if (cover != null) frame("APIC", byteArrayOf(0) + "image/jpeg".toByteArray() + byteArrayOf(0, 3, 0) + cover)
        val body = frames.toByteArray()
        val n = body.size
        val head = byteArrayOf(
            'I'.code.toByte(), 'D'.code.toByte(), '3'.code.toByte(), 3, 0, 0,
            ((n shr 21) and 0x7F).toByte(), ((n shr 14) and 0x7F).toByte(), ((n shr 7) and 0x7F).toByte(), (n and 0x7F).toByte(),
        )
        val tmp = File(f.path + ".tag")
        tmp.outputStream().use { o ->
            o.write(head); o.write(body)
            f.inputStream().buffered().use { i -> skipOldId3(i); i.copyTo(o, 256 * 1024) }
        }
        if (!tmp.renameTo(f)) { f.delete(); tmp.renameTo(f) }
    }

    private fun skipOldId3(i: java.io.InputStream) {
        i.mark(10)
        val h = ByteArray(10)
        if (i.read(h) == 10 && h[0] == 'I'.code.toByte() && h[1] == 'D'.code.toByte() && h[2] == '3'.code.toByte()) {
            val size = (h[6].toInt() and 0x7F shl 21) or (h[7].toInt() and 0x7F shl 14) or (h[8].toInt() and 0x7F shl 7) or (h[9].toInt() and 0x7F)
            var left = size.toLong()
            while (left > 0) { val k = i.skip(left); if (k <= 0) break; left -= k }
        } else i.reset()
    }

    // ---------------- M4A: moov/udta/meta/ilst ----------------

    private fun box(type: String, vararg parts: ByteArray): ByteArray {
        val n = 8 + parts.sumOf { it.size }
        val o = ByteArrayOutputStream(n)
        o.write(ByteBuffer.allocate(4).putInt(n).array())
        o.write(type.toByteArray(Charsets.ISO_8859_1))
        parts.forEach { o.write(it) }
        return o.toByteArray()
    }

    private fun int(v: Int) = ByteBuffer.allocate(4).putInt(v).array()

    private fun dataBox(kind: Int, payload: ByteArray) = box("data", int(kind), int(0), payload)

    private fun udta(title: String, artist: String, cover: ByteArray?): ByteArray {
        val items = mutableListOf<ByteArray>()
        val c = "©".toByteArray(Charsets.ISO_8859_1)
        fun key(k: String) = String(c + k.toByteArray(), Charsets.ISO_8859_1)
        if (title.isNotBlank()) items += box(key("nam"), dataBox(1, title.toByteArray(Charsets.UTF_8)))
        if (artist.isNotBlank()) items += box(key("ART"), dataBox(1, artist.toByteArray(Charsets.UTF_8)))
        if (cover != null) items += box("covr", dataBox(13, cover))
        val hdlr = box("hdlr", int(0), int(0), "mdir".toByteArray(), "appl".toByteArray(), int(0), int(0), byteArrayOf(0))
        val meta = box("meta", int(0), hdlr, box("ilst", *items.toTypedArray()))
        return box("udta", meta)
    }

    private class Top(val type: String, val start: Long, val size: Long)

    private fun m4a(f: File, title: String, artist: String, cover: ByteArray?): Boolean {
        val tops = mutableListOf<Top>()
        RandomAccessFile(f, "r").use { r ->
            var pos = 0L
            val len = r.length()
            while (pos + 8 <= len) {
                r.seek(pos)
                var size = r.readInt().toLong() and 0xFFFFFFFFL
                val t = ByteArray(4); r.readFully(t)
                if (size == 1L) size = r.readLong() else if (size == 0L) size = len - pos
                if (size < 8) return false
                tops += Top(String(t, Charsets.ISO_8859_1), pos, size)
                pos += size
            }
        }
        val moov = tops.firstOrNull { it.type == "moov" } ?: return false
        if (moov.size > 64L * 1024 * 1024) return false
        val old = ByteArray(moov.size.toInt())
        RandomAccessFile(f, "r").use { r -> r.seek(moov.start); r.readFully(old) }
        // moov children without any old udta, then ours
        val kids = ByteArrayOutputStream()
        var p = 8
        while (p + 8 <= old.size) {
            val sz = ByteBuffer.wrap(old, p, 4).int
            val ty = String(old, p + 4, 4, Charsets.ISO_8859_1)
            if (sz < 8 || p + sz > old.size) return false
            if (ty != "udta") kids.write(old, p, sz)
            p += sz
        }
        val newMoov = box("moov", kids.toByteArray(), udta(title, artist, cover))
        // the audio data comes after moov: its offsets move by the size difference
        val delta = newMoov.size - old.size
        val mdatAfter = tops.any { it.type == "mdat" && it.start > moov.start }
        if (mdatAfter && delta != 0) shiftOffsets(newMoov, 8, newMoov.size, delta.toLong())
        val tmp = File(f.path + ".tag")
        RandomAccessFile(f, "r").use { r ->
            tmp.outputStream().use { o ->
                val buf = ByteArray(256 * 1024)
                for (t in tops) {
                    if (t === moov) { o.write(newMoov); continue }
                    r.seek(t.start)
                    var left = t.size
                    while (left > 0) {
                        val k = r.read(buf, 0, minOf(buf.size.toLong(), left).toInt())
                        if (k <= 0) break
                        o.write(buf, 0, k); left -= k
                    }
                }
            }
        }
        if (!tmp.renameTo(f)) { f.delete(); tmp.renameTo(f) }
        return true
    }

    private val CONTAINERS = setOf("trak", "mdia", "minf", "stbl", "edts", "dinf")

    private fun shiftOffsets(b: ByteArray, from: Int, to: Int, delta: Long) {
        var p = from
        while (p + 8 <= to) {
            val sz = ByteBuffer.wrap(b, p, 4).int
            if (sz < 8 || p + sz > to) return
            when (String(b, p + 4, 4, Charsets.ISO_8859_1)) {
                in CONTAINERS -> shiftOffsets(b, p + 8, p + sz, delta)
                "stco" -> {
                    val n = ByteBuffer.wrap(b, p + 12, 4).int
                    for (i in 0 until n) {
                        val at = p + 16 + i * 4
                        val v = (ByteBuffer.wrap(b, at, 4).int.toLong() and 0xFFFFFFFFL) + delta
                        ByteBuffer.wrap(b, at, 4).putInt(v.toInt())
                    }
                }
                "co64" -> {
                    val n = ByteBuffer.wrap(b, p + 12, 4).int
                    for (i in 0 until n) {
                        val at = p + 16 + i * 8
                        ByteBuffer.wrap(b, at, 8).putLong(ByteBuffer.wrap(b, at, 8).long + delta)
                    }
                }
            }
            p += sz
        }
    }
}
