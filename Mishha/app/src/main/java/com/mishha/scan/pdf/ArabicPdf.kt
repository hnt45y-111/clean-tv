package com.mishha.scan.pdf

import android.content.Context
import android.icu.text.Bidi
import com.mishha.scan.core.Text
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.font.PDFont
import com.tom_roush.pdfbox.pdmodel.font.PDType0Font

/**
 * PDF text drawing for Arabic: PDF has no text shaping, so letters are converted to their joined
 * presentation forms and put in visual order before they are written.
 */
object ArabicPdf {
    fun font(context: Context, doc: PDDocument): PDFont =
        context.assets.open("fonts/plex.ttf").use { PDType0Font.load(doc, it, true) }

    /** Logical text -> shaped glyphs in left-to-right visual order. */
    fun visual(logical: String): String {
        if (logical.none { Text.isArabicChar(it) || it in '֐'..'׿' }) return logical
        val shaped = try {
            ArabicShaper.shape(logical)
        } catch (e: Exception) { logical }
        return try {
            val bidi = Bidi(); bidi.setPara(shaped, Bidi.RTL, null)
            bidi.writeReordered(Bidi.DO_MIRRORING.toInt())
        } catch (e: Exception) { shaped.reversed() }
    }

    /** Drops characters the font cannot draw (instead of failing the whole save). */
    fun drawable(font: PDFont, s: String): String = buildString {
        for (ch in s) {
            if (ch == '\n' || ch == '\r') continue
            val ok = try { font.encode(ch.toString()); true } catch (e: Exception) { false }
            append(if (ok) ch else ' ')
        }
    }

    fun width(font: PDFont, s: String, size: Float): Float = try { font.getStringWidth(s) / 1000f * size } catch (e: Exception) { s.length * size * 0.5f }

    fun prepare(font: PDFont, logical: String): String = drawable(font, visual(logical))
}
