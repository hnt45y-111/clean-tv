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
 * @param dataDir directory holding <lang>.traineddata files
 */
class OcrEngine(dataDir: File, val languages: String = "ara+eng") : Closeable {
    private val api = TessBaseAPI()

    init {
        val path = dataDir.absolutePath.trimEnd('/') + "/"
        check(api.Init(path, languages, OEM_LSTM_ONLY) == 0) { "Tesseract init failed in $path for $languages" }
        api.SetPageSegMode(PSM_AUTO)
        // keep inter-word spaces, Arabic-Indic digits are part of the ara model
        api.SetVariable("preserve_interword_spaces", "1")
    }

    /**
     * @param gray 8-bit grayscale pixels, row by row
     */
    fun recognize(gray: ByteArray, width: Int, height: Int, dpi: Int = 300): OcrResult {
        api.SetImage(gray, width, height, 1, width)
        api.SetSourceResolution(dpi)
        if (api.Recognize(null) != 0) return OcrResult("", emptyList(), width, height)

        val words = ArrayList<OcrWord>()
        val it = api.GetIterator()
        if (it != null) {
            val l = IntPointer(1); val t = IntPointer(1); val r = IntPointer(1); val b = IntPointer(1)
            var line = -1; var block = -1
            val level = RIL_WORD
            if (!it.Empty(level)) do {
                if (it.IsAtBeginningOf(RIL_BLOCK)) block++
                if (it.IsAtBeginningOf(RIL_TEXTLINE)) line++
                val p: BytePointer? = it.GetUTF8Text(level)
                val txt = p?.getString("UTF-8")?.trim().orEmpty()
                p?.deallocate()
                if (txt.isNotEmpty() && it.BoundingBox(level, l, t, r, b)) {
                    words += OcrWord(txt, l.get(), t.get(), r.get(), b.get(), it.Confidence(level), line.coerceAtLeast(0), block.coerceAtLeast(0))
                }
            } while (it.Next(level))
            it.deallocate()
            l.deallocate(); t.deallocate(); r.deallocate(); b.deallocate()
        }
        val tp = api.GetUTF8Text()
        val text = tp?.getString("UTF-8").orEmpty().replace(Regex("\n{3,}"), "\n\n").trim()
        tp?.deallocate()
        api.Clear()
        return OcrResult(text, words, width, height)
    }

    override fun close() {
        api.End()
        api.close()
    }
}
