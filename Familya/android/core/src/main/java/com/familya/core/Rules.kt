package com.familya.core

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** A moment in milliseconds. The server may send it with a fraction. */
object Millis : KSerializer<Long> {
    override val descriptor = PrimitiveSerialDescriptor("Millis", PrimitiveKind.DOUBLE)
    override fun deserialize(decoder: Decoder) = decoder.decodeDouble().toLong()
    override fun serialize(encoder: Encoder, value: Long) = encoder.encodeLong(value)
}
typealias Ms = @Serializable(with = Millis::class) Long

// The rules of one child, as the server stores them. Days: 0 = Sunday … 6 = Saturday. Times: minutes from midnight.

const val NO_LIMIT = 1440

/** Minutes a day; [NO_LIMIT] = no limit on that day. */
@Serializable
data class Limit(val on: Boolean = true, val min: List<Int> = List(7) { 120 })

/** For the evening of each day: start and end, or null when that evening has no bedtime. */
@Serializable
data class Sleep(val on: Boolean = true, val days: List<List<Int>?> = List(7) { listOf(1290, 420) })

@Serializable
data class Study(val on: Boolean = false, val from: Int = 960, val to: Int = 1080, val days: List<Int> = listOf(0, 1, 2, 3, 4))

@Serializable
data class Web(val on: Boolean = true, val safe: Boolean = true, val yt: Boolean = true, val block: List<String> = emptyList(), val allow: List<String> = emptyList())

@Serializable
data class PlaceRule(val on: Boolean = true, val every: Int = 30)

@Serializable
data class Rules(
    val limit: Limit = Limit(), val sleep: Sleep = Sleep(), val study: Study = Study(), val approve: Boolean = true,
    val web: Web = Web(), val place: PlaceRule = PlaceRule(), val guard: Boolean = true,
    /** Apps whose endless short videos are closed: "yt". */
    val shorts: List<String> = emptyList(),
)

/** Extra minutes from a supervisor. They add to the day's minutes and open the phone at once, also during sleep and study. */
@Serializable
data class Grant(val id: String, val min: Int, val at: Ms)

@Serializable
data class LockInfo(val at: Ms = 0, val by: String = "")

enum class Mode { FREE, LOCK, SLEEP, STUDY, LIMIT }

/**
 * What holds now. [until]: when this state ends by itself (null = when a supervisor ends it). [left] and [total]: seconds of today,
 * null on a day without a limit. [pass]: extra time is running until then.
 */
data class Verdict(val mode: Mode, val until: Long? = null, val left: Int? = null, val total: Int? = null, val pass: Long? = null) {
    val blocked get() = mode != Mode.FREE

    /** How full the figure is, 0–1. */
    val level: Float get() = if (total == null) 1f else if (total <= 0) 0f else ((left ?: 0).toFloat() / total).coerceIn(0f, 1f)
}

/** Decides what holds at a moment. It only reads its input, so the supervisor's phone and the child's phone come to the same answer. */
class Judge(private val rules: Rules, private val zone: ZoneId, private val locked: Boolean, private val grants: List<Grant>) {
    private fun date(at: Long): LocalDate = Instant.ofEpochMilli(at).atZone(zone).toLocalDate()
    private fun moment(day: LocalDate, minute: Int) = day.atStartOfDay(zone).toLocalDateTime().plusMinutes(minute.toLong()).atZone(zone).toInstant().toEpochMilli()
    private fun index(day: LocalDate) = day.dayOfWeek.value % 7

    /** The night that belongs to the evening of [day]. A start before noon means after midnight, so it is on the next date. */
    private fun night(day: LocalDate): LongRange? {
        val (from, to) = rules.sleep.takeIf { it.on }?.days?.getOrNull(index(day)) ?: return null
        if (from == to) return null
        val first = if (from < 720) from + 1440 else from
        var last = to
        while (last <= first) last += 1440
        return moment(day, first) until moment(day, last)
    }
    private fun lesson(day: LocalDate): LongRange? {
        val s = rules.study
        if (!s.on || index(day) !in s.days || s.from == s.to) return null
        return moment(day, s.from) until moment(day, if (s.to > s.from) s.to else s.to + 1440)
    }
    private inline fun around(at: Long, window: (LocalDate) -> LongRange?): LongRange? {
        val d = date(at)
        for (back in 1L downTo 0L) window(d.minusDays(back))?.let { if (at in it) return it }
        return null
    }
    private inline fun next(at: Long, window: (LocalDate) -> LongRange?): Long? {
        val d = date(at).minusDays(1)
        for (i in 0L..8L) window(d.plusDays(i))?.let { if (it.first > at) return it.first }
        return null
    }

