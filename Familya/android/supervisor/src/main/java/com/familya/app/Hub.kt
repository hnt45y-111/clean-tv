package com.familya.app

import android.content.Context
import androidx.compose.runtime.mutableStateMapOf
import com.familya.core.Api
import com.familya.core.ApiError
import com.familya.core.Grant
import com.familya.core.Judge
import com.familya.core.Live
import com.familya.core.LiveInfo
import com.familya.core.LockInfo
import com.familya.core.Ms
import com.familya.core.Networks
import com.familya.core.Rules
import com.familya.core.Verdict
import com.familya.core.json
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.time.ZoneId

@Serializable
data class Person(val id: String, val name: String, val email: String = "", val owner: Boolean = false)

@Serializable
data class PhoneInfo(val model: String? = null, val android: String? = null, val app: String? = null, val since: Ms = 0, val seen: Ms = 0)

@Serializable
data class Spot(val at: Ms, val lat: Double, val lon: Double, val acc: Float? = null)

/** What the child's phone last said about itself. [off] names the protections that do not work now. */
@Serializable
data class Status(
    val day: String? = null, val used: Int? = null, val battery: Int? = null, val charging: Boolean = false, val screen: Boolean = false,
    val app: String? = null, val mode: String? = null, val off: List<String> = emptyList(),
)

@Serializable
data class Child(
    val id: String, val name: String, val gender: String, val policy: Rules = Rules(), val lock: LockInfo? = null, val secret: String = "",
    val status: Status? = null, val statusAt: Ms? = null, val phone: PhoneInfo? = null, val place: Spot? = null, val grants: List<Grant> = emptyList(),
) {
    val girl get() = gender == "girl"
    fun judge(zone: ZoneId) = Judge(policy, zone, lock != null, grants)
    fun used(zone: ZoneId, now: Long): Int = status?.takeIf { it.day == judge(zone).day(now) }?.used ?: 0
    fun verdict(zone: ZoneId, now: Long): Verdict = judge(zone).at(now, used(zone, now))
}

@Serializable
data class Ask(
    val id: String, val child: String, val kind: String, val min: Int? = null, val pkg: String? = null, val label: String? = null, val note: String? = null, val at: Ms,
    /** For an app: true = it was just installed, false = a supervisor had blocked it. */
    val fresh: Boolean? = null,
)

@Serializable
data class Event(val id: Ms, val child: String? = null, val at: Ms, val kind: String, val data: Map<String, JsonElement> = emptyMap()) {
    fun text(key: String): String? = (data[key] as? JsonPrimitive)?.content
}

@Serializable
data class Family(
    val now: Ms, val tz: String, val me: Person, val admins: List<Person> = emptyList(), val children: List<Child> = emptyList(),
    val requests: List<Ask> = emptyList(), val events: List<Event> = emptyList(), val last: Ms = 0, val live: LiveInfo? = null,
) {
    val zone: ZoneId by lazy { runCatching { ZoneId.of(tz) }.getOrDefault(ZoneId.of("Asia/Baghdad")) }
    fun child(id: String?) = children.firstOrNull { it.id == id }
}

fun interface Caller {
    suspend fun call(action: String, body: JsonObject): JsonObject
}

/** The one place that knows the account and the family. Everything on the screens is read from [family]. */
class Hub(private val c: Context, caller: Caller? = null) {
    private val box = c.getSharedPreferences("family", Context.MODE_PRIVATE)
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var token: String? = box.getString("token", null)
    private val api = caller ?: Api({ token }).let { a -> Caller { act, body -> a.call(act, body) } }
    private val _family = MutableStateFlow(box.getString("state", null)?.let { runCatching { json.decodeFromString<Family>(it) }.getOrNull() })
    val family: StateFlow<Family?> = _family.asStateFlow()
    private val _signedIn = MutableStateFlow(token != null)
    val signedIn: StateFlow<Boolean> = _signedIn.asStateFlow()

    /** Answers that pages may show again at once while they ask for newer ones. */
    val kept = mutableStateMapOf<String, JsonObject>()

    /** The code of the last trouble, or null when the last call went through. */
    val trouble = MutableStateFlow<String?>(null)

    /** Server clock minus this phone's clock. */
    private var ahead = box.getLong("ahead", 0)
    fun now() = System.currentTimeMillis() + ahead

    private val live = Live { refresh() }
    private val networks = Networks(c) {
        live.hurry()
        if (holders > 0) refresh()
    }
    private var holders = 0

    /** The screen or the background service wants news at once. The line stays open while anyone holds it. */
    fun hold() {
        if (holders++ == 0) {
            networks.start()
            _family.value?.live?.let(live::start)
        }
    }
    fun release() {
        if (--holders == 0) {
            networks.stop()
            live.stop()
        }
    }

    private var asking: Job? = null
    private var again = false
    fun refresh(fresh: Boolean = false) {
        if (!_signedIn.value) return
        if (asking?.isActive == true) {
            again = true
            return
        }
        asking = scope.launch {
            var f = fresh
            do {
                again = false
                runCatching { load(f) }
                f = false
            } while (again)
        }
    }
    suspend fun load(fresh: Boolean = false) {
        take(call("state") { put("fresh", fresh) })
    }

    /** Calls the server; the answer of an action that changes something carries the new state. */
    suspend fun call(action: String, body: JsonObjectBuilder.() -> Unit = {}): JsonObject {
        try {
            val r = api.call(action, buildJsonObject { put("since", _family.value?.last ?: 0); body() })
            trouble.value = null
            (r["state"] as? JsonObject)?.let(::take)
            return r
        } catch (e: ApiError) {
            if (e.code == "signin" && token != null) forget()
            else if (e.code == "net" || e.code == "server") trouble.value = e.code
            throw e
        }
    }
    private fun take(o: JsonObject) {
        val f = json.decodeFromJsonElement<Family>(o)
        ahead = f.now - System.currentTimeMillis()
        box.edit().putString("state", o.toString()).putLong("ahead", ahead).apply()
        _family.value = f
        if (holders > 0) f.live?.let(live::start)
        Alerts.update(c, f)
    }

    /** Sign in, sign up, join or recover. Gives back the new recovery code when there is one. */
    suspend fun enter(action: String, body: JsonObjectBuilder.() -> Unit): String? {
        val r = call(action) {
            body()
            put("phone", buildJsonObject {
                put("model", listOf(android.os.Build.MANUFACTURER.replaceFirstChar(Char::uppercase), android.os.Build.MODEL).joinToString(" "))
                put("android", android.os.Build.VERSION.RELEASE)
                put("app", BuildConfig.VERSION_NAME)
            })
        }
        token = r.getValue("token").jsonPrimitive.content
        box.edit().putString("token", token).apply()
        runCatching { load() }
        return r["recovery"]?.jsonPrimitive?.content
    }

    /** After the recovery code has been read: the family opens. */
    fun open() {
        _signedIn.value = token != null
        if (_family.value == null) refresh()
        Line.follow(c)
    }
    fun forget() {
        token = null
        live.stop()
        box.edit().clear().apply()
        kept.clear()
        _family.value = null
        _signedIn.value = false
        Alerts.clear(c)
        Line.follow(c)
    }

    // ---- small choices of this phone
    var instant: Boolean
        get() = box.getBoolean("instant", true)
        set(v) {
            box.edit().putBoolean("instant", v).apply()
            Line.follow(c)
        }
}
