package com.familya.e2e

import android.content.Context
import androidx.test.platform.app.InstrumentationRegistry
import com.familya.core.Api
import com.familya.core.Code
import com.familya.core.Limit
import com.familya.core.Live
import com.familya.core.LiveInfo
import com.familya.core.Order
import com.familya.core.PlaceRule
import com.familya.core.Rules
import com.familya.core.Sleep
import com.familya.core.Study
import com.familya.core.Web
import com.familya.core.json
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import java.time.Instant
import java.time.ZoneId
import java.util.UUID

private val server get() = InstrumentationRegistry.getArguments().getString("server") ?: "http://127.0.0.1:8791/familya/"
fun JsonObject.text(k: String): String? = (this[k] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content
private val phone = buildJsonObject { put("model", "Test"); put("android", "15"); put("app", "1.0") }

/** Asks the test server the way an app does. */
open class Line(var token: String? = null) {
    private val api = Api({ token }, server)
    fun call(action: String, body: JsonObjectBuilder.() -> Unit = {}): JsonObject = runBlocking { api.call(action, buildJsonObject(body)) }
}

/** The supervisor of the child whose phone is tested; it survives a restart of the phone. */
object Parent : Line() {
    private val box = InstrumentationRegistry.getInstrumentation().targetContext.getSharedPreferences("e2e", Context.MODE_PRIVATE)
    private lateinit var child: String
    init {
        token = box.getString("token", null)
        box.getString("child", null)?.let { child = it }
    }
    fun start(name: String, gender: String) {
        token = null
        token = call("signup") { put("email", "t${UUID.randomUUID().toString().take(8)}@example.com"); put("password", "password-1"); put("name", t("سارة", "Sara")); put("tz", "Asia/Baghdad"); put("phone", phone) }.text("token")
        child = call("child-add") { put("name", name); put("gender", gender) }.text("child")!!
        box.edit().putString("token", token).putString("child", child).commit()
    }
    fun pairCode() = call("pair-code") { put("child", child) }.text("code")!!
    val state get() = call("state")
    val kid get() = state.getValue("children").jsonArray.first().jsonObject
    val status get() = kid["status"] as? JsonObject ?: JsonObject(emptyMap())
    val off get() = status["off"]?.jsonArray?.map { it.jsonPrimitive.content }
    val used get() = status["used"]?.jsonPrimitive?.int ?: 0
    val requests get() = state.getValue("requests").jsonArray.map { it.jsonObject }
    fun events(kind: String) = state.getValue("events").jsonArray.map { it.jsonObject }.filter { it.text("kind") == kind }
    fun rules(change: Rules.() -> Rules) = call("rules") { put("child", child); put("policy", json.encodeToJsonElement(json.decodeFromJsonElement<Rules>(kid.getValue("policy")).change())) }
    fun lock(on: Boolean) = call("lock") { put("child", child); put("on", on) }
    fun answer(request: String, ok: Boolean, min: Int? = null) = call("answer") { put("request", request); put("ok", ok); if (min != null) put("min", min) }
    fun app(pkg: String, mode: String, study: Boolean = false) = call("app-set") { put("child", child); put("pkg", pkg); put("mode", mode); put("study", study) }
    fun locate() = call("locate") { put("child", child) }
    fun report() = call("report") { put("child", child) }
    val code get() = kid.let { Code.now(it.text("secret")!!, state.text("now")!!.toDouble().toLong()) }

    /** Minutes from midnight in the family's time zone. */
    val minute get() = Instant.ofEpochMilli(state.text("now")!!.toDouble().toLong()).atZone(ZoneId.of("Asia/Baghdad")).let { it.hour * 60 + it.minute }

    // ---- straight to the phone, as the supervisor's app does it, without the server
    private var line: Live? = null

    /** The last order the child's phone says it follows. */
    @Volatile var followed = 0L
        private set
    fun join() {
        val s = state
        val topic = kid.getValue("phone").jsonObject.text("topic")!!
        main {
            line = Live { t, event, body -> if (t == topic && event == "done") followed = body["lock"]?.jsonPrimitive?.longOrNull ?: 0 }.apply {
                also(setOf(topic))
                start(json.decodeFromJsonElement<LiveInfo>(s.getValue("live")))
            }
        }
    }
    fun leave() {
        line?.let { l -> main { l.stop() } }
        line = null
    }

    /** Gives back the moment of the order, or null when the line is not there yet. */
    fun order(on: Boolean, at: Long = state.text("now")!!.toDouble().toLong()): Long? {
        val k = kid
        val o = Order(on, at, "Sara").sealed(child, k.text("secret")!!)
        return at.takeIf { main { line!!.send(k.getValue("phone").jsonObject.text("topic")!!, "lock", json.encodeToJsonElement(o).jsonObject) } }
    }
    fun tell(on: Boolean, at: Long) = call("lock") { put("child", child); put("on", on); put("at", at) }
    fun newVersion() = call("child-update") { put("child", child) }

    /** No limit holds; the protection of the settings stays. */
    fun calm() {
        rules { Rules(limit = Limit(false), sleep = Sleep(false), study = Study(false), approve = true, web = Web(), place = PlaceRule(false), guard = true) }
        lock(false)
    }
}
