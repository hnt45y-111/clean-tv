package com.familya.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

class JudgeTest {
    private val baghdad = ZoneId.of("Asia/Baghdad")

    // 2026-12-20 is a Sunday
    private fun t(s: String, zone: ZoneId = baghdad) = LocalDateTime.parse(s).atZone(zone).toInstant().toEpochMilli()
    private fun judge(r: Rules, locked: Boolean = false, vararg g: Grant, zone: ZoneId = baghdad) = Judge(r, zone, locked, g.toList())
    private val calm = Rules(limit = Limit(true, listOf(60, 60, 60, 60, 60, 120, NO_LIMIT)), sleep = Sleep(true, listOf(listOf(1290, 420), listOf(1290, 420), listOf(1290, 420), listOf(1290, 420), listOf(30, 540), null, listOf(1290, 420))))

    @Test fun `time runs out and returns the next day`() {
        val j = judge(calm)
        assertEquals(Verdict(Mode.FREE, null, 3600, 3600), j.at(t("2026-12-20T12:00"), 0))
        assertEquals(900, j.at(t("2026-12-20T12:00"), 2700).left)
        assertEquals(.25f, j.at(t("2026-12-20T12:00"), 2700).level)
        val end = j.at(t("2026-12-20T18:00"), 3600)
        assertEquals(Mode.LIMIT, end.mode)
        assertEquals(t("2026-12-21T00:00"), end.until)
        assertEquals(0f, end.level)
    }

    @Test fun `no limit on one day or at all`() {
        val v = judge(calm).at(t("2026-12-26T12:00"), 50_000)
        assertEquals(Mode.FREE, v.mode)
        assertNull(v.left)
        assertEquals(1f, v.level)
        assertEquals(Mode.FREE, judge(calm.copy(limit = Limit(false, List(7) { 0 }))).at(t("2026-12-20T12:00"), 99).mode)
        assertEquals("zero minutes blocks the day", Mode.LIMIT, judge(calm.copy(limit = Limit(true, List(7) { 0 }))).at(t("2026-12-20T12:00"), 0).mode)
    }

    @Test fun `a night crosses midnight and belongs to its evening`() {
        val j = judge(calm)
        assertEquals(Mode.FREE, j.at(t("2026-12-20T21:29:59"), 0).mode)
        val v = j.at(t("2026-12-20T21:30"), 0)
        assertEquals(Mode.SLEEP, v.mode)
        assertEquals(t("2026-12-21T07:00"), v.until)
        assertEquals(Mode.SLEEP, j.at(t("2026-12-21T06:59:59"), 0).mode)
        assertEquals(Mode.FREE, j.at(t("2026-12-21T07:00"), 0).mode)
    }

    @Test fun `a bedtime after midnight and an evening without one`() {
        val j = judge(calm)
        // Thursday evening starts at 00:30, which is already Friday
        assertEquals(Mode.FREE, j.at(t("2026-12-24T23:59"), 0).mode)
        assertEquals(Mode.FREE, j.at(t("2026-12-25T00:29"), 0).mode)
        assertEquals(Mode.SLEEP, j.at(t("2026-12-25T00:30"), 0).mode)
        assertEquals(t("2026-12-25T09:00"), j.at(t("2026-12-25T08:00"), 0).until)
        // Friday evening has none
        assertEquals(Mode.FREE, j.at(t("2026-12-25T23:00"), 0).mode)
        assertEquals(Mode.FREE, j.at(t("2026-12-26T03:00"), 0).mode)
        assertEquals(t("2026-12-26T21:30"), j.nextSleep(t("2026-12-25T10:00")))
    }

    @Test fun `an afternoon rest stays on its day`() {
        val j = judge(calm.copy(sleep = Sleep(true, List(7) { listOf(780, 900) })))
        assertEquals(Mode.SLEEP, j.at(t("2026-12-20T13:00"), 0).mode)
        assertEquals(t("2026-12-20T15:00"), j.at(t("2026-12-20T14:00"), 0).until)
        assertEquals(Mode.FREE, j.at(t("2026-12-20T15:00"), 0).mode)
    }

    @Test fun `study on its days only`() {
        val j = judge(calm.copy(study = Study(true, 960, 1080, listOf(0, 1))))
        assertEquals(Mode.STUDY, j.at(t("2026-12-20T16:00"), 0).mode)
        assertEquals(t("2026-12-20T18:00"), j.at(t("2026-12-20T17:59"), 0).until)
        assertEquals(Mode.FREE, j.at(t("2026-12-22T16:30"), 0).mode)
        assertEquals("study says more than an empty clock", Mode.STUDY, j.at(t("2026-12-20T16:30"), 9999).mode)
        assertEquals(t("2026-12-27T16:00"), j.nextStudy(t("2026-12-22T10:00")))
    }

    @Test fun `lock comes before everything`() {
        val g = Grant("a", 30, t("2026-12-20T12:00"))
        val v = judge(calm, true, g).at(t("2026-12-20T12:05"), 0)
        assertEquals(Mode.LOCK, v.mode)
        assertNull(v.until)
    }

