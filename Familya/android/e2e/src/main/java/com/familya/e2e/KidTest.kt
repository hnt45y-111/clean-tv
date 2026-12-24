package com.familya.e2e

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiObject2
import com.familya.core.Limit
import com.familya.core.Sleep
import com.familya.core.Study
import com.familya.core.Web
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TestName
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters
import java.net.InetAddress

/** Every feature of the child's app on a real Android, with a real server and a supervisor who is played by the test. */
@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class KidTest {
    @get:Rule val look = Look()
    private val app = t("فاميليا", "Familya")
    private val on = t("تفعيل", "Turn on")
    private val locked = t("الجهاز مقفل", "Phone is locked")
    private val page = t("صفحة محمية", "Protected page")
    private val homeKey = t("الشاشة الرئيسية", "Home screen")

    /** This button is there on every screen, however small, as long as the supervisor's section is open. */
    private val section = t("إغلاق القسم", "Close the section")

    @get:Rule val name = TestName()

    @Before fun calm() {
        if (name.methodName < "t10") return
        assumeTrue("the phone is not connected", connected)
        Parent.calm()
        sh("cmd statusbar collapse")
        home()
        until("a quiet phone", 15_000) { overs().isEmpty().also { if (!it) (find(homeKey) ?: find(t("رجوع", "Back")))?.click() } }
    }

    // ---- the first minutes ----------------------------------------------------------------------------------------
    @Test fun t01_pair() {
        Parent.start(t("يوسف", "Yousif"), "boy")
        launch(KIDS)
        see(t("ربط الهاتف", "Connect the phone"), 30_000)
        shot("pair")
        type("11112222")
        tap(t("ربط", "Connect"))
        nap(1500)
        shot("pair-wrong")
        type(Parent.pairCode())
        tap(t("ربط", "Connect"))
        see(t("خطوات الحماية", "Protection steps"), 20_000)
        nap(800)
        shot("steps")
    }

    private fun step(ar: String, en: String) = see(part(t(ar, en)), 12_000)
    private fun ours() = until("our page", 8_000) { if (top().startsWith(KIDS)) true else { ui.pressBack(); nap(900); false } }
    private fun service(name: String) {
        tap(on)
        nap(1500)
        shot("$name-list")
        tap(app)
        nap(1200)
        shot("$name-page")
    }
    private fun reader() {
        service("reader")
        tap(By.checkable(true))
        nap(1200)
        shot("reader-question")
        agree("permission_enable_allow_button", "accessibility_permission_enable_allow_button", "button1")
    }

    @Test fun t02_steps() {
        if (sdk >= 33) {
            step("يظهر الوقت الباقي", "Shows the time left")
            tap(on)
            agree("permission_allow_button")
        }
        step("يعرف أي تطبيق مفتوح", "Knows which app is open")
        if (sdk >= 33) {
            // an app that came as a file: Android keeps this right closed until it is allowed on the app's own page
            sh("appops set $KIDS ACCESS_RESTRICTED_SETTINGS deny")
            step("إذا ظهرت رسالة", "If a message says")
            shot("restricted-1")
            service("restricted")
            // a touch while the list still marks its line does nothing
            val ok = By.text(java.util.regex.Pattern.compile("OK|حسنًا|حسناً|موافق"))
            for (i in 1..3) if (!soon(3_000) { has(ok) }) tap(app)
            tap(ok)
            sh("appops get $KIDS ACCESS_RESTRICTED_SETTINGS")
            ours()
            step("فتح معلومات التطبيق", "pen the app info")
            shot("restricted-2")
            tap(t("معلومات التطبيق", "App info"))
            nap(2500)
            shot("restricted-3")
            val more = By.desc(java.util.regex.Pattern.compile("More options|خيارات أخرى|خيارات إضافية|المزيد من الخيارات|مزيد من الخيارات|خيارات أكثر"))
            if (has(more)) {
                tap(more)
                shot("restricted-4")
                tap(By.text(java.util.regex.Pattern.compile("Allow restricted settings|السماح بالإعدادات المحظورة|السماح بالإعدادات المقيّدة")))
                nap(800)
            } else {
                note("this system has no menu for it")
                sh("appops get $KIDS ACCESS_RESTRICTED_SETTINGS")
                sh("appops set $KIDS ACCESS_RESTRICTED_SETTINGS allow")
            }
            ours()
        }
        reader()
        // the app comes back by itself as soon as the service runs
        step("يمنع حذف التطبيق من هذا", "Keeps the app from being removed")
        shot("step-admin")
        tap(on)
        nap(1000)
        shot("admin-question")
        tap(id("action_button"))
        step("يحجب المواقع", "Blocks unsuitable")
        tap(on)
        nap(1000)
        shot("web-question")
        tap(id("button1"))
        step("يعرف المشرف مكان", "The supervisor can see where")
        tap(on)
        nap(800)
        shot("place-question")
        agree("permission_allow_foreground_only_button", "permission_allow_button")
        if (sdk >= 29) {
            step("حتى يصل الموقع", "To send the location")
            shot("step-place-always")
            tap(t("متابعة", "Continue"))
            nap(1200)
            shot("place-always")
            if (sdk == 29) agree("permission_allow_always_button", "permission_allow_button") else {
                tap(id("allow_always_radio_button"))
                ours()
            }
        }
        step("يبقى التطبيق يعمل", "Keeps the app running")
        tap(on)
        nap(800)
        shot("battery-question")
        tap(id("button1"))
        step("يصل الإصدار الجديد من هاتف", "a new version can come straight")
        shot("step-updates")
        tap(t("فتح", "Open"))
        nap(1500)
        shot("updates-page")
        tap(By.checkable(true))
        nap(1200)
        ours()
        see(t("الحماية كاملة", "Protection is complete"), 12_000)
        shot("steps-done")
        tap(t("إنهاء", "Finish"))
        see(t("طلب وقت إضافي", "Ask for extra time"))
        nap(1000)
        shot("home")
    }

    /** Whatever the walk through the settings has left open is given here, so the other steps can run. */
    @Test fun t03_connected() {
        if (sdk >= 33) sh("pm grant $KIDS android.permission.POST_NOTIFICATIONS")
        if (sdk >= 33) sh("appops set $KIDS ACCESS_RESTRICTED_SETTINGS allow")
        for (p in listOf("FINE", "COARSE") + if (sdk >= 29) listOf("BACKGROUND") else emptyList()) sh("pm grant $KIDS android.permission.ACCESS_${p}_LOCATION")
        if (KIDS !in sh("settings get secure enabled_accessibility_services")) {
            sh("settings put secure enabled_accessibility_services $KIDS/$KIDS.Guard")
            sh("settings put secure accessibility_enabled 1")
        }
        if ("$KIDS/" !in ui.executeShellCommand("dumpsys device_policy")) sh("dpm set-active-admin $KIDS/.Admin")
        sh("appops set $KIDS ACTIVATE_VPN allow")
        sh("dumpsys deviceidle whitelist +$KIDS")
        sh("appops set $KIDS REQUEST_INSTALL_PACKAGES allow")
        nap(1500)
        launch(KIDS)
        nap(4000)
        find(t("إنهاء", "Finish"))?.click()
        see(t("طلب وقت إضافي", "Ask for extra time"))
        home()
        until("everything works, says the server", 40_000) { Parent.off?.isEmpty() == true }
        note("phone: ${Parent.kid["phone"]} status: ${Parent.status}")
        assertEquals("the supervisor can look at every right", listOf("admin", "battery", "install", "note", "place", "reader", "web").associateWith { "on" }, Parent.status["rights"]!!.jsonObject.mapValues { it.value.jsonPrimitive.content }.toSortedMap())
        // it changes when the page is left, or with the next round of the service
        until("the icon is blue now", 30_000) { sh("cmd package resolve-activity --brief -c android.intent.category.LAUNCHER $KIDS").lines().last().endsWith(".Boy") }
        sh("cmd statusbar expand-notifications")
        nap(1200)
        shot("notification")
        connected = true
    }

    // ---- the ten features --------------------------------------------------------------------------------------------
    @Test fun t10_lock() {
        Parent.lock(true)
        val ms = covered(locked, 15_000)
        assertTrue("a lock is there at once: $ms ms", ms < 6_000)
        shot("lock")
        ui.pressHome()
        holds("locked after home") { cover()?.says(locked) == true }
        ui.pressBack()
        holds("locked after back") { cover()?.says(locked) == true }
        ui.pressRecentApps()
        holds("locked after recents") { cover()?.says(locked) == true }
        home()
        sh("am start -a android.settings.SETTINGS")
        nap(600)
        covered(locked, 3_000)
        until("the settings are sent away", 6_000) { "settings" !in top() }
        sh("cmd statusbar expand-notifications")
        nap(1500)
        shot("lock-shade")
        assertTrue("the cover lies above the notifications too", cover()?.says(locked) == true)
        sh("cmd statusbar collapse")
        // a call is always possible
        tap(By.desc(t("اتصال", "Call")))
        free()
        nap(800)
        note("dialer: ${top()}")
        shot("lock-call")
        assertTrue(top(), "dialer" in top() || "contacts" in top() || "phone" in top())
        ui.pressHome()
        covered(locked, 5_000)
        // the screen goes dark and comes back
        ui.sleep()
        nap(1500)
        ui.wakeUp()
        nap(800)
        sh("wm dismiss-keyguard")
        covered(locked, 6_000)
        Parent.lock(false)
        free(8_000)
    }

    @Test fun t11_newApp() {
        sh("pm install -r /data/local/tmp/sample.apk")
        banner(t("التطبيق الجديد ينتظر", "The new app waits"), 20_000)
        shot("new-app-banner")
        until("the supervisor is asked", 15_000) { Parent.requests.any { it.text("pkg") == SAMPLE } }
        launch(SAMPLE)
        covered(t("ينتظر موافقة المشرف", "Waiting for the supervisor"), 5_000)
        nap(1200)
        shot("new-app")
        assertFalse("it was sent to the background: ${top()}", top().startsWith(SAMPLE))
        tap(homeKey)
        free(4_000)
        val r = Parent.requests.first { it.text("pkg") == SAMPLE }
        assertEquals("Sample", r.text("label"))
        Parent.answer(r.text("id")!!, true)
        banner("Sample", 12_000)
        shot("new-app-allowed")
        launch(SAMPLE)
        see("SAMPLE GAME")
        holds("the allowed app stays open", 3_500) { cover() == null && top().startsWith(SAMPLE) }
    }

    @Test fun t12_blockedApp() {
        launch(SAMPLE)
        see("SAMPLE GAME")
        Parent.app(SAMPLE, "no")
        covered(t("هذا التطبيق ممنوع", "This app is blocked"), 10_000)
        nap(1000)
        shot("blocked")
        assertFalse(top().startsWith(SAMPLE))
        tap(t("طلب السماح", "Ask to allow it"))
        until("the request arrives", 10_000) { Parent.requests.any { it.text("pkg") == SAMPLE } }
        covered(t("وصل الطلب إلى المشرف", "The supervisor has the request"), 6_000)
        shot("blocked-asked")
        ui.pressBack()
        free(4_000)
        repeat(3) {
            launch(SAMPLE)
            covered(t("وصل الطلب", "The supervisor has"), 4_000)
            nap(1_800)
            ui.pressHome()
            free(3_000) // the message goes with the home key
        }
        Parent.answer(Parent.requests.first { it.text("pkg") == SAMPLE }.text("id")!!, true)
        until("allowed", 12_000) { launch(SAMPLE); nap(1500); cover() == null && top().startsWith(SAMPLE) }
    }

    @Test fun t13_dailyLimit() {
        launch(SAMPLE)
        until("the phone reports its time", 60_000) { Parent.used > 0 }
        val min = Parent.used / 60 + 2
        val left = (min * 60 - Parent.used + 20) * 1000L
        note("used ${Parent.used} s, limit $min min")
        Parent.rules { copy(limit = Limit(true, List(7) { min })) }
        banner(t("من وقت اليوم", "left today"), 20_000)
        shot("limit-soon")
        covered(t("انتهى وقت اليوم", "Today's time is over"), left)
        nap(1200)
        shot("limit")
        assertFalse(top().startsWith(SAMPLE))
        // the child asks for more, the supervisor gives a little
        tap(t("طلب وقت إضافي", "Ask for extra time"))
        see(t("كم دقيقة إضافية؟", "How many more minutes?"))
        nap(600)
        shot("ask")
        tap(t("5 دقائق", "5 minutes"))
        tap(t("إرسال", "Send"))
        until("the request arrives", 10_000) { Parent.requests.any { it.text("kind") == "time" } }
        nap(1200)
        shot("asked")
        home()
        covered(t("الطلب ينتظر جواب المشرف", "Waiting for the supervisor's answer"), 5_000)
        shot("limit-asked")
        Parent.answer(Parent.requests.first { it.text("kind") == "time" }.text("id")!!, true, 1)
        banner(t("أضاف المشرف", "The supervisor added"), 10_000)
        shot("limit-more")
        free(3_000)
        launch(SAMPLE)
        holds("the added time runs", 3_000) { cover() == null }
        covered(t("انتهى وقت اليوم", "Today's time is over"), 70_000)
    }

    private fun window() = Parent.minute.let { listOf((it + 1435) % 1440, (it + 90) % 1440) }

    @Test fun t14_bedtime() {
        Parent.rules { copy(sleep = Sleep(true, List(7) { window() })) }
        covered(t("وقت النوم", "Bedtime"), 12_000)
        nap(800)
        shot("sleep")
        val clock = cover()!!.texts.firstOrNull { it == "Clock" || it == "الساعة" }
        note("clock on the cover: $clock ${cover()!!.texts}")
        if (clock != null) {
            tap(By.desc(clock))
            free(6_000)
            nap(1200)
            shot("sleep-clock")
            assertTrue(top(), "clock" in top())
            home()
            covered(t("وقت النوم", "Bedtime"), 5_000)
        }
        Parent.rules { copy(sleep = Sleep(false)) }
        free(8_000)
    }

    @Test fun t15_study() {
        Parent.app(SAMPLE, "ok")
        val (from, to) = window()
        Parent.rules { copy(study = Study(true, from, to, (0..6).toList())) }
        nap(2500)
        assertEquals("the home screen stays open", null, cover())
        launch(SAMPLE)
        covered(t("وقت الدراسة", "Study time"), 6_000)
        nap(800)
        shot("study")
        tap(homeKey)
        free(4_000)
        Parent.app(SAMPLE, "ok", study = true)
        nap(2500)
        launch(SAMPLE)
        see("SAMPLE GAME")
        holds("a study app works", 3_000) { cover() == null && top().startsWith(SAMPLE) }
        Parent.app(SAMPLE, "ok")
    }

    @Test fun t16_settings() {
        val open = listOf(
            "android.settings.SETTINGS" to "", "android.settings.WIFI_SETTINGS" to "", "android.settings.DISPLAY_SETTINGS" to "", "android.settings.SOUND_SETTINGS" to "", "android.settings.APPLICATION_DETAILS_SETTINGS" to " -d package:$SAMPLE",
        )
        val wrong = ArrayList<String>()
        for ((a, x) in open) {
            sh("am start -a $a$x")
            nap(3000)
            if (cover() != null) wrong += "closed: $a ${cover()}"
            if ("DETAILS" in a) shot("settings-other-app")
            home()
            until("no cover", 4_000) { cover() == null || find(t("رجوع", "Back"))?.click() == null }
        }
        val closed = listOf(
            "access" to "-a android.settings.ACCESSIBILITY_SETTINGS", "our-page" to "-a android.settings.APPLICATION_DETAILS_SETTINGS -d package:$KIDS", "uninstall" to "-a android.intent.action.DELETE -d package:$KIDS",
            "vpn" to "-a android.settings.VPN_SETTINGS", "developer" to "-a android.settings.APPLICATION_DEVELOPMENT_SETTINGS", "admins" to "-n com.android.settings/.Settings\$DeviceAdminSettingsActivity",
            "erase" to "-n com.android.settings/.Settings\$FactoryResetActivity", "users" to "-a android.settings.USER_SETTINGS",
        )
        sh("settings put global development_settings_enabled 1")
        for ((name, cmd) in closed) {
            // on the older versions this page does not exist until somebody has pressed the build number seven times
            if (name == "developer" && sdk < 28) sh("pm enable com.android.settings/com.android.settings.Settings\$DevelopmentSettingsActivity")
            // the question about removing an app only comes for a caller with a name, and root has none
            val said = sh(if (name == "uninstall") "su 2000 am start $cmd" else "am start $cmd")
            if ("Error" in said || "Exception" in said) {
                note("not on this phone: $name")
                continue
            }
            val ms = runCatching { covered(page, 6_000) }.getOrNull()
            nap(1600)
            shot("guard-$name")
            if (ms == null) {
                note(ui.executeShellCommand("logcat -d -t 400").lines().filter { "ActivityTaskManager" in it || "ActivityManager" in it }.takeLast(6).joinToString("\n"))
                // the older versions know the page for erasing under another name, so there it is opened by hand, see below; and a phone for one person has no page for users
                if ((name == "erase" && sdk <= 29 || name == "developer" && sdk < 28 || name == "users") && "launcher" in top()) note("not on this phone: $name") else wrong += "open: $name ${top()}"
            } else note("guard $name after $ms ms, now ${top()}")
            find(t("رجوع", "Back"))?.click()
            nap(1200)
            if (cover() != null) {
                wrong += "stays covered: $name ${cover()}"
                find(t("رجوع", "Back"))?.click()
                nap(1500)
            }
            home()
            nap(600)
        }
        assertEquals("", wrong.joinToString("\n"))
        until("the supervisor hears of it", 10_000) { Parent.events("guard").isNotEmpty() }
    }

    /** As a child would look for it: through the first page of the settings. */
    @Test fun t17_settingsByHand() {
        sh("am start -a android.settings.SETTINGS")
        nap(1500)
        val name = java.util.regex.Pattern.compile("Accessibility|إمكانية الوصول|إمكانية الدخول|تسهيل الاستخدام|تسهيلات|سهولة الاستخدام|سهولة الوصول")
        tap(By.text(name))
        covered(page, 6_000)
        // once is enough, also while that page is still on its way out
        tap(t("رجوع", "Back"))
        free(6_000)
        nap(1200)
        // the way to erasing the phone
        sh("am start -a android.settings.SETTINGS --activity-clear-task")
        nap(1500)
        tap(By.text(java.util.regex.Pattern.compile("System|النظام")))
        nap(1000)
        find(t("خيارات متقدمة", "Advanced"))?.click() ?: find(t("إعدادات متقدمة", "Advanced"))?.click()
        shot("system")
        tap(By.text(java.util.regex.Pattern.compile("Reset options|Reset|خيارات إعادة الضبط|خيارات إعادة التعيين|خيارات إعادة ضبط.*|إعادة الضبط|إعادة التعيين")))
        covered(page, 6_000)
        nap(1500)
        shot("guard-by-hand")
        tap(t("رمز المشرف", "Supervisor code"))
        see(t("قسم المشرف", "Supervisor section"))
        type(Parent.code)
        see(section, 8_000)
        shot("section")
        // while the section is open the same page works
        sh("am start -a android.settings.ACCESSIBILITY_SETTINGS")
        nap(1000)
        holds("open for the supervisor", 3_000) { cover() == null }
        launch(KIDS)
        tap(section)
        nap(1000)
        sh("am start -a android.settings.ACCESSIBILITY_SETTINGS")
        covered(page, 6_000)
        home()
    }

    private fun lookup(host: String): List<String>? = runCatching { InetAddress.getAllByName(host).mapNotNull { it.hostAddress } }.onFailure { note("$host: ${it.message}") }.getOrNull().also { note("$host → $it") }

    @Test fun t18_websites() {
        assertEquals("an unsuitable site does not exist", null, lookup("nudity.testcategory.com"))
        assertTrue("others do", lookup("example.com")!!.isNotEmpty())
        assertEquals("safe search", lookup("forcesafesearch.google.com")!!.first { ':' !in it }, lookup("www.google.com")!!.first { ':' !in it })
        Parent.rules { copy(web = Web(block = listOf("example.org"), allow = emptyList())) }
        until("a site of the family's list", 15_000) { nap(1500); lookup("www.example.org") == null }
        Parent.rules { copy(web = Web(on = false)) }
        until("without the filter everything opens", 20_000) { nap(1500); !lookup("nudity.testcategory.com").isNullOrEmpty() }
        Parent.rules { copy(web = Web()) }
        // Java keeps an address for two seconds
        until("and with it no more", 25_000) { nap(2500); lookup("nudity.testcategory.com") == null && Parent.off?.isEmpty() == true }
    }

    @Test fun t19_place() {
        console("geo fix 44.3661 33.3152")
        val before = Parent.kid["place"]
        Parent.locate()
        until("the place arrives", 110_000) { nap(1000); Parent.kid["place"].let { it is JsonObject && it != before } }
        note("place: ${Parent.kid["place"]}")
    }

    @Test fun t20_call() {
        Parent.lock(true)
        covered(locked)
        console("gsm call 5551234")
        free(12_000)
        nap(1200)
        shot("call")
        note("ringing: ${top()}")
        console("gsm cancel 5551234")
        covered(locked, 60_000)
    }

    @Test fun t21_code() {
        Parent.lock(true)
        covered(locked)
        tap(By.desc(t("رمز المشرف", "Supervisor code")))
        see(t("قسم المشرف", "Supervisor section"))
        free(4_000)
        nap(600)
        shot("code")
        type("000000")
        see(t("الرمز غير صحيح.", "Wrong code."), 5_000)
        val code = Parent.code
        // the code of the test before is used up; the next one comes within two minutes
        if (runCatching { type(code); see(section, 5_000) }.isFailure) {
            until("a new code", 125_000) { nap(2000); Parent.code != code }
            type(Parent.code)
            see(section, 5_000)
        }
        tap(t("فتح", "Unlock"))
        until("the server knows", 10_000) { Parent.kid["lock"] !is JsonObject }
        tap(section)
        home()
        holds("free", 2_500) { cover() == null }
    }

    @Test fun t22_float() {
        launch(SAMPLE)
        tap("FLOAT")
        nap(2500)
        shot("float")
        val small = "mode=pinned" in ui.executeShellCommand("dumpsys activity activities") || "WINDOWING_MODE_PINNED" in ui.executeShellCommand("dumpsys activity activities") || "pinned" in ui.executeShellCommand("dumpsys activity activities")
        note("floating: $small")
        Parent.app(SAMPLE, "no")
        nap(6000)
        shot("float-closed")
        val left = ui.findObjects(By.pkg(SAMPLE)).size
        val hidden = overs().any { !it.big }
        note("left: $left hidden: $hidden top: ${top()}")
        assertTrue("a floating window of a blocked app is gone or hidden", left == 0 || hidden)
        Parent.app(SAMPLE, "ok")
    }

    @Test fun t23_report() {
        val r = Parent.report()
        note("report: ${r.toString().take(700)}")
        until("the sample app is in the report", 40_000) { nap(1500); SAMPLE in Parent.report().toString() }
        assertTrue(Parent.used > 60)
    }

    /** A child who finds a way to switch the service off: the supervisor hears of it, and a closed phone still closes. */
    @Test fun t24_readerOff() {
        val n = Parent.events("off").size
        sh("settings put secure enabled_accessibility_services null")
        until("the supervisor hears of it", 40_000) { nap(1000); Parent.events("off").size > n && "reader" in Parent.off.orEmpty() }
        Parent.lock(true)
        until("the screen goes dark", 40_000) { !ui.isScreenOn }
        Parent.lock(false)
        ui.wakeUp()
        sh("wm dismiss-keyguard")
        sh("settings put secure enabled_accessibility_services $KIDS/$KIDS.Guard")
        until("it works again", 40_000) { nap(1000); Parent.off?.isEmpty() == true }
    }

    /** Some makers let no app open a page from the background; a phone without a dialler behaves the same. Then the home screen, and nothing but it, is open for a moment. */
    @Test fun t25_detour() {
        val dialer = sh("cmd package resolve-activity --brief -a android.intent.action.DIAL").lines().last().substringBefore('/')
        assumeTrue(dialer, "." in dialer && " " !in dialer)
        val call = By.desc(t("اتصال", "Call"))
        Parent.lock(true)
        covered(locked)
        see(call)
        nap(1_500)
        // without a dialler the button would not be there from the beginning, so the dialler goes when the lock is on the screen
        sh("pm disable-user --user 0 $dialer")
        try {
            tap(call)
            holds("the app gets time to open", 3_000) { cover()?.says(locked) == true }
            free(12_000)
            banner(t("من الشاشة الرئيسية", "from the home screen"), 3_000)
            shot("detour")
            assertTrue(top(), "launcher" in top())
            launch(SAMPLE)
            nap(3_000)
            assertFalse("no app opens now: ${top()}", top().startsWith(SAMPLE))
            covered(locked, 20_000)
        } finally {
            sh("pm enable $dialer")
        }
    }

    /** The supervisor's app speaks to the phone directly; the server only hears of it at the same time. */
    @Test fun t26_straightToThePhone() {
        fun order(on: Boolean): Long {
            var at: Long? = null
            until("the line is open", 10_000) { Parent.order(on).also { at = it } != null }
            return at!!
        }
        Parent.join()
        try {
            val one = order(true)
            val ms = covered(locked, 5_000)
            until("the phone says that it follows", 3_000) { Parent.followed == one }
            assertTrue("without the server it is there at once: $ms ms", ms < 2_500)
            holds("a server that has not heard of it does not open the phone", 4_000) { cover()?.says(locked) == true }
            Parent.tell(true, one)
            holds("nor does its own word change anything", 2_000) { cover()?.says(locked) == true }
            val two = order(false)
            free(3_000)
            Parent.tell(false, two)
            // an order from before arrives late
            Parent.order(true, one)
            holds("an old order does nothing", 3_000) { cover() == null }
            // the phone lies there with a dark screen
            ui.sleep()
            nap(2_500)
            val three = order(true)
            until("it hears it in the dark too", 10_000) { Parent.followed == three }
            ui.wakeUp()
            sh("wm dismiss-keyguard")
            covered(locked, 2_500)
            Parent.tell(true, three)
            Parent.tell(false, order(false))
            free(5_000)
        } finally {
            Parent.leave()
        }
    }

    private fun shorts(on: Boolean) {
        Parent.rules { copy(approve = false, shorts = if (on) listOf("yt") else emptyList()) }
        nap(2_500)
    }
    private val noShorts = t("شورتس ممنوعة", "Shorts are blocked")

    /** The row on the first page and the long videos stay; the page that plays the short ones goes. */
    @Test fun t27_shorts() {
        shorts(false)
        put("tube")
        launch(TUBE)
        see("LONG VIDEOS")
        tap("Shorts")
        see("SHORT VIDEO")
        holds("without the rule it plays", 3_000) { has(By.text("SHORT VIDEO")) && overs().isEmpty() }
        shorts(true)
        until("with the rule it ends", 5_000) { has(By.text("LONG VIDEOS")) }
        nap(6_000)
        holds("the first page stays with its row of short videos", 4_000) { has(By.text("LONG VIDEOS")) && overs().isEmpty() }
        tap("Shorts")
        until("the short video is gone", 4_000) { has(By.text("LONG VIDEOS")) && !has(By.text("SHORT VIDEO")) }
        banner(noShorts, 2_000)
        shot("shorts")
        assertTrue("the app itself stays open: ${top()}", top().startsWith(TUBE))
        nap(6_000)
        tap("OTHER NAMES")
        until("the chosen tab is enough", 4_000) { has(By.text("LONG VIDEOS")) && !has(By.text("NEW PLAYER")) }
        launch(KIDS)
        tap(By.desc(t("قواعد اليوم", "Today's rules")))
        see(part("Shorts").let { if (arabic) part("شورتس") else it }, 6_000)
        shot("shorts-rule")
        home()
        sh("pm uninstall $TUBE")
    }

    @Test fun t28_shortsInABrowser() {
        shorts(true)
        put("web")
        launch(WEB)
        see(part("example.com"))
        tap("LONG")
        holds("a long video stays", 3_000) { has(part("watch?v=")) && overs().isEmpty() }
        tap("SHORT")
        until("one page back", 5_000) { has(part("watch?v=")) }
        banner(noShorts, 2_000)
        shot("shorts-browser")
        assertTrue("the browser stays open: ${top()}", top().startsWith(WEB))
        home()
        sh("pm uninstall $WEB")
    }

    /** Some makers' home screens ask by themselves whether an app shall go; no page of the system is seen then. */
    @Test fun t29_removedFromTheHomeScreen() {
        shorts(false)
        val before = sh("cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME").lines().last()
        fun told() = Parent.events("guard").count { it["data"]?.jsonObject?.text("what") == "remove" }
        put("home")
        try {
            sh("cmd package set-home-activity $DESK/com.familya.sample.Desk")
            home()
            see("DESK")
            nap(22_000) // the app looks for another home screen every 20 seconds
            for (i in 0..1) {
                holds("the icon itself is no question", 2_000) { cover() == null }
                val icon: UiObject2 = ui.findObjects(By.text(app))[i]
                icon.longClick()
                val ms = covered(page, 5_000)
                note("asked for removal, closed after $ms ms")
                nap(1_500)
                shot("desk-$i")
                tap(t("رجوع", "Back"))
                free(4_000)
                see("DESK")
                assertFalse("the question is gone", has(By.text(java.util.regex.Pattern.compile("(?i)uninstall|إلغاء التثبيت"))))
            }
            until("the supervisor is told", 10_000) { told() > 0 }
        } finally {
            sh("cmd package set-home-activity $before")
            home()
            sh("pm uninstall $DESK")
        }
    }

    /** YouTube and Chrome themselves change with every version, so this only writes down what is seen on this phone. */
    @Test fun t2a_realOnes() {
        val short = "https://www.youtube.com/shorts/J5o0XleYc1w"
        shorts(false)
        for (pkg in listOf("com.google.android.youtube", "com.android.chrome")) {
            if ("package:$pkg" !in sh("pm list packages $pkg")) { note("REAL $pkg: not on this phone"); continue }
            note("REAL $pkg ${ui.executeShellCommand("dumpsys package $pkg").lines().firstOrNull { "versionName=" in it }?.trim()}")
            if (sdk >= 33) sh("pm grant $pkg android.permission.POST_NOTIFICATIONS") // so it does not ask
            fun watch(name: String) {
                sh("am start -a android.intent.action.VIEW -d $short $pkg")
                val out = soon(18_000) { line(noShorts) }
                note("REAL $pkg $name: led out: $out, now ${top()}")
                runCatching { note("REAL parts: " + ui.findObjects(By.res(java.util.regex.Pattern.compile(".*:id/.*(reel|short|url_bar).*"))).take(12).joinToString { "${it.resourceName.substringAfter('/')} ${it.visibleBounds.toShortString()} ${it.text ?: ""}" }) }
                shot("real-${pkg.substringAfterLast('.')}-$name")
                home()
            }
            watch("open")
            shorts(true)
            watch("closed")
            if ("youtube" in pkg) runCatching {
                // its own button in the bar at the bottom
                sh("am force-stop $pkg")
                launch(pkg)
                fun tab() = ui.findObjects(By.pkg(pkg)).firstOrNull { it.contentDescription?.toString()?.startsWith("Shorts") == true || it.text == "Shorts" }
                soon(15_000) { tab() != null }
                note("REAL tab: ${tab()?.let { "${it.className} ${it.resourceName} “${it.text}” “${it.contentDescription}” ${it.visibleBounds.toShortString()} selected=${it.isSelected}" }}")
                shot("real-youtube-first")
                tab()?.click()
                val out = soon(8_000) { line(noShorts) }
                note("REAL $pkg tab: led out: $out, now ${top()}")
                shot("real-youtube-tab")
                home()
            }.onFailure { note("REAL tab: $it") }
            shorts(false)
        }
    }

    /** A new version comes from the supervisor's phone. Up to Android 11 the phone asks whoever holds it. */
    @Test fun t2b_newVersion() {
        val before = version(KIDS)
        Parent.newVersion()
        if (sdk < 31) {
            until("the phone asks", 90_000) { Parent.status.text("update") == "ask" }
            sh("cmd statusbar expand-notifications")
            nap(1_200)
            shot("new-version")
            tap(part(t("إصدار جديد من فاميليا", "New version of Familya")))
            nap(1_500)
            shot("new-version-question")
            tap(id("ok_button", "button1"))
        }
        until("the new version is there", 120_000) { version(KIDS) == "99" }
        until("and it works", 90_000) { nap(700); Parent.status.text("build") == "99" && Parent.off?.isEmpty() == true }
        note("from version $before to ${version(KIDS)}")
        assertEquals("nothing more to do", null, Parent.status.text("update"))
        Parent.lock(true)
        covered(locked, 10_000)
        Parent.lock(false)
        free(8_000)
        sh("cmd statusbar collapse")
    }

    @Test fun t30_otherPages() {
        launch(KIDS)
        see(t("طلب وقت إضافي", "Ask for extra time"))
        nap(600)
        shot("kid-home")
        tap(By.desc(t("قواعد اليوم", "Today's rules")))
        nap(700)
        shot("kid-day")
        tap(t("ماذا يرى المشرف؟", "What does the supervisor see?"))
        nap(700)
        shot("kid-seen")
        home()
        // for the test after the restart
        Parent.lock(true)
        covered(locked)
    }

    private companion object { var connected = false }
}
