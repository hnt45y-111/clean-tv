package com.familya.e2e

import android.graphics.Point
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import com.familya.core.Live
import com.familya.core.LiveInfo
import com.familya.core.Order
import com.familya.core.json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters
import java.util.UUID
import java.util.concurrent.CopyOnWriteArrayList
import java.util.regex.Pattern
import kotlin.concurrent.thread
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
        child.listen(r.getValue("state").jsonObject)
        until("the page shows the child", 15_000) { has(part(t("باقية اليوم", "left today"))) || has(part(t("بقي", "left"))) }
        nap(800)
        shot("sup-child")
    }

    private fun sync() = child.call("sync") {
        put("status", child.status(child.call("sync") { put("status", buildJsonObject { putJsonArray("off") {} }) }.text("day")!!))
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
        child.orders.clear()
        val t = SystemClock.elapsedRealtime()
        tapLast(t("قفل", "Lock"))
        until("the order goes straight to the phone", 5_000) { child.orders.isNotEmpty() }
        note("the order arrived ${child.orders.first().second - t} ms after the tap")
        assertTrue("it is sealed", child.orders.first().first.let { it.on && it.genuine(child.id, child.secret) })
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

    @Test fun s7_check() {
        launch(PARENTS)
        toHome()
        tap(name)
        child.off = listOf("web")
        tap(t("فحص الحماية", "Protection check"))
        see(t("الحماية ناقصة", "Protection is incomplete"), 12_000)
        nap(600)
        shot("sup-check-missing")
        child.off = emptyList()
        tap(t("فحص الآن", "Check now"))
        see(t("كل الحماية تعمل", "All protection is on"), 12_000)
        shot("sup-check-good")
        child.deaf = true
        tap(t("فحص الآن", "Check now"))
        see(t("يُفحص الهاتف الآن", "Checking the phone"), 5_000)
        see(t("لم يرد الهاتف", "The phone did not answer"), 25_000)
        shot("sup-check-silent")
        child.deaf = false
    }

    private fun pin(s: String) = s.forEach { tap("$it") }
    private val closed = t("اكتب رمز فاميليا", "Type your Familya PIN")
    private val change = t("تغيير الرمز", "Change PIN")

    @Test fun s8_lockOfTheApp() {
        launch(PARENTS)
        toHome()
        tap(t("الإعدادات", "Settings"))
        tap(t("قفل التطبيق", "App lock"))
        nap(600)
        tapLast(t("قفل التطبيق", "App lock"))
        see(t("اختر رمزاً من 4 أرقام", "Choose a 4-digit PIN"))
        shot("sup-pin")
        pin("2580")
        see(t("اكتب الرمز مرة ثانية", "Type the PIN again"))
        pin("2580")
        see(change)
        shot("sup-pin-on")
        // a dark screen closes it
        ui.sleep()
        nap(1_500)
        ui.wakeUp()
        sh("wm dismiss-keyguard")
        see(closed, 8_000)
        shot("sup-closed")
        assertFalse("nothing below can be read", has(By.text(change)))
        pin("1111")
        see(t("الرمز غير صحيح.", "Wrong PIN."), 5_000)
        ui.pressBack()
        until("the back key leads out of the app", 5_000) { !top().startsWith(PARENTS) }
        launch(PARENTS)
        see(closed)
        pin("2580")
        see(change)
        // half a minute somewhere else closes it too, and a yes from a notification waits for the PIN
        home()
        nap(32_000)
        val id = ask(10)
        nap(4_000)
        sh("cmd statusbar expand-notifications")
        nap(1_500)
        shot("sup-closed-request")
        tap(part(name))
        see(closed, 8_000)
        assertEquals("nobody has answered", "wait", answer(id).text("state"))
        pin("2580")
        see(part(t("10 دقائق", "10 min")), 8_000)
        shot("sup-open-request")
        tap(t("سماح", "Allow"))
        until("answered", 10_000) { answer(id).text("state") == "ok" }
        sh("cmd statusbar collapse")
    }

    @Test fun s9_finger() {
        val sensor = Sensor.open()
        assumeTrue("this phone has no sensor for tests", sensor != null)
        try {
            launch(PARENTS)
            // it was open a moment ago, so it may still be
            nap(1_500)
            if (has(By.text(closed))) pin("2580")
            toHome()
            tap(t("الإعدادات", "Settings"))
            tap(t("قفل التطبيق", "App lock"))
            tap(t("الفتح بالبصمة", "Open with fingerprint"))
            shot("sup-finger-switch")
            sh("am force-stop $PARENTS")
            launch(PARENTS)
            nap(3_000)
            shot("sup-finger")
            val asks = has(part(t("فتح فاميليا", "Open Familya")))
            note("asks for a finger: $asks")
            sensor!!.touch()
            see(t("أجهزة العائلة", "Family devices"), 8_000)
            shot("sup-finger-open")
        } finally {
            sensor!!.close()
            nap(8_000) // the phone may say at the top of the screen that its fingers are gone
        }
    }

    /** The PIN goes, so the next part finds an open app. */
    @Test fun sa_lockOff() {
        launch(PARENTS)
        nap(1_500)
        if (has(By.text(closed))) pin("2580")
        toHome()
        tap(t("الإعدادات", "Settings"))
        tap(t("قفل التطبيق", "App lock"))
        nap(600)
        tapLast(t("قفل التطبيق", "App lock"))
        nap(800)
        shot("sup-pin-off")
        if (has(By.text(closed))) pin("2580")
        until("the lock is off", 6_000) { top().startsWith(PARENTS) && has(By.text(t("قفل التطبيق", "App lock"))) && !has(By.text(change)) }
        home()
        child.quiet()
    }

    /** The child's phone as the supervisor's app knows it: it listens on its line, follows an order and says so, and answers when it is asked. */
    private object child : Line() {
        var id = ""
        var secret = ""

        /** What does not work there. */
        @Volatile var off = emptyList<String>()
        @Volatile var deaf = false
        val orders = CopyOnWriteArrayList<Pair<Order, Long>>()
        private var line: Live? = null
        private var topic = ""
        private var day = ""
        @Volatile private var followed = 0L
        fun listen(state: JsonObject) {
            id = state.text("id")!!
            secret = state.text("secret")!!
            day = state.text("day")!!
            val info = json.decodeFromJsonElement<LiveInfo>(state.getValue("live"))
            topic = info.topic
            main { line = Live(::hear).apply { start(info) } }
        }
        private fun hear(on: String, event: String, body: JsonObject) {
            val t = SystemClock.elapsedRealtime()
            if (event == "lock") {
                val o = json.decodeFromJsonElement<Order>(body)
                orders += o to t
                followed = o.at
                line?.send(topic, "done", buildJsonObject { put("lock", o.at) })
            }
            if (event == "wake" && !deaf) thread { runCatching { call("sync") { put("status", status(day)); if ("ask" in body) put("tell", true) } }.onFailure { note("sync: $it") } }
        }
        fun status(day: String) = buildJsonObject {
            put("day", day); put("used", 2400); put("battery", 64); put("charging", false); put("screen", true); put("mode", "free"); put("build", 4)
            putJsonObject("rights") { for (r in listOf("reader", "admin", "web", "place", "note", "battery", "install")) put(r, if (r in off) "off" else "on") }
            putJsonArray("off") { off.forEach(::add) }
            if (followed > 0) put("lock", followed)
        }
        fun quiet() {
            line?.let { l -> main { l.stop() } }
            line = null
        }
    }
}
