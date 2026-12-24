package com.familya.app

import com.familya.core.Caller
import com.familya.core.Rules
import com.familya.core.json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

class TestApp : App() {
    val fake = Fake()
    override val caller = fake
    override fun onCreate() {
        super.onCreate()
        Tiles.source = { _, _ -> null } // no map server in tests
    }
}

/** A small family that answers like the server. Every call is written to [calls]. */
class Fake : Caller {
    val zone: ZoneId = ZoneId.of("Asia/Baghdad")
    val today: LocalDate = LocalDate.of(2026, 12, 22)
    var now = at(18, 20)
    val calls = ArrayList<Pair<String, JsonObject>>()
    var children = listOf(Kid("k1", "يوسف", "boy", 75), Kid("k2", "مريم", "girl", 40))
    var requests = listOf("r1")
    var trouble: String? = null

    class Kid(val id: String, var name: String, val gender: String, var used: Int?, var policy: Rules = Rules(), var lock: Boolean = false, var off: List<String> = emptyList(), var phoneAge: Long = 86_400_000) {
        /** The last order the server knows, and the last one the phone says it follows (null: an older app that does not say it). */
        var ordered = 0L
        var follows: Long? = null

        /** The number of its version, its rights, and what it says about a new version. */
        var build: Int? = 4
        var rights = mapOf("reader" to "on", "admin" to "on", "web" to "on", "note" to "on", "battery" to "on", "install" to "on")
        var update: String? = null
        var wanted = 0
        var heard: Long? = null
    }

    /** The newest versions, as code and name. */
    var newest: Pair<Int, String>? = null
    var newestKids: Pair<Int, String>? = null

    fun at(h: Int, m: Int, back: Int = 0): Long = ZonedDateTime.of(today.minusDays(back.toLong()), java.time.LocalTime.of(h, m), zone).toInstant().toEpochMilli()

    override suspend fun call(action: String, body: JsonObject): JsonObject {
        calls += action to body
        trouble?.let { throw com.familya.core.ApiError(it) }
        fun text(k: String) = (body[k] as? JsonPrimitive)?.content
        val kid = children.firstOrNull { it.id == text("child") }
        return when (action) {
            "signup", "login", "join", "recover" -> buildJsonObject { put("token", "t"); if (action != "login") put("recovery", "K7QM-2HXD-9RTB") }
            "state" -> state()
            "pair-code" -> buildJsonObject { put("code", "48205713"); put("until", now + 15 * 60_000 - 4_000) }
            "invite" -> buildJsonObject { put("code", "71346028"); put("until", now + 60 * 60_000) }
            "locate" -> buildJsonObject { put("at", now) }
            "places" -> buildJsonObject {
                putJsonArray("places") {
                    for ((h, m, p) in listOf(Triple(7, 40, 0), Triple(8, 10, 1), Triple(10, 40, 1), Triple(13, 5, 1), Triple(13, 40, 0), Triple(16, 0, 2), Triple(17, 0, 2), Triple(18, 5, 0)))
                        addJsonObject { put("at", at(h, m)); put("lat", 33.3128 + p * .012); put("lon", 44.3615 + p * .009); put("acc", 18) }
                }
            }
            "apps" -> buildJsonObject {
                putJsonArray("apps") {
                    for ((i, a) in APPS.withIndex()) addJsonObject { put("pkg", "com.example.a$i"); put("label", a.first); put("mode", a.second); put("study", i in setOf(3, 5)); put("icon", false); put("added", now); put("week", a.third * 60) }
                }
            }
            "report" -> buildJsonObject {
                putJsonArray("rows") {
                    val days = listOf(75, 130, 95, 64, 171, 148, 102, 88, 120, 96, 133, 140, 90, 101)
                    for ((i, m) in days.withIndex()) {
                        addJsonObject { put("day", today.minusDays(i.toLong()).toString()); put("pkg", ""); put("sec", m * 60) }
                        var left = m
                        for ((j, share) in listOf(.42, .27, .16, .1).withIndex()) addJsonObject { put("day", today.minusDays(i.toLong()).toString()); put("pkg", "com.example.a$j"); put("sec", (m * share).toInt() * 60); left -= (m * share).toInt() }
                    }
                }
                putJsonObject("names") { APPS.forEachIndexed { i, a -> put("com.example.a$i", a.first) } }
            }
            "log" -> buildJsonObject { putJsonArray("events") { if (text("before") == null) events().forEach(::add) } }
            "recovery" -> buildJsonObject { put("recovery", "N4WX-8JPC-3VTE") }
            "password", "logout", "account-delete", "prove", "push" -> buildJsonObject { put("ok", true) }
            "check" -> buildJsonObject { put("at", now) }
            "update" -> buildJsonObject { put("code", newest!!.first); put("name", newest!!.second); put("size", 7); put("sha", "00"); put("url", "http://127.0.0.1:1/app.apk") }
            else -> {
                when (action) {
                    "lock" -> {
                        kid!!.lock = text("on") == "true"
                        kid.ordered = text("at")!!.toLong()
                    }
                    "rules" -> kid!!.policy = json.decodeFromJsonElement(body.getValue("policy"))
                    "answer" -> requests = requests - text("request")!!
                    "child-remove" -> children = children - kid!!
                    "child-update" -> kid!!.wanted = newestKids!!.first
                    "child-add" -> children = children + Kid("k3", text("name")!!, text("gender")!!, null)
                }
                buildJsonObject { put("ok", true); if (action == "child-add") put("child", "k3"); put("state", state()) }
            }
        }
    }

