package com.familya.kids

import com.familya.core.Web
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/** The website filter: the rules, the small messages, and the packets around them. */
class DnsTest {
    private val family = Sites(Web(block = listOf("game.example"), allow = listOf("kids.game.example", "wiki.example")))
    private fun ip(s: String) = s.split('.').map { it.toInt().toByte() }.toByteArray()

    @Test fun theFamilyListsComeFirst() {
        assertEquals(Fate.Block, family.fate("game.example"))
        assertEquals(Fate.Block, family.fate("www.game.example"))
        assertEquals("the more exact rule wins", Fate.Open, family.fate("a.kids.game.example"))
        assertEquals(Fate.Open, family.fate("wiki.example"))
        assertEquals(Fate.Family, family.fate("mygame.example"))
        assertEquals(Fate.Family, family.fate("example"))
    }

    @Test fun searchAndVideosAreSafe() {
        for (n in listOf("www.google.com", "www.google.iq", "www.google.co.uk", "www.google.com.tr")) assertEquals(n, Fate.Safe("forcesafesearch.google.com"), family.fate(n))
        for (n in listOf("mail.google.com", "maps.google.com", "www.googleapis.com", "google.example.com")) assertEquals(n, Fate.Family, family.fate(n))
        assertEquals(Fate.Safe("strict.bing.com"), family.fate("www.bing.com"))
        assertEquals(Fate.Safe("restrictmoderate.youtube.com"), family.fate("youtubei.googleapis.com"))
        val off = Sites(Web(safe = false, yt = false))
        assertEquals(Fate.Family, off.fate("www.google.com"))
        assertEquals(Fate.Family, off.fate("www.youtube.com"))
        assertEquals("a blocked site stays blocked", Fate.Block, Sites(Web(block = listOf("youtube.com"))).fate("www.youtube.com"))
    }

    @Test fun nobodyAsksPastTheFilter() {
        for (n in listOf("dns.google", "mozilla.cloudflare-dns.com", "use-application-dns.net", "abc.dns.nextdns.io")) assertEquals(n, Fate.Block, family.fate(n))
    }

    @Test fun aQuestionIsReadAndAnswered() {
        val m = Dns.ask("www.example.com", Dns.A).also { it[0] = 7; it[1] = 9 }
        val q = Dns.query(m)!!
        assertEquals("www.example.com", q.name)
        assertEquals(Dns.A, q.type)
        assertEquals(m.size, q.end)
        assertEquals("letters do not matter", "www.example.com", Dns.query(Dns.ask("WWW.Example.com", 1))!!.name)
        val no = Dns.empty(m, q, 3)
        assertEquals(3, Dns.code(no))
        assertEquals(listOf(7, 9), no.take(2).map { it.toInt() })
        assertEquals(0, Dns.records(no)!!.size)
        val yes = Dns.answer(m, q, listOf(Dns.Record(1, 300, ip("1.2.3.4")), Dns.Record(1, 200_000, ip("5.6.7.8"))))
        val r = Dns.records(yes)!!
        assertArrayEquals(ip("1.2.3.4"), r[0].data)
        assertEquals("a day at the most", listOf(300, 86_400), r.map { it.ttl })
    }

    @Test fun brokenMessagesAreLeftAlone() {
        assertNull(Dns.query(ByteArray(0)))
        assertNull(Dns.query(ByteArray(40)))
        val m = Dns.ask("www.example.com", 1)
        for (n in 0 until m.size) assertNull("cut at $n", Dns.query(m.copyOf(n)))
        assertNull("an answer is no question", Dns.query(m.copyOf().also { it[2] = 0x81.toByte() }))
        assertNull(Dns.query(m.copyOf().also { it[12] = 0xC0.toByte() }))
        assertNull(Dns.records(m.copyOf().also { it[7] = 5 }))
    }

    /** One packet as a phone sends it, taken apart and answered; the sums are checked the way a receiver does. */
    @Test fun packetsFitTogether() {
        val data = Dns.ask("example.com", 1)
        val p = ByteArray(28 + data.size)
        p[0] = 0x45; p[2] = 0; p[3] = p.size.toByte(); p[8] = 64; p[9] = 17
        ip("10.93.171.1").copyInto(p, 12); ip("10.93.171.2").copyInto(p, 16)
        p[20] = 0x9C.toByte(); p[21] = 0x40; p[23] = 53; p[25] = (8 + data.size).toByte()
        data.copyInto(p, 28)
        val q = Dns.open(p, p.size)!!
        assertEquals(40_000, q.from)
        assertEquals(53, q.to)
        assertArrayEquals(data, q.data)
        val a = Dns.wrap(q, byteArrayOf(1, 2, 3))
        fun word(i: Int) = (a[i].toInt() and 255 shl 8) or (if (i + 1 < a.size) a[i + 1].toInt() and 255 else 0)
        fun fold(x: Int): Int { var s = x; while (s ushr 16 != 0) s = (s and 0xFFFF) + (s ushr 16); return s }
        assertEquals(0xFFFF, fold((0 until 20 step 2).sumOf(::word)))
        assertEquals(0xFFFF, fold((12 until a.size step 2).sumOf(::word) + 17 + a.size - 20))
        assertArrayEquals(ip("10.93.171.2"), a.copyOfRange(12, 16))
        assertArrayEquals(ip("10.93.171.1"), a.copyOfRange(16, 20))
        assertEquals(53 to 40_000, word(20) to word(22))
        assertNull("a piece of a packet", Dns.open(p.copyOf().also { it[6] = 0x20 }, p.size))
        assertNull(Dns.open(p, 27))
        assertNull(Dns.open(p.copyOf().also { it[9] = 6 }, p.size))
    }

