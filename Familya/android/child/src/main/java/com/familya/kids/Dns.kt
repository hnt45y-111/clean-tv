package com.familya.kids

import com.familya.core.Web

/** Reads and writes the small messages with which a phone asks for the address of a site. */
object Dns {
    const val A = 1
    const val AAAA = 28
    const val HTTPS = 65

    /** [end]: where the question ends inside the message. */
    class Query(val name: String, val type: Int, val end: Int)
    class Record(val type: Int, val ttl: Int, val data: ByteArray)

    private fun u8(m: ByteArray, i: Int) = m[i].toInt() and 255
    private fun u16(m: ByteArray, i: Int) = u8(m, i) shl 8 or u8(m, i + 1)
    private fun ByteArray.put16(i: Int, v: Int) {
        this[i] = (v shr 8).toByte()
        this[i + 1] = v.toByte()
    }

    fun query(m: ByteArray): Query? {
        if (m.size < 17 || u8(m, 2) and 0xF8 != 0 || u16(m, 4) != 1) return null
        val name = StringBuilder()
        var i = 12
        while (true) {
            if (i >= m.size) return null
            val n = u8(m, i++)
            if (n == 0) break
            if (n > 63 || i + n > m.size || name.length + n > 253) return null
            if (name.isNotEmpty()) name.append('.')
            for (j in i until i + n) name.append((u8(m, j)).toChar().lowercaseChar())
            i += n
        }
        if (i + 4 > m.size) return null
        return Query(name.toString(), u16(m, i), i + 4)
    }

    /** An answer without an address. [code]: 3 = there is no such site, 2 = it could not be asked, 0 = nothing of this kind. */
    fun empty(m: ByteArray, q: Query, code: Int): ByteArray = m.copyOf(q.end).also {
        it[2] = 0x81.toByte()
        it[3] = (0x80 or code).toByte()
        it.put16(4, 1)
        for (i in 6..10 step 2) it.put16(i, 0)
    }

    /** An answer with addresses taken from another site's answer. */
    fun answer(m: ByteArray, q: Query, list: List<Record>): ByteArray {
        val head = empty(m, q, 0)
        val r = ByteArray(head.size + list.sumOf { 12 + it.data.size })
        head.copyInto(r)
        r.put16(6, list.size)
        var i = head.size
        for (a in list) {
            r.put16(i, 0xC00C) // the name of the question
            r.put16(i + 2, a.type)
            r.put16(i + 4, 1)
            r.put16(i + 6, a.ttl ushr 16)
            r.put16(i + 8, a.ttl and 0xFFFF)
            r.put16(i + 10, a.data.size)
            a.data.copyInto(r, i + 12)
            i += 12 + a.data.size
        }
        return r
    }

    fun ask(name: String, type: Int): ByteArray {
        val r = ByteArray(name.length + 18)
        r[2] = 1
        r.put16(4, 1)
        var i = 12
        for (part in name.split('.')) {
            r[i++] = part.length.toByte()
            for (ch in part) r[i++] = ch.code.toByte()
        }
        r.put16(i + 1, type)
        r.put16(i + 3, 1)
        return r
    }

    /** Every record of the answer part, or null when the message is broken. */
    fun records(m: ByteArray): List<Record>? = runCatching {
        fun skip(from: Int): Int {
            var i = from
            while (true) {
                val n = u8(m, i)
                if (n and 0xC0 == 0xC0) return i + 2
                i += n + 1
                if (n == 0) return i
            }
        }
        var i = 12
        repeat(u16(m, 4)) { i = skip(i) + 4 }
        List(u16(m, 6)) {
            i = skip(i)
            val n = u16(m, i + 8)
            Record(u16(m, i), (u16(m, i + 4) shl 16 or u16(m, i + 6)).coerceIn(0, 86_400), m.copyOfRange(i + 10, i + 10 + n)).also { i += 10 + n }
        }
    }.getOrNull()
    fun code(m: ByteArray) = u8(m, 3) and 15
    fun withId(m: ByteArray, from: ByteArray): ByteArray = m.copyOf().also {
        it[0] = from[0]
        it[1] = from[1]
    }

    // ---- the packets around them: IPv4 with UDP inside --------------------------------------------------------
    class Packet(val src: ByteArray, val dst: ByteArray, val from: Int, val to: Int, val data: ByteArray)

    fun open(b: ByteArray, n: Int): Packet? {
        if (n < 28 || u8(b, 0) shr 4 != 4 || u8(b, 9) != 17) return null
        val h = (u8(b, 0) and 15) * 4
        val len = u16(b, 2)
        if (h < 20 || len > n || len < h + 8 || u16(b, 6) and 0x3FFF != 0) return null // pieces of a packet are not questions
        val size = u16(b, h + 4)
        if (size < 8 || h + size > len) return null
        return Packet(b.copyOfRange(12, 16), b.copyOfRange(16, 20), u16(b, h), u16(b, h + 2), b.copyOfRange(h + 8, h + size))
    }

