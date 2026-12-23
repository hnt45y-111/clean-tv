package com.familya.kids

import androidx.activity.compose.setContent
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.Constraints
import androidx.test.core.app.ApplicationProvider
import com.familya.core.AppLists
import com.familya.core.Blue
import com.familya.core.Ico
import com.familya.core.Lang
import com.familya.core.LockInfo
import com.familya.core.Look
import com.familya.core.Mode
import com.familya.core.Rules
import com.familya.core.Sign
import com.familya.core.Size as Letter
import com.familya.core.Stop
import com.familya.core.Study
import com.familya.core.Txt
import com.familya.core.Words
import com.familya.shots.Shots
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Walks through the child's app in both languages and both colours and saves a picture of every page and every cover. */
@Config(sdk = [35], qualifiers = "w428dp-h952dp-xhdpi", application = TestKids::class)
class KidScreens : Shots<New>(New::class.java) {
    private val app get() = ApplicationProvider.getApplicationContext<TestKids>()
    private val phone get() = app.device as TestDevice
    private fun t(ar: String, en: String) = if (arabic) ar else en
    private fun node(text: String, nth: Int = 0) = rule.onAllNodes(hasText(text) and hasClickAction() or (hasContentDescription(text) and hasClickAction()))[nth]
    private fun tap(text: String, nth: Int = 0) {
        val n = node(text, nth)
        runCatching { n.performScrollTo() }
        n.performClick()
        rest()
    }
    /** The rounds with the server run on other threads; this waits for them. */
    private fun rest() { for (i in 0 until 12) { rule.waitForIdle(); shadowOf(android.os.Looper.getMainLooper()).idle(); Thread.sleep(4) } }
    private fun sees(text: String) = rule.onAllNodes(hasText(text, substring = true))[0].assertExists()
    private fun gone(text: String) = assertEquals(text, 0, rule.onAllNodes(hasText(text, substring = true)).fetchSemanticsNodes().size)
    private fun kid(gender: String) = app.fake.run { this.gender = gender; name = if (gender == "girl") "مريم" else "يوسف"; used = if (gender == "girl") 40 else 75 }
    private fun paired(language: String, gender: String = "boy") {
        kid(gender)
        Lang.set(app, language)
        if (!app.brain.paired) runBlocking { app.brain.pair("48205713") }
        app.brain.ready()
        open(language)
        rest()
    }

    @Test fun pairArabic() = pair("ar", "boy")
    @Test fun pairEnglish() = pair("en", "girl")
    private fun pair(l: String, gender: String) {
        kid(gender)
        phone.off += Shield.entries
        phone.off -= Shield.Dns
        open(l)
        shot("40-pair")
        rule.onNode(hasSetTextAction()).performTextInput("٤٨٢٠٥٧١٣")
        shot("41-pair-filled")
        tap(t("ربط", "Connect"))
        shot("42-steps")
        assertFalse(app.brain.keep.ready)
        phone.off -= Shield.Note
        phone.closed = android.app.AppOpsManager.MODE_IGNORED
        Thread.sleep(20)
        rule.mainClock.advanceTimeBy(3_000)
        rest()
        shot("43-steps-closed")
        phone.off.clear()
        rule.mainClock.advanceTimeBy(3_000)
        rest()
        shot("44-steps-done")
        tap(t("إنهاء", "Finish"))
        assertTrue(app.brain.keep.ready)
        shot("45-home")
    }

    @Test fun homeArabic() = home("ar", "boy")
    @Test fun homeEnglish() = home("en", "girl")
    private fun home(l: String, gender: String) {
        paired(l, gender)
        shot("50-home-$gender")
        tap(t("طلب وقت إضافي", "Ask for extra time"))
        tap(t("30 دقيقة", "30 minutes"))
        rule.onNode(hasSetTextAction()).performTextInput(t("حتى أكمل الدرس", "To finish my lesson"))
        shot("51-ask")
        tap(t("إرسال", "Send"))
        assertEquals("30", app.fake.sent("ask").single()["min"].toString())
        rule.mainClock.advanceTimeBy(4_000)
        rest()
        sees(t("ينتظر جواب المشرف", "Waiting for the supervisor"))
        phone.off += Shield.Web
        rule.mainClock.advanceTimeBy(3_000)
        shot("52-waiting")
        phone.off.clear()
        tap(t("قواعد اليوم", "Today\'s rules"))
        shot("53-day")
        tap(t("ماذا يرى المشرف؟", "What does the supervisor see?"))
        shot("54-seen")
        tap(t("رجوع", "Back"))
        tap(t("قسم المشرف", "Supervisor section"))
        shot("55-code")
        rule.onNode(hasSetTextAction()).performTextInput(if (app.fake.code == "123456") "123457" else "123456")
        rest()
        shot("56-code-wrong")
        assertFalse(app.brain.inside)
        rule.onNode(hasSetTextAction()).performTextInput(com.familya.core.Code.now(app.fake.secret, app.brain.now()))
        rest()
        assertTrue(app.brain.inside)
        app.fake.lock = LockInfo(app.brain.now(), "سارة")
        runBlocking { app.brain.sync() }
        rule.mainClock.advanceTimeBy(3_000)
        rest()
        shot("57-section")
        tap(t("فتح", "Unlock"))
        tap(t("إضافة", "Add"))
        assertEquals(listOf(15), app.fake.grants.map { it.min })
        tap(t("فصل الهاتف", "Disconnect"))
        rule.mainClock.advanceTimeBy(4_000)
        rest()
        shot("58-leave")
        tap(t("رجوع", "Back"), 1)
        tap(t("إغلاق القسم", "Close the section"))
        assertFalse(app.brain.inside)
    }

