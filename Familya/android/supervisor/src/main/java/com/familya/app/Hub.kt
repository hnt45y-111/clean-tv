package com.familya.app

import android.content.Context
import androidx.compose.runtime.mutableStateMapOf
import com.familya.core.Api
import com.familya.core.ApiError
import com.familya.core.Caller
import com.familya.core.Grant
import com.familya.core.Judge
import com.familya.core.Live
import com.familya.core.LiveInfo
import com.familya.core.LockInfo
import com.familya.core.Ms
import com.familya.core.Networks
import com.familya.core.Order
import com.familya.core.PushInfo
import com.familya.core.Rules
import com.familya.core.Verdict
import com.familya.core.Version
import com.familya.core.json
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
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
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import java.time.ZoneId

@Serializable
data class Person(val id: String, val name: String, val email: String = "", val owner: Boolean = false)

@Serializable
data class PhoneInfo(
    val model: String? = null, val android: String? = null, val app: String? = null, val since: Ms = 0, val seen: Ms = 0,
    /** The line of that phone: an order goes there directly. */
    val topic: String? = null,
)

/** What a child's phone is asked for. [lock]: the moment of the last order to lock or open it. [update]: the version it should have. */
@Serializable
data class Want(val lock: Ms = 0, val update: Int = 0)

@Serializable
data class Spot(val at: Ms, val lat: Double, val lon: Double, val acc: Float? = null)

/** What the child's phone last said about itself. [off] names the protections that do not work now. */
@Serializable
data class Status(
    val day: String? = null, val used: Int? = null, val battery: Int? = null, val charging: Boolean = false, val screen: Boolean = false,
    val app: String? = null, val mode: String? = null, val off: List<String> = emptyList(),
    /** The last order to lock or open that the phone follows. */
    val lock: Ms? = null,
    /** The number of its version, and what became of every right it needs: on, off or opened. */
    val build: Int? = null, val rights: Map<String, String> = emptyMap(),
    /** How far a new version has come there: wait, load, ask, right or fail. */
    val update: String? = null,
)

