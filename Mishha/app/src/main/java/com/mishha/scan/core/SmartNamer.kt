package com.mishha.scan.core

import java.time.LocalDate
import java.time.format.DateTimeFormatter

/**
 * Names a document from its OCR text: "فاتورة - 2026/12/05".
 * The kind comes from keywords (Arabic and English); the date is the date found in the document,
 * or today when none is found.
 */
object SmartNamer {
    private data class Kind(val ar: String, val en: String, val keys: List<String>)

    private val kinds = listOf(
        Kind("فاتورة", "Invoice", listOf("فاتوره", "فاتورة ضريبيه", "invoice", "tax invoice", "bill to", "vat")),
        Kind("إيصال", "Receipt", listOf("ايصال", "وصل", "استلام", "receipt", "paid", "cash")),
        Kind("عقد", "Contract", listOf("عقد", "الطرف الاول", "الطرف الثاني", "contract", "agreement", "party")),
        Kind("هوية", "ID card", listOf("الهويه", "البطاقه الوطنيه", "بطاقه شخصيه", "جمهوريه العراق", "identity", "id card", "date of birth", "تاريخ الميلاد")),
        Kind("جواز سفر", "Passport", listOf("جواز", "passport", "p<")),
        Kind("شهادة", "Certificate", listOf("شهاده", "certificate", "يشهد", "certify")),
        Kind("كشف حساب", "Statement", listOf("كشف حساب", "رصيد", "statement", "balance", "iban")),
        Kind("وصفة طبية", "Prescription", listOf("وصفه", "الطبيب", "صيدليه", "prescription", "rx", "dr.")),
        Kind("تقرير", "Report", listOf("تقرير", "report", "summary", "ملخص")),
        Kind("كتاب رسمي", "Letter", listOf("السيد", "المحترم", "تحيه طيبه", "الموضوع", "dear", "sincerely", "subject")),
        Kind("طلب", "Application", listOf("طلب", "استماره", "application", "form")),
        Kind("جدول", "Table", listOf("جدول", "table", "schedule"))
    )

    private val dateRegexes = listOf(
        Regex("(20\\d{2})[/.\\-](\\d{1,2})[/.\\-](\\d{1,2})"),          // 2026/12/05
        Regex("(\\d{1,2})[/.\\-](\\d{1,2})[/.\\-](20\\d{2})")           // 05/12/2026
    )

    fun kindOf(text: String): Pair<String, String>? {
        val t = Text.searchFold(text)
        var best: Kind? = null
        var bestScore = 0
        for (k in kinds) {
            var score = 0
            for (key in k.keys) {
                val folded = Text.searchFold(key)
                var idx = t.indexOf(folded)
                while (idx >= 0) { score++; idx = t.indexOf(folded, idx + folded.length) }
            }
            if (score > bestScore) { best = k; bestScore = score }
        }
        return best?.let { it.ar to it.en }
    }

    fun dateIn(text: String): LocalDate? {
        val t = Text.toLatinDigits(text)
        for ((i, r) in dateRegexes.withIndex()) {
            for (m in r.findAll(t)) {
                val g = m.groupValues
                val d = runCatching {
                    if (i == 0) LocalDate.of(g[1].toInt(), g[2].toInt(), g[3].toInt())
                    else LocalDate.of(g[3].toInt(), g[2].toInt(), g[1].toInt())
                }.getOrNull()
                if (d != null && d.year in 2000..2100) return d
            }
        }
        return null
    }

    private val fmt = DateTimeFormatter.ofPattern("yyyy/MM/dd")

    /** e.g. "فاتورة - 2026/12/05"; falls back to "مستند - <today>". */
    fun name(text: String, today: LocalDate = LocalDate.now(), arabic: Boolean = Lang.arabic): String {
        val kind = kindOf(text)
        val label = kind?.let { if (arabic) it.first else it.second } ?: if (arabic) "مستند" else "Document"
        val date = dateIn(text) ?: today
        return "$label - ${date.format(fmt)}"
    }

    fun defaultName(today: LocalDate = LocalDate.now(), arabic: Boolean = Lang.arabic): String =
        (if (arabic) "مسح" else "Scan") + " - " + today.format(fmt)
}
