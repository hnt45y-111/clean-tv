package com.mishha.scan

import android.app.Application
import android.graphics.Bitmap
import androidx.activity.compose.setContent
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import com.mishha.scan.core.*
import com.mishha.scan.data.AppDb
import com.mishha.scan.data.Doc
import com.mishha.scan.data.Folder
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import kotlinx.coroutines.runBlocking
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.unit.dp

/** The app without the native libraries (OpenCV / Tesseract are not loaded on the JVM). */
class ShotApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Prefs.init(this); License.init(); Storage.init(this); PDFBoxResourceLoader.init(this)
        val thumb = File(Storage.docsDir, "t.jpg").also { File("src/test/resources/page.jpg").copyTo(it, true) }
        runBlocking {
            val dao = AppDb.get(this@ShotApp).dao()
            val f = dao.insertFolder(Folder(name = "فواتير"))
            dao.insert(Doc(title = "فاتورة - 2026/12/05", folderId = f, pageCount = 2, thumbPath = thumb.path, ocrState = 1, named = true, sizeBytes = 812_000))
            dao.insert(Doc(title = "عقد إيجار - 2026/11/20", pageCount = 5, thumbPath = thumb.path, ocrState = 1, favorite = true, sizeBytes = 2_400_000))
            dao.insert(Doc(title = "هوية - 2026/10/02", pageCount = 1, thumbPath = thumb.path, ocrState = 0, sizeBytes = 350_000))
        }
    }
}

/** Screenshots of the real screens (Robolectric native graphics), for a visual check of design, RTL and dark mode. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = ShotApp::class, qualifiers = "w393dp-h852dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class UiShotTest {
    @get:Rule val rule = createAndroidComposeRule<MainActivity>()
    private val out = File("build/test-out/ui").apply { mkdirs() }

    private fun shot(name: String) {
        rule.waitForIdle()
        val v = rule.activity.window.decorView
        val bmp = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        rule.runOnUiThread { v.draw(android.graphics.Canvas(bmp)) }
        File(out, "$name.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @Test fun screens() {
        shot("1-home")
        rule.onNodeWithText("الأدوات").performClick(); shot("2-tools")
        rule.onNodeWithText("الإعدادات").performClick(); shot("3-settings")
        rule.runOnUiThread { Prefs.setTheme(ThemeMode.DARK) }
        rule.onNodeWithText("مستنداتي").performClick(); shot("4-home-dark")
        rule.runOnUiThread { Prefs.setTheme(ThemeMode.LIGHT); Prefs.setLang(LangMode.EN) }
        shot("5-home-en")
        rule.runOnUiThread { Prefs.setLang(LangMode.AR) }
        rule.onNodeWithText("الإعدادات").performClick()
        rule.onNodeWithText("مسحة Pro").performClick(); shot("6-pro")

        // review with the colour controls open
        val page = File(Storage.docsDir, "r.jpg").also { File("src/test/resources/page.jpg").copyTo(it, true) }
        rule.runOnUiThread {
            com.mishha.scan.ui.ScanSession.pages += com.mishha.scan.data.DraftPage(page, null, 0, "enhanced;b=10;c=20;s=30;k=40", page)
            com.mishha.scan.ui.ScanSession.pages += com.mishha.scan.data.DraftPage(page, null, 0, "enhanced", page)
            rule.activity.setContent {
                com.mishha.scan.ui.MishhaTheme {
                    com.mishha.scan.ui.ReviewScreen(androidx.navigation.compose.rememberNavController(), com.mishha.scan.data.Repo(rule.activity.applicationContext))
                }
            }
        }
        shot("7-review-colours")
        rule.onNodeWithText("سحري").assertExists()
        rule.onNodeWithText("التباين").assertExists()

        // signatures and stamps, with an incoming-mail stamp
        rule.runOnUiThread {
            com.mishha.scan.ui.Stamps.saveInbox(com.mishha.scan.ui.InboxStamp("", "مديرية التربية - بغداد الكرخ الأولى"))
            rule.activity.setContent { com.mishha.scan.ui.MishhaTheme { com.mishha.scan.ui.SignaturesScreen(androidx.navigation.compose.rememberNavController()) } }
        }
        rule.waitForIdle(); Thread.sleep(300); shot("8-stamps")
        rule.onNodeWithText("ختم وارد جديد").assertExists()
        rule.onNodeWithText("أرشفت").assertExists()
    
        // font choice for stamps
        rule.runOnUiThread {
            rule.activity.setContent { com.mishha.scan.ui.MishhaTheme { androidx.compose.material3.Surface { androidx.compose.foundation.layout.Column(androidx.compose.ui.Modifier.padding(16.dp)) {
                com.mishha.scan.ui.FontPicker("ruqaa") {}
            } } } }
        }
        shot("9-fonts")

        // the document viewer and its edit mode
        for ((name, edits) in listOf("sample.docx" to "a-word", "sample.xlsx" to "b-excel", "sample.pptx" to "c-slides")) {
            val f = File(Storage.tmpDir, "open-$name").also { File("src/test/resources/office/$name").copyTo(it, true) }
            rule.runOnUiThread {
                com.mishha.scan.ui.OfficeSession.name = "تقرير.${name.substringAfter('.')}"
                com.mishha.scan.ui.OfficeSession.uri = null
                com.mishha.scan.ui.OfficeSession.file = f
                rule.activity.setContent { com.mishha.scan.ui.MishhaTheme { com.mishha.scan.ui.OfficeScreen(androidx.navigation.compose.rememberNavController()) } }
            }
            rule.waitForIdle()
            Thread.sleep(1000); rule.waitForIdle(); shot("10$edits-view")
            rule.onNodeWithText("تعديل").performClick()
            rule.waitForIdle(); Thread.sleep(300); shot("10$edits-edit")
        }
    }
}
