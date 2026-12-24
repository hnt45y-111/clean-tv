package com.familya.kids

import com.familya.core.Live
import com.familya.core.LiveInfo
import com.familya.core.json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.time.Duration
import java.util.concurrent.CopyOnWriteArrayList

/** The open line, against a server that speaks like the real one. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], application = android.app.Application::class)
class LiveTest {
    private val server = MockWebServer()
    private val asked = CopyOnWriteArrayList<JsonObject>()
    @Volatile private var line: WebSocket? = null
    private val words = ArrayList<String>()
    private val live = Live { topic, event, body -> words += "$topic $event $body" }
    private fun JsonObject.text(k: String) = getValue(k).jsonPrimitive.content
    private fun accept() = server.enqueue(MockResponse().withWebSocketUpgrade(object : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) { line = webSocket }
        override fun onMessage(webSocket: WebSocket, text: String) {
            val m = json.parseToJsonElement(text).jsonObject
            asked += m
            if (m.text("event") != "broadcast") webSocket.send("""{"topic":"${m.text("topic")}","event":"phx_reply","ref":"${m.text("ref")}","payload":{"status":"ok","response":{}}}""")
        }
    }))
    private fun until(what: String, ok: () -> Boolean) {
        for (i in 0 until 600) {
            shadowOf(android.os.Looper.getMainLooper()).idle()
            if (ok()) return
            Thread.sleep(5)
        }
        throw AssertionError("$what; said: $words, asked: ${asked.map { it.text("topic") + " " + it.text("event") }}")
    }
    private fun say(topic: String, event: String, body: String = "{}") = line!!.send("""{"topic":"realtime:$topic","event":"broadcast","ref":null,"payload":{"type":"broadcast","event":"$event","payload":$body}}""")
    private fun start() {
        accept()
        live.start(LiveInfo(server.url("/realtime/v1/websocket").toString().replace("http", "ws"), "key", "own"))
        until("the line opens") { live.connected }
    }

    @After fun end() {
        live.stop()
        runCatching { server.shutdown() }
    }

    @Test fun listensAndSpeaksToTheFamily() {
        start()
        assertEquals("/realtime/v1/websocket?apikey=key&vsn=1.0.0", server.takeRequest().path)
        assertEquals("whatever was missed is asked for", listOf("own wake {}"), words)
        words.clear()
        say("own", "wake", """{"state":"x"}""")
        until("a message on its own line") { words.size == 1 }
        assertEquals("""own wake {"state":"x"}""", words.single())
        assertFalse("nobody speaks on a line without having joined it", live.send("kid", "lock", buildJsonObject { put("on", true) }))
        live.also(setOf("kid"))
        until("it joins the child's line") { live.send("kid", "lock", buildJsonObject { put("on", true) }) }
        until("and what it says arrives") { asked.last().text("event") == "broadcast" }
        assertEquals("""{"topic":"realtime:kid","event":"broadcast","payload":{"type":"broadcast","event":"lock","payload":{"on":true}},"ref":"${asked.last().text("ref")}"}""", asked.last().toString())
        say("kid", "done", """{"lock":5}""")
        until("the child's phone answers") { words.last() == """kid done {"lock":5}""" }
        live.also(emptySet())
        assertFalse(live.send("kid", "lock", buildJsonObject { }))
        until("it leaves") { asked.last().text("event") == "phx_leave" }
        say("kid", "done", """{"lock":6}""")
        say("own", "wake")
        until("the next message") { words.last() == "own wake {}" }
        assertFalse("what is said on a line that was left does not count", words.any { "6" in it })
    }

    @Test fun comesBackAfterItBroke() {
        live.also(setOf("kid"))
        start()
        until("both lines are open") { live.send("kid", "x", buildJsonObject { }) }
        val old = line
        accept()
        old!!.close(1001, null)
        until("it notices") { !live.connected }
        shadowOf(android.os.Looper.getMainLooper()).idleFor(Duration.ofSeconds(5))
        until("it is there again") { live.connected && live.send("kid", "x", buildJsonObject { }) }
        assertTrue(line !== old)
        assertEquals("own wake {}", words.last())
        live.stop()
        assertFalse(live.connected || live.send("own", "x", buildJsonObject { }))
    }
}