    fun sleeping(at: Long) = around(at, ::night)
    fun studying(at: Long) = around(at, ::lesson)
    fun nextSleep(at: Long) = next(at, ::night)
    fun nextStudy(at: Long) = next(at, ::lesson)
    fun midnight(at: Long) = moment(date(at).plusDays(1), 0)
    fun day(at: Long): String = date(at).toString()

    /** Seconds allowed on the day of [at], with the extra minutes given that day; null = no limit. */
    fun total(at: Long): Int? {
        val base = rules.limit.min.getOrElse(index(date(at))) { NO_LIMIT }
        if (!rules.limit.on || base >= NO_LIMIT) return null
        val today = date(at)
        return (base + grants.filter { date(it.at) == today }.sumOf { it.min }) * 60
    }

    fun at(now: Long, used: Int): Verdict {
        val total = total(now)
        val rest = total?.let { (it - used).coerceAtLeast(0) }
        val pass = grants.map { it.at + it.min * 60_000L }.filterIndexed { i, end -> grants[i].at <= now + 60_000 && now < end }.maxOrNull()
        val left = if (rest != null && pass != null) maxOf(rest, ((pass - now + 999) / 1000).toInt()) else rest
        fun v(m: Mode, until: Long?) = Verdict(m, until, left, total?.let { maxOf(it, left ?: 0) }, pass)
        if (locked) return v(Mode.LOCK, null)
        if (pass != null) return v(Mode.FREE, null)
        sleeping(now)?.let { return v(Mode.SLEEP, it.last + 1) }
        studying(now)?.let { return v(Mode.STUDY, it.last + 1) }
        if (left == 0) return v(Mode.LIMIT, midnight(now))
        return v(Mode.FREE, null)
    }

    /** While the phone is free: the next moment it will stop if it stays in use, and why. */
    fun nextStop(now: Long, used: Int): Pair<Long, Mode>? {
        val v = at(now, used)
        if (v.blocked) return null
        val ends = ArrayList<Pair<Long, Mode>>()
        val from = v.pass ?: now
        // extra time during the night or a lesson ends when the minutes are over
        if (v.pass != null) (sleeping(from)?.let { Mode.SLEEP } ?: studying(from)?.let { Mode.STUDY })?.let { ends += from to it }
        nextSleep(from)?.let { ends += it to Mode.SLEEP }
        nextStudy(from)?.let { ends += it to Mode.STUDY }
        v.left?.let { if (now + it * 1000L < midnight(now)) ends += now + it * 1000L to Mode.LIMIT }
        return ends.minByOrNull { it.first }
    }
}

/** What the supervisor chose for single apps. */
@Serializable
data class AppLists(val no: Set<String> = emptySet(), val wait: Set<String> = emptySet(), val always: Set<String> = emptySet(), val study: Set<String> = emptySet())

enum class Stop { BLOCKED, WAITING, LOCK, SLEEP, STUDY, LIMIT }

/** Why [pkg] must not be open now, or null when it may be. Apps a phone cannot do without are left out by the caller. */
fun stopFor(pkg: String, v: Verdict, apps: AppLists): Stop? = when {
    v.mode == Mode.LOCK -> Stop.LOCK
    pkg in apps.no -> Stop.BLOCKED
    pkg in apps.wait -> Stop.WAITING
    pkg in apps.always -> null
    v.mode == Mode.SLEEP -> Stop.SLEEP
    v.mode == Mode.STUDY -> if (pkg in apps.study) null else Stop.STUDY
    v.mode == Mode.LIMIT -> Stop.LIMIT
    else -> null
}
