package com.familya.kids

import androidx.test.core.app.ApplicationProvider
import com.familya.core.AppLists
import com.familya.core.Code
import com.familya.core.Limit
import com.familya.core.LockInfo
import com.familya.core.Mode
import com.familya.core.Order
import com.familya.core.PlaceRule
import com.familya.core.Rules
import com.familya.core.Seal
import com.familya.core.json
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The part that must hold when the phone is offline, restarted, or when somebody turns its clock. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], application = TestKids::class)
class BrainTest {
    private val app = ApplicationProvider.getApplicationContext<TestKids>()
    private val fake = Fake()
    private var up = 5_000_000L
    private var wall = fake.now
    private var boot = 3
    private var released = 0
    private var list = mapOf("com.example.video" to "Video", "com.example.chat" to "Chat")
    private val phone = object : Phone {
        override val model = "Test"
        override val android = "15"
        override val app = "1.0"
        override fun apps() = list
        override fun icon(pkg: String): String? = null
        override fun status() = buildJsonObject {}
        override fun release() { released++ }
    }
    private var brain = make()
    private fun make() = Brain(app, phone, fake, boot, { up }, { wall })
    private fun pass(ms: Long) { up += ms; wall += ms; fake.now += ms }
    private fun idle() = shadowOf(android.os.Looper.getMainLooper()).idle()
    private fun pair(ready: Boolean = true) {
        runBlocking { brain.pair("48205713") }
        if (ready) brain.ready()
        idle()
        settle()
    }
    /** The rounds with the server run on other threads; this waits for them. */
    private fun settle() { for (i in 0 until 40) { idle(); Thread.sleep(5) } }
    private fun order(on: Boolean, at: Long, secret: String = fake.secret) = json.encodeToJsonElement(Order(on, at, "سارة").sealed("k1", secret)).jsonObject
    private fun said() = fake.sent("sync").last().getValue("status").jsonObject.getValue("lock").jsonPrimitive.content.toLong()
    private fun JsonObject.list(k: String): List<JsonObject> = (this[k] as? JsonArray)?.map { it.jsonObject }.orEmpty()

    @Test fun pairingTellsTheServerEverythingOnce() {
        pair()
        assertEquals("Test", fake.sent("pair").single().getValue("phone").jsonObject.getValue("model").jsonPrimitive.content)
        val first = fake.sent("sync").first()
        assertEquals("true", first["base"]!!.jsonPrimitive.content)
        assertEquals(setOf("com.example.video", "com.example.chat"), first.list("apps").map { it["pkg"]!!.jsonPrimitive.content }.toSet())
        assertTrue(brain.keep.based)
        fake.calls.clear()
        runBlocking { brain.sync() }
        assertNull("nothing is said twice", fake.sent("sync").single()["apps"])
        assertNull(fake.sent("sync").single()["base"])
        assertNull(fake.sent("sync").single()["phone"])
    }

    @Test fun anOrderFromTheSupervisorsPhoneHoldsAtOnce() {
        pair()
        val words = ArrayList<Pair<String, String>>()
        brain.shout = { e, b -> words += e to b.getValue("lock").jsonPrimitive.content }
        val at = fake.now - 700
        fake.calls.clear()
        brain.word("lock", order(true, at))
        assertEquals("before the server was asked", Mode.LOCK to 0, brain.verdict().mode to fake.calls.count { it.first == "sync" && it.second["status"] == null })
        assertEquals(listOf("done" to "$at"), words)
        settle()
        assertEquals("the supervisors hear that the phone follows", listOf("true", "$at"), fake.sent("sync").first().let { listOf(it["tell"]!!.jsonPrimitive.content, said().toString()) })
        assertEquals("the server does not know it yet, and the phone stays locked", Mode.LOCK, brain.verdict().mode)
        fake.lock = LockInfo(at, "سارة")
        fake.ordered = at
        runBlocking { brain.sync() }
        assertEquals(Mode.LOCK, brain.verdict().mode)
        brain.word("lock", order(false, at + 400))
        assertEquals(Mode.FREE, brain.verdict().mode)
        brain.word("lock", order(true, at + 200))
        assertEquals("an order that was overtaken on its way", Mode.FREE, brain.verdict().mode)
        assertEquals(listOf("$at", "${at + 400}"), words.map { it.second })
    }

