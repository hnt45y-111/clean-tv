package com.familya.kids

import com.familya.core.AppLists
import com.familya.core.Mode
import com.familya.core.Stop
import com.familya.core.Verdict
import com.familya.core.stopFor

/** One app window on the screen. [pkg] is null while it is not known whose it is. [whole]: it fills the screen or one half of it. */
data class Seen(val id: Int, val pkg: String?, val whole: Boolean = true, val pip: Boolean = false)

/** What stands above everything else. */
sealed interface Cover {
    /** The whole phone rests: locked, night, or the time of the day is over. */
    data class Rest(val mode: Mode) : Cover

    /** One app that must not be open now. */
    data class App(val pkg: String, val why: Stop) : Cover

    /** A page of the phone's settings that opens only for the supervisor. */
    data object Page : Cover
}

/**
 * Decides from what is on the screen what has to be hidden. [seen]: the app windows, front first. [known]: the apps the supervisor can choose
 * for; everything else is a part of the system. [lifeline]: calls, emergency, the alarm and this app, which are never closed. [calling]: the phone
 * rings or a call is running. [guarded]: the lock screen of the phone is in front. [led]: a button of the cover has just opened something.
 */
class Scene(
    private val seen: List<Seen>, private val verdict: Verdict, private val lists: AppLists, private val known: Set<String>, private val lifeline: Set<String>,
    private val home: Set<String>, private val calling: Boolean = false, private val guarded: Boolean = false, private val led: Boolean = false,
) {
    private val rest = verdict.mode == Mode.LOCK || verdict.mode == Mode.SLEEP || verdict.mode == Mode.LIMIT
    private val big = seen.filter { it.whole && !it.pip }

    /** Something that is never closed is in front: this app itself, a call or the alarm. */
    val free: Boolean get() = big.firstOrNull()?.pkg in lifeline

    fun stop(pkg: String?): Stop? = when {
        pkg == null -> if (rest) stopFor("", verdict, lists) else null
        pkg in lifeline -> null
        // the call itself is shown above the launcher, so the way to it must stay open
        pkg in home && (calling || guarded) -> null
        !rest && (pkg in home || pkg !in known) -> null
        else -> stopFor(pkg, verdict, lists)
    }

    fun cover(now: Cover?): Cover? {
        // only the system is in front, the notifications for example: nothing changes behind it, but no cover outlives its reason
        if (big.isEmpty()) return when {
            guarded || now == null -> null
            rest -> Cover.Rest(verdict.mode)
            else -> message(now)
        }
        val bad = big.firstOrNull { stop(it.pkg) != null }
        if (bad != null) return if (rest) Cover.Rest(verdict.mode) else Cover.App(bad.pkg!!, stop(bad.pkg)!!)
        // the app was sent away, but its message stays until the child has read it, whatever lies behind it now: the home screen does not always tell
        // its name. Only a call, the alarm, and what the message itself has opened go first
        val opened = led && big.first().pkg.let { it != null && it !in home }
        return if (rest || free || opened) null else message(now)
    }
    private fun message(now: Cover?): Cover? = (now as? Cover.App)?.let { c -> stop(c.pkg)?.let { Cover.App(c.pkg, it) } }

    /** Something is in front that has to go to the background, so its sound and its game stop too. */
    val away: Boolean get() = big.any { it.pkg != null && it.pkg !in home && stop(it.pkg) != null }

    /** Small windows above the others: a floating video or an app in a frame. They are closed or hidden one by one. */
    val small: List<Seen> get() = seen.filter { (it.pip || !it.whole) && it.pkg in known && stop(it.pkg) != null }

    /** The apps whose time runs now. */
    val open: List<String> get() = seen.mapNotNull { it.pkg }.filter { it in known }.distinct()

    /** Always-open apps and study apps during the lesson do not use up the day. */
    val counts: Boolean get() = open.any { it !in lists.always && !(verdict.mode == Mode.STUDY && it in lists.study) }
}
