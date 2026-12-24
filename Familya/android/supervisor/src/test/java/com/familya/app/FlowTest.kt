package com.familya.app

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.familya.core.Limit
import com.familya.core.Rules
import com.familya.core.json
import com.familya.shots.Shots
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** What a supervisor does, and what then reaches the server. */
@Config(sdk = [35], qualifiers = "w428dp-h952dp-xhdpi", application = TestApp::class)
class FlowTest : Shots<MainActivity>(MainActivity::class.java) {
    private val app get() = ApplicationProvider.getApplicationContext<TestApp>()
    private fun tap(text: String, last: Boolean = false) {
        val all = rule.onAllNodes(hasText(text) and hasClickAction() or (hasContentDescription(text) and hasClickAction()))
        val n = if (last) all.onLast() else all[0]
        runCatching { n.performScrollTo() }
        n.performClick()
        rule.waitForIdle()
    }
    private fun start() {
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)
        open("ar")
        open!!.onActivity { a -> a.hub.run { runBlocking { enter("login") { put("email", "sara@example.com"); put("password", "password-1") } }; open() } }
        rule.waitForIdle()
        app.fake.calls.clear()
    }
    private fun sent(action: String): JsonObject = app.fake.calls.last { it.first == action }.second
    private fun JsonObject.text(k: String) = (this[k] as? JsonPrimitive)?.content
    private fun sees(text: String) = rule.onAllNodes(hasText(text, substring = true)).onLast().assertExists()
    private fun gone(text: String) = assertEquals(text, 0, rule.onAllNodes(hasText(text, substring = true)).fetchSemanticsNodes().size)

    @Test fun answersARequest() {
        start()
        tap("سماح")
        assertEquals(listOf("r1", "true", null), sent("answer").let { listOf(it.text("request"), it.text("ok"), it.text("min")) })
        gone("طلب جديد")
    }

    @Test fun givesOtherMinutesThanAsked() {
        start()
        tap("مريم تطلب 15 دقيقة")
        shot("14-request")
        tap("30 دقيقة")
        tap("سماح", last = true)
        assertEquals(listOf("true", "30"), sent("answer").let { listOf(it.text("ok"), it.text("min")) })
    }

    @Test fun addsTimeAndLocks() {
        start()
        tap("وقت")
        tap("30 دقيقة")
        tap("إضافة", last = true)
        assertEquals(listOf("k1", "30"), sent("grant").let { listOf(it.text("child"), it.text("min")) })
        assertTrue(sent("grant").text("id")!!.length == 36)
        tap("قفل")
        assertTrue("nothing is locked before the question is answered", app.fake.calls.none { it.first == "lock" })
        tap("قفل", last = true)
        assertEquals(listOf("k1", "true"), sent("lock").let { listOf(it.text("child"), it.text("on")) })
        sees("الجهاز مقفل")
        tap("فتح")
        assertEquals("false", sent("lock").text("on"))
    }

    @Test fun aLockCountsWhenThePhoneSaysSo() {
        val kid = app.fake.children[0]
        kid.follows = 0
        start()
        tap("قفل")
        tap("قفل", last = true)
        sees("يُقفل الآن")
        val first = sent("lock").text("at")!!.toLong()
        assertTrue("$first", kotlin.math.abs(first - app.hub.now()) < 5_000)
        // the phone has no connection
        app.fake.now += 13_000
        app.hub.refresh()
        rule.waitForIdle()
        rule.mainClock.advanceTimeBy(1_100)
        sees("يُقفل عند اتصال الهاتف")
        kid.follows = kid.ordered
        app.hub.refresh()
        rule.waitForIdle()
        sees("الجهاز مقفل")
        tap("فتح")
        sees("يُفتح الآن")
        assertTrue("every order is later than the one before", sent("lock").text("at")!!.toLong() > first)
    }

    @Test fun anOrderThatDoesNotGetThroughIsTakenBack() {
        app.fake.children[0].follows = 0
        start()
        tap("قفل")
        app.fake.trouble = "net"
        tap("قفل", last = true)
        sees("يُقفل الآن")
        shadowOf(android.os.Looper.getMainLooper()).idleFor(java.time.Duration.ofSeconds(2))
        rule.waitForIdle()
        sees("لا يوجد اتصال بالإنترنت")
        assertEquals("the same order is tried twice", 1, app.fake.calls.filter { it.first == "lock" }.also { assertEquals(2, it.size) }.map { it.second.text("at") }.distinct().size)
        gone("يُقفل الآن")
    }

    @Test fun savesRules() {
        start()
        tap("يوسف")
        tap("وقت الشاشة")
        tap("3 ساعات")
        tap("حفظ")
        assertEquals(Rules(limit = Limit(min = List(7) { 180 })), json.decodeFromJsonElement<Rules>(sent("rules").getValue("policy")))
        tap("المواقع")
        rule.onAllNodes(hasSetTextAction())[0].performScrollTo().performTextInput("https://www.Example.com/a?b=1")
        tap("إضافة")
        tap("حفظ")
        assertEquals(listOf("example.com"), json.decodeFromJsonElement<Rules>(sent("rules").getValue("policy")).web.block)
    }

    @Test fun protectsTheSettingsUnlessTurnedOff() {
        start()
        tap("يوسف")
        tap("الاسم والهاتف")
        tap("حماية إعدادات الهاتف")
        assertEquals(false, json.decodeFromJsonElement<Rules>(sent("rules").getValue("policy")).guard)
    }

    @Test fun blocksAnApp() {
        start()
        tap("يوسف")
        tap("التطبيقات")
        tap("سباق السيارات")
        tap("ممنوع", last = true)
        tap("حفظ")
        assertEquals(listOf("com.example.a1", "no", "false"), sent("app-set").let { listOf(it.text("pkg"), it.text("mode"), it.text("study")) })
    }

    @Test fun pairingPageClosesWhenThePhoneIsConnected() {
        app.fake.children = listOf(Fake.Kid("k1", "يوسف", "boy", null))
        start()
        tap("ربط الهاتف")
        sees("4820 5713")
        app.fake.children = listOf(Fake.Kid("k1", "يوسف", "boy", 0, phoneAge = 0))
        app.hub.refresh()
        rule.waitForIdle()
        gone("رمز الربط")
        sees("دقيقة باقية اليوم")
    }

    @Test fun anotherPhoneForTheSameChild() {
        start()
        tap("يوسف")
        tap("الاسم والهاتف")
        tap("ربط هاتف آخر")
        app.hub.refresh()
        rule.waitForIdle()
        sees("4820 5713") // the old phone is still the connected one
        app.fake.children[0].phoneAge = 1000
        app.hub.refresh()
        rule.waitForIdle()
        gone("رمز الربط")
    }

    @Test fun tellsTroubleInWords() {
        open("ar")
        tap("لدي حساب")
        rule.onAllNodes(hasSetTextAction())[0].performTextInput("sara@example.com")
        rule.onAllNodes(hasSetTextAction())[1].performTextInput("wrong")
        app.fake.trouble = "wrong"
        tap("دخول", last = true)
        rule.onNode(hasText("البريد أو كلمة المرور غير صحيحة.")).assertIsDisplayed()
        app.fake.trouble = "net"
        tap("دخول", last = true)
        sees("لا يوجد اتصال بالإنترنت")
        app.fake.trouble = null
        tap("دخول", last = true)
        sees("أجهزة العائلة")
    }

    @Test fun signedOutElsewhere() {
        start()
        app.fake.trouble = "signin"
        app.hub.refresh()
        rule.waitForIdle()
        sees("حساب جديد")
        assertNull(app.hub.family.value)
    }
}
