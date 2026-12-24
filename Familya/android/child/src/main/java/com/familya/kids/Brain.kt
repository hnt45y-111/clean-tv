package com.familya.kids

import android.content.Context
import android.content.SharedPreferences
import android.os.SystemClock
import android.provider.Settings
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.familya.core.Api
import com.familya.core.ApiError
import com.familya.core.AppLists
import com.familya.core.Caller
import com.familya.core.Code
import com.familya.core.Grant
import com.familya.core.Judge
import com.familya.core.LiveInfo
import com.familya.core.LockInfo
import com.familya.core.Mode
import com.familya.core.Ms
import com.familya.core.Order
import com.familya.core.Parcel
import com.familya.core.PushInfo
import com.familya.core.Rules
import com.familya.core.Seal
import com.familya.core.Verdict
import com.familya.core.Version
import com.familya.core.json
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.double
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import java.time.ZoneId
import java.util.UUID
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.math.abs

/**
 * What the supervisor waits for. [place]: the moment they asked where the phone is. [lock]: the moment of the last order to lock or open.
 * [update]: the number of the version this app should have.
 */
@Serializable
data class Wish(
    val place: Ms = 0, val lock: Ms = 0,
    /** The version this phone should have, and when a supervisor asked for it. */
    val update: Int = 0, val updateAt: Ms = 0,
)

/** A request of the child and its answer. */
@Serializable
data class Asked(
    val id: String, val kind: String, val min: Int? = null, val pkg: String? = null, val label: String? = null, val state: String = "wait",
    val got: Int? = null, val at: Ms = 0, val answered: Ms? = null,
)

/** Everything the server says about this child. It is kept on the phone, so the rules hold without a connection too. */
@Serializable
data class Kid(
    val now: Ms, val id: String, val name: String, val gender: String, val tz: String = "Asia/Baghdad", val policy: Rules = Rules(), val lock: LockInfo? = null,
    val want: Wish = Wish(), val secret: String = "", val day: String? = null, val used: Int = 0, val apps: AppLists = AppLists(),
    val grants: List<Grant> = emptyList(), val requests: List<Asked> = emptyList(), val live: LiveInfo? = null,
    val push: PushInfo? = null, val release: Version? = null,
) {
    val zone: ZoneId by lazy { runCatching { ZoneId.of(tz) }.getOrDefault(ZoneId.of("Asia/Baghdad")) }
}

/** A line for the supervisors' log. */
@Serializable
data class Note(val kind: String, val at: Ms, val data: JsonObject = JsonObject(emptyMap()))

@Serializable
data class Fix(val at: Ms, val lat: Double, val lon: Double, val acc: Float? = null)

/** What the phone has to remember by itself. The lists wait here until the server has them. */
@Serializable
data class Keep(
    val events: List<Note> = emptyList(), val places: List<Fix> = emptyList(),
    /** Minutes given and the lock opened on this phone with the supervisor's code. */
    val given: List<Grant> = emptyList(), val opened: Ms? = null,
    /** The last code that was used: every code works once. */
    val slot: Long = 0,
    /** The apps the server knows. [based]: the first list has arrived there completely, so any other app is a new one. */
    val known: Set<String> = emptySet(), val based: Boolean = false,
    /** The wish for a place that was answered last, and the moment of the last place. */
    val placed: Ms = 0, val fixed: Ms = 0,
    /** Answers the child has already seen, and protections already reported as missing. */
    val told: Set<String> = emptySet(), val off: Set<String> = emptySet(),
    /** The steps on this phone are finished: from now on the settings are protected. */
    val ready: Boolean = false, val since: Ms = 0,
    /** The supervisor's section is open until then. */
    val free: Ms = 0,
)

/**
 * The server's time, also without a connection. It follows the counter that runs since the phone was switched on, so moving the phone's
 * clock changes nothing here.
 */
class Timekeeper(private val box: SharedPreferences, private val boot: Int, private val up: () -> Long = SystemClock::elapsedRealtime, private val wall: () -> Long = System::currentTimeMillis) {
    private var ahead = box.getLong("ahead", 0)
    private var base = if (boot >= 0 && box.getInt("boot", -1) == boot) box.getLong("base", wall() - up()) else maxOf(wall() + ahead, box.getLong("seen", 0)) - up()
    init {
        save()
    }

