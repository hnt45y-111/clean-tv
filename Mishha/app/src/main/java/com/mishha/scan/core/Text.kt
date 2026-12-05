package com.mishha.scan.core

import java.text.Normalizer

/** Arabic-aware text helpers shared by search, OCR, PDF and Office conversion. */
object Text {
    private val tashkeel = Regex("[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]")

    fun isArabicChar(c: Char): Boolean =
        c in '؀'..'ۿ' || c in 'ݐ'..'ݿ' || c in 'ࢠ'..'ࣿ' ||
            c in 'ﭐ'..'﷿' || c in 'ﹰ'..'﻿'

    /** Strong right-to-left character (Arabic or Hebrew letters, not digits). */
    fun isRtlLetter(c: Char): Boolean =
        (isArabicChar(c) && c !in '٠'..'٩' && c !in '۰'..'۹') || c in '֐'..'׿'

    fun isLtrLetter(c: Char): Boolean = c.isLetter() && !isRtlLetter(c)

    /** True when the text has more right-to-left letters than left-to-right ones. */
    fun isRtl(s: CharSequence): Boolean {
        var r = 0; var l = 0
        for (c in s) { if (isRtlLetter(c)) r++ else if (isLtrLetter(c)) l++ }
        return r > 0 && r >= l
    }

    fun toLatinDigits(s: String): String = buildString(s.length) {
        for (c in s) append(
            when (c) {
                in '٠'..'٩' -> '0' + (c - '٠')
                in '۰'..'۹' -> '0' + (c - '۰')
                else -> c
            }
        )
    }

    /** Presentation forms (ﻻ ﺑ ...) back to plain letters. */
    fun unshape(s: String): String =
        if (s.any { it in 'ﭐ'..'﷿' || it in 'ﹰ'..'﻿' }) Normalizer.normalize(s, Normalizer.Form.NFKC) else s

    /** Folding used for full-text search: same letter variants, no diacritics, Latin digits, lower case. */
    fun searchFold(s: String): String {
        var t = unshape(s)
        t = tashkeel.replace(t, "")
        t = toLatinDigits(t)
        val sb = StringBuilder(t.length)
        for (c in t) sb.append(
            when (c) {
                'أ', 'إ', 'آ', 'ٱ' -> 'ا'
                'ة' -> 'ه'
                'ى' -> 'ي'
                'ؤ' -> 'و'
                'ئ' -> 'ي'
                'ک' -> 'ك'
                'ی' -> 'ي'
                else -> c.lowercaseChar()
            }
        )
        return sb.toString()
    }

    /** Builds an FTS MATCH expression: every word must match as a prefix. */
    fun ftsQuery(q: String): String? {
        val words = searchFold(q).split(Regex("[^\\p{L}\\p{N}]+")).filter { it.isNotBlank() }
        if (words.isEmpty()) return null
        return words.joinToString(" ") { "$it*" }
    }

    /**
     * Converts text taken in visual (left-to-right glyph) order back to logical order.
     * Right-to-left lines are reversed, then runs of left-to-right text (Latin words, numbers) are put back.
     */
    fun visualToLogical(visual: String): String {
        val s = unshape(visual)
        if (!isRtl(s)) return s
        val rev = s.reversed()
        val out = StringBuilder(rev.length)
        var i = 0
        while (i < rev.length) {
            val c = rev[i]
            if (isLtrRunChar(c)) {
                var j = i
                while (j < rev.length && (isLtrRunChar(rev[j]) || (rev[j] in " .,:/-%" && j + 1 < rev.length && isLtrRunChar(rev[j + 1]) && j > i))) j++
                out.append(rev.substring(i, j).reversed())
                i = j
            } else {
                out.append(mirror(c)); i++
            }
        }
        return out.toString()
    }

    /**
     * Words of one line in reading order. In a right-to-left line, a run of Latin words or numbers
     * (an English name, "TP-Link Router", "15 / 11") keeps its own left-to-right order.
     */
    fun <T> readingOrder(words: List<T>, rtl: Boolean, x: (T) -> Float, text: (T) -> String): List<T> {
        val vis = words.sortedBy(x)
        if (!rtl) return vis
        val rev = vis.reversed()
        // Latin words and Western numbers run left to right; Arabic-Indic numbers stay in the right-to-left flow
        fun ltr(t: T) = text(t).let { s -> s.none { isRtlLetter(it) } && s.any { it in '0'..'9' || isLtrLetter(it) } }
        val out = ArrayList<T>(rev.size)
        var i = 0
        while (i < rev.size) {
            if (ltr(rev[i])) {
                var j = i + 1
                while (j < rev.size && (ltr(rev[j]) || (text(rev[j]).none { it.isLetterOrDigit() } && j + 1 < rev.size && ltr(rev[j + 1])))) j++
                out += rev.subList(i, j).reversed(); i = j
            } else { out += rev[i]; i++ }
        }
        return out
    }

    /** Words joined by spaces, with no space before a lone closing punctuation mark. */
    fun joinWords(words: List<String>): String = buildString {
        for (w in words) {
            if (isNotEmpty() && !(w.length in 1..2 && w.all { it in ".,:;!?،؛؟%٪)]»" })) append(' ')
            append(w)
        }
    }

    private fun isLtrRunChar(c: Char) = c.isDigit() || isLtrLetter(c)

    private fun mirror(c: Char) = when (c) {
        '(' -> ')'; ')' -> '('; '[' -> ']'; ']' -> '['; '{' -> '}'; '}' -> '{'; '<' -> '>'; '>' -> '<'; '«' -> '»'; '»' -> '«'
        else -> c
    }

    /** File-system safe name (keeps Arabic). */
    fun safeFileName(name: String): String =
        name.replace(Regex("[\\\\/:*?\"<>|\\n\\r\\t]"), "-").replace(Regex("\\s+"), " ").trim().take(80).ifBlank { "Mishha" }
}
