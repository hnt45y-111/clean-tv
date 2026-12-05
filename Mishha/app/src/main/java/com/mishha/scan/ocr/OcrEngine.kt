package com.mishha.scan.ocr

import org.bytedeco.javacpp.BytePointer
import org.bytedeco.javacpp.IntPointer
import org.bytedeco.tesseract.TessBaseAPI
import org.bytedeco.tesseract.global.tesseract.*
import java.io.Closeable
import java.io.File

data class OcrWord(
    val text: String,
    val left: Int, val top: Int, val right: Int, val bottom: Int,
    val conf: Float,
    val line: Int, val block: Int
)

data class OcrResult(val text: String, val words: List<OcrWord>, val width: Int, val height: Int)

/**
 * Tesseract 5 (LSTM) running on the device. Not thread safe: callers go through [Ocr] which serialises access.
 *
 * Uses the "script/Arabic" model (reads Arabic-Indic digits far better than "ara") together with English.
 * English sometimes "wins" on short Arabic words (e.g. «فقط» -> "bas"); such Latin-looking words inside
 * Arabic lines are read again with the Arabic model alone and replaced when that reading is better.
 *
 * @param dataDir directory holding Arabic.traineddata and eng.traineddata
 */
class OcrEngine(private val dataDir: File, val languages: String = "Arabic+eng", private val repair: Boolean = true) : Closeable {
    private val api = open(languages, PSM_AUTO)
    private var arabicOnly: TessBaseAPI? = null

    private fun open(langs: String, psm: Int): TessBaseAPI {
        val a = TessBaseAPI()
        val path = dataDir.absolutePath.trimEnd('/') + "/"
        check(a.Init(path, langs, OEM_LSTM_ONLY) == 0) { "Tesseract init failed in $path for $langs" }
        a.SetPageSegMode(psm)
        return a
    }

    /**
     * @param gray 8-bit grayscale pixels, row by row
     */
    fun recognize(gray: ByteArray, width: Int, height: Int, dpi: Int = 300): OcrResult {
        api.SetImage(gray, width, height, 1, width)
        api.SetSourceResolution(dpi)
        if (api.Recognize(null) != 0) { api.Clear(); return OcrResult("", emptyList(), width, height) }
        val words = readWords(api, width, height)
        api.Clear()
        val fixed = if (repair) repairWords(words, gray, width, height, dpi) else words
        return OcrResult(textOf(fixed), fixed, width, height)
    }

    private fun readWords(a: TessBaseAPI, width: Int, height: Int): List<OcrWord> {
        val words = ArrayList<OcrWord>()
        val it = a.GetIterator() ?: return words
        val l = IntPointer(1); val t = IntPointer(1); val r = IntPointer(1); val b = IntPointer(1)
        var line = -1; var block = -1
        val level = RIL_WORD
        if (!it.Empty(level)) do {
            if (it.IsAtBeginningOf(RIL_BLOCK)) block++
            if (it.IsAtBeginningOf(RIL_TEXTLINE)) line++
            val p: BytePointer? = it.GetUTF8Text(level)
            val txt = clean(p?.getString("UTF-8").orEmpty())
            p?.deallocate()
            if (txt.isNotEmpty() && it.BoundingBox(level, l, t, r, b)) {
                words += OcrWord(txt, l.get(), t.get(), r.get(), b.get(), it.Confidence(level), line.coerceAtLeast(0), block.coerceAtLeast(0))
            }
        } while (it.Next(level))
        it.deallocate()
        l.deallocate(); t.deallocate(); r.deallocate(); b.deallocate()
        return words
    }

    private fun isArabic(c: Char) = c in '\u0600'..'\u06FF' || c in '\u0750'..'\u077F' || c in '\uFB50'..'\uFEFF'
    private val keepLatin = Regex("""^[\p{Punct}]*([0-9][0-9.,:/\-]*|[\w.+-]+@[\w.-]+|(https?://|www\.)\S+|[0-9A-Za-z]*[0-9][0-9A-Za-z]*)[\p{Punct}]*$""")

    private fun repairWords(words: List<OcrWord>, gray: ByteArray, width: Int, height: Int, dpi: Int): List<OcrWord> {
        val arabicLines = words.groupBy { it.line }.filterValues { ws ->
            val ar = ws.count { w -> w.text.any(::isArabic) }
            ar * 2 >= ws.size && ar > 0
        }.keys
        val suspects = words.indices.filter { i ->
            val w = words[i]
            w.line in arabicLines && w.text.none(::isArabic) && w.text.any { it.isLetter() } && !keepLatin.matches(w.text)
        }
        if (suspects.isEmpty()) return words
        val ar = arabicOnly ?: open(languages.split('+').first(), PSM_SINGLE_WORD).also { arabicOnly = it }
        ar.SetImage(gray, width, height, 1, width)
        ar.SetSourceResolution(dpi)
        val out = words.toMutableList()
        for (i in suspects) {
            val w = words[i]
            val pad = ((w.bottom - w.top) * 0.15f).toInt()
            val x = (w.left - pad).coerceAtLeast(0); val y = (w.top - pad).coerceAtLeast(0)
            ar.SetRectangle(x, y, (w.right + pad).coerceAtMost(width) - x, (w.bottom + pad).coerceAtMost(height) - y)
            val p = ar.GetUTF8Text()
            val txt = clean(p?.getString("UTF-8").orEmpty()).replace(Regex("\\s+"), " ")
            p?.deallocate()
            val conf = ar.MeanTextConf().toFloat()
            // a single word was asked for: more than two tokens means the box caught neighbours
            // a Latin-looking word in an Arabic line is nearly always Arabic misread by the English model: the Arabic
            // reading wins unless English was itself sure of the word
            val englishSure = w.conf >= 85f && w.text.all { it.isLetter() }
            if (txt.any(::isArabic) && txt.split(' ').size <= 2 && (conf >= 50f || (!englishSure && conf >= 10f))) out[i] = w.copy(text = txt, conf = conf)
        }
        ar.Clear()
        return out
    }

    /** Text in reading order: words of a line joined by spaces, a blank line between blocks. */
    private fun textOf(words: List<OcrWord>): String = buildString {
        var line = -1; var block = -1
        for (w in words) {
            if (w.line != line) {
                if (line >= 0) append(if (w.block != block) "\n\n" else "\n")
                line = w.line; block = w.block
            } else append(' ')
            append(w.text)
        }
    }

    override fun close() {
        api.End(); api.close()
        arabicOnly?.let { it.End(); it.close() }
        arabicOnly = null
    }

    companion object {
        /** Removes direction marks and unifies Persian forms that the Arabic-script model emits. */
        fun clean(s: String): String = buildString(s.length) {
            for (c in s.trim()) when (c) {
                '\u200E', '\u200F', '\u202A', '\u202B', '\u202C', '\u202D', '\u202E', '\u2066', '\u2067', '\u2068', '\u2069' -> {}
                in '\u06F0'..'\u06F9' -> append('\u0660' + (c - '\u06F0'))
                '\u06CC' -> append('\u064A')   // Farsi yeh -> Arabic yeh
                '\u06A9' -> append('\u0643')   // keheh -> kaf
                '\u06C1', '\u06BE', '\u06D5' -> append('\u0647')   // heh goal / doachashmee / ae -> heh
                '\u06C0' -> append('\u0629')   // heh with yeh above -> teh marbuta
                else -> append(c)
            }
        }
    }
}