    @Test fun ordersOfStrangersAndOldOnesChangeNothing() {
        pair()
        brain.word("lock", order(true, fake.now, "c3RyYW5nZXI"))
        brain.word("lock", JsonObject(order(true, fake.now) + ("by" to JsonPrimitive("x"))))
        brain.word("lock", order(true, fake.now - 11 * 60_000))
        brain.word("lock", order(true, fake.now + 11 * 60_000))
        brain.word("lock", buildJsonObject { put("on", true) })
        assertEquals(Mode.FREE, brain.verdict().mode)
    }

    @Test fun anOrderTheServerNeverHearsOfFallsAway() {
        pair()
        brain.word("lock", order(true, fake.now))
        settle()
        pass(14_000)
        runBlocking { brain.sync() }
        assertEquals(Mode.LOCK, brain.verdict().mode)
        pass(2_000)
        brain.hurry()
        settle()
        assertEquals(Mode.FREE, brain.verdict().mode)
        assertEquals("and the supervisor sees which order holds", 0L, said())
    }

    @Test fun theCodeOnThePhoneOpensAnOrderToo() {
        pair()
        brain.word("lock", order(true, fake.now))
        pass(1_000)
        brain.unlock()
        assertEquals(Mode.FREE, brain.verdict().mode)
        settle()
        assertEquals(Mode.FREE, brain.verdict().mode)
    }

    @Test fun theNewStateComesWithTheMessage() {
        pair()
        fake.calls.clear()
        fun push(secret: String = fake.secret): JsonObject {
            val text = JsonObject(fake.state() - "secret").toString()
            return buildJsonObject { put("state", text); put("sig", Seal.of(secret, "state", text)) }
        }
        val before = push()
        pass(1_000)
        fake.used = 100
        fake.lock = LockInfo(fake.now, "سارة")
        fake.ordered = fake.now
        val now = push()
        brain.word("wake", now)
        assertEquals("nobody had to be asked", listOf(Mode.LOCK, 100 * 60, 0), listOf(brain.verdict().mode, brain.used(), fake.sent("ask").size))
        assertEquals("the secret stays", fake.secret, brain.kid!!.secret)
        settle()
        assertEquals("only the lock is confirmed", listOf(fake.ordered), fake.sent("sync").map { it.getValue("status").jsonObject.getValue("lock").jsonPrimitive.content.toLong() })
        brain.word("wake", before)
        assertEquals("an old message sent once more", Mode.LOCK, brain.verdict().mode)
        fake.calls.clear()
        fake.lock = null
        pass(1_000)
        fake.trouble = "net" // the server's own answer can come at once, so for now there is none
        brain.word("wake", push("c3RyYW5nZXI"))
        settle()
        assertEquals("a stranger's message only makes the phone ask", listOf(Mode.LOCK, 1), listOf(brain.verdict().mode, fake.sent("sync").size))
        fake.trouble = null
        brain.hurry()
        settle()
        assertEquals(Mode.FREE, brain.verdict().mode)
    }

    @Test fun aWrongCodeStaysOutside() {
        assertEquals("code", runCatching { runBlocking { brain.pair("11111111") } }.exceptionOrNull()?.message)
        assertFalse(brain.paired)
        assertEquals(Mode.FREE, brain.verdict().mode)
    }

    @Test fun theUsedTimeEndsTheDay() {
        fake.used = 0
        pair()
        assertEquals(120 * 60, brain.verdict().left)
        repeat(119) { brain.count(listOf("com.example.video"), 60_000, true); pass(60_000) }
        assertEquals(60, brain.verdict().left)
        assertEquals(Mode.LIMIT, brain.nextStop()!!.second)
        brain.count(listOf("com.example.chat"), 600_000, false)
        assertEquals("an always open app takes no time", 60, brain.verdict().left)
        brain.count(listOf("com.example.video"), 61_000, true)
        assertEquals(Mode.LIMIT, brain.verdict().mode)
        runBlocking { brain.sync() }
        val rows = fake.sent("sync").last().list("usage").associate { it["pkg"]!!.jsonPrimitive.content to it["sec"]!!.jsonPrimitive.content.toInt() }
        assertEquals(mapOf("com.example.video" to 7201, "" to 7201, "com.example.chat" to 600), rows)
        runBlocking { brain.sync() }
        assertNull("the same seconds are not sent again", fake.sent("sync").last()["usage"])
    }

