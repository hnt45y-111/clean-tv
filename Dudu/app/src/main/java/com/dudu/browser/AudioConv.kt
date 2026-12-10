package com.dudu.browser

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import de.sciss.jump3r.mp3.BRHist
import de.sciss.jump3r.mp3.BitStream
import de.sciss.jump3r.mp3.GainAnalysis
import de.sciss.jump3r.mp3.GetAudio
import de.sciss.jump3r.mp3.ID3Tag
import de.sciss.jump3r.mp3.Lame
import de.sciss.jump3r.mp3.LameGlobalFlags
import de.sciss.jump3r.mp3.Parse
import de.sciss.jump3r.mp3.Presets
import de.sciss.jump3r.mp3.Quantize
import de.sciss.jump3r.mp3.QuantizePVT
import de.sciss.jump3r.mp3.Reservoir
import de.sciss.jump3r.mp3.Takehiro
import de.sciss.jump3r.mp3.VBRTag
import de.sciss.jump3r.mp3.Version
import de.sciss.jump3r.mpg.Common
import de.sciss.jump3r.mpg.Interface
import de.sciss.jump3r.mpg.MPGLib
import java.io.File
import java.nio.ByteOrder

/** Converts a downloaded sound track to MP3 or M4A (AAC) on the phone. */
object AudioConv {

