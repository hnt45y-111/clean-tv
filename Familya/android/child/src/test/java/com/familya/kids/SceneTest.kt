package com.familya.kids

import com.familya.core.AppLists
import com.familya.core.Mode
import com.familya.core.Stop
import com.familya.core.Verdict
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** What is covered in every situation a child can bring the phone into. */
class SceneTest {
    private val lists = AppLists(no = setOf("game"), wait = setOf("new"), always = setOf("chat"), study = setOf("school"))
    private val known = setOf("game", "new", "chat", "school", "video", "settings")
    private val life = setOf("me", "dialer", "clock")
    private fun scene(mode: Mode, vararg seen: Seen, calling: Boolean = false, guarded: Boolean = false, led: Boolean = false) = Scene(seen.toList(), Verdict(mode), lists, known, life, setOf("home"), calling, guarded, led)
    private fun app(pkg: String?, id: Int = 1) = Seen(id, pkg)
    private val rests = listOf(Mode.LOCK, Mode.SLEEP, Mode.LIMIT)

    @Test fun aFreePhoneShowsEverythingButTheClosedApps() {
        for (p in listOf("video", "chat", "school", "home", "me", "dialer", "systemui", null)) assertNull("$p", scene(Mode.FREE, app(p)).cover(null))
        assertEquals(Cover.App("game", Stop.BLOCKED), scene(Mode.FREE, app("game")).cover(null))
        assertEquals(Cover.App("new", Stop.WAITING), scene(Mode.FREE, app("new")).cover(null))
        assertTrue(scene(Mode.FREE, app("game")).away)
    }

    @Test fun aRestingPhoneIsCoveredTheHomeScreenToo() {
        for (m in rests) {
            for (p in listOf("video", "school", "home", "systemui", "game")) assertEquals("$m $p", Cover.Rest(m), scene(m, app(p)).cover(null))
            for (p in life) assertNull("$m $p", scene(m, app(p)).cover(Cover.Rest(m)))
        }
        assertNull(scene(Mode.SLEEP, app("chat")).cover(Cover.Rest(Mode.SLEEP)))
        assertEquals("a locked phone opens no app at all", Cover.Rest(Mode.LOCK), scene(Mode.LOCK, app("chat")).cover(null))
    }

    @Test fun aWindowWithoutANameWaitsUnderTheCoverButIsNotThrownOut() {
        val s = scene(Mode.LIMIT, app(null))
        assertEquals(Cover.Rest(Mode.LIMIT), s.cover(null))
        assertFalse("it may be this app itself, just opening", s.away)
        assertFalse(scene(Mode.LIMIT, app("home")).away)
        assertTrue(scene(Mode.LIMIT, app("video")).away)
    }

    @Test fun duringStudyOnlyStudyAppsWork() {
        assertNull(scene(Mode.STUDY, app("school")).cover(null))
        assertNull(scene(Mode.STUDY, app("chat")).cover(null))
        assertNull("the home screen leads to them", scene(Mode.STUDY, app("home")).cover(null))
        assertEquals(Cover.App("video", Stop.STUDY), scene(Mode.STUDY, app("video")).cover(null))
    }

    @Test fun theMessageStaysOverTheHomeScreenUntilItIsRead() {
        val c = Cover.App("game", Stop.BLOCKED)
        assertEquals(c, scene(Mode.FREE, app("home")).cover(c))
        for (p in listOf("video", "systemui", "", null)) assertEquals("the home screen under another name: $p", c, scene(Mode.FREE, app(p)).cover(c))
        for (p in life) assertNull("a call and the alarm go first: $p", scene(Mode.FREE, app(p)).cover(c))
        assertEquals("another closed app has a message of its own", Cover.App("new", Stop.WAITING), scene(Mode.FREE, app("new")).cover(c))
        assertNull("it was allowed meanwhile", Scene(listOf(app("home")), Verdict(Mode.FREE), AppLists(), known, life, setOf("home")).cover(c))
        assertNull(scene(Mode.FREE, app("home")).cover(null))
        assertEquals("the reason follows the lists", Cover.App("game", Stop.WAITING), Scene(listOf(app("home")), Verdict(Mode.FREE), AppLists(wait = setOf("game")), known, life, setOf("home")).cover(c))
    }

