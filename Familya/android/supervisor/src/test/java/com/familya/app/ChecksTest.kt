package com.familya.app

import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.core.app.ApplicationProvider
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

/** The look at a child's phone from afar, and new versions for all phones. */
@Config(sdk = [35], qualifiers = "w428dp-h952dp-xhdpi", application = TestApp::class)
class ChecksTest : Shots<MainActivity>(MainActivity::class.java) {
    private val app get() = ApplicationProvider.getApplicationContext<TestApp>()
    private fun tap(text: String, last: Boolean = false) {
        val all = rule.onAllNodes(hasText(text) and hasClickAction() or (hasContentDescription(text) and hasClickAction()))
        val n = if (last) all.onLast() else all[0]
        runCatching { n.performScrollTo() }
        n.performClick()
        rule.waitForIdle()
    }
    private fun there(text: String) = rule.onAllNodes(hasText(text, substring = true)).fetchSemanticsNodes().isNotEmpty()
    private fun start(l: String = "ar") {
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)
        open(l)
        open!!.onActivity { a -> a.hub.run { runBlocking { enter("login") { put("email", "sara@example.com"); put("password", "password-1") } }; open() } }
        rule.waitForIdle()
        app.fake.calls.clear()
    }
    private fun news() {
        app.hub.refresh()
        rule.waitForIdle()
    }

    @Test fun showsWhatThePhoneTells() = shows("ar", "يوسف", "فحص الحماية", listOf("لم يرد الهاتف", "كل الحماية تعمل", "الحماية ناقصة", "هاتف الطفل لا يخبر"))
    @Test fun showsItInEnglishToo() = shows("en", "يوسف", "Protection check", listOf("did not answer", "All protection is on", "Protection is incomplete", "phone does not tell"))
    private fun shows(l: String, name: String, page: String, words: List<String>) {
        val kid = app.fake.children[0]
        start(l)
        tap(name)
        tap(page)
        assertEquals("k1", (app.fake.calls.last { it.first == "check" }.second["child"] as JsonPrimitive).content)
        assertFalse(there(words[0]))
        shot("50-checking")
        app.fake.now += 16_000
        kid.heard = app.fake.now - 60_000
        news()
        rule.mainClock.advanceTimeBy(1_100)
        assertTrue("no answer", there(words[0]))
        shot("51-silent")
        kid.heard = app.fake.now
        news()
        rule.mainClock.advanceTimeBy(1_100)
        assertTrue(there(words[1]))
        shot("52-good")
        kid.rights = kid.rights + ("web" to "off") + ("battery" to "opened") + ("auto" to "opened")
        kid.off = listOf("web")
        news()
        assertTrue(there(words[2]))
        assertTrue(there(words[3]))
        shot("53-missing")
    }

    /** The phone has answered, but the word about it got lost on its way. */
    @Test fun asksOnceMoreBeforeTheTimeIsUp() {
        start()
        tap("يوسف")
        tap("فحص الحماية")
        app.fake.children[0].heard = app.fake.now
        rule.mainClock.advanceTimeBy(5_000)
        assertTrue(there("يُفحص الهاتف الآن"))
        rule.mainClock.advanceTimeBy(6_000)
        rule.waitForIdle()
        assertTrue(there("كل الحماية تعمل"))
    }

    @Test fun anOlderAppCannotTell() {
        app.fake.children[0].build = null
        app.fake.children[0].off = listOf("reader")
        start()
        tap("يوسف")
        tap("الحماية ناقصة")
        assertTrue(there("بعد تحديث تطبيق الطفل"))
        assertTrue(there("التحكم بالتطبيقات"))
    }

    @Test fun bringsNewVersions() = brings("ar", listOf("إصدار جديد جاهز", "تحديث إلى 1.2", "يتحدث الهاتف وحده", "يصل الإصدار الجديد", "فعّل «التحديثات»", "إعادة المحاولة", "بيدك مرة واحدة"))
    @Test fun bringsThemInEnglishToo() = brings("en", listOf("A new version is ready", "Update to 1.2", "updates by itself", "is on its way", "Turn on “Updates”", "Try again", "by hand once"))
    private fun brings(l: String, words: List<String>) {
        val (one, two) = app.fake.children
        two.build = null
        start(l)
        assertFalse(there(words[0]))
        app.fake.newest = BuildConfig.VERSION_CODE + 1 to "1.2"
        app.fake.newestKids = 5 to "1.2"
        news()
        shot("54-home-new")
        tap(words[0])
        shot("55-updates")
        assertTrue("one of the phones is too old for it", there(words[6]))
        tap(words[1], last = true)
        assertEquals("k1", (app.fake.calls.last { it.first == "child-update" }.second["child"] as JsonPrimitive).content)
        assertTrue(there(words[2]))
        one.update = "load"
        news()
        assertTrue(there(words[3]))
        one.update = "right"
        news()
        assertTrue(there(words[4]))
        assertTrue(there(words[5]))
        shot("56-updates-right")
        one.build = 5
        one.update = null
        news()
        assertFalse(there(words[5]))
        // this phone has to allow it first
        shadowOf(app.packageManager).setCanRequestPackageInstalls(false)
        tap(words[1])
        assertTrue(app.fake.calls.none { it.first == "update" })
        shot("57-allow")
    }

    @Test fun theNameForFirebaseIsToldOnce() {
        open("ar")
        app.hub.named("name-of-this-phone-0001")
        rule.waitForIdle()
        assertTrue("nobody is signed in", app.fake.calls.none { it.first == "push" })
        start()
        app.hub.named("name-of-this-phone-0001")
        rule.waitForIdle()
        assertTrue("it was told when the family was opened", app.fake.calls.none { it.first == "push" })
        app.hub.named("name-of-this-phone-0002")
        rule.waitForIdle()
        assertEquals("name-of-this-phone-0002", (app.fake.calls.single { it.first == "push" }.second["name"] as JsonPrimitive).content)
    }
}