    fun now() = up() + base
    fun set(server: Long) {
        base = server - up()
        ahead = server - wall()
        save()
    }

    /** True when the phone's own clock was moved since the last look. Small corrections do not count. */
    fun moved(): Boolean {
        val far = abs(now() - wall() - ahead) >= 120_000
        ahead = now() - wall()
        save()
        return far
    }
    fun save() = box.edit().putInt("boot", boot).putLong("base", base).putLong("ahead", ahead).putLong("seen", now()).apply()
}

/** Milliseconds per day and app. The empty name is the screen time that counts for the day's limit. */
class Usage(private val box: SharedPreferences) {
    class Row(val day: String, val pkg: String, val sec: Int)

    private val days: MutableMap<String, MutableMap<String, Long>> = read("days")
    private val sent: MutableMap<String, MutableMap<String, Long>> = read("sent")
    private var dirty = false
    private fun read(key: String): MutableMap<String, MutableMap<String, Long>> =
        box.getString(key, null)?.let { runCatching { json.decodeFromString<Map<String, Map<String, Long>>>(it) }.getOrNull() }.orEmpty().mapValues { it.value.toMutableMap() }.toMutableMap()

    fun add(day: String, apps: Collection<String>, ms: Long, counts: Boolean) {
        val d = days.getOrPut(day) { HashMap() }
        for (a in apps) d[a] = (d[a] ?: 0) + ms
        if (counts) d[""] = (d[""] ?: 0) + ms
        dirty = true
    }
    fun used(day: String): Int = ((days[day]?.get("") ?: 0) / 1000).toInt()

    /** The server may know more of a day than this phone, after a new installation for example. */
    fun raise(day: String, sec: Int) {
        if (sec <= used(day)) return
        days.getOrPut(day) { HashMap() }[""] = sec * 1000L
        sent.getOrPut(day) { HashMap() }[""] = sec.toLong()
        dirty = true
    }

    /** What the server does not have yet. */
    fun fresh(): List<Row> = days.flatMap { (day, apps) -> apps.map { (p, ms) -> Row(day, p, (ms / 1000).toInt().coerceAtMost(86_400)) } }.filter { it.sec > 0 && it.sec > (sent[it.day]?.get(it.pkg) ?: 0) }.take(400)
    fun done(rows: List<Row>) {
        for (r in rows) sent.getOrPut(r.day) { HashMap() }[r.pkg] = r.sec.toLong()
        if (rows.isNotEmpty()) dirty = true
    }
    fun save(today: String? = null) {
        if (today != null) for (old in days.keys.filter { it != today }.sorted().dropLast(3)) {
            days.remove(old)
            sent.remove(old)
            dirty = true
        }
        if (!dirty) return
        dirty = false
        box.edit().putString("days", json.encodeToString<Map<String, Map<String, Long>>>(days)).putString("sent", json.encodeToString<Map<String, Map<String, Long>>>(sent)).apply()
    }
    fun clear() {
        days.clear()
        sent.clear()
        dirty = true
        save()
    }
}

/** What the brain asks of the phone it lives in. */
interface Phone {
    val model: String
    val android: String
    val app: String

    /** Package → name of every app that can be opened, without the ones a phone cannot do without. */
    fun apps(): Map<String, String>

    /** A small picture as base64. */
    fun icon(pkg: String): String?
    fun status(): JsonObject

    /** All limits end: the phone gives back every right it was lent. */
    fun release()
}

/** The one place that knows the rules, the time already used and what the server still has to hear. Everything here runs on the main thread. */
class Brain(c: Context, private val phone: Phone, caller: Caller? = null, boot: Int = bootCount(c), up: () -> Long = SystemClock::elapsedRealtime, wall: () -> Long = System::currentTimeMillis) {
    private val box = c.getSharedPreferences("child", Context.MODE_PRIVATE)
    private val clock = Timekeeper(c.getSharedPreferences("time", Context.MODE_PRIVATE), boot, up, wall)
    private val usage = Usage(c.getSharedPreferences("usage", Context.MODE_PRIVATE))
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var token: String? = box.getString("token", null)
    private val api = caller ?: Api({ token }).let { a -> Caller { act, body -> a.call(act, body) } }

