package com.dudu.browser

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ParsersTest {
    @Test
    fun xStyleMasterWithSeparateAudio() {
        val text = """
            #EXTM3U
            #EXT-X-VERSION:6
            #EXT-X-INDEPENDENT-SEGMENTS
            #EXT-X-MEDIA:NAME="Audio",TYPE=AUDIO,GROUP-ID="audio-128000",AUTOSELECT=YES,URI="/ext_tw_video/123456789012/pu/pl/mp4a/128000/a.m3u8"
            #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=2176000,BANDWIDTH=2400000,RESOLUTION=720x1280,CODECS="mp4a.40.2,avc1.640020",AUDIO="audio-128000"
            /ext_tw_video/123456789012/pu/pl/avc1/720x1280/hi.m3u8
            #EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=632000,BANDWIDTH=700000,RESOLUTION=320x568,CODECS="mp4a.40.2,avc1.4d001e",AUDIO="audio-128000"
            /ext_tw_video/123456789012/pu/pl/avc1/320x568/lo.m3u8
        """.trimIndent()
        val pl = Hls.parse("https://video.twimg.com/ext_tw_video/123456789012/pu/pl/master.m3u8", text)
        assertTrue(pl.isMaster)
        assertEquals(2, pl.variants.size)
        val best = pl.variants[0]
        assertEquals("720p", best.label) // portrait: short side
        assertEquals("https://video.twimg.com/ext_tw_video/123456789012/pu/pl/mp4a/128000/a.m3u8", best.audioUrl)
        assertEquals("H.264 + AAC", codecName(best.codecs))
        assertEquals(1, pl.audioTracks.size)
    }

    @Test
    fun fmp4MediaPlaylist() {
        val text = """
            #EXTM3U
            #EXT-X-TARGETDURATION:3
            #EXT-X-MAP:URI="/v/init.mp4"
            #EXTINF:3.000,
            /v/0/3000/s1.m4s
            #EXTINF:2.500,
            /v/3000/5500/s2.m4s
            #EXT-X-ENDLIST
        """.trimIndent()
        val pl = Hls.parse("https://video.twimg.com/x/hi.m3u8", text)
        assertFalse(pl.isMaster)
        assertTrue(pl.ended)
        assertEquals("https://video.twimg.com/v/init.mp4", pl.initUrl)
        assertEquals(2, pl.segments.size)
        assertEquals(5.5, pl.duration, 0.001)
    }

    @Test
    fun dashTemplateWithTimeline() {
        val mpd = """
            <?xml version="1.0"?>
            <MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT0H1M0.00S">
              <Period>
                <AdaptationSet mimeType="video/mp4" segmentAlignment="true">
                  <SegmentTemplate timescale="1000" initialization="v/${'$'}RepresentationID${'$'}/init.mp4" media="v/${'$'}RepresentationID${'$'}/${'$'}Time${'$'}.m4s">
                    <SegmentTimeline><S t="0" d="4000" r="13"/><S d="4000"/></SegmentTimeline>
                  </SegmentTemplate>
                  <Representation id="1080" bandwidth="4000000" width="1920" height="1080" codecs="avc1.640028" frameRate="30000/1001"/>
                  <Representation id="480" bandwidth="900000" width="854" height="480" codecs="avc1.4d401e"/>
                </AdaptationSet>
                <AdaptationSet mimeType="audio/mp4" lang="ar">
                  <SegmentTemplate timescale="48000" duration="192000" startNumber="1" initialization="a/init.mp4" media="a/seg-${'$'}Number%05d${'$'}.m4s"/>
                  <Representation id="aud" bandwidth="128000" codecs="mp4a.40.2"/>
                </AdaptationSet>
              </Period>
            </MPD>
        """.trimIndent()
        val m = Dash.parse("https://cdn.example.com/x/manifest.mpd", mpd)
        assertFalse(m.live)
        assertEquals(60.0, m.duration, 0.01)
        val v = m.reps.first { it.id == "1080" }
        assertEquals("video", v.type)
        assertEquals(15, v.segments.size)
        assertEquals("https://cdn.example.com/x/v/1080/56000.m4s", v.segments.last().url)
        assertEquals("https://cdn.example.com/x/v/1080/init.mp4", v.init!!.url)
        assertEquals(29.97, v.fps, 0.01)
        val a = m.reps.first { it.type == "audio" }
        assertEquals(15, a.segments.size)
        assertEquals("https://cdn.example.com/x/a/seg-00015.m4s", a.segments.last().url)
        assertEquals("ar", a.lang)
    }

    @Test
    fun redditStyleBaseUrlFiles() {
        val mpd = """
            <MPD xmlns="urn:mpeg:dash:schema:mpd:2011" mediaPresentationDuration="PT12.5S" type="static">
              <Period duration="PT12.5S">
                <AdaptationSet contentType="video">
                  <Representation id="2" bandwidth="1200000" width="720" height="1280" mimeType="video/mp4" codecs="avc1.4d401f">
                    <BaseURL>DASH_720.mp4</BaseURL>
                    <SegmentBase indexRange="808-899"><Initialization range="0-807"/></SegmentBase>
                  </Representation>
                </AdaptationSet>
                <AdaptationSet contentType="audio">
                  <Representation id="5" bandwidth="128000" mimeType="audio/mp4" codecs="mp4a.40.2"><BaseURL>DASH_AUDIO_128.mp4</BaseURL></Representation>
                </AdaptationSet>
              </Period>
            </MPD>
        """.trimIndent()
        val m = Dash.parse("https://v.redd.it/abc/DASHPlaylist.mpd?a=1", mpd)
        assertEquals("https://v.redd.it/abc/DASH_720.mp4", m.reps.first { it.type == "video" }.single)
        assertEquals("https://v.redd.it/abc/DASH_AUDIO_128.mp4", m.reps.first { it.type == "audio" }.single)
    }

    @Test
    fun dashSegmentListAndDrm() {
        val mpd = """
            <MPD xmlns="urn:mpeg:dash:schema:mpd:2011" mediaPresentationDuration="PT8S">
              <Period>
                <AdaptationSet mimeType="video/mp4">
                  <ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"/>
                  <Representation id="p" bandwidth="1" width="1280" height="720">
                    <SegmentList duration="4"><Initialization sourceURL="i.mp4"/><SegmentURL media="1.m4s"/><SegmentURL media="2.m4s"/></SegmentList>
                  </Representation>
                </AdaptationSet>
              </Period>
            </MPD>
        """.trimIndent()
        val r = Dash.parse("https://e.com/m.mpd", mpd).reps.single()
        assertTrue(r.drm)
        assertEquals(2, r.segments.size)
        assertEquals("https://e.com/i.mp4", r.init!!.url)
    }

    @Test
    fun durations() {
        assertEquals(3723.5, Dash.seconds("PT1H2M3.5S"), 0.001)
        assertEquals(90.0, Dash.seconds("PT1M30S"), 0.001)
    }

    @Test fun youtubeIds() {
        val id = "dQw4w9WgXcQ"
        listOf(
            "https://www.youtube.com/watch?v=$id", "https://m.youtube.com/watch?feature=share&v=$id&t=10",
            "https://youtu.be/$id?si=abc", "https://www.youtube.com/shorts/$id", "https://youtube.com/live/$id",
        ).forEach { assertEquals(it, id, YouTube.id(it)) }
        assertEquals(null, YouTube.id("https://example.com/watch?v=$id"))
    }

    @Test fun mp3Encodes() {
        val e = AudioConv.Mp3(44100, 2, 192)
        val n = 44100
        val l = IntArray(n) { (Math.sin(it * 2 * Math.PI * 440 / 44100) * 12000).toInt() shl 16 }
        val out = java.io.ByteArrayOutputStream()
        val buf = ByteArray(n * 2 + 7200)
        var k = e.lame.lame_encode_buffer_int(e.gfp, l, l, n, buf, 0, buf.size)
        out.write(buf, 0, k)
        k = e.lame.lame_encode_flush(e.gfp, buf, 0, buf.size)
        out.write(buf, 0, k)
        val b = out.toByteArray()
        assertTrue("size ${b.size}", b.size in 20_000..30_000) // ~1 s at 192 kbps = 24 KB
        assertEquals(0xFF, b[0].toInt() and 0xFF)
        assertEquals(0xE0, b[1].toInt() and 0xE0)
    }
}
