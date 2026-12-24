package com.familya.app

import android.content.Intent
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ApplicationProvider
import androidx.test.platform.app.InstrumentationRegistry
import com.familya.shots.Shots
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowSystemClock
import java.time.Duration

/** The lock of the supervisor's app. */
@Config(sdk = [35], qualifiers = "w428dp-h952dp-xhdpi", application = TestApp::class)
class GateTest : Shots<MainActivity>(MainActivity::class.java) {
    private val app get() = ApplicationProvider.getApplicationContext<TestApp>()
    private fun tap(text: String, last: Boolean = false) {
        val all = rule.onAllNodes(hasText(text) and hasClickAction() or (hasContentDescription(text) and hasClickAction()))
        val n = if (last) all.onLast() else all[0]
        runCatching { n.performScrollTo() }
        n.performClick()
        rule.waitForIdle()
    }
    private fun there(text: String) = rule.onAllNodes(hasText(text, substring = true)).fetchSemanticsNodes().isNotEmpty()
    private fun until(what: String, ok: () -> Boolean) {
        for (i in 0 until 400) {
            rule.mainClock.advanceTimeBy(50)
            rule.waitForIdle()
            if (ok()) return
            Thread.sleep(5)
        }
        throw AssertionError(what)
    }
    private fun pin(digits: String) = digits.forEach { tap("$it") }
    private fun start(language: String = "ar") {
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)
        open(language)
        open!!.onActivity { a -> a.hub.run { runBlocking { enter("login") { put("email", "sara@example.com"); put("password", "password-1") } }; open() } }
        rule.waitForIdle()
    }
    private fun lockIt() {
        tap("الإعدادات")
        tap("قفل التطبيق")
        shot("40-gate")
        tap("قفل التطبيق")
        shot("41-new-pin")
        pin("1234")
        until("the PIN is asked for twice") { there("اكتب الرمز مرة ثانية") }
        pin("1235")
        until("two different ones are not taken") { there("الرمزان مختلفان") }
        assertFalse(app.gate.on)
        pin("1234")
        until("again") { there("اكتب الرمز مرة ثانية") }
        pin("1234")
        until("the lock is on") { app.gate.on }
        assertFalse("the app stays open for now", app.gate.shut)
        rule.waitForIdle()
        shot("42-gate-on")
    }
    private fun away(seconds: Long) {
        open!!.moveToState(Lifecycle.State.CREATED)
        ShadowSystemClock.advanceBy(Duration.ofSeconds(seconds))
        open!!.moveToState(Lifecycle.State.RESUMED)
        rule.waitForIdle()
    }

    @Test fun asksForThePinAfterHalfAMinute() {
        start()
        lockIt()
        away(20)
        assertFalse("a short look at something else", app.gate.shut)
        away(31)
        assertTrue(there("اكتب رمز فاميليا"))
        assertFalse("nothing below can be read", there("تغيير الرمز"))
        shot("43-closed")
        pin("9999")
        until("a wrong one is told") { there("الرمز غير صحيح") }
        pin("1234")
        until("the right one opens") { !app.gate.shut }
        rule.waitForIdle()
        assertTrue("on the same page as before", there("تغيير الرمز"))
    }

    @Test fun waitsAfterFiveWrongOnes() {
        start()
        lockIt()
        away(31)
        repeat(5) { n ->
            pin("0000")
            until("try ${n + 1}") { app.getSharedPreferences("gate", 0).getInt("wrong", 0) == n + 1 && there(if (n < 4) "الرمز غير صحيح" else "انتظر") }
            rule.mainClock.advanceTimeBy(300)
        }
        shot("44-wait")
        pin("1234")
        rule.mainClock.advanceTimeBy(300)
        rule.waitForIdle()
        assertTrue("not even the right one opens now", app.gate.shut)
        ShadowSystemClock.advanceBy(Duration.ofSeconds(31))
        until("the wait ends") { !there("انتظر") }
        pin("1234")
        until("now it opens") { !app.gate.shut }
        runBlocking { repeat(6) { app.gate.check("0000"); if (it == 4) ShadowSystemClock.advanceBy(Duration.ofSeconds(31)) } }
        assertTrue("the next wait is longer: ${app.gate.wait}", app.gate.wait in 58..60)
    }

    @Test fun theAccountPasswordHelpsWhoForgotThePin() {
        start()
        lockIt()
        away(31)
        tap("نسيت الرمز")
        rule.onAllNodes(hasSetTextAction())[0].performTextInput("password-1")
        shot("45-forgot")
        tap("إلغاء القفل", last = true)
        until("the app opens") { !app.gate.shut }
        assertFalse(app.gate.on)
        assertEquals("password-1", (app.fake.calls.last { it.first == "prove" }.second["password"] as JsonPrimitive).content)
    }

    @Test fun aYesFromANotificationWaitsForThePin() {
        start()
        runBlocking { app.gate.set("1234") }
        away(31)
        app.fake.calls.clear()
        open!!.onActivity { a -> InstrumentationRegistry.getInstrumentation().callActivityOnNewIntent(a, Intent(a, MainActivity::class.java).putExtra("page", "yes/r1")) }
        rule.waitForIdle()
        assertTrue(app.gate.shut)
        assertTrue("nobody has said yes yet", app.fake.calls.none { it.first == "answer" })
        pin("1234")
        until("the answer goes out") { app.fake.calls.any { it.first == "answer" } }
        assertEquals(listOf("r1", "true"), app.fake.calls.last { it.first == "answer" }.second.let { b -> listOf("request", "ok").map { (b[it] as JsonPrimitive).content } })
    }

    @Test fun saysTheSameInEnglish() {
        start("en")
        tap("Settings")
        tap("App lock")
        shot("40-gate")
        tap("App lock")
        shot("41-new-pin")
        pin("1234")
        until("the PIN is asked for twice") { there("Type the PIN again") }
        pin("1234")
        until("the lock is on") { app.gate.on }
        shot("42-gate-on")
        away(31)
        assertTrue(there("Type your Familya PIN"))
        shot("43-closed")
        repeat(5) { n ->
            pin("0000")
            until("try ${n + 1}") { app.getSharedPreferences("gate", 0).getInt("wrong", 0) == n + 1 && there(if (n < 4) "Wrong PIN" else "Too many tries") }
            rule.mainClock.advanceTimeBy(300)
        }
        shot("44-wait")
        tap("Forgot PIN")
        shot("45-forgot")
    }

    @Test fun signingOutTakesTheLockAway() {
        start()
        runBlocking { app.gate.set("1234") }
        app.hub.forget()
        rule.waitForIdle()
        assertFalse(app.gate.on)
        assertTrue(there("حساب جديد"))
    }
}