    var kid by mutableStateOf(box.getString("state", null)?.let { runCatching { json.decodeFromString<Kid>(it) }.getOrNull() })
        private set
    var keep by mutableStateOf(box.getString("keep", null)?.let { runCatching { json.decodeFromString<Keep>(it) }.getOrNull() } ?: Keep())
        private set

    /** The code of the last trouble with the server, or null when the last call went through. */
    var trouble by mutableStateOf<String?>(null)
        private set
    val paired get() = token != null && kid != null
    init {
        // a battery that was pulled out loses the last minutes of this phone, but not what the server already knew
        kid?.let { if (it.day != null) usage.raise(it.day, it.used) }
    }

    /** The last time the server answered. */
    var heard = 0L
        private set

    /** Called after anything that can change what the screen may show. */
    val watchers = CopyOnWriteArrayList<() -> Unit>()

    /** An answer of a supervisor has arrived. */
    var tell: (Asked) -> Unit = {}
    private fun changed() = watchers.forEach { it() }

    fun now() = clock.now()

    // ---- what holds now ---------------------------------------------------------------------------------
    /** An order that came here faster than the server's own word. It holds until that word has caught up. */
    private var order: Order? = null
    private var orderAt = 0L
    private val locked: Boolean get() {
        val k = kid ?: return false
        val o = order?.takeIf { it.at > k.want.lock }
        val since = if (o != null) o.at.takeIf { o.on } else k.lock?.at
        return since != null && since > (keep.opened ?: 0)
    }

    /** The moment of the last order this phone follows. The supervisor sees with it that the phone has really closed or opened. */
    private val obeyed: Long get() = maxOf(kid?.want?.lock ?: 0, order?.at ?: 0, keep.opened ?: 0)
    private var said = -1L
    private var shouted = 0L

    /** Says something on the open line, for whoever of the family listens right now. */
    var shout: (event: String, body: JsonObject) -> Unit = { _, _ -> }
    private fun confirm() {
        if (obeyed <= shouted) return
        shouted = obeyed
        shout("done", buildJsonObject { put("lock", shouted) })
    }

    /** What came over the open line, or with a message that has woken the phone. */
    fun word(event: String, body: JsonObject) {
        if (!paired) return
        when {
            event == "lock" -> runCatching { json.decodeFromJsonElement<Order>(body) }.getOrNull()?.let(::obey)
            "state" in body -> if (!news(body)) hurry()
            else -> hurry("ask" in body)
        }
    }
    fun obey(o: Order) {
        val k = kid ?: return
        // an order that was overtaken by a later one, or that somebody kept back, means nothing any more
        if (o.at <= obeyed || abs(now() - o.at) > 10 * 60_000 || !o.genuine(k.id, k.secret)) return
        order = o
        orderAt = now()
        changed()
        confirm()
        hurry(true)
        // the supervisor's phone tells the server too. If the server never hears of it, the order falls away
        scope.launch {
            delay(ORDER + 500)
            if (order === o) hurry()
        }
    }

    /** The server's new state came with the message. False: this phone has to ask for it. */
    private fun news(body: JsonObject): Boolean {
        val k = kid ?: return false
        val text = (body["state"] as? JsonPrimitive)?.content ?: return false
        if (Seal.of(k.secret, "state", text) != (body["sig"] as? JsonPrimitive)?.content) return false
        return runCatching {
            val o = json.parseToJsonElement(text).jsonObject
            // an old one, sent once more
            if (o.getValue("now").jsonPrimitive.double <= k.now) return true
            // what stays on this phone does not travel with it
            take(JsonObject(o + ("secret" to JsonPrimitive(k.secret)) + (k.live?.let { mapOf("live" to json.encodeToJsonElement(it)) } ?: emptyMap())))
            if (obeyed != said) hurry(true)
        }.isSuccess
    }
    private fun judge(k: Kid) = Judge(k.policy, k.zone, locked, if (keep.given.isEmpty()) k.grants else (k.grants + keep.given).distinctBy { it.id })
    fun day(): String = kid?.let { judge(it).day(now()) } ?: ""
    fun used(): Int = usage.used(day())
    fun verdict(): Verdict = kid?.takeIf { paired }?.let { judge(it).at(now(), used()) } ?: Verdict(Mode.FREE)
    fun nextStop(): Pair<Long, Mode>? = kid?.takeIf { paired }?.let { judge(it).nextStop(now(), used()) }
    fun nextSleep(): Long? = kid?.let { judge(it).nextSleep(now()) }
    fun nextStudy(): Long? = kid?.let { judge(it).nextStudy(now()) }

