package com.mishha.scan

import android.app.Application
import android.util.Log
import com.mishha.scan.core.License
import com.mishha.scan.core.Prefs
import com.mishha.scan.core.Storage
import com.mishha.scan.data.OcrQueue
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import org.opencv.android.OpenCVLoader
import java.io.File

class MishhaApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Prefs.init(this)
        License.init()
        Storage.init(this)
        PDFBoxResourceLoader.init(this)
        if (!OpenCVLoader.initLocal()) Log.e("Mishha", "OpenCV failed to load")
        Storage.clearTmp()
        // keep a note of the last crash (shown nowhere, but useful when a user sends a bug report)
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { t, e ->
            runCatching { File(filesDir, "last_crash.txt").writeText(Log.getStackTraceString(e)) }
            previous?.uncaughtException(t, e)
        }
        OcrQueue.kick(this)
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= TRIM_MEMORY_BACKGROUND && OcrQueue.current == null) com.mishha.scan.ocr.Ocr.release()
    }
}
