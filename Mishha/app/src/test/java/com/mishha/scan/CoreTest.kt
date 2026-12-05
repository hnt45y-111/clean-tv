package com.mishha.scan

import com.mishha.scan.core.License
import com.mishha.scan.core.SmartNamer
import com.mishha.scan.core.Text
import com.mishha.scan.pdf.ArabicShaper
import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDate

class CoreTest {
    @Test fun smartName_invoiceWithArabicDigits() {
        val t = "شركة النور\nفاتورة ضريبية رقم ١٢٣\nالتاريخ: ٢٠٢٦/١٢/٠٥\nالمجموع ٥٠٠ دينار"
        assertEquals("فاتورة - 2026/12/05", SmartNamer.name(t, LocalDate.of(2026, 1, 1), arabic = true))
        assertEquals("Invoice - 2026/12/05", SmartNamer.name(t, LocalDate.of(2026, 1, 1), arabic = false))
    }
    @Test fun smartName_englishAndDayFirst() {
        val n = SmartNamer.name("RECEIPT\nPaid on 05/12/2026", LocalDate.of(2026, 1, 1), arabic = true)
        assertEquals("إيصال - 2026/12/05", n)
    }
    @Test fun smartName_fallsBackToToday() {
        assertEquals("مستند - 2026/03/04", SmartNamer.name("نص عادي", LocalDate.of(2026, 3, 4), arabic = true))
    }
    @Test fun license_roundTrip() {
        val s = "test-secret"
        for (plan in License.Plan.entries) {
            val code = License.make(plan, 340, 12345, s)
            assertTrue(code, code.startsWith("MSH-"))
            val p = License.parse(code, s)
            assertEquals(Triple(plan, 340, 12345), p)
            assertEquals(Triple(plan, 340, 12345), License.parse(code.lowercase().replace("-", " "), s))
            assertNull(License.parse(code, "other-secret"))
        }
        // must match tools/mishha_codes.py byte for byte
        assertEquals("MSH-Y0AM-00C1S-4Y91K", License.make(License.Plan.YEAR, 340, 12345, s))
        val good = License.make(License.Plan.YEAR, 10, 1, s)
        val bad = good.dropLast(1) + (if (good.last() == '0') '1' else '0')
        assertNull(License.parse(bad, s))
    }
    @Test fun searchFold_normalisesArabic() {
        assertEquals(Text.searchFold("أحمد"), Text.searchFold("احمد"))
        assertEquals(Text.searchFold("مدرسة"), Text.searchFold("مدرسه"))
        assertEquals(Text.searchFold("مُحَمَّد"), Text.searchFold("محمد"))
        assertEquals(Text.searchFold("١٢٣"), Text.searchFold("123"))
        assertNotNull(Text.ftsQuery("فاتورة كهرباء"))
    }
    @Test fun shaper_joinsLettersAndLamAlef() {
        // "سلام" -> seen initial, lam-alef final ligature, meem isolated (alef does not join forward)
        assertEquals("\uFEB3\uFEFC\uFEE1", ArabicShaper.shape("سلام"))
        // "لا" alone -> isolated lam-alef
        assertEquals("\uFEFB", ArabicShaper.shape("لا"))
        // right-joining dal breaks the joining: "ودر" -> waw iso, dal iso, reh iso
        assertEquals("\uFEED\uFEA9\uFEAD", ArabicShaper.shape("ودر"))
        // "بيت" -> beh initial, yeh medial, teh final; diacritics are kept and transparent
        assertEquals("\uFE91\uFEF4\uFE96", ArabicShaper.shape("بيت"))
        assertEquals("\uFE91َ\uFEF4\uFE96", ArabicShaper.shape("بَيت"))
        assertEquals("abc 12", ArabicShaper.shape("abc 12"))
        assertEquals("مرحبا", Text.unshape(ArabicShaper.shape("مرحبا")))
    }
}