    @Test fun everythingHoldsAfterARestartWithoutConnection() {
        fake.used = 110
        pair()
        brain.count(listOf("com.example.video"), 5 * 60_000, true)
        brain.save()
        fake.trouble = "net"
        up = 20_000
        boot = 4
        wall += 60_000
        brain = make()
        assertTrue(brain.paired)
        assertEquals("the used minutes are not forgotten", 5 * 60, brain.verdict().left)
        assertEquals("يوسف", brain.kid!!.name)
    }

    @Test fun turningTheClockChangesNothing() {
        fake.used = 120
        pair()
        assertEquals(Mode.LIMIT, brain.verdict().mode)
        wall += 86_400_000 // tomorrow, says the phone
        brain.clockMoved(true)
        assertEquals(Mode.LIMIT, brain.verdict().mode)
        settle()
        assertTrue("and the supervisor hears of it", fake.sent("sync").flatMap { it.list("events") }.any { it["kind"]!!.jsonPrimitive.content == "clock" })
        boot = 4
        up = 9_000
        brain = make()
        assertEquals("also not with a restart", Mode.LIMIT, brain.verdict().mode)
    }

    @Test fun aClockSetBackAndARestartGiveNoSecondDay() {
        fake.used = 120
        pair()
        brain.save()
        wall -= 5 * 3_600_000
        boot = 4
        up = 9_000
        brain = make()
        assertTrue("time never runs backwards", brain.now() >= fake.now)
        assertEquals(Mode.LIMIT, brain.verdict().mode)
    }

    @Test fun theCodeOpensTheSectionOnce() {
        pair()
        val code = Code.now(fake.secret, brain.now())
        assertEquals(Brain.Try.WRONG, brain.enter("000000".let { if (it == code) "000001" else it }))
        assertFalse(brain.inside)
        assertEquals(Brain.Try.OK, brain.enter(code))
        assertTrue(brain.inside)
        brain.close()
        assertFalse(brain.inside)
        assertEquals("a child that saw it cannot use it again", Brain.Try.WRONG, brain.enter(code))
        pass(Code.STEP)
        assertEquals(Brain.Try.OK, brain.enter(Code.now(fake.secret, brain.now())))
        pass(Brain.SECTION + 1)
        assertFalse("it closes by itself", brain.inside)
    }

    @Test fun guessingTakesLongerAndLonger() {
        pair()
        val wrong = (0..9).map { "$it$it$it$it$it$it" }.first { it != Code.now(fake.secret, brain.now()) }
        repeat(4) { assertEquals(Brain.Try.WRONG, brain.enter(wrong)) }
        assertEquals(Brain.Try.WAIT, brain.enter(wrong))
        assertEquals(5, brain.pause)
        assertEquals("even the right one waits", Brain.Try.WAIT, brain.enter(Code.now(fake.secret, brain.now())))
        pass(5 * 60_000)
        assertEquals(0, brain.pause)
        repeat(4) { brain.enter(wrong) }
        brain.enter(wrong)
        assertEquals(10, brain.pause)
    }

    @Test fun minutesGivenHereCountAtOnceAndOnlyOnce() {
        fake.used = 120
        pair()
        fake.trouble = "net"
        brain.enter(Code.now(fake.secret, brain.now()))
        brain.give(30)
        settle()
        assertEquals(Mode.FREE, brain.verdict().mode)
        assertEquals(30 * 60, brain.verdict().left)
        fake.trouble = null
        runBlocking { brain.sync() }
        settle()
        assertEquals(1, fake.grants.size)
        assertEquals("the server has them now", 0, brain.keep.given.size)
        assertEquals(30 * 60, brain.verdict().left)
    }

    @Test fun aLockOpenedHereStaysOpenAndANewOneCloses() {
        pair()
        fake.lock = LockInfo(fake.now, "سارة")
        runBlocking { brain.sync() }
        assertEquals(Mode.LOCK, brain.verdict().mode)
        pass(1000)
        fake.trouble = "net"
        brain.unlock()
        settle()
        assertEquals(Mode.FREE, brain.verdict().mode)
        fake.trouble = null
        runBlocking { brain.sync() }
        assertNull(fake.lock)
        assertEquals(Mode.FREE, brain.verdict().mode)
        pass(1000)
        fake.lock = LockInfo(fake.now, "سارة")
        runBlocking { brain.sync() }
        assertEquals(Mode.LOCK, brain.verdict().mode)
    }

