package com.familya.kids

import android.app.ActivityManager
import android.content.ComponentName
import android.content.IntentFilter
import android.os.PowerManager
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowBuild

/** What is believed about the work in the background on phones that keep it to themselves. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], application = TestKids::class)
class RightsTest {
    private val app = ApplicationProvider.getApplicationContext<TestKids>()
    private fun phone(maker: String): Device {
        ShadowBuild.setManufacturer(maker)
        ShadowBuild.setBrand(maker)
        return Device(app).also { it.brain = app.brain }
    }
    private fun listed(yes: Boolean) = shadowOf(app.getSystemService(PowerManager::class.java)).setIgnoringBatteryOptimizations(app.packageName, yes)

    @Test fun anOrdinaryPhoneIsTakenAtItsWord() {
        val d = phone("Google")
        assertEquals(Right.Off, d.right(Shield.Battery))
        repeat(3) { d.batteryAsked() }
        assertEquals(Right.Off, d.right(Shield.Battery))
        assertFalse(d.works(Shield.Battery))
        listed(true)
        assertEquals(Right.On, d.right(Shield.Battery))
        assertEquals("only the way for new versions", listOf("install"), d.extras().map { it.key })
        assertEquals(Right.Off, d.extras()[0].right)
        shadowOf(app.packageManager).setCanRequestPackageInstalls(true)
        assertEquals(Right.On, d.extras()[0].right)
    }

    @Test fun xiaomiDoesNotTellSoTheStepEndsWhenItsPageWasOpened() {
        val d = phone("Xiaomi")
        assertEquals(Right.Off, d.right(Shield.Battery))
        d.batteryAsked()
        assertEquals(Right.Opened, d.right(Shield.Battery))
        assertTrue("nothing is missing any more", d.works(Shield.Battery))
        assertEquals("also after the app was started again", Right.Opened, phone("Redmi").right(Shield.Battery))
        shadowOf(app.getSystemService(ActivityManager::class.java)).setBackgroundRestricted(true)
        assertEquals("switched off by hand", Right.Off, d.right(Shield.Battery))
    }

    @Test fun someSayNoWhileTheyAreInTheBackground() {
        val d = phone("HONOR")
        d.batteryAsked()
        assertEquals("once is not enough here", Right.Off, d.right(Shield.Battery))
        listed(true)
        assertEquals(Right.On, d.right(Shield.Battery))
        listed(false)
        assertEquals("it has said yes before", Right.Opened, d.right(Shield.Battery))
    }

    @Test fun whatXiaomiHasBesides() {
        val pm = shadowOf(app.packageManager)
        for (page in listOf("com.miui.securitycenter/com.miui.permcenter.autostart.AutoStartManagementActivity", "com.miui.securitycenter/com.miui.permcenter.permissions.PermissionsEditorActivity", "com.miui.powerkeeper/.ui.HiddenAppsConfigActivity"))
            pm.addActivityIfNotPresent(ComponentName.unflattenFromString(page)!!)
        pm.addIntentFilterForActivity(ComponentName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity"), IntentFilter("miui.intent.action.APP_PERM_EDITOR"))
        val d = phone("Xiaomi")
        assertEquals("the question about the battery leads to the same page", listOf("auto", "popups", "install"), d.extras().map { it.key })
        assertEquals(Right.Off, d.extras()[0].right)
        listed(true)
        assertEquals(listOf("saver", "auto", "popups", "install"), d.extras().map { it.key })
        d.opened("saver")
        d.opened("auto")
        assertEquals(listOf(Right.Opened, Right.Opened), d.extras().take(2).map { it.right })
        assertEquals(listOf("install"), phone("samsung").extras().map { it.key })
    }
}
