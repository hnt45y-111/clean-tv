package com.mishha.scan

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.test.core.app.ApplicationProvider
import com.mishha.scan.core.Prefs
import com.mishha.scan.core.Storage
import com.mishha.scan.data.ARCHIVE_FOLDER
import com.mishha.scan.data.Doc
import com.mishha.scan.data.Repo
import com.mishha.scan.image.Imaging
import com.mishha.scan.pdf.Overlay
import com.mishha.scan.pdf.PdfEdit
import com.mishha.scan.ui.*
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.time.LocalDate

/** Stamps, signatures and the page editor: drawing, ink, placement in an Arabic (right-to-left) layout, archive. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class, qualifiers = "w393dp-h852dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class StampTest {
    @get:Rule val rule = createComposeRule()
    private lateinit var ctx: Context
    private val out = File("build/test-out/stamps").apply { mkdirs() }

    @Before fun setUp() {
        ctx = ApplicationProvider.getApplicationContext()
        Prefs.init(ctx); Storage.init(ctx)
    }

    private fun load(f: File): Bitmap = BitmapFactory.decodeFile(f.path)
    private fun redPixels(b: Bitmap, y0: Float, y1: Float): Int {
        var n = 0
        for (y in (b.height * y0).toInt() until (b.height * y1).toInt() step 2) for (x in 0 until b.width step 2) {
            val c = b.getPixel(x, y); val a = c ushr 24; val r = (c shr 16) and 255; val g = (c shr 8) and 255; val bl = c and 255
            if (a > 120 && r > 140 && g < 90 && bl < 90) n++
        }
        return n
    }

    @Test fun stampsAreDrawn() {
        val tpl = Stamps.saveInbox(InboxStamp("", "مديرية التربية في بغداد / الكرخ الأولى"))
        assertEquals(tpl, Stamps.inboxList().first())
        val f = Stamps.pressInbox(ctx, tpl, LocalDate.of(2026, 12, 13), "125")
        f.copyTo(File(out, "inbox.png"), true)
        val b = load(f)
        // the date (middle band) is red, the name (top band) is not
        assertTrue("red date", redPixels(b, 0.48f, 0.66f) > 500)
        assertEquals(0, redPixels(b, 0.05f, 0.40f))
        assertEquals(0, redPixels(b, 0.72f, 0.95f))
        // the number is remembered and the next one is offered
        assertEquals("126", Stamps.inboxList().first().nextNumber())
        // ink: not a flat colour
        val alphas = HashSet<Int>(); for (y in 0 until b.height step 3) for (x in 0 until b.width step 3) { val a = b.getPixel(x, y) ushr 24; if (a > 0) alphas += a / 16 }
        assertTrue("uneven ink", alphas.size > 6)

        Stamps.pressWord(ctx, "أرشفت", Ink.BLUE).copyTo(File(out, "archived.png"), true)
        Stamps.pressNumber(ctx, "347", Ink.BLUE, true).copyTo(File(out, "number.png"), true)
        Stamps.makeClassic(ctx, listOf("شركة الرافدين للتجارة العامة", "الحسابات"), true, Ink.PURPLE, true, true, File(out, "round.png"))
        Stamps.makeClassic(ctx, listOf("مدفوع", ""), false, Ink.RED, true, false, File(out, "rect.png"))
        // every font draws, at about the same size
        for (f in StampFonts.ALL) {
            val o = File(out, "font-${f.key}.png")
            Stamps.renderInbox(ctx, tpl.copy(font = f.key), LocalDate.of(2026, 12, 13), "125", o, 3)
            Stamps.pressNumber(ctx, "347", Ink.BLUE, true, f.key, File(out, "number-${f.key}.png"), 3)
            Stamps.pressWord(ctx, "أرشفت", Ink.BLUE, f.key, File(out, "archived-${f.key}.png"), 3)
            assertTrue("${f.key} date", redPixels(load(o), 0.48f, 0.66f) > 500)
        }
        // the number circle holds the number only: nothing above it but the ring
        val nb = load(File(out, "number-plex.png")); var top = 0
        for (y in (nb.height * 0.12f).toInt() until (nb.height * 0.28f).toInt()) for (x in (nb.width * 0.35f).toInt() until (nb.width * 0.65f).toInt()) if ((nb.getPixel(x, y) ushr 24) > 100) top++
        assertEquals(0, top)
        val stroke = (0..60).map { androidx.compose.ui.geometry.Offset(20f + it * 5f, 80f + 30f * kotlin.math.sin(it / 6f)) }
        assertTrue(Stamps.saveSignature(listOf(stroke), 0xFF0B1F3A.toInt(), 6f, File(out, "sig.png")))
    }

    @Test fun inkAndTurnOnSave() {
        val page = Bitmap.createBitmap(1000, 1400, Bitmap.Config.ARGB_8888).apply { eraseColor(android.graphics.Color.WHITE) }
        // a black line of "print" under the stamp
        for (x in 0 until 1000) for (y in 300..306) page.setPixel(x, y, android.graphics.Color.BLACK)
        val pf = File(out, "page-in.png"); Imaging.savePng(page, pf)
        val stamp = Stamps.pressWord(ctx, "أرشفت", Ink.BLUE)
        val o = Overlay.ImageO(stamp, 0.05f, 0.18f, 0.25f, 0.25f * 1000 / 1400f, rotation = 12f, ink = true, tag = "archived")
        val res = File(out, "page-stamped.jpg")
        PdfEdit.bakeIntoImage(ctx, pf, listOf(o), res)
        val b = load(res)
        // the stamp is on the left, and the print under it still shows (ink multiplies, it does not cover)
        var leftInk = 0; var rightInk = 0
        for (y in 200..420 step 2) for (x in 0 until 1000 step 2) { val c = b.getPixel(x, y); if ((c and 255) > 120 && ((c shr 16) and 255) < 110) { if (x < 500) leftInk++ else rightInk++ } }
        assertTrue("stamp on the left ($leftInk / $rightInk)", leftInk > 300 && rightInk == 0)
        val under = b.getPixel(150, 303); assertTrue("print under the stamp", ((under shr 16) and 255) < 60 && (under and 255) < 60)
    }

    @Test fun placedWhereShownInArabicLayout() {
        val page = Bitmap.createBitmap(600, 840, Bitmap.Config.ARGB_8888).apply { eraseColor(android.graphics.Color.WHITE) }
        val stamp = Stamps.pressWord(ctx, "أرشفت", Ink.BLUE)
        var items by mutableStateOf(listOf<Overlay>(Overlay.ImageO(stamp, 0.1f, 0.5f, 0.2f, 0.14f, ink = true, tag = "archived")))
        var sel by mutableStateOf(-1)
        rule.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                PageCanvas(page, items, sel, null, onSelect = { sel = it }, onChange = { i, o -> items = items.toMutableList().also { it[i] = o } },
                    onDelete = {}, onArea = { _, _, _, _ -> }, onTap = { _, _ -> })
            }
        }
        val node = rule.onNodeWithTag("overlay0")
        val root = rule.onRoot().getBoundsInRoot()
        val b = node.getBoundsInRoot()
        // x = 0.1 of the page is on the left even though the app is right to left
        assertTrue("left: ${b.left} of ${root.right}", b.left.value < (root.right.value - root.left.value) * 0.25f)
        // one finger drags it to the right; it follows and the saved position changes the same way
        val before = items[0].x
        node.performTouchInput { swipe(center, center + androidx.compose.ui.geometry.Offset(200f, 120f), 400) }
        rule.waitForIdle()
        assertTrue("moved right: $before -> ${items[0].x}", items[0].x > before + 0.15f)
        assertTrue("moved down", items[0].y > 0.5f)
        // pinch to make it bigger
        val w0 = items[0].w
        rule.onNodeWithTag("overlay0").performTouchInput { pinch(center - androidx.compose.ui.geometry.Offset(20f, 0f), center - androidx.compose.ui.geometry.Offset(80f, 0f),
            center + androidx.compose.ui.geometry.Offset(20f, 0f), center + androidx.compose.ui.geometry.Offset(80f, 0f), 400) }
        rule.waitForIdle()
        assertTrue("bigger: $w0 -> ${items[0].w}", items[0].w > w0 * 1.5f)
    }

    @Test fun archivedWithIncomingNumber() = runBlocking {
        val repo = Repo(ctx)
        val id = repo.dao.insert(Doc(title = "مسح 2026/12/13"))
        repo.archive(id, "وارد 125")
        val d = repo.dao.get(id)!!
        assertEquals("وارد 125", d.title)
        assertEquals(repo.dao.folderByName(ARCHIVE_FOLDER)!!.id, d.folderId)
        // a second letter goes to the same folder
        val id2 = repo.dao.insert(Doc(title = "x")); repo.archive(id2, null)
        assertEquals(d.folderId, repo.dao.get(id2)!!.folderId); assertEquals("x", repo.dao.get(id2)!!.title)
    }
}