    @Test fun aNewAppWaitsBeforeTheServerKnowsIt() {
        pair()
        list = list + ("com.example.new" to "New")
        fake.trouble = "net"
        runBlocking { brain.renewApps() }
        assertEquals(setOf("com.example.new"), brain.lists().wait)
        fake.trouble = null
        runBlocking { brain.sync() }
        assertEquals(listOf("com.example.new"), fake.sent("sync").last().list("apps").map { it["pkg"]!!.jsonPrimitive.content })
        assertEquals(setOf("com.example.new"), brain.lists().wait)
        fake.lists = AppLists()
        runBlocking { brain.sync() }
        assertEquals("allowed", emptySet<String>(), brain.lists().wait)
        fake.policy = Rules(approve = false)
        runBlocking { brain.sync() }
        list = list + ("com.example.other" to "Other")
        runBlocking { brain.renewApps() }
        assertEquals("without the rule nothing waits", emptySet<String>(), brain.lists().wait)
    }

    @Test fun anAnswerIsToldOnce() {
        pair()
        val told = ArrayList<String>()
        brain.tell = { told += "${it.kind} ${it.state} ${it.got}" }
        runBlocking { brain.ask(15, "") }
        assertNotNull(brain.waiting)
        fake.requests[0] = fake.requests[0].copy(state = "ok", got = 20, answered = fake.now)
        runBlocking { brain.sync(); brain.sync() }
        assertEquals(listOf("time ok 20"), told)
        assertNull(brain.waiting)
    }

    @Test fun protectionIsReportedWhenItChanges() {
        pair(ready = false)
        brain.protection(listOf("web"))
        assertTrue("the steps are not finished", brain.keep.events.isEmpty())
        brain.ready()
        settle()
        fake.calls.clear()
        brain.protection(listOf("web", "place"))
        brain.protection(listOf("web", "place"))
        settle()
        brain.protection(listOf("place"))
        settle()
        assertEquals(listOf("off web", "off place", "on web"), fake.sent("sync").flatMap { it.list("events") }.map { it["kind"]!!.jsonPrimitive.content + " " + it["data"]!!.jsonObject["what"]!!.jsonPrimitive.content })
    }

    @Test fun thePlaceIsSentInTimeAndOnRequest() {
        fake.policy = Rules(place = PlaceRule(true, 30))
        pair()
        assertTrue("the first one at once", brain.placeDue())
        brain.place(Fix(brain.now(), 33.3, 44.4, 12f))
        assertFalse(brain.placeDue())
        pass(20 * 60_000)
        assertFalse(brain.placeDue())
        fake.place = fake.now
        runBlocking { brain.sync() }
        assertTrue("a supervisor asks", brain.placeDue())
        brain.place(Fix(brain.now(), 33.3, 44.4, 12f))
        runBlocking { brain.sync() }
        assertFalse("the same wish is answered once", brain.placeDue())
        pass(30 * 60_000)
        assertTrue(brain.placeDue())
        assertEquals(2, fake.sent("sync").flatMap { it.list("places") }.size)
    }

    @Test fun aRemovedPhoneForgetsTheFamily() {
        pair()
        fake.trouble = "gone"
        runCatching { runBlocking { brain.sync() } }
        assertFalse(brain.paired)
        assertNull(brain.kid)
        assertEquals(1, released)
        assertEquals(Mode.FREE, brain.verdict().mode)
        brain = make()
        assertFalse("also after a restart", brain.paired)
    }

    @Test fun leavingNeedsTheServerOrASecondWord() {
        pair()
        fake.trouble = "net"
        assertTrue(runCatching { runBlocking { brain.leave() } }.isFailure)
        assertTrue(brain.paired)
        runBlocking { brain.leave(true) }
        assertFalse(brain.paired)
        assertEquals(1, released)
    }

    @Test fun anotherLimitForAnotherDay() {
        fake.policy = Rules(limit = Limit(true, listOf(120, 120, 60, 240, 120, 120, 120)))
        fake.used = 60
        pair()
        assertEquals("Tuesday", Mode.LIMIT, brain.verdict().mode)
        pass(fake.at(9, 0, 1) - fake.now)
        assertEquals("Wednesday", 240 * 60, brain.verdict().left)
        assertEquals(0, brain.used())
    }
}
