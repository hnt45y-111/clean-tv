package com.mishha.scan.core

import java.time.LocalDate

/** Daily allowances of the free version. Pro has no limits. */
object Quota {
    const val FREE_SCANS = 5
    const val FREE_CONVERSIONS = 3
    const val FREE_OCR_EXPORTS = 3

    enum class Kind(val key: String, val limit: Int) {
        SCAN("q_scan", FREE_SCANS),
        CONVERT("q_conv", FREE_CONVERSIONS),
        OCR("q_ocr", FREE_OCR_EXPORTS)
    }

    private fun today() = LocalDate.now().toEpochDay()

    fun used(kind: Kind): Int {
        val sp = Prefs.raw()
        return if (sp.getLong(kind.key + "_day", -1) == today()) sp.getInt(kind.key, 0) else 0
    }

    fun remaining(kind: Kind): Int = if (License.isPro) Int.MAX_VALUE else (kind.limit - used(kind)).coerceAtLeast(0)

    fun canUse(kind: Kind): Boolean = remaining(kind) > 0

    fun consume(kind: Kind) {
        if (License.isPro) return
        val n = used(kind) + 1
        Prefs.raw().edit().putLong(kind.key + "_day", today()).putInt(kind.key, n).apply()
    }
}
