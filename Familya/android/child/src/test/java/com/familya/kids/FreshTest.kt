package com.familya.kids

import android.app.Notification
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Looper
import androidx.test.core.app.ApplicationProvider
import com.familya.core.Installed
import com.familya.core.Parcel
import com.familya.core.Renewal
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.security.MessageDigest

/** A new version comes from the supervisor's phone. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], application = TestKids::class)
class FreshTest {
    private val app = ApplicationProvider.getApplicationContext<TestKids>()
    private val fresh get() = app.fresh
    private val server = MockWebServer()
    private val apk = ByteArray(200_000) { (it * 31).toByte() }
    private val pm = shadowOf(app.packageManager)
    private fun file(body: ByteArray = apk) = server.enqueue(MockResponse().setBody(Buffer().write(body)))
    private fun parcel(code: Int = 99, sha: String = MessageDigest.getInstance("SHA-256").digest(apk).joinToString("") { "%02x".format(it) }) = Parcel(code, "9.9", server.url("/kids-$code.apk").toString(), apk.size.toLong(), sha)
    private fun until(what: String, ok: () -> Boolean) {
        for (i in 0 until 600) {
            shadowOf(Looper.getMainLooper()).idle()
            if (ok()) return
            Thread.sleep(5)
        }
        throw AssertionError("$what; ${fresh.renewal.step} ${fresh.renewal.trouble}")
    }
    private fun wish(code: Int) {
        app.fake.update = code
        app.fake.updateAt++
        app.brain.hurry()
    }
    private val sessions get() = app.packageManager.packageInstaller.mySessions
    private val told get() = app.fake.sent("sync").last().getValue("status").jsonObject["update"]?.jsonPrimitive?.content

    @Before fun pairs() {
        runBlocking { app.brain.pair("48205713") }
        shadowOf(Looper.getMainLooper()).idle()
    }
    @After fun end() = runCatching { server.shutdown() }.let {}

    @Test fun nothingHappensWithoutAWish() {
        wish(BuildConfig.VERSION_CODE)
        until("the wish has arrived") { app.brain.kid!!.want.updateAt == 1L }
        assertNull(fresh.word)
        assertTrue(app.fake.sent("update-kids").isEmpty())
    }

    @Test fun thePhoneHasToAllowIt() {
        pm.setCanRequestPackageInstalls(false)
        app.fake.parcel = parcel()
        wish(99)
        until("the supervisor reads why nothing happens") { fresh.word == "right" }
        app.brain.hurry(true)
        until("also on the other phone") { told == "right" }
        assertTrue(app.fake.sent("update-kids").isEmpty())
    }

    @Test fun fetchesAndHandsItOver() {
        pm.setCanRequestPackageInstalls(true)
        app.fake.parcel = parcel()
        file()
        wish(99)
        until("Android has the file") { fresh.renewal.step == Renewal.Step.Install && sessions.isNotEmpty() }
        assertEquals(app.packageName, sessions.single().appPackageName)
        assertEquals("load", fresh.word)
        // an older phone asks whoever holds it
        val ask = Intent("the question")
        Installed().onReceive(app, Intent().putExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_PENDING_USER_ACTION).putExtra(Intent.EXTRA_INTENT, ask))
        until("the question waits in a notification") { shadowOf(app.getSystemService(NotificationManager::class.java)).allNotifications.any { it.extras.getString(Notification.EXTRA_TITLE) == app.getString(R.string.renew_title) } }
        until("and the supervisor knows") { told == "ask" }
        Installed().onReceive(app, Intent().putExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE_CONFLICT))
        until("another signature is not taken") { told == "fail" }
    }

    @Test fun aBrokenFileIsNotInstalled() {
        pm.setCanRequestPackageInstalls(true)
        app.fake.parcel = parcel(sha = "00")
        file()
        wish(99)
        until("it is refused") { fresh.word == "fail" }
        assertEquals("file", fresh.renewal.trouble)
        assertTrue(sessions.isEmpty())
        // it is not tried again at once, only when the supervisor asks again
        app.brain.hurry()
        until("a round") { app.brain.trouble == null }
        assertEquals(1, app.fake.sent("update-kids").size)
        app.fake.parcel = parcel()
        file()
        wish(99)
        until("now it comes") { fresh.renewal.step == Renewal.Step.Install }
    }
}