    /** The apps on this phone, renewed whenever one comes or goes. */
    var apps: Map<String, String> = emptyMap()
        private set
    suspend fun renewApps() {
        val list = withContext(Dispatchers.IO) { runCatching { phone.apps() }.getOrNull() } ?: return
        if (list == apps) return
        apps = list
        changed()
    }

    /** What the supervisor chose, and a new app waits here even before the server has heard of it. */
    fun lists(): AppLists {
        val k = kid ?: return AppLists()
        if (!keep.based || !k.policy.approve) return k.apps
        val new = apps.keys - keep.known
        return if (new.isEmpty()) k.apps else k.apps.copy(wait = k.apps.wait + new)
    }

    /** [ms] on the screen in [open]; [counts]: it is taken from the time of the day. */
    fun count(open: Collection<String>, ms: Long, counts: Boolean) = usage.add(day(), open, ms, counts)
    fun save() {
        clock.save()
        usage.save(day())
    }

    // ---- the supervisor's code ----------------------------------------------------------------------------
    enum class Try { OK, WRONG, WAIT }

    /** Minutes until the next code may be tried; after five wrong ones it takes longer each time. */
    val pause: Int get() = ((box.getLong("again", 0) - now() + 59_999) / 60_000).toInt().coerceIn(0, 60)

    fun enter(code: String): Try {
        val k = kid ?: return Try.WRONG
        if (pause > 0) return Try.WAIT
        val slot = Code.check(k.secret, code, now(), keep.slot)
        if (slot == null) {
            val n = box.getInt("wrong", 0) + 1
            box.edit().putInt("wrong", n).putLong("again", if (n % 5 == 0) now() + minOf(60, n) * 60_000L else 0).apply()
            return if (n % 5 == 0) Try.WAIT else Try.WRONG
        }
        box.edit().remove("wrong").remove("again").apply()
        set(keep.copy(slot = slot, free = now() + SECTION))
        note("code") { put("use", "open") }
        changed()
        hurry(true)
        return Try.OK
    }
    val inside: Boolean get() = keep.free > now()
    fun close() {
        if (keep.free == 0L) return
        set(keep.copy(free = 0))
        changed()
    }
    fun give(min: Int) {
        set(keep.copy(given = keep.given + Grant(UUID.randomUUID().toString(), min, now())))
        note("code") { put("use", "time"); put("min", min) }
        changed()
        hurry(true)
    }
    fun unlock() {
        // later than any order so far, whatever the clock of the phone it came from says
        set(keep.copy(opened = maxOf(now(), obeyed + 1)))
        order = null
        changed()
        confirm()
        hurry(true)
    }

    // ---- what the server should hear ------------------------------------------------------------------------
    fun note(kind: String, data: JsonObjectBuilder.() -> Unit = {}) {
        if (!paired) return
        set(keep.copy(events = (keep.events + Note(kind, now(), buildJsonObject(data))).takeLast(200)))
    }
    fun place(f: Fix) = set(keep.copy(places = (keep.places + f).takeLast(400), fixed = f.at, placed = maxOf(keep.placed, kid?.want?.place ?: 0)))

