package com.familya.e2e

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters

/** After the phone was switched off and on: the lock holds, also without a connection. In the end the supervisor lets the phone go. */
@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class RebootTest {
    @get:Rule val look = Look()

    @Test fun r1_stillLocked() {
        // until the system has started the reader, the app switches the screen off; a child would switch it on again
        until("locked", 120_000) {
            if (!ui.isScreenOn) {
                note("the screen is dark")
                ui.wakeUp()
                sh("wm dismiss-keyguard")
            }
            cover()?.says(t("الجهاز مقفل", "Phone is locked")) == true
        }
        shot("after-restart")
        until("everything works again", 60_000) { nap(1000); Parent.off?.isEmpty() == true }
        until("the supervisor reads of the restart", 60_000) { nap(1000); Parent.events("up").isNotEmpty() }
        Parent.lock(false)
        free(20_000)
    }

    @Test fun r2_disconnect() {
        launch(KIDS)
        tap(By.desc(t("قواعد اليوم", "Today's rules")))
        tap(t("قسم المشرف", "Supervisor section"))
        nap(800)
        assertFalse("the section is closed after a restart", has(By.text(t("إعدادات الهاتف", "Phone settings"))))
        val code = Parent.code
        type(code)
        if (runCatching { see(t("إعدادات الهاتف", "Phone settings"), 5_000) }.isFailure) {
            until("a new code", 125_000) { nap(2000); Parent.code != code }
            type(Parent.code)
            see(t("إعدادات الهاتف", "Phone settings"), 5_000)
        }
        tap(t("فصل الهاتف", "Disconnect"))
        nap(800)
        shot("leave")
        tap(t("فصل", "Disconnect"))
        see(t("ربط الهاتف", "Connect the phone"), 20_000)
        shot("left")
        home()
        nap(2500)
        assertFalse("the service is off", KIDS in sh("settings get secure enabled_accessibility_services"))
        assertFalse("the phone is no longer managed", "$KIDS/" in ui.executeShellCommand("dumpsys device_policy").substringBefore("Encryption Status"))
        val icon = sh("cmd package resolve-activity --brief -c android.intent.category.LAUNCHER $KIDS").lines().last()
        assertTrue("the orange icon is back: $icon", icon.endsWith(".New"))
        assertTrue("the server knows", Parent.kid["phone"].toString() == "null")
        assertTrue("it can be removed now", "Success" in sh("pm uninstall $KIDS"))
    }
}
