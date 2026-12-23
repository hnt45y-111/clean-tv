package com.familya.kids

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import com.familya.core.ApiError
import com.familya.core.AppLists
import com.familya.core.Caller
import com.familya.core.Code
import com.familya.core.Grant
import com.familya.core.LockInfo
import com.familya.core.Rules
import com.familya.core.json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

class TestKids : Kids() {
    val fake = Fake()
    override val caller = fake
    override fun phone() = TestDevice(this)
}

/** A phone with a few apps whose rights the test decides. */
class TestDevice(c: Context) : Device(c) {
    val off = HashSet<Shield>()
    var closed = AppOpsManager.MODE_ALLOWED
    var list = APPS.toMap()
    override fun apps() = list
    override fun works(s: Shield) = s !in off
    override fun restricted() = closed
    override fun autostart(): Intent? = null
    override fun icon(pkg: String): String? = "aWNvbg"
    override fun picture(pkg: String): ImageBitmap? = Bitmap.createBitmap(144, 144, Bitmap.Config.ARGB_8888).also {
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        val n = pkg.hashCode()
        Canvas(it).apply {
            drawColor(Color.HSVToColor(floatArrayOf((n and 0xFFFF) % 360f, .45f, .75f)))
            p.color = Color.WHITE
            drawCircle(72f, 72f, 34f, p)
        }
    }.asImageBitmap()

    companion object {
        val APPS = listOf("com.example.video" to "مشغّل الفيديو", "com.example.race" to "سباق السيارات", "com.example.chat" to "المراسلة", "com.example.words" to "القاموس", "com.example.photo" to "تعديل الصور", "com.example.build" to "لعبة البناء")
    }
}

/** Answers like the server for one child. Every call is written to [calls]. */
class Fake : Caller {
    val zone: ZoneId = ZoneId.of("Asia/Baghdad")
    val today: LocalDate = LocalDate.of(2026, 12, 22) // a Tuesday
    var now = at(18, 20)
    var name = "يوسف"
    var gender = "boy"
    var policy = Rules()
    var lock: LockInfo? = null
    var lists = AppLists()
    var used = 75
    var place = 0L
    val grants = ArrayList<Grant>()
    val requests = ArrayList<Asked>()
    val calls = ArrayList<Pair<String, JsonObject>>()
    var trouble: String? = null
    val secret = "c2VjcmV0LW9mLWEtdGVzdA"
    val code get() = Code.now(secret, now)

    fun at(h: Int, m: Int, days: Int = 0): Long = ZonedDateTime.of(today.plusDays(days.toLong()), LocalTime.of(h, m), zone).toInstant().toEpochMilli()
    fun sent(action: String) = calls.filter { it.first == action }.map { it.second }

    override suspend fun call(action: String, body: JsonObject): JsonObject {
        calls += action to body
        trouble?.let { throw ApiError(it) }
        fun text(k: String) = body[k]?.jsonPrimitive?.content
        when (action) {
            "pair" -> {
                if (text("code") != "48205713") throw ApiError("code")
                return buildJsonObject { put("token", "t"); put("state", state()) }
            }
            "sync" -> {
                (body["grants"] as? JsonArray)?.forEach { g -> json.decodeFromJsonElement<Grant>(g).let { if (grants.none { o -> o.id == it.id }) grants += it } }
                (body["unlock"] as? JsonPrimitive)?.let { if (lock != null && lock!!.at <= it.content.toLong()) lock = null }
                if (body["base"] == null && policy.approve) (body["apps"] as? JsonArray)?.map { it.jsonObject.getValue("pkg").jsonPrimitive.content }?.let { new -> lists = lists.copy(wait = lists.wait + new) }
            }
            "ask" -> requests += Asked(text("id")!!, text("kind")!!, text("min")?.toInt(), text("pkg"), at = now)
        }
        return state()
    }
    fun state() = buildJsonObject {
        put("now", now + .4) // the server sends a fraction
        put("id", "k1")
        put("name", name)
        put("gender", gender)
        put("tz", zone.id)
        put("policy", json.encodeToJsonElement(policy))
        put("lock", json.encodeToJsonElement(lock))
        put("want", buildJsonObject { put("place", place) })
        put("secret", secret)
        put("day", today.toString())
        put("used", used * 60)
        put("apps", json.encodeToJsonElement(lists))
        put("grants", json.encodeToJsonElement(grants.toList()))
        put("requests", json.encodeToJsonElement(requests.toList()))
    }
}