    private fun JsonObjectBuilder.kid(k: Kid) {
        put("id", k.id)
        put("name", k.name)
        put("gender", k.gender)
        put("policy", json.encodeToJsonElement(k.policy))
        if (k.lock) putJsonObject("lock") { put("at", now); put("by", "سارة") }
        put("secret", "c2VjcmV0LW9mLWEtdGVzdA")
        k.used?.let { used ->
            putJsonObject("status") { put("day", today.toString()); put("used", used * 60); put("battery", if (k.id == "k1") 64 else 88); put("screen", k.id == "k1"); k.follows?.let { put("lock", it) }; k.build?.let { put("build", it) }; k.update?.let { put("update", it) }; if (k.build != null) putJsonObject("rights") { k.rights.forEach { (r, state) -> put(r, state) } }; putJsonArray("off") { k.off.forEach(::add) } }
            put("statusAt", k.heard ?: (now - if (k.id == "k1") 40_000 else 11 * 60_000))
            putJsonObject("phone") { put("model", if (k.id == "k1") "Galaxy A15" else "Redmi 12"); put("android", "14"); put("app", if (k.build == null) "1.0.2" else "1.1"); put("since", now - k.phoneAge); put("seen", now) }
            putJsonObject("place") { put("at", at(18, 5)); put("lat", if (k.id == "k1") 33.3128 else 33.3249); put("lon", if (k.id == "k1") 44.3615 else 44.3702); put("acc", 18) }
        }
        putJsonArray("grants") {}
        putJsonObject("want") { put("lock", k.ordered); put("update", k.wanted) }
    }
    private fun state() = buildJsonObject {
        put("now", now)
        put("tz", zone.id)
        putJsonObject("me") { put("id", "a1"); put("name", "سارة"); put("email", "sara@example.com"); put("owner", true) }
        putJsonArray("admins") {
            addJsonObject { put("id", "a1"); put("name", "سارة"); put("email", "sara@example.com"); put("owner", true) }
            addJsonObject { put("id", "a2"); put("name", "علي"); put("email", "ali@example.com"); put("owner", false) }
        }
        putJsonArray("children") { children.forEach { k -> addJsonObject { kid(k) } } }
        putJsonArray("requests") {
            if ("r1" in requests) addJsonObject { put("id", "r1"); put("child", "k2"); put("kind", "time"); put("min", 15); put("note", "لتكمل الدرس"); put("at", now - 60_000) }
            if ("r2" in requests) addJsonObject { put("id", "r2"); put("child", "k1"); put("kind", "app"); put("pkg", "com.example.a6"); put("label", APPS[6].first); put("at", now - 120_000) }
        }
        putJsonArray("events") {}
        put("last", 40)
        putJsonObject("release") {
            newest?.let { (code, name) -> putJsonObject("app") { put("code", code); put("name", name) } }
            newestKids?.let { (code, name) -> putJsonObject("kids") { put("code", code); put("name", name) } }
        }
    }
    private fun events() = listOf(
        ev(40, "k2", 1, "ask") { put("ask", "time"); put("min", 15) },
        ev(39, "k1", 22, "grant") { put("min", 30); put("by", "علي") },
        ev(38, "k1", 95, "rules") { putJsonArray("what") { add("limit"); add("sleep") }; put("by", "سارة") },
        ev(37, "k1", 160, "app-new") { put("label", APPS[6].first) },
        ev(36, "k2", 205, "off") { put("what", "web") },
        ev(35, "k2", 1500, "answer") { put("ok", true); put("ask", "app"); put("label", APPS[2].first); put("by", "سارة") },
        ev(34, "k2", 1530, "lock") { put("by", "سارة") },
        ev(33, "k1", 1700, "paired") { put("model", "Galaxy A15") },
        ev(32, null, 1800, "join") { put("by", "علي") },
    )
    private fun ev(id: Int, child: String?, ago: Int, kind: String, data: JsonObjectBuilder.() -> Unit) = buildJsonObject {
        put("id", id); if (child != null) put("child", child); put("at", now - ago * 60_000L); put("kind", kind); putJsonObject("data", data)
    }

    companion object {
        val APPS = listOf(Triple("مشغّل الفيديو", "ok", 310), Triple("سباق السيارات", "ok", 190), Triple("المراسلة", "always", 84), Triple("القاموس", "ok", 52), Triple("تعديل الصور", "no", 0), Triple("الحاسبة", "ok", 6), Triple("لعبة البناء", "wait", 0))
    }
}
