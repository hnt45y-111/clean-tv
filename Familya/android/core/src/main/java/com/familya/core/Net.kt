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
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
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
        const val SERVER = "https://pegjfuculkrkwitihfqg.supabase.co/functions/v1/familya/"

        /** The function runs beside its database; anywhere else every step would travel around the world. */
        private const val REGION = "ap-northeast-2"
        private val JSON = "application/json".toMediaType()
        val client: OkHttpClient by lazy { OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(25, TimeUnit.SECONDS).callTimeout(40, TimeUnit.SECONDS).build() }
    }
}

@Serializable
data class LiveInfo(val url: String, val key: String, val topic: String)

/**
 * The open line to the server. A message on it is empty and only says "ask now". While it is broken it is tried again with growing pauses.
 * All of it runs on the main thread.
 */
class Live(private val onWake: () -> Unit) {
    private val main = Handler(Looper.getMainLooper())
    private var info: LiveInfo? = null
    private var socket: WebSocket? = null
    private var tries = 0
    private var ref = 1
    private var heard = true
    var connected = false
        private set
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
    private fun drop() {
        main.removeCallbacks(again)
        main.removeCallbacks(beat)
        connected = false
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
        val topic = "realtime:${i.topic}"
        socket = line.newWebSocket(Request.Builder().url("${i.url}?apikey=${i.key}&vsn=1.0.0").build(), object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                webSocket.send("""{"topic":"$topic","event":"phx_join","payload":{"config":{"broadcast":{"self":false,"ack":false},"presence":{"key":""},"private":false}},"ref":"1","join_ref":"1"}""")
            }
            override fun onMessage(webSocket: WebSocket, text: String) {
                val m = runCatching { json.parseToJsonElement(text).jsonObject }.getOrNull() ?: return
                val event = m["event"]?.jsonPrimitive?.content
                val ours = m["topic"]?.jsonPrimitive?.content == topic
                main.post {
                    if (webSocket !== socket) return@post
                    heard = true
                    when (event) {
                        "phx_reply" -> if (ours && !connected) {
                            if (m["payload"]?.jsonObject?.get("status")?.jsonPrimitive?.content != "ok") return@post lost(webSocket)
                            connected = true
                            tries = 0
                            main.postDelayed(beat, 25_000)
                            onWake() // whatever was missed meanwhile
                        }
                        "broadcast" -> if (ours) onWake()
                        "phx_error", "phx_close" -> if (ours) lost(webSocket)
                    }
                }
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