    @Test fun statesArabic() = states("ar", "girl")
    @Test fun statesEnglish() = states("en", "boy")
    private fun states(l: String, gender: String) {
        paired(l, gender)
        fun state(name: String, change: Fake.() -> Unit) {
            app.fake.change()
            runBlocking { app.brain.sync() }
            rule.mainClock.advanceTimeBy(3_000)
            rest()
            shot(name)
        }
        state("60-over") { used = 120 }
        state("61-sleep") { now = at(22, 10) }
        state("62-study") { now = at(17, 0); used = 20; policy = Rules(study = Study(on = true)) }
        state("63-locked") { lock = LockInfo(now, "سارة") }
        state("64-free") { lock = null; now = at(18, 30); policy = policy.copy(limit = policy.limit.copy(on = false)) }
    }

    @Test fun coversArabicBoy() = covers("ar", "boy")
    @Test fun coversArabicGirl() = covers("ar", "girl")
    @Test fun coversEnglish() = covers("en", "girl")
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi") fun coversOnASmallPhone() = covers("ar", "boy", "small-")
    private fun covers(l: String, gender: String, pre: String = "") {
        paired(l, gender)
        val k = app.brain.kid!!
        fun a(i: Int) = TestDevice.APPS[i].let { OpenApp(it.first, it.second, phone.picture(it.first)) }
        fun show(name: String, c: Cover, f: CoverFacts) {
            open!!.onActivity { it.setContent { CoverPage(c, f, CoverActs()) } }
            shot("$pre$name-$gender")
        }
        val clock = OpenApp("clock", "Clock", phone.picture("clock"))
        show("70-limit", Cover.Rest(Mode.LIMIT), CoverFacts(k, open = listOf(clock, a(2))))
        show("71-limit-asked", Cover.Rest(Mode.LIMIT), CoverFacts(k, open = listOf(clock), asked = true))
        show("72-sleep", Cover.Rest(Mode.SLEEP), CoverFacts(k, app.fake.at(7, 0, 1), open = listOf(clock)))
        show("73-lock", Cover.Rest(Mode.LOCK), CoverFacts(k, open = listOf(clock)))
        show("74-study", Cover.App("com.example.race", Stop.STUDY), CoverFacts(k, app.fake.at(18, 0), a(1), listOf(clock, a(3), a(2))))
        show("75-blocked", Cover.App("com.example.photo", Stop.BLOCKED), CoverFacts(k, app = a(4)))
        show("76-blocked-asked", Cover.App("com.example.photo", Stop.BLOCKED), CoverFacts(k, app = a(4), asked = true))
        show("77-waiting", Cover.App("com.example.build", Stop.WAITING), CoverFacts(k, app = a(5)))
        show("78-page", Cover.Page, CoverFacts(k))
        val w = Words(Lang.wrap(app))
        open!!.onActivity { it.setContent { Banner(k, Ico.Clock, null, Lang.wrap(app).getString(R.string.soon_limit, w.minutes(5))) } }
        shot("${pre}79-banner-$gender")
        open!!.onActivity { it.setContent { Banner(k, null, Sign.Ok, Lang.wrap(app).getString(R.string.got_time, w.minutes(15))) } }
        shot("${pre}80-answer-$gender")
        assertEquals(AppLists(), k.apps)
    }

    /** The home page and the steps on the smallest phones, and with large letters. */
    /** A window that fits around its content measures it again with exactly that height; the text must not lose a line by it. */
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi") fun everyLineFitsIntoItsOwnHeight() {
        open("ar")
        val waits = Lang.wrap(app).getString(R.string.new_app_waits)
        for (text in listOf(waits, "$waits $waits", "$waits $waits $waits", "Waiting for the supervisor's approval. Waiting for the supervisor's approval.")) for (size in Letter.entries) {
            var free = 0
            var tight = 0
            open!!.onActivity {
                it.setContent {
                    Look(Blue) {
                        Layout({ Txt(text, size); Txt(text, size) }) { m, c ->
                            val a = m[0].measure(c.copy(minHeight = 0, maxHeight = Constraints.Infinity))
                            free = a.height
                            tight = m[1].measure(c.copy(minHeight = 0, maxHeight = a.height)).height
                            layout(a.width, a.height) { a.place(0, 0) }
                        }
                    }
                }
            }
            rest()
            assertTrue(free > 0)
            assertEquals("$size $text", free, tight)
        }
    }

    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi") fun smallPhone() {
        paired("ar", "girl")
        shot("small-50-home")
        phone.off += Shield.Place
        rule.mainClock.advanceTimeBy(3_000)
        rest()
        shot("small-52-missing")
        tap("الحماية ناقصة")
        shot("small-42-steps")
    }
}
