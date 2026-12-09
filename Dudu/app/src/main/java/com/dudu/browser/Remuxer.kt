package com.dudu.browser

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import java.io.File
import java.nio.ByteBuffer

/** Copies audio/video samples into an MP4 container without re-encoding (TS -> MP4, video + audio -> MP4). */
object Remuxer {
    private class Track(val ex: MediaExtractor, val dst: Int, var done: Boolean = false)

    /** inputs: file to "video" | "audio" | "any". Returns false if the streams can't be put into MP4. */
    fun mux(inputs: List<Pair<File, String>>, out: File, webm: Boolean = false): Boolean {
        val extractors = mutableListOf<MediaExtractor>()
        var muxer: MediaMuxer? = null
        var started = false
        return try {
            muxer = MediaMuxer(out.path, if (webm) MediaMuxer.OutputFormat.MUXER_OUTPUT_WEBM else MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            val tracks = mutableListOf<Track>()
            for ((file, want) in inputs) {
                var tookVideo = false
                var tookAudio = false
                val probe = MediaExtractor().also { e -> e.setDataSource(file.path); extractors += e }
                for (t in 0 until probe.trackCount) {
                    val fmt = probe.getTrackFormat(t)
                    val mime = fmt.getString(MediaFormat.KEY_MIME) ?: continue
                    val isV = mime.startsWith("video/")
                    val isA = mime.startsWith("audio/")
                    val take = when (want) {
                        "video" -> isV && !tookVideo
                        "audio" -> isA && !tookAudio
                        else -> (isV && !tookVideo) || (isA && !tookAudio)
                    }
                    if (!take) continue
                    val ex = MediaExtractor().also { e -> e.setDataSource(file.path); extractors += e }
                    ex.selectTrack(t)
                    tracks += Track(ex, muxer.addTrack(fmt))
                    if (isV) tookVideo = true
                    if (isA) tookAudio = true
                }
            }
            if (tracks.isEmpty()) return false
            muxer.start()
            started = true
            val base = tracks.map { it.ex.sampleTime }.filter { it >= 0 }.minOrNull() ?: 0L
            val buf = ByteBuffer.allocateDirect(8 * 1024 * 1024)
            val info = MediaCodec.BufferInfo()
            while (true) {
                val tr = tracks.filter { !it.done }.minByOrNull { it.ex.sampleTime } ?: break
                buf.clear()
                val size = tr.ex.readSampleData(buf, 0)
                if (size < 0) {
                    tr.done = true
                    continue
                }
                info.offset = 0
                info.size = size
                info.presentationTimeUs = (tr.ex.sampleTime - base).coerceAtLeast(0)
                info.flags = if (tr.ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
                muxer.writeSampleData(tr.dst, buf, info)
                tr.ex.advance()
            }
            muxer.stop()
            out.length() > 0
        } catch (e: Exception) {
            out.delete()
            false
        } finally {
            try { if (started || muxer != null) muxer?.release() } catch (e: Exception) { }
            extractors.forEach { try { it.release() } catch (e: Exception) { } }
        }
    }
}
