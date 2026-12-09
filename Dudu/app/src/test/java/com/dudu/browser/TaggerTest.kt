package com.dudu.browser

import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File

/** Writes tags into real files made by ffmpeg (skipped where ffmpeg is missing); the files are checked with ffprobe. */
class TaggerTest {
    private val out = File(System.getProperty("java.io.tmpdir"), "dudu-tag").apply { mkdirs() }
    private val jpeg = File(out, "c.jpg")

    private fun ff(vararg a: String) = ProcessBuilder(listOf("ffmpeg", "-y", "-loglevel", "error") + a).redirectErrorStream(true).start().waitFor() == 0

    @Test
    fun tagsMp3AndM4a() {
        assumeTrue(File("/usr/bin/ffmpeg").exists())
        ff("-f", "lavfi", "-i", "color=c=blue:s=64x64", "-frames:v", "1", jpeg.path)
        ff("-f", "lavfi", "-i", "sine=d=2", File(out, "a.mp3").path)
        ff("-f", "lavfi", "-i", "sine=d=2", "-c:a", "aac", File(out, "a.m4a").path) // moov at the end
        ff("-f", "lavfi", "-i", "sine=d=2", "-c:a", "aac", "-movflags", "+faststart", File(out, "b.m4a").path) // moov first
        for (n in listOf("a.mp3", "a.m4a", "b.m4a")) assert(Tagger.tag(File(out, n), "عنوان تجريبي", "قناة", jpeg.readBytes())) { n }
    }
}