    /** The answer goes the other way: from the asked address back to the one that asked. */
    fun wrap(p: Packet, data: ByteArray): ByteArray {
        val r = header(28 + data.size, 17, p.dst, p.src)
        r.put16(20, p.to)
        r.put16(22, p.from)
        r.put16(24, 8 + data.size)
        data.copyInto(r, 28)
        r.put16(26, check(r, 17).let { if (it == 0) 0xFFFF else it })
        return r
    }
    private fun header(len: Int, protocol: Int, src: ByteArray, dst: ByteArray) = ByteArray(len).also {
        it[0] = 0x45
        it.put16(2, len)
        it[8] = 64
        it[9] = protocol.toByte()
        src.copyInto(it, 12)
        dst.copyInto(it, 16)
        it.put16(10, sum(it, 0, 20, 0).inv() and 0xFFFF)
    }
    private fun sum(b: ByteArray, from: Int, to: Int, start: Int): Int {
        var s = start
        for (i in from until to step 2) s += (u8(b, i) shl 8) + if (i + 1 < to) u8(b, i + 1) else 0
        while (s ushr 16 != 0) s = (s and 0xFFFF) + (s ushr 16)
        return s
    }
    private fun check(b: ByteArray, protocol: Int) = sum(b, 20, b.size, sum(b, 12, 20, protocol + b.size - 20)).inv() and 0xFFFF

    /** A refusal for a TCP connection to one of the addresses that only answer questions, so nobody waits for it. */
    fun refuse(b: ByteArray, n: Int): ByteArray? {
        if (n < 40 || u8(b, 0) shr 4 != 4 || u8(b, 9) != 6) return null
        val h = (u8(b, 0) and 15) * 4
        if (n < h + 20 || u8(b, h + 13) and 0x3F != 2) return null // only the very first packet of a connection
        val r = header(40, 6, b.copyOfRange(16, 20), b.copyOfRange(12, 16))
        r.put16(20, u16(b, h + 2))
        r.put16(22, u16(b, h))
        val seq = (u16(b, h + 4).toLong() shl 16 or u16(b, h + 6).toLong()) + 1
        r.put16(28, (seq ushr 16).toInt() and 0xFFFF)
        r.put16(30, seq.toInt() and 0xFFFF)
        r[32] = 0x50
        r[33] = 0x14
        r.put16(36, check(r, 6))
        return r
    }
}

/** What happens to a question for a site. */
sealed interface Fate {
    data object Block : Fate

    /** Asked at the family server, which knows the unsuitable sites. */
    data object Family : Fate

    /** Asked without a filter: a supervisor allowed this site. */
    data object Open : Fate

    /** Gets the address of another site: the safe version of a search page. */
    data class Safe(val to: String) : Fate
}

/** The website rules of a child. */
class Sites(private val w: Web) {
    private fun depth(name: String, list: Collection<String>): Int = list.filter { name == it || name.endsWith(".$it") }.maxOfOrNull { it.length } ?: 0

    fun fate(name: String): Fate {
        val no = depth(name, w.block)
        val yes = depth(name, w.allow)
        // the more exact rule wins: a site can be allowed inside a blocked one and the other way round
        if (no > 0 && no >= yes) return Fate.Block
        if (depth(name, ROUNDABOUT) > 0) return Fate.Block
        if (w.yt && name in YOUTUBE) return Fate.Safe("restrictmoderate.youtube.com")
        if (w.safe) {
            if (GOOGLE.matches(name)) return Fate.Safe("forcesafesearch.google.com")
            SEARCH[name]?.let { return Fate.Safe(it) }
        }
        return if (yes > 0) Fate.Open else Fate.Family
    }

    private companion object {
        val GOOGLE = Regex("www\\.google\\.(com|cat|[a-z]{2}|com?\\.[a-z]{2})")
        val YOUTUBE = setOf("www.youtube.com", "m.youtube.com", "youtubei.googleapis.com", "youtube.googleapis.com", "www.youtube-nocookie.com")
        val SEARCH = mapOf("www.bing.com" to "strict.bing.com", "duckduckgo.com" to "safe.duckduckgo.com", "www.duckduckgo.com" to "safe.duckduckgo.com", "start.duckduckgo.com" to "safe.duckduckgo.com")

        /** Servers with which an app could ask past this filter, and the question with which Firefox checks for one. */
        val ROUNDABOUT = setOf(
            "use-application-dns.net", "dns.google", "dns.google.com", "8888.google", "cloudflare-dns.com", "one.one.one.one", "1dot1dot1dot1.com", "quad9.net", "opendns.com", "umbrella.com", "adguard.com", "adguard-dns.com",
            "nextdns.io", "cleanbrowsing.org", "mullvad.net", "dns.sb", "dot.sb", "alidns.com", "doh.pub", "dot.pub", "controld.com", "libredns.gr", "rethinkdns.com", "dns0.eu", "ffmuc.net", "applied-privacy.net",
            "digitale-gesellschaft.ch", "ordns.he.net", "doh.li", "blahdns.com", "nixnet.services", "tiar.app", "tiarap.org", "twnic.tw", "snopyta.org", "dnsforge.de", "dnsforfamily.com", "adfilter.net", "doh.360.cn",
        )
    }
}