    /** The supervisor waits for the place, or it is time for the next one. */
    fun placeDue(): Boolean {
        val k = kid ?: return false
        if (!paired) return false
        // a wish older than ten minutes was answered by nobody because the phone was off; the usual rhythm answers it
        if (k.want.place > keep.placed && now() - k.want.place < 10 * 60_000) return true
        return k.policy.place.on && now() - keep.fixed >= k.policy.place.every * 60_000L - 30_000
    }

    /** Which protections do not work now; each one is reported once when it stops and once when it works again. */
    fun protection(off: List<String>) {
        if (!keep.ready || !paired) return
        val now = off.toSet()
        if (now == keep.off) return
        for (w in now - keep.off) note("off") { put("what", w) }
        for (w in keep.off - now) note("on") { put("what", w) }
        set(keep.copy(off = now))
        hurry(true)
    }
    fun ready() {
        if (keep.ready) return
        set(keep.copy(ready = true, free = 0))
        changed()
        hurry(true)
    }
    fun clockMoved(byHand: Boolean) {
        if (clock.moved() && byHand) {
            note("clock")
            hurry(true)
        }
    }

    // ---- the server -------------------------------------------------------------------------------------------
    private fun set(k: Keep) {
        keep = k
        box.edit().putString("keep", json.encodeToString(k)).apply()
    }
    private suspend fun call(action: String, body: JsonObjectBuilder.() -> Unit): JsonObject {
        try {
            return api.call(action, buildJsonObject(body)).also {
                trouble = null
                heard = now()
            }
        } catch (e: ApiError) {
            if (e.code == "gone" && token != null) release() else if (e.code == "net" || e.code == "server") trouble = e.code
            throw e
        }
    }
    private fun JsonObjectBuilder.phone() = put("phone", buildJsonObject { put("model", phone.model); put("android", phone.android); put("app", phone.app); push?.let { put("push", it) } })

    /** The name under which Firebase finds this phone. */
    private var push: String? = null
    fun named(name: String) {
        if (name == push) return
        push = name
        introduced = false
        hurry()
    }

    /** The file of the newest version of this app. */
    suspend fun parcel(): Parcel = json.decodeFromJsonElement(call("update-kids") {})

    suspend fun pair(code: String) {
        val r = call("pair") { put("code", code); phone() }
        usage.clear()
        introduced = false
        token = r.getValue("token").jsonPrimitive.content
        box.edit().putString("token", token).apply()
        val o = r.getValue("state").jsonObject
        val k = json.decodeFromJsonElement<Kid>(o)
        clock.set(k.now)
        set(Keep(since = k.now, fixed = 0, told = k.requests.map { it.id }.toSet()))
        take(o)
        hurry()
    }

    private val gate = Mutex()

    /** Tells the server everything that is new and takes over what it answers. */
    suspend fun sync(tell: Boolean = false) = gate.withLock {
        if (!paired) return@withLock
        renewApps()
        val base = !keep.based
        val parts = (apps.keys - keep.known).sorted().chunked(25).ifEmpty { listOf(emptyList()) }
        for ((i, part) in parts.withIndex()) {
            val k = keep
            val gone = if (i == 0) (k.known - apps.keys).toList().take(200) else emptyList()
            val (events, places) = k.events.take(40) to k.places.take(60)
            val rows = usage.fresh()
            val pictures = withContext(Dispatchers.IO) { part.associateWith { phone.icon(it) } }
            val obeys = obeyed
            val r = call("sync") {
                put("status", JsonObject(phone.status() + ("lock" to JsonPrimitive(obeys))))
                if (rows.isNotEmpty()) putJsonArray("usage") { for (u in rows) addJsonObject { put("day", u.day); put("pkg", u.pkg); put("sec", u.sec) } }
                if (events.isNotEmpty()) put("events", json.encodeToJsonElement(events))
                if (places.isNotEmpty()) put("places", json.encodeToJsonElement(places))
                if (k.given.isNotEmpty()) put("grants", json.encodeToJsonElement(k.given))
                k.opened?.let { put("unlock", it) }
                if (base) put("base", true)
                if (part.isNotEmpty()) putJsonArray("apps") { for (p in part) addJsonObject { put("pkg", p); put("label", apps[p] ?: p); pictures[p]?.let { put("icon", it) } } }
                if (gone.isNotEmpty()) putJsonArray("gone") { gone.forEach { add(JsonPrimitive(it)) } }
                if (!introduced) phone()
                if (tell) put("tell", true)
            }
            introduced = true
            said = obeys
            usage.done(rows)
            // new entries may have come while the answer was on its way: only what was sent leaves the lists
            set(keep.copy(
                events = keep.events.drop(events.size), places = keep.places.drop(places.size), known = keep.known + part - gone.toSet(), based = keep.based || i == parts.lastIndex,
                opened = keep.opened?.takeIf { it != k.opened },
            ))
            take(r)
        }
    }