    /** The codec of the first audio track ("audio/mp4a-latm", "audio/opus"...), or null. */
    fun codec(f: File): String? = try {
        val ex = MediaExtractor().apply { setDataSource(f.path) }
        try {
            (0 until ex.trackCount).map { ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME) }.firstOrNull { it?.startsWith("audio/") == true }
        } finally { ex.release() }
    } catch (e: Exception) { null }

    /**
     * Decodes the first audio track to 16-bit PCM. [onFormat] gets (sample rate, channels) before
     * the first samples (and again if the decoder changes them); [onPcm] gets interleaved samples.
     */
    private fun decode(src: File, onFormat: (Int, Int) -> Unit, progress: ((Float) -> Unit)? = null, onPcm: (ShortArray, Int) -> Unit) {
        val ex = MediaExtractor()
        var dec: MediaCodec? = null
        try {
            ex.setDataSource(src.path)
            val t = (0 until ex.trackCount).firstOrNull { ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true }
                ?: throw IllegalStateException("no audio")
            ex.selectTrack(t)
            val fmt = ex.getTrackFormat(t)
            val codec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME)!!)
            dec = codec
            codec.configure(fmt, null, null, 0)
            codec.start()
            val durUs = if (fmt.containsKey(MediaFormat.KEY_DURATION)) fmt.getLong(MediaFormat.KEY_DURATION) else 0L
            var lastP = 0L
            var rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            var ch = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            var told = false
            val info = MediaCodec.BufferInfo()
            var inDone = false
            var buf = ShortArray(0)
            while (true) {
                if (!inDone) {
                    val i = codec.dequeueInputBuffer(10_000)
                    if (i >= 0) {
                        val b = codec.getInputBuffer(i)!!
                        val n = ex.readSampleData(b, 0)
                        if (n < 0) { codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); inDone = true }
                        else {
                            val t = ex.sampleTime
                            codec.queueInputBuffer(i, 0, n, t, 0); ex.advance()
                            if (progress != null && durUs > 0 && t - lastP > 2_000_000) { lastP = t; progress((t.toFloat() / durUs).coerceIn(0f, 1f)) }
                        }
                    }
                }
                val o = codec.dequeueOutputBuffer(info, 10_000)
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    val f = codec.outputFormat
                    rate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                    ch = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                    onFormat(rate, ch); told = true
                } else if (o >= 0) {
                    if (!told) { onFormat(rate, ch); told = true }
                    if (info.size > 0) {
                        val b = codec.getOutputBuffer(o)!!
                        b.position(info.offset); b.limit(info.offset + info.size)
                        val sb = b.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
                        val n = sb.remaining()
                        if (buf.size < n) buf = ShortArray(n)
                        sb.get(buf, 0, n)
                        onPcm(buf, n)
                    }
                    codec.releaseOutputBuffer(o, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                }
            }
        } finally {
            try { dec?.stop() } catch (e: Exception) { }
            try { dec?.release() } catch (e: Exception) { }
            ex.release()
        }
    }

    // ------------------------------------------------------------------ MP3 (LAME)

    internal class Mp3(rate: Int, val ch: Int, kbps: Int) {
        val lame = Lame()
        val gfp: LameGlobalFlags

        init {
            val gaud = GetAudio(); val ga = GainAnalysis(); val bs = BitStream(); val p = Presets()
            val qupvt = QuantizePVT(); val qu = Quantize(); val vbr = VBRTag(); val ver = Version(); val id3 = ID3Tag()
            val rv = Reservoir(); val tak = Takehiro(); val parse = Parse(); BRHist()
            val mpg = MPGLib(); val intf = Interface(); val common = Common()
            lame.setModules(ga, bs, p, qupvt, qu, vbr, ver, id3, mpg)
            bs.setModules(ga, mpg, ver, vbr)
            id3.setModules(bs, ver)
            p.setModules(lame)
            qu.setModules(bs, rv, qupvt, tak)
            qupvt.setModules(tak, rv, lame.enc.psy)
            rv.setModules(bs)
            tak.setModules(qupvt)
            vbr.setModules(lame, bs, ver)
            gaud.setModules(parse, mpg)
            parse.setModules(ver, id3, p)
            mpg.setModules(intf, common)
            intf.setModules(vbr, common)
            gfp = lame.lame_init()
            gfp.num_channels = ch.coerceIn(1, 2)
            gfp.in_samplerate = rate
            gfp.brate = kbps
            gfp.quality = 7 // fast setting: same bitrate, a few times quicker on the phone
            id3.id3tag_init(gfp)
            gfp.write_id3tag_automatic = false
            if (lame.lame_init_params(gfp) < 0) throw IllegalStateException("lame init")
        }
    }

    fun toMp3(src: File, out: File, kbps: Int, progress: ((Float) -> Unit)? = null): Boolean = try {
        var enc: Mp3? = null
        var inCh = 2
        var wrote = false
        val os = out.outputStream().buffered(256 * 1024)
        var mp3 = ByteArray(64 * 1024)
        var l = IntArray(0); var r = IntArray(0)
        os.use {
            decode(src, { rate, ch ->
                // the decoder can correct the format (HE-AAC, mono/stereo) before the first samples
                if (enc == null || !wrote) { enc?.let { e -> try { e.lame.lame_close(e.gfp) } catch (x: Throwable) { } }; enc = Mp3(rate, minOf(ch, 2), kbps) }
                inCh = ch.coerceAtLeast(1)
            }, progress) { pcm, n ->
                val e = enc ?: return@decode
                val frames = n / inCh
                if (l.size < frames) { l = IntArray(frames); r = IntArray(frames) }
                for (i in 0 until frames) {
                    val a = pcm[i * inCh].toInt() shl 16
                    l[i] = a
                    r[i] = if (inCh > 1) pcm[i * inCh + 1].toInt() shl 16 else a
                }
                val need = (1.25 * frames + 7200).toInt()
                if (mp3.size < need) mp3 = ByteArray(need)
                val k = e.lame.lame_encode_buffer_int(e.gfp, l, r, frames, mp3, 0, mp3.size)
                if (k < 0) throw IllegalStateException("lame ${k}")
                os.write(mp3, 0, k)
                wrote = true
            }
            val e = enc ?: throw IllegalStateException("no audio")
            val k = e.lame.lame_encode_flush(e.gfp, mp3, 0, mp3.size)
            if (k > 0) os.write(mp3, 0, k)
            e.lame.lame_close(e.gfp)
        }
        out.length() > 0
    } catch (e: Throwable) {
        out.delete(); false
    }

    // ------------------------------------------------------------------ M4A (AAC, phone's encoder)

    fun toM4a(src: File, out: File, kbps: Int, progress: ((Float) -> Unit)? = null): Boolean {
        var enc: MediaCodec? = null
        var mux: MediaMuxer? = null
        return try {
            var track = -1
            var started = false
            var pts = 0L
            var rate = 44100
            var ch = 2
            val info = MediaCodec.BufferInfo()
            fun drain(end: Boolean) {
                val c = enc ?: return
                while (true) {
                    val o = c.dequeueOutputBuffer(info, if (end) 10_000 else 0)
                    if (o == MediaCodec.INFO_TRY_AGAIN_LATER) { if (!end) return else continue }
                    if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        track = mux!!.addTrack(c.outputFormat); mux!!.start(); started = true; continue
                    }
                    if (o < 0) continue
                    val b = c.getOutputBuffer(o)!!
                    if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
                    if (info.size > 0 && started) { b.position(info.offset); b.limit(info.offset + info.size); mux!!.writeSampleData(track, b, info) }
                    c.releaseOutputBuffer(o, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
                }
            }
            fun feed(pcm: ShortArray, n: Int, eos: Boolean) {
                val c = enc ?: return
                var off = 0
                do {
                    val i = c.dequeueInputBuffer(10_000)
                    if (i < 0) { drain(false); continue }
                    val b = c.getInputBuffer(i)!!.order(ByteOrder.LITTLE_ENDIAN)
                    val take = minOf(n - off, b.capacity() / 2)
                    b.asShortBuffer().put(pcm, off, take)
                    off += take
                    c.queueInputBuffer(i, 0, take * 2, pts, if (eos && off >= n) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
                    pts += take.toLong() / ch * 1_000_000L / rate
                    drain(false)
                } while (off < n)
            }
            mux = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            decode(src, { r, c ->
                if (enc == null) {
                    rate = r; ch = c
                    val f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, r, c).apply {
                        setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
                        setInteger(MediaFormat.KEY_BIT_RATE, kbps * 1000)
                        setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 64 * 1024)
                    }
                    enc = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC).apply { configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); start() }
                }
            }, progress) { pcm, n -> feed(pcm, n, false) }
            feed(ShortArray(0), 0, true)
            drain(true)
            true
        } catch (e: Throwable) {
            false
        } finally {
            try { enc?.stop() } catch (e: Exception) { }
            try { enc?.release() } catch (e: Exception) { }
            try { mux?.stop() } catch (e: Exception) { }
            try { mux?.release() } catch (e: Exception) { }
        }.also { ok -> if (!ok) out.delete() }
    }
}