    @Test fun theMessageMakesRoomForWhatItsButtonsHaveOpened() {
        val c = Cover.App("video", Stop.STUDY)
        assertEquals("it is still opening", c, scene(Mode.STUDY, app("home"), led = true).cover(c))
        assertEquals(c, scene(Mode.STUDY, app(null), led = true).cover(c))
        for (p in listOf("school", "chat", "me", "dialer")) assertNull(p, scene(Mode.STUDY, app(p), led = true).cover(c))
    }

    @Test fun noCoverOutlivesItsReasonWhenThePhoneTellsNothing() {
        for (m in rests) {
            assertNull("$m", scene(Mode.FREE).cover(Cover.Rest(m)))
            assertEquals(Cover.Rest(m), scene(m).cover(Cover.Rest(Mode.LOCK)))
            assertEquals(Cover.Rest(m), scene(m).cover(Cover.App("game", Stop.BLOCKED)))
            assertNull("nothing new begins behind the notifications", scene(m).cover(null))
        }
        assertEquals(Cover.App("game", Stop.BLOCKED), scene(Mode.FREE).cover(Cover.App("game", Stop.BLOCKED)))
        assertNull("it was allowed meanwhile", scene(Mode.FREE).cover(Cover.App("video", Stop.BLOCKED)))
        assertNull(scene(Mode.FREE, guarded = true).cover(Cover.App("game", Stop.BLOCKED)))
    }

    @Test fun theAppItselfAndCallsAreFree() {
        for (p in life) assertTrue(p, scene(Mode.FREE, app(p), app("settings", 2)).free)
        for (p in listOf("home", "settings", null)) assertFalse("$p", scene(Mode.FREE, app(p), app("me", 2)).free)
        assertFalse(scene(Mode.FREE).free)
    }

    @Test fun aRestThatEndsOpensThePhone() {
        for (m in rests) assertNull(scene(Mode.FREE, app("home")).cover(Cover.Rest(m)))
        assertEquals(Cover.Rest(Mode.SLEEP), scene(Mode.SLEEP, app("home")).cover(Cover.App("game", Stop.BLOCKED)))
    }

    @Test fun aRunningCallIsReachable() {
        for (m in rests) {
            assertNull("$m", scene(m, app("home"), calling = true).cover(Cover.Rest(m)))
            assertEquals("but nothing else is", Cover.Rest(m), scene(m, app("video"), calling = true).cover(null))
        }
    }

    @Test fun theLockScreenOfThePhoneStaysFree() {
        for (m in rests) {
            assertNull(scene(m, guarded = true).cover(Cover.Rest(m)))
            assertNull(scene(m, app("clock"), guarded = true).cover(null))
            assertEquals("a camera above the lock screen", Cover.Rest(m), scene(m, app("camera"), guarded = true).cover(null))
        }
        assertEquals("only the notifications are in front", Cover.Rest(Mode.LIMIT), scene(Mode.LIMIT).cover(Cover.Rest(Mode.LIMIT)))
    }

    @Test fun halfAScreenCountsLikeAWholeOne() {
        val s = scene(Mode.FREE, app("video", 1), app("game", 2))
        assertEquals(Cover.App("game", Stop.BLOCKED), s.cover(null))
        assertEquals(listOf("video", "game"), s.open)
    }

    @Test fun smallWindowsAreHiddenOneByOne() {
        val pip = Seen(5, "video", whole = false, pip = true)
        assertEquals(emptyList<Seen>(), scene(Mode.FREE, pip, app("home")).small)
        assertEquals(listOf(pip), scene(Mode.STUDY, pip, app("school")).small)
        assertNull("the study app stays open", scene(Mode.STUDY, pip, app("school")).cover(null))
        assertEquals(listOf(Seen(6, "game", whole = false)), scene(Mode.FREE, Seen(6, "game", whole = false), app("video")).small)
        assertEquals(emptyList<Seen>(), scene(Mode.LIMIT, Seen(7, "dialer", whole = false), app("chat")).small)
    }

    @Test fun timeRunsOnlyForAppsThatUseIt() {
        assertTrue(scene(Mode.FREE, app("video")).counts)
        assertTrue(scene(Mode.FREE, app("settings")).counts)
        for (p in listOf("home", "me", "dialer", "systemui", null)) assertFalse("$p", scene(Mode.FREE, app(p)).counts)
        assertFalse("always open", scene(Mode.FREE, app("chat")).counts)
        assertEquals("but the report names it", listOf("chat"), scene(Mode.FREE, app("chat")).open)
        assertTrue(scene(Mode.FREE, app("school")).counts)
        assertFalse("learning during study time is free", scene(Mode.STUDY, app("school")).counts)
    }
}
