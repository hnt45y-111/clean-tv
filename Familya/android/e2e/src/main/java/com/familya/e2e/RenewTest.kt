package com.familya.e2e

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertFalse
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters

/** A new version of the supervisor's app is there, and the app brings it by itself. */
@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class RenewTest {
    @get:Rule val look = Look()
    private val ready = t("إصدار جديد جاهز", "A new version is ready")
    private val update = t("تحديث إلى 99", "Update to 99")

    @Test fun v1_newVersion() {
        sh("am force-stop $PARENTS")
        launch(PARENTS)
        see(ready, 75_000)
        shot("sup-new")
        tap(ready)
        nap(700)
        shot("sup-updates")
        tap(update)
        if (soon(3_000) { has(By.text(t("السماح بالتثبيت", "Allow installing"))) }) {
            shot("sup-allow")
            tap(t("التالي", "Next"))
            nap(1_500)
            tap(By.checkable(true))
            nap(1_200)
            // newer versions start the app again here
            until("back in the app", 10_000) { if (top().startsWith(PARENTS)) true else { ui.pressBack(); nap(900); false } }
            nap(1_500)
            shot("sup-allowed")
            if (!has(By.text(update))) tap(ready)
            tap(update)
        } else note("it was allowed already")
        if (sdk < 31) {
            val yes = id("ok_button", "button1")
            until("the phone asks", 60_000) { has(yes) && !top().startsWith(PARENTS) }
            shot("sup-new-question")
            tap(yes)
        }
        until("the new version is there", 120_000) { version(PARENTS) == "99" }
        nap(2_500)
        launch(PARENTS)
        see(t("أجهزة العائلة", "Family devices"), 20_000)
        nap(1_500)
        shot("sup-renewed")
        tap(t("الإعدادات", "Settings"))
        tap(t("التحديثات", "Updates"))
        nap(800)
        shot("sup-renewed-page")
        see(part("99"))
        assertFalse("nothing newer for this phone", ui.findObjects(By.text(update)).size > 1)
    }
}