    @Test fun `extra minutes add to the day and are gone the next day`() {
        val g = Grant("a", 15, t("2026-12-20T18:00"))
        val j = judge(calm, false, g)
        assertEquals(Mode.FREE, j.at(t("2026-12-20T18:00"), 3600).mode)
        assertEquals(900, j.at(t("2026-12-20T18:00"), 3600).left)
        assertEquals("unused minutes stay for the day", 600, j.at(t("2026-12-20T20:00"), 3900).left)
        assertEquals(Mode.LIMIT, j.at(t("2026-12-20T20:00"), 4500).mode)
        assertEquals(3600, j.at(t("2026-12-21T12:00"), 0).total)
    }

    @Test fun `extra minutes open the phone at night and in a lesson`() {
        val j = judge(calm.copy(study = Study(true, 960, 1080, listOf(0))), false, Grant("a", 15, t("2026-12-20T22:00")), Grant("b", 10, t("2026-12-20T16:30")))
        val v = j.at(t("2026-12-20T22:05"), 3600)
        assertEquals(Mode.FREE, v.mode)
        assertEquals(t("2026-12-20T22:15"), v.pass)
        assertEquals(Mode.SLEEP, j.at(t("2026-12-20T22:15"), 3600).mode)
        assertEquals(Mode.FREE, j.at(t("2026-12-20T16:35"), 0).mode)
        assertEquals(Mode.STUDY, j.at(t("2026-12-20T16:40"), 0).mode)
    }

    @Test fun `extra minutes work even when more was used than allowed`() {
        // the supervisor made the day shorter after 150 minutes were used, then gave 15
        val j = judge(calm, false, Grant("a", 15, t("2026-12-20T18:00")))
        val v = j.at(t("2026-12-20T18:05"), 150 * 60)
        assertEquals(Mode.FREE, v.mode)
        assertEquals(600, v.left)
        assertEquals(Mode.LIMIT, j.at(t("2026-12-20T18:15"), 160 * 60).mode)
    }

    @Test fun `a grant a little in the future still counts, clocks are never equal`() {
        val j = judge(calm, false, Grant("a", 15, t("2026-12-20T22:00:20")))
        assertEquals(Mode.FREE, j.at(t("2026-12-20T22:00"), 0).mode)
    }

    @Test fun `the next stop is the nearest one`() {
        val r = calm.copy(study = Study(true, 960, 1080, listOf(0)))
        assertEquals(t("2026-12-20T16:00") to Mode.STUDY, judge(r).nextStop(t("2026-12-20T15:30"), 0))
        assertEquals(t("2026-12-20T15:40") to Mode.LIMIT, judge(r).nextStop(t("2026-12-20T15:30"), 3000))
        assertEquals(t("2026-12-20T21:30") to Mode.SLEEP, judge(r).nextStop(t("2026-12-20T21:00"), 0))
        assertEquals(t("2026-12-20T22:15") to Mode.SLEEP, judge(r, false, Grant("a", 15, t("2026-12-20T22:00"))).nextStop(t("2026-12-20T22:01"), 3600))
        assertNull(judge(r).nextStop(t("2026-12-20T22:00"), 0))
        assertNull(judge(Rules(limit = Limit(false), sleep = Sleep(false))).nextStop(t("2026-12-20T22:00"), 0))
    }

    @Test fun `the clock change of summer time`() {
        // London: 2027-03-28 01:00 becomes 02:00
        val london = ZoneId.of("Europe/London")
        val j = judge(calm.copy(sleep = Sleep(true, List(7) { listOf(1290, 420) })), zone = london)
        val v = j.at(t("2027-03-27T22:00", london), 0)
        assertEquals(t("2027-03-28T07:00", london), v.until)
        assertEquals(Mode.FREE, j.at(t("2027-03-28T07:00", london), 0).mode)
    }

    @Test fun `apps`() {
        val lists = AppLists(no = setOf("no"), wait = setOf("wait"), always = setOf("read"), study = setOf("math"))
        val stops = listOf("no", "wait", "read", "math", "game")
        fun all(m: Mode) = stops.map { stopFor(it, Verdict(m), lists) }
        assertEquals(listOf(Stop.BLOCKED, Stop.WAITING, null, null, null), all(Mode.FREE))
        assertEquals(listOf(Stop.BLOCKED, Stop.WAITING, null, null, Stop.STUDY), all(Mode.STUDY))
        assertEquals(listOf(Stop.BLOCKED, Stop.WAITING, null, Stop.LIMIT, Stop.LIMIT), all(Mode.LIMIT))
        assertEquals(listOf(Stop.BLOCKED, Stop.WAITING, null, Stop.SLEEP, Stop.SLEEP), all(Mode.SLEEP))
        assertEquals(List(5) { Stop.LOCK }, all(Mode.LOCK))
    }

    @Test fun `supervisor code`() {
        // the first two values of RFC 4226 with its secret
        val rfc = java.util.Base64.getUrlEncoder().encodeToString("12345678901234567890".toByteArray())
        assertEquals(listOf("755224", "287082"), listOf(Code.of(rfc, 0), Code.of(rfc, 1)))
        val now = t("2026-12-20T12:00")
        val code = Code.now(rfc, now)
        val slot = Code.check(rfc, code, now + 100_000, 0)!!
        assertNull("good once", Code.check(rfc, code, now, slot))
        assertNull(Code.check(rfc, code, now + 10 * Code.STEP, 0))
        assertEquals("0123456789", digits("٠١٢٣٤۵۶۷۸۹"))
    }
}