@Serializable
data class Child(
    val id: String, val name: String, val gender: String, val policy: Rules = Rules(), val lock: LockInfo? = null, val secret: String = "",
    val status: Status? = null, val statusAt: Ms? = null, val phone: PhoneInfo? = null, val place: Spot? = null, val grants: List<Grant> = emptyList(),
    val want: Want = Want(),
) {
    val girl get() = gender == "girl"

    /** The phone has not said yet that it follows the last order. One with an older app never says so. */
    val late get() = phone != null && status?.lock.let { it != null && it < want.lock }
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

/** The newest version of each app. */
@Serializable
data class Releases(val app: Version? = null, val kids: Version? = null)

@Serializable
data class Family(
    val now: Ms, val tz: String, val me: Person, val admins: List<Person> = emptyList(), val children: List<Child> = emptyList(),
    val requests: List<Ask> = emptyList(), val events: List<Event> = emptyList(), val last: Ms = 0, val live: LiveInfo? = null,
    val push: PushInfo? = null, val release: Releases = Releases(),
) {
    val zone: ZoneId by lazy { runCatching { ZoneId.of(tz) }.getOrDefault(ZoneId.of("Asia/Baghdad")) }
    fun child(id: String?) = children.firstOrNull { it.id == id }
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

    /** The server's last word. [family] is that word with the orders laid over it that are still on their way. */
    private var base = _family.value
    private val orders = HashMap<String, Order>()
    private val done = HashMap<String, Ms>()
    private fun show() {
        _family.value = base?.let { f -> f.copy(children = f.children.map(::over)) }
    }
    private fun over(k: Child): Child {
        val o = orders[k.id]?.takeIf { it.at > k.want.lock }
        val d = done[k.id]
        return k.copy(
            lock = if (o == null) k.lock else if (o.on) LockInfo(o.at, o.by) else null, want = if (o == null) k.want else k.want.copy(lock = o.at),
            status = if (d == null) k.status else (k.status ?: Status()).let { it.copy(lock = maxOf(d, it.lock ?: 0)) },
        )
    }

    private val live = Live(::word)
    private fun word(topic: String, event: String, body: JsonObject) {
        if (topic == base?.live?.topic) return refresh()
        // a child's phone says that it follows an order. Whatever else is said on its line is meant for that phone
        if (event != "done") return
        val k = base?.children?.firstOrNull { it.phone?.topic == topic } ?: return
        done[k.id] = (body["lock"] as? JsonPrimitive)?.longOrNull ?: return
        show()
    }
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

    /** The app is open on the screen: the children's phones answer it directly, and what it shows stays new. */
    var front = false
        set(v) {
            if (field == v) return
            field = v
            if (v) hold() else release()
            listen()
            rounds?.cancel()
            if (v) rounds = scope.launch {
                while (true) {
                    refresh(fresh = true)
                    delay(60_000)
                }
            }
        }
    private var rounds: Job? = null
    private fun listen() = live.also(if (front) base?.children.orEmpty().mapNotNull { it.phone?.topic }.toSet() else emptySet())

    private var asking: Job? = null
    private var again = false
    private var fresh = false

    /** [fresh]: a child's phone that has been quiet for a while is asked for its state too. */
    fun refresh(fresh: Boolean = false) {
        if (!_signedIn.value) return
        this.fresh = this.fresh || fresh
        if (asking?.isActive == true) {
            again = true
            return
        }
        asking = scope.launch {
            do {
                again = false
                val f = this@Hub.fresh
                this@Hub.fresh = false
                runCatching { load(f) }
            } while (again)
        }
    }

    /**
     * Locks a phone or opens it. The order goes straight to that phone and to the server at the same time, and the screen shows it at once;
     * whether the phone follows it is told by the phone itself.
     */
    suspend fun lock(child: String, on: Boolean) {
        val f = base ?: return
        val k = f.child(child) ?: return
        val o = Order(on, maxOf(now(), k.want.lock + 1, (orders[child]?.at ?: 0) + 1), f.me.name).let { if (k.secret.isEmpty()) it else it.sealed(k.id, k.secret) }
        orders[child] = o
        show()
        k.phone?.topic?.let { live.send(it, "lock", json.encodeToJsonElement(o).jsonObject) }
        suspend fun tell() = call("lock") { put("child", child); put("on", on); put("at", o.at) }
        try {
            try {
                tell()
            } catch (e: ApiError) {
                if (e.code != "net" && e.code != "server") throw e
                // the same order once more changes nothing if the server has it already
                delay(1_500)
                tell()
            }
        } finally {
            if (orders[child] === o) orders -= child
            show()
        }
        // its answer may have been missed on the line
        scope.launch {
            delay(PATIENCE)
            if (_family.value?.child(child)?.late == true) refresh(fresh = true)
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
        // an answer that was on its way while a newer one arrived
        if (base.let { it != null && it.me.id == f.me.id && it.now - f.now in 1..60_000 }) return
        ahead = f.now - System.currentTimeMillis()
        box.edit().putString("state", o.toString()).putLong("ahead", ahead).apply()
        base = f
        for (k in f.children) if ((k.status?.lock ?: 0) >= (done[k.id] ?: 0)) done -= k.id
        show()
        if (holders > 0) f.live?.let(live::start)
        listen()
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
        introduce()
        return r["recovery"]?.jsonPrimitive?.content
    }

    /** The name under which Firebase finds this phone. The server is told once. */
    private var name: String? = null
    fun named(name: String) {
        this.name = name
        introduce()
    }
    private fun introduce() {
        val n = name ?: return
        if (token == null || box.getString("push", null) == n) return
        scope.launch { runCatching { call("push") { put("name", n) } }.onSuccess { box.edit().putString("push", n).apply() } }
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
        base = null
        orders.clear()
        done.clear()
        show()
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

    companion object {
        /** So long a phone that is awake needs at most to follow an order. */
        const val PATIENCE = 12_000L
    }
}
