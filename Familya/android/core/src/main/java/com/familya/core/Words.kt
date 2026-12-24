package com.familya.core

import android.content.Context
import android.content.SharedPreferences
import android.content.res.Configuration
import android.content.res.Resources
import androidx.core.text.BidiFormatter
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** The language of the app: the phone's, or the one chosen in the app. Digits are always 0-9 and the months are the ones used in Iraq. */
object Lang {
    private val arabic = Locale.forLanguageTag("ar-IQ-u-nu-latn")
    private fun box(c: Context): SharedPreferences = c.getSharedPreferences("lang", Context.MODE_PRIVATE)
    fun get(c: Context): String = box(c).getString("lang", null) ?: if (Resources.getSystem().configuration.locales[0].language == "en") "en" else "ar"
    fun set(c: Context, lang: String) = box(c).edit().putString("lang", lang).apply()
    fun wrap(c: Context): Context {
        val l = if (get(c) == "en") Locale.ENGLISH else arabic
        Locale.setDefault(l)
        return c.createConfigurationContext(Configuration(c.resources.configuration).apply { setLocale(l); setLayoutDirection(l) })
    }
}

/** Times and durations in words. [c] must carry the app's language. */
class Words(private val c: Context) {
    private val locale: Locale get() = c.resources.configuration.locales[0]
    val arabic get() = locale.language == "ar"
    private fun count(id: Int, n: Int) = c.resources.getQuantityString(id, n, n.toString())

    fun minutes(n: Int) = count(R.plurals.minutes, n)
    fun days(n: Int) = count(R.plurals.days, n)

    /** 80 → "an hour and 20 minutes" */
    fun span(min: Int): String {
        val h = min / 60
        val m = min % 60
        if (h == 0) return minutes(m)
        val hours = count(R.plurals.hours, h)
        return if (m == 0) hours else c.getString(R.string.and, hours, minutes(m))
    }

    /** The words under a big number of minutes: "minutes left today" in the right form for [n]. */
    fun left(n: Int): String = c.resources.getQuantityString(R.plurals.left, n)

    /** 80 → 1:20, for narrow places */
    fun short(min: Int) = "${min / 60}:${(min % 60).toString().padStart(2, '0')}"

    /** Minutes from midnight → 9:00 pm */
    fun clock(minute: Int): String {
        val h = minute / 60 % 24
        return "${if (h % 12 == 0) 12 else h % 12}:${(minute % 60).toString().padStart(2, '0')} ${c.getString(if (h < 12) R.string.am else R.string.pm)}"
    }
    fun clock(at: Long, zone: ZoneId): String = Instant.ofEpochMilli(at).atZone(zone).let { clock(it.hour * 60 + it.minute) }

    fun ago(at: Long, now: Long): String {
        val min = ((now - at) / 60_000).toInt()
        return when {
            min < 1 -> c.getString(R.string.just_now)
            min < 60 -> c.getString(R.string.ago, minutes(min))
            min < 1440 -> c.getString(R.string.ago, count(R.plurals.hours, min / 60))
            else -> c.getString(R.string.ago, days(min / 1440))
        }
    }

    /** today, yesterday, or the date */
    fun date(day: LocalDate, today: LocalDate): String = when (day) {
        today -> c.getString(R.string.today)
        today.minusDays(1) -> c.getString(R.string.yesterday)
        else -> day.format(DateTimeFormatter.ofPattern("EEEE d MMMM", locale))
    }
    fun date(at: Long, now: Long, zone: ZoneId) = date(Instant.ofEpochMilli(at).atZone(zone).toLocalDate(), Instant.ofEpochMilli(now).atZone(zone).toLocalDate())

    /** 0 = Sunday … 6 = Saturday */
    fun weekday(i: Int): String = c.resources.getStringArray(R.array.weekdays)[i]
    fun weekdayShort(i: Int): String = c.resources.getStringArray(R.array.weekdays_short)[i]

    /** "3 h" or "45 min" beside a chart. */
    fun axis(min: Int): String = if (min == 0) "0" else if (min % 60 == 0) c.getString(R.string.axis_h, (min / 60).toString()) else c.getString(R.string.axis_m, min.toString())

    /** Several facts in one line. [names]: they are names, so their letters stay as they are. */
    fun join(items: List<String>, names: Boolean = false): String =
        if (arabic) items.joinToString("، ") else items.mapIndexed { i, s -> if (names || i == 0 || s.length < 2 || !s[1].isLowerCase()) s else s.replaceFirstChar(Char::lowercase) }.joinToString(", ")

    /** Keeps a name or a site in one piece inside a sentence of the other direction. */
    fun name(s: String): String = BidiFormatter.getInstance(locale).unicodeWrap(s)

    /** The words for an error code of the server. */
    fun error(code: String): String = c.getString(
        when (code) {
            "net" -> R.string.err_net
            "wrong" -> R.string.err_wrong
            "oldpass" -> R.string.err_oldpass
            "taken" -> R.string.err_taken
            "email" -> R.string.err_email
            "password" -> R.string.err_password
            "code" -> R.string.err_code
            "slow" -> R.string.err_slow
            "full" -> R.string.err_full
            "missing" -> R.string.err_missing
            "owner" -> R.string.err_owner
            "signin", "gone" -> R.string.err_signin
            "file" -> R.string.err_file
            "install" -> R.string.err_install
            else -> R.string.err_server
        },
    )
}
