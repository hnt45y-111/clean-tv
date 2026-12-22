package com.familya.core

import java.nio.ByteBuffer
import java.util.Base64
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * The supervisor's code: six digits that change every two minutes. The supervisor reads it in their app and types it on the child's phone,
 * so it works without a connection. A code is good once.
 */
object Code {
    const val STEP = 120_000L

    fun of(secret: String, slot: Long): String {
        val mac = Mac.getInstance("HmacSHA1")
        mac.init(SecretKeySpec(Base64.getUrlDecoder().decode(secret), "HmacSHA1"))
        val h = mac.doFinal(ByteBuffer.allocate(8).putLong(slot).array())
        val at = h.last().toInt() and 15
        return ((ByteBuffer.wrap(h, at, 4).int and Int.MAX_VALUE) % 1_000_000).toString().padStart(6, '0')
    }

    fun now(secret: String, time: Long) = of(secret, time / STEP)

    /** The slot the code belongs to, or null when it is wrong or already used. Clocks may differ by one slot. */
    fun check(secret: String, code: String, time: Long, lastSlot: Long): Long? {
        val now = time / STEP
        return (now - 1..now + 1).firstOrNull { it > lastSlot && of(secret, it) == code }
    }
}

/** Arabic digits as 0-9. */
fun digits(s: String) = buildString {
    for (c in s) append(if (c in '\u0660'..'\u0669') '0' + (c - '\u0660') else if (c in '\u06f0'..'\u06f9') '0' + (c - '\u06f0') else c)
}
