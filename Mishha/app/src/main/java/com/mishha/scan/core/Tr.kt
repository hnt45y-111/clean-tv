package com.mishha.scan.core

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * Bilingual text kept side by side: tr("تم الحفظ", "Saved").
 * The language is app state (not the system locale), so switching is instant and the layout direction follows it.
 */
object Lang {
    var arabic by mutableStateOf(true)
}

fun tr(ar: String, en: String): String = if (Lang.arabic) ar else en

/** Number formatting that follows the UI language (Arabic-Indic digits in Arabic). */
fun num(n: Int): String = if (Lang.arabic) toArabicDigits(n.toString()) else n.toString()

fun toArabicDigits(s: String): String = buildString(s.length) {
    s.forEach { c -> append(if (c in '0'..'9') ('٠' + (c - '0')) else c) }
}
