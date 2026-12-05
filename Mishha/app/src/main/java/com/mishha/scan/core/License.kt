package com.mishha.scan.core

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.mishha.scan.BuildConfig
import java.time.LocalDate
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * Pro licence, verified fully offline.
 *
 * Activation code: MSH-PPDDD-NNNNN-SSSSS (Crockford base32, dashes optional)
 *   P  = plan: M (month), Y (year), L (lifetime)
 *   D  = issue day (days since 2026-01-01, base32, 3 chars)
 *   N  = serial (base32, 5 chars)
 *   S  = HMAC-SHA256(secret, "P|D|N") truncated to 25 bits (base32, 5 chars)
 * Codes are produced by tools/mishha_codes.py with the same secret (never in the repository).
 */
object License {
    enum class Plan(val days: Long) { MONTH(31), YEAR(366), LIFETIME(365L * 100) }

    var proUntil by mutableStateOf(0L); private set   // epoch day, 0 = free
    val isPro: Boolean get() = proUntil >= LocalDate.now().toEpochDay()

    private const val ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
    private val EPOCH = LocalDate.of(2026, 1, 1)

    fun init() {
        proUntil = Prefs.raw().getLong("proUntil", 0L)
    }

    sealed interface Result {
        data class Ok(val until: LocalDate, val plan: Plan) : Result
        data object Invalid : Result
        data object Used : Result
        data object Expired : Result
    }

    fun activate(input: String, today: LocalDate = LocalDate.now()): Result {
        val parsed = parse(input, BuildConfig.CODE_SECRET) ?: return Result.Invalid
        val (plan, issueDay, serial) = parsed
        val key = "code_$plan$issueDay$serial"
        val used = Prefs.raw().getBoolean(key, false)
        if (used) return Result.Used
        // a code must be redeemed within 60 days of issue
        val issued = EPOCH.plusDays(issueDay.toLong())
        if (plan != Plan.LIFETIME && today.isAfter(issued.plusDays(60))) return Result.Expired
        val start = maxOf(today.toEpochDay(), proUntil + 1)
        val until = start + plan.days - 1
        proUntil = until
        Prefs.raw().edit().putLong("proUntil", until).putBoolean(key, true).apply()
        return Result.Ok(LocalDate.ofEpochDay(until), plan)
    }

    /** Returns (plan, issueDay, serial) when the code's signature is valid. */
    fun parse(input: String, secret: String): Triple<Plan, Int, Int>? {
        val clean = input.uppercase().replace("O", "0").replace("I", "1").replace("L", "1")
            .filter { it.isLetterOrDigit() }
        // after the substitutions above, the plan letter L becomes 1: accept both
        if (clean.length != 3 + 1 + 3 + 5 + 5 || !clean.startsWith("MSH")) return null
        val planCh = clean[3]
        val plan = when (planCh) { 'M' -> Plan.MONTH; 'Y' -> Plan.YEAR; '1' -> Plan.LIFETIME; else -> return null }
        val day = decode(clean.substring(4, 7)) ?: return null
        val serial = decode(clean.substring(7, 12)) ?: return null
        val sig = clean.substring(12, 17)
        val expected = sign(plan, day, serial, secret)
        return if (sig == expected) Triple(plan, day, serial) else null
    }

    fun sign(plan: Plan, day: Int, serial: Int, secret: String): String {
        val p = when (plan) { Plan.MONTH -> "M"; Plan.YEAR -> "Y"; Plan.LIFETIME -> "L" }
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(secret.toByteArray(), "HmacSHA256"))
        val h = mac.doFinal("$p|$day|$serial".toByteArray())
        val v = ((h[0].toInt() and 0xFF) shl 17) or ((h[1].toInt() and 0xFF) shl 9) or
            ((h[2].toInt() and 0xFF) shl 1) or ((h[3].toInt() and 0x80) ushr 7)
        return encode(v, 5)
    }

    fun make(plan: Plan, day: Int, serial: Int, secret: String): String {
        val p = when (plan) { Plan.MONTH -> "M"; Plan.YEAR -> "Y"; Plan.LIFETIME -> "L" }
        return "MSH-$p${encode(day, 3)}-${encode(serial, 5)}-${sign(plan, day, serial, secret)}"
    }

    private fun encode(v: Int, len: Int): String {
        var x = v
        val c = CharArray(len)
        for (i in len - 1 downTo 0) { c[i] = ALPHABET[x and 31]; x = x ushr 5 }
        return String(c)
    }

    private fun decode(s: String): Int? {
        var v = 0
        for (ch in s) {
            val i = ALPHABET.indexOf(ch)
            if (i < 0) return null
            v = (v shl 5) or i
        }
        return v
    }
}