    /** The server knows this phone's model and versions since the app was started. */
    private var introduced = false

    private var asking: Job? = null
    private var again = false
    private var loud = false

    /** Asks for a round with the server soon; several wishes at once become one round. */
    fun hurry(tell: Boolean = false) {
        if (!paired) return
        loud = loud || tell
        if (asking?.isActive == true) {
            again = true
            return
        }
        asking = scope.launch {
            do {
                again = false
                val t = loud
                loud = false
                if (runCatching { sync(t) }.isFailure) loud = loud || t
                else if (keep.events.isNotEmpty() || keep.places.isNotEmpty()) again = true
                else if (obeyed != said) {
                    // the lock changed with this round: the supervisor should see that it holds
                    again = true
                    loud = true
                }
            } while (again && trouble == null && paired)
        }
    }

    private fun take(o: JsonObject) {
        val k = json.decodeFromJsonElement<Kid>(o)
        // an answer that was on its way while a newer one arrived
        if (kid.let { it != null && it.id == k.id && it.now - k.now in 1..60_000 }) return
        clock.set(k.now)
        if (order.let { it != null && (it.at <= k.want.lock || k.now > orderAt + ORDER) }) order = null
        kid = k
        box.edit().putString("state", o.toString()).apply()
        if (k.day != null) usage.raise(k.day, k.used)
        val answers = k.requests.filter { it.state != "wait" && it.id !in keep.told }
        set(keep.copy(
            given = keep.given.filter { g -> k.grants.none { it.id == g.id } && k.now - g.at < 2 * 86_400_000L },
            told = if (answers.isEmpty()) keep.told else (keep.told + answers.map { it.id }).intersect(k.requests.map { it.id }.toSet()),
        ))
        changed()
        confirm()
        answers.sortedBy { it.answered ?: 0 }.forEach { tell(it) }
    }

    suspend fun ask(min: Int, note: String = "") {
        take(call("ask") { put("id", UUID.randomUUID().toString()); put("kind", "time"); put("min", min); if (note.isNotBlank()) put("note", note) })
    }
    suspend fun askApp(pkg: String) {
        if (pkg !in keep.known) return sync(true) // the server hears of the app with this and asks the supervisors by itself
        take(call("ask") { put("id", UUID.randomUUID().toString()); put("kind", "app"); put("pkg", pkg) })
    }
    val waiting: Asked? get() = kid?.requests?.firstOrNull { it.kind == "time" && it.state == "wait" }

    /** The supervisor disconnects this phone here. [alone]: also when the server cannot be reached. */
    suspend fun leave(alone: Boolean = false) {
        note("code") { put("use", "leave") }
        runCatching { sync() }
        if (!paired) return
        runCatching { call("leave") {} }.onFailure { if (!alone && (it as? ApiError)?.code != "gone") throw it }
        release()
    }

    /** Every limit ends, and the phone forgets the family. */
    fun release() {
        if (token == null) return
        token = null
        box.edit().clear().apply()
        usage.clear()
        kid = null
        keep = Keep()
        order = null
        said = -1
        shouted = 0
        trouble = null
        changed()
        phone.release()
    }

    companion object {
        /** How long the supervisor's section stays open after the code. */
        const val SECTION = 10 * 60_000L

        /** So long an order holds that the server does not know. */
        private const val ORDER = 15_000L
        fun bootCount(c: Context) = Settings.Global.getInt(c.contentResolver, Settings.Global.BOOT_COUNT, -1)
    }
}
