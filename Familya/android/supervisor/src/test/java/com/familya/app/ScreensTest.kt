package com.familya.app

import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.familya.shots.Shots
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Test
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Walks through the supervisor app in both languages against a stand-in for the server and saves a picture of every page. */
@Config(sdk = [35], qualifiers = "w428dp-h952dp-xhdpi", application = TestApp::class)
class ScreensTest : Shots<MainActivity>(MainActivity::class.java) {
    private val app get() = ApplicationProvider.getApplicationContext<TestApp>()
    private fun t(ar: String, en: String) = if (arabic) ar else en
    private fun tap(text: String, nth: Int = 0) {
        val n = rule.onAllNodes(hasText(text) and hasClickAction() or (hasContentDescription(text) and hasClickAction()))[nth]
        runCatching { n.performScrollTo() }
        n.performClick()
        rule.waitForIdle()
    }
    private fun signIn(language: String) {
        shadowOf(app).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS)
        open(language)
        if (!app.hub.signedIn.value) {
            open!!.onActivity { a -> a.hub.run { kotlinx.coroutines.runBlocking { enter("login") { put("email", "sara@example.com"); put("password", "password-1") } }; open() } }
            rule.waitForIdle()
        }
    }

    @Test fun doorArabic() = door("ar")
    @Test fun doorEnglish() = door("en")
    private fun door(l: String) {
        open(l)
        shot("01-welcome")
        tap(t("حساب جديد", "New account"))
        shot("02-signup")
        rule.onNode(hasText(t("اسمك", "Your name"))).performTextInput("سارة")
        rule.onNode(hasText(t("البريد الإلكتروني", "Email"))).performTextInput("sara@example.com")
        rule.onNode(hasText(t("كلمة مرور من 8 أحرف أو أكثر", "Password, 8 characters or more"))).performTextInput("password-1")
        shot("03-signup-filled")
        tap(t("إنشاء الحساب", "Create account"))
        shot("04-recovery")
        assertEquals("signup", app.fake.calls.first { it.first != "state" }.first)
        tap(t("حفظت الرمز", "I saved the code"))
        shot("05-first-home")
    }

    @Test fun homeArabic() = home("ar")
    @Test fun homeEnglish() = home("en")
    private fun home(l: String) {
        signIn(l)
        shot("10-home")
        tap(t("قفل", "Lock"))
        shot("11-lock")
        tap(t("قفل", "Lock"), 2)
        shot("12-locked")
        tap(t("وقت", "Time"), 1)
        shot("13-more-time")
        tap(t("رجوع", "Back"))
    }

    @Test fun childArabic() = child("ar")
    @Test fun childEnglish() = child("en")
    private fun child(l: String) {
        signIn(l)
        tap("يوسف")
        shot("20-child")
        val pages = listOf(
            "21-limit" to t("وقت الشاشة", "Screen time"), "22-sleep" to t("وقت النوم", "Bedtime"), "23-study" to t("وقت الدراسة", "Study time"), "24-apps" to t("التطبيقات", "Apps"),
            "25-web" to t("المواقع", "Websites"), "26-place" to t("موقع الجهاز", "Location"), "27-log" to t("سجل الأحداث", "Activity log"), "28-code" to t("رمز المشرف", "Supervisor code"), "2a-shorts" to t("المقاطع القصيرة", "Short videos"), "29-device" to t("الاسم والهاتف", "Name and phone"),
        )
        for ((name, title) in pages) {
            tap(title)
            shot(name)
            tap(t("رجوع", "Back"))
        }
    }

    @Test fun tabsArabic() = tabs("ar")
    @Test fun tabsEnglish() = tabs("en")
    private fun tabs(l: String) {
        signIn(l)
        tap(t("التقرير", "Report"))
        shot("30-report")
        tap(t("الموقع", "Location"))
        shot("31-map")
        tap(t("الإعدادات", "Settings"))
        shot("32-settings")
        tap(t("المشرفون", "Supervisors"))
        shot("33-people")
        tap(t("رجوع", "Back"))
        tap("سارة")
        shot("34-account")
        tap(t("رجوع", "Back"))
        tap(t("الأجهزة", "Devices"))
        tap(t("إضافة طفل", "Add a child"))
        shot("35-add")
        tap(t("بنت", "Girl"))
        rule.onNode(hasText(t("اسم الطفل", "Child\'s name"))).performTextInput("زينب")
        shot("36-add-girl")
        tap(t("التالي", "Next"))
        shot("37-pair")
    }
}
