package com.familya.e2e

import android.graphics.Point
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import org.junit.Assert.assertEquals
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters
import java.util.UUID
import java.util.regex.Pattern
import kotlin.math.abs

/** The supervisor's app on a real Android with the real server; the child's phone is played by the test. */
@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class SupervisorTest {
    @get:Rule val look = Look()
    private val name = t("مريم", "Maryam")

    @Test fun s1_account() {
        launch(PARENTS)
        see(t("حساب جديد", "New account"), 30_000)
        nap(700)
        shot("sup-welcome")
        tap(t("حساب جديد", "New account"))
        type(t("سارة", "Sara"), 0)
        type("t${UUID.randomUUID().toString().take(8)}@example.com", 1)
        type("password-1", 2)
        shot("sup-signup")
        tap(t("إنشاء الحساب", "Create account"))
        see(t("حفظت الرمز", "I saved the code"), 20_000)
        shot("sup-recovery")
        tap(t("حفظت الرمز", "I saved the code"))
        see(t("أجهزة العائلة", "Family devices"))
        if (sdk >= 33) {
            shot("sup-notes-off")
            tap(t("تفعيل", "Turn on"))
            agree("permission_allow_button")
            until("the card is gone", 6_000) { !has(By.text(t("تفعيل", "Turn on"))) }
        }
        shot("sup-empty")
    }

    @Test fun s2_child() {
        val add = t("إضافة طفل", "Add a child")
        tap(add)
        tap(t("بنت", "Girl"))
        type(name)
        tap(t("التالي", "Next"))
        val pattern = Pattern.compile("\\d{4}.\\d{4}")
        see(By.text(pattern), 15_000)
        shot("sup-pair")
        val code = ui.findObject(By.text(pattern)).text.filter(Char::isDigit)
        val r = child.call("pair") { put("code", code); put("phone", buildJsonObject { put("model", "Test"); put("android", "15"); put("app", "1.0") }) }
        child.token = r.text("token")
        sync()
        until("the page shows the child", 15_000) { has(part(t("باقية اليوم", "left today"))) || has(part(t("بقي", "left"))) }
        nap(800)
        shot("sup-child")
    }

    private fun sync() = child.call("sync") {
        put("status", buildJsonObject { put("day", child.call("sync") { put("status", buildJsonObject { putJsonArray("off") {} }) }.text("day")!!); put("used", 2400); put("battery", 64); put("charging", false); put("screen", true); put("mode", "free"); putJsonArray("off") {} })
        putJsonArray("places") { addJsonObject { put("at", child.call("sync") { put("status", buildJsonObject { putJsonArray("off") {} }) }.text("now")!!.toDouble().toLong()); put("lat", 33.3152); put("lon", 44.3661); put("acc", 20) } }
        put("base", true)
        putJsonArray("apps") { addJsonObject { put("pkg", "com.example.video"); put("label", "Video") }; addJsonObject { put("pkg", "com.example.words"); put("label", "Words") } }
    }

    @Test fun s3_lock() {
        launch(PARENTS)
        toHome()
        shot("sup-home")
        tap(t("قفل", "Lock"))
        nap(900)
        shot("sup-lock")
        tapLast(t("قفل", "Lock"))
        until("the child's phone hears of it", 10_000) { child.call("sync") { put("status", buildJsonObject { putJsonArray("off") {} }) }["lock"] is JsonObject }
        see(t("الجهاز مقفل", "Phone is locked"))
        shot("sup-locked")
        tap(t("فتح", "Unlock"))
        until("and that it is open again", 10_000) { child.call("sync") { put("status", buildJsonObject { putJsonArray("off") {} }) }["lock"] !is JsonObject }
    }
    /** A page that is still opening gets a moment before the back key is tried. */
    private fun toHome() = until("the family", 25_000) {
        if (soon(4_000) { has(By.text(t("أجهزة العائلة", "Family devices"))) }) return@until true
        ui.pressBack()
        nap(700)
        if (!top().startsWith(PARENTS)) launch(PARENTS)
        false
    }

    private fun ask(min: Int) = UUID.randomUUID().toString().also { child.call("ask") { put("id", it); put("kind", "time"); put("min", min); put("note", t("لتكمل الدرس", "To finish a lesson")) } }
    private fun answer(id: String) = child.call("sync") { put("status", buildJsonObject { putJsonArray("off") {} }) }.getValue("requests").jsonArray.map { it.jsonObject }.first { it.text("id") == id }

    @Test fun s4_request() {
        toHome()
        val id = ask(15)
        see(part(t("15 دقيقة", "15 min")), 10_000) // it comes by itself
        shot("sup-request")
        tap(t("سماح", "Allow"))
        until("the answer is on its way", 10_000) { answer(id).text("state") == "ok" }
        assertEquals("15", answer(id).text("got"))
    }

    /** The app is in the background; the request comes as a notification with its two buttons. */
    @Test fun s5_notification() {
        home()
        nap(2500)
        val id = ask(30)
        nap(5000)
        shot("sup-heads-up")
        sh("cmd statusbar expand-notifications")
        nap(1500)
        shot("sup-notification")
        val allow = Pattern.compile(t("سماح", "Allow"), Pattern.CASE_INSENSITIVE)
        if (!has(By.text(allow))) ui.findObject(part(name))?.let { val p: Point = it.visibleCenter; ui.swipe(p.x, p.y, p.x, p.y + 400, 20); nap(800) }
        if (sdk >= 28 && !has(By.text(allow))) ui.findObject(part(name))?.visibleCenter?.let { p -> ui.findObjects(id("expand_button")).minByOrNull { abs(it.visibleCenter.y - p.y) }?.click(); nap(800) }
        if (sdk < 28 && !has(By.text(allow))) {
            // this version shows the buttons but does not name them to a reader; the first one lies 97 dp below the header
            val r = ui.findObject(id("expand_button")).visibleBounds
            ui.click(ui.displayWidth / 10, r.bottom + (97 * InstrumentationRegistry.getInstrumentation().context.resources.displayMetrics.density).toInt())
        } else tap(By.text(allow))
        until("answered from the notification", 12_000) { answer(id).text("state") == "ok" }
        sh("cmd statusbar collapse")
    }

    @Test fun s6_pages() {
        launch(PARENTS)
        toHome()
        tap(t("التقرير", "Report"))
        nap(1500)
        shot("sup-report")
        tap(t("الموقع", "Location"))
        nap(6000)
        shot("sup-map")
        tap(t("الإعدادات", "Settings"))
        nap(800)
        shot("sup-settings")
        tap(t("الأجهزة", "Devices"))
        tap(name)
        nap(800)
        shot("sup-child-page")
        tap(t("التطبيقات", "Apps"))
        nap(1200)
        shot("sup-apps")
        see(part("Video"))
    }

    private companion object { val child = Line() }
}
