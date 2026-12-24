package com.familya.kids

import android.content.Context
import com.familya.core.Renewal
import kotlinx.coroutines.launch

/** Brings the new version of this app when a supervisor asks for it, where Android allows it without a hand on this phone. */
class Fresh(private val c: Kids) {
    private val box = c.getSharedPreferences("fresh", Context.MODE_PRIVATE)
    private val brain get() = c.brain
    val renewal = Renewal(c)
    private val wanted get() = (brain.kid?.want?.update ?: 0) > BuildConfig.VERSION_CODE

    /** What the supervisor reads about it, or null when nothing was asked for. */
    val word: String? get() = when {
        !wanted -> null
        renewal.busy -> "load"
        renewal.step == Renewal.Step.Ask -> "ask"
        !renewal.allowed -> "right"
        renewal.trouble != null -> "fail"
        else -> "wait"
    }

    /** Looks whether there is something to do. What did not work is tried again later, and at once when the supervisor asks again. */
    fun follow() {
        if (!brain.paired || !wanted || renewal.busy || !renewal.allowed) return
        val at = brain.kid!!.want.updateAt
        val n = if (box.getLong("at", -1) == at) box.getInt("tries", 0) else 0
        if (n > 0 && brain.now() - box.getLong("last", 0) < PAUSES[(n - 1).coerceAtMost(PAUSES.lastIndex)]) return
        box.edit().putLong("at", at).putInt("tries", n + 1).putLong("last", brain.now()).apply()
        brain.scope.launch { runCatching { bring() } }
    }
    suspend fun bring() = renewal.run(brain.parcel())

    private companion object {
        val PAUSES = listOf(10, 60, 720).map { it * 60_000L }
    }
}