    @Test fun aConnectionToAQuestionServerIsRefusedAtOnce() {
        val p = ByteArray(40)
        p[0] = 0x45; p[3] = 40; p[9] = 6
        ip("10.93.171.1").copyInto(p, 12); ip("8.8.8.8").copyInto(p, 16)
        p[20] = 0x11; p[21] = 0x22; p[22] = 3; p[23] = 0x55 // to 853
        p[24] = 0; p[25] = 0; p[26] = 0xFF.toByte(); p[27] = 0xFF.toByte(); p[32] = 0x50; p[33] = 2
        val r = Dns.refuse(p, 40)!!
        assertArrayEquals(ip("8.8.8.8"), r.copyOfRange(12, 16))
        assertEquals(0x14, r[33].toInt())
        assertArrayEquals("one more than the number it sent", byteArrayOf(0, 1, 0, 0), r.copyOfRange(28, 32))
        assertNull(Dns.refuse(p.copyOf().also { it[33] = 0x10 }, 40))
    }

    private var time = 1_000_000L
    private val asks = ArrayList<String>()
    private var web = true
    private fun reply(m: ByteArray, a: String) = Dns.query(m)!!.let { Dns.answer(m, it, listOf(Dns.Record(it.type, 60, if (it.type == Dns.AAAA) ByteArray(16) { i -> if (a == "0.0.0.0") 0 else i.toByte() } else ip(a)))) }
    private fun asker(answer: (String) -> String) = Asker(
        { host, m -> if (web) reply(m, answer(Dns.query(m)!!.name)).also { asks += "$host ${Dns.query(m)!!.name}" } else null },
        { s, m -> reply(m, answer(Dns.query(m)!!.name)).also { asks += "$s ${Dns.query(m)!!.name}" } }, { time },
    ).also { it.rules(family, 1) }

    @Test fun answersComeFromTheRightPlace() {
        val a = asker { if (it == "bad.example") "0.0.0.0" else "9.9.9.9" }
        fun ask(n: String, t: Int = 1) = a.answer(Dns.ask(n, t))!!
        assertEquals(3, Dns.code(ask("game.example")))
        assertEquals("a blocked site is not asked for", emptyList<String>(), asks)
        assertEquals("an unsuitable site does not exist", 3, Dns.code(ask("bad.example")))
        assertArrayEquals(ip("9.9.9.9"), Dns.records(ask("good.example"))!!.single().data)
        ask("wiki.example")
        ask("www.google.com")
        assertEquals(listOf("family.cloudflare-dns.com bad.example", "family.cloudflare-dns.com good.example", "cloudflare-dns.com wiki.example", "family.cloudflare-dns.com forcesafesearch.google.com"), asks)
        assertEquals("the name of the question stays", "www.google.com", Dns.query(ask("www.google.com").also { it[2] = 1 })!!.name)
        assertEquals("no other way to the unsafe page", 0, Dns.records(ask("www.google.com", Dns.HTTPS))!!.size)
    }

    @Test fun answersAreRemembered() {
        val a = asker { "9.9.9.9" }
        repeat(3) { a.answer(Dns.ask("good.example", 1).also { m -> m[0] = it.toByte() })!!.let { r -> assertEquals(it, r[0].toInt()) } }
        assertEquals(1, asks.size)
        time += 61_000
        a.answer(Dns.ask("good.example", 1))
        assertEquals(2, asks.size)
        a.rules(Sites(Web(block = listOf("good.example"))), 2)
        assertEquals("new rules hold at once", 3, Dns.code(a.answer(Dns.ask("good.example", 1))!!))
    }

    @Test fun whenOneWayIsClosedTheOtherIsTaken() {
        web = false
        val a = asker { "9.9.9.9" }
        assertNotNull(a.answer(Dns.ask("good.example", 1)))
        assertEquals(listOf("1.1.1.3 good.example"), asks)
        a.answer(Dns.ask("wiki.example", 1))
        assertEquals("1.1.1.1 wiki.example", asks.last())
        web = true
        a.answer(Dns.ask("b.example", 1))
        assertEquals("the plain way for a minute", "1.1.1.3 b.example", asks.last())
        time += 61_000
        a.answer(Dns.ask("c.example", 1))
        assertEquals("family.cloudflare-dns.com c.example", asks.last())
    }

    @Test fun withoutAnyConnectionThereIsStillAnAnswer() {
        val a = Asker({ _, _ -> null }, { _, _ -> null }, { time }).also { it.rules(family, 1) }
        assertEquals(2, Dns.code(a.answer(Dns.ask("good.example", 1))!!))
        assertEquals(2, Dns.code(a.answer(Dns.ask("www.google.com", 1))!!))
    }
}
