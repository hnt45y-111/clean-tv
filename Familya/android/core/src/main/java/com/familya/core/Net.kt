package com.familya.core

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.os.Handler
import android.os.Looper
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.random.Random

val json = Json { ignoreUnknownKeys = true; coerceInputValues = true; explicitNulls = false; encodeDefaults = true }

/** [code] is a code of the server, or "net" when it could not be reached. */
class ApiError(val code: String) : IOException(code)

/** Whoever answers the calls of an app: the server, or a stand-in during tests. */
fun interface Caller {
    suspend fun call(action: String, body: JsonObject): JsonObject
}

class Api(private val token: () -> String?, private val base: String = SERVER, private val http: OkHttpClient = client) {
    suspend fun call(action: String, body: JsonObject = JsonObject(emptyMap())): JsonObject = withContext(Dispatchers.IO) {
        val req = Request.Builder().url(base + action).post(body.toString().toRequestBody(JSON)).header("x-region", REGION)
        token()?.let { req.header("x-token", it) }
        val (status, text) = try {
            http.newCall(req.build()).execute().use { it.code to (it.body?.string() ?: "") }
        } catch (e: IOException) {
            throw ApiError("net")
        }
        val o = runCatching { json.parseToJsonElement(text).jsonObject }.getOrNull()
        if (status == 200 && o != null) return@withContext o
        // a page of a hotel network or a proxy is not an answer of the server
        throw ApiError(o?.get("error")?.jsonPrimitive?.content ?: if (o == null && status < 500) "net" else "server")
    }

    companion object {
        const val SERVER = BuildConfig.SERVER

        /** The function runs beside its database; anywhere else every step would travel around the world. */
        private const val REGION = "ap-northeast-2"
        private val JSON = "application/json".toMediaType()
        val client: OkHttpClient by lazy { OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(25, TimeUnit.SECONDS).callTimeout(40, TimeUnit.SECONDS).build() }
    }
}

@Serializable
data class LiveInfo(val url: String, val key: String, val topic: String)

/** Where Firebase finds this app, so a sleeping phone can be woken. Without it everything works, only later while the phone sleeps. */
@Serializable
data class PushInfo(val app: String, val key: String, val project: String, val sender: String)

/** A version of an app that can be installed. */
@Serializable
data class Version(val code: Int, val name: String)

/**
 * The open line to the server. [onWord] gets what is said on it: the topic, the name of the message and what is in it. A "wake" without
 * anything in it says "ask now"; it also comes when the line has just been opened. While the line is broken it is tried again with growing
 * pauses. All of it runs on the main thread.
 */
class Live(private val onWord: (topic: String, event: String, body: JsonObject) -> Unit) {
    private val main = Handler(Looper.getMainLooper())
    private var info: LiveInfo? = null
    private var socket: WebSocket? = null
    private var tries = 0
    private var ref = 1
    private var heard = true
    var connected = false
        private set

    /** Other phones of the family this one listens and speaks to. */
    private var more: Set<String> = emptySet()
    private val joined = HashSet<String>()
    private val asked = HashMap<String, String>()
    private val beat = object : Runnable {
        override fun run() {
            val s = socket ?: return
            // no answer to the last beat: the line is dead although nobody said so
            if (!heard) return lost(s)
            heard = false
            s.send("""{"topic":"phoenix","event":"heartbeat","payload":{},"ref":"${++ref}"}""")
            main.postDelayed(this, 25_000)
        }
    }
    private val again = Runnable { open() }

    fun start(to: LiveInfo) {
        if (to == info && socket != null) return
        stop()
        info = to
        open()
    }
    fun stop() {
        info = null
        tries = 0
        drop()
    }

    /** The network came back: do not wait for the pause to end. */
    fun hurry() {
        if (info == null || connected) return
        tries = 0
        open()
    }

    /** Listens to these topics as well, for as long as they are named here. */
    fun also(topics: Set<String>) {
        if (topics == more) return
        val gone = more - topics
        val new = topics - more
        more = topics
        if (!connected) return
        for (t in gone) {
            joined -= t
            asked -= t
            socket?.send("""{"topic":"realtime:$t","event":"phx_leave","payload":{},"ref":"${++ref}"}""")
        }
        new.forEach(::join)
    }

    /** Says something to whoever listens to [topic]. False when this phone is not on that line now. */
    fun send(topic: String, event: String, body: JsonObject): Boolean {
        val s = socket
        if (s == null || topic !in joined) return false
        return s.send(buildJsonObject {
            put("topic", "realtime:$topic")
            put("event", "broadcast")
            putJsonObject("payload") { put("type", "broadcast"); put("event", event); put("payload", body) }
            put("ref", "${++ref}")
        }.toString())
    }
    private fun join(topic: String) {
        val r = "${++ref}"
        asked[topic] = r
        socket?.send("""{"topic":"realtime:$topic","event":"phx_join","payload":{"config":{"broadcast":{"self":false,"ack":false},"presence":{"key":""},"private":false}},"ref":"$r","join_ref":"$r"}""")
    }
    private fun drop() {
        main.removeCallbacks(again)
        main.removeCallbacks(beat)
        connected = false
        joined.clear()
        asked.clear()
        socket?.cancel()
        socket = null
    }
    private fun lost(s: WebSocket) {
        if (s !== socket) return
        drop()
        if (info != null) main.postDelayed(again, (2_000L shl tries.coerceAtMost(5)) + Random.nextLong(2_000))
        tries++
    }
    private fun open() {
        val i = info ?: return
        drop()
        heard = true
        socket = line.newWebSocket(Request.Builder().url("${i.url}?apikey=${i.key}&vsn=1.0.0").build(), object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                main.post { if (webSocket === socket) join(i.topic) }
            }
            override fun onMessage(webSocket: WebSocket, text: String) {
                val m = runCatching { json.parseToJsonElement(text).jsonObject }.getOrNull() ?: return
                main.post { if (webSocket === socket) runCatching { hear(webSocket, i.topic, m) }.onFailure { Log.w("Familya", "line", it) } }
            }
            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                main.post { lost(webSocket) }
            }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                Log.i("Familya", "line: ${t.javaClass.simpleName}")
                main.post { lost(webSocket) }
            }
        })
    }
    private fun hear(s: WebSocket, own: String, m: JsonObject) {
        heard = true
        fun word(k: String) = (m[k] as? JsonPrimitive)?.content
        val topic = word("topic")?.removePrefix("realtime:") ?: return
        val body = m["payload"] as? JsonObject ?: JsonObject(emptyMap())
        when (word("event")) {
            "phx_reply" -> if (asked[topic] == word("ref")) {
                asked -= topic
                val ok = (body["status"] as? JsonPrimitive)?.content == "ok"
                if (ok) joined += topic
                if (topic != own) return
                if (!ok) return lost(s)
                connected = true
                tries = 0
                main.postDelayed(beat, 25_000)
                more.forEach(::join)
                onWord(own, "wake", JsonObject(emptyMap())) // whatever was missed meanwhile
            }
            "broadcast" -> if (topic in joined) onWord(topic, (body["event"] as? JsonPrimitive)?.content ?: "", body["payload"] as? JsonObject ?: JsonObject(emptyMap()))
            "phx_error", "phx_close" -> if (topic == own) lost(s) else joined -= topic
        }
    }

    private companion object {
        val line: OkHttpClient by lazy { Api.client.newBuilder().readTimeout(0, TimeUnit.MILLISECONDS).callTimeout(0, TimeUnit.MILLISECONDS).build() }
    }
}

/** Calls [onBack] on the main thread each time a network becomes usable. */
class Networks(private val c: Context, private val onBack: () -> Unit) : ConnectivityManager.NetworkCallback() {
    private val main = Handler(Looper.getMainLooper())
    private val cm get() = c.getSystemService(ConnectivityManager::class.java)
    fun start() = runCatching { cm.registerDefaultNetworkCallback(this) }
    fun stop() = runCatching { cm.unregisterNetworkCallback(this) }
    override fun onAvailable(network: Network) {
        main.post(onBack)
    }
}
