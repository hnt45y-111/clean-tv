package com.familya.kids

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.location.LocationManager
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.compose.ui.graphics.toArgb
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.familya.core.Lang
import com.familya.core.Live
import com.familya.core.Mode
import com.familya.core.Networks
import com.familya.core.Verdict
import com.familya.core.Words
import com.familya.core.hueOf
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.put

/** The notifications on the child's phone: the time that is left, always, and the answers of the supervisor. */
object Notes {
    private const val TIME = "time"
    private const val WORD = "word"
    fun channels(c: Context) = c.getSystemService(NotificationManager::class.java).createNotificationChannels(
        listOf(
            NotificationChannel(TIME, c.getString(R.string.ch_time), NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
            NotificationChannel(WORD, c.getString(R.string.ch_word), NotificationManager.IMPORTANCE_HIGH),
        ),
    )
    fun open(c: Context, page: String): PendingIntent = PendingIntent.getActivity(c, page.hashCode(), page(c, page), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    fun page(c: Context, page: String): Intent = Intent(c, Faces.now(c)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("page", page)

    fun time(base: Context): Pair<String, Notification> {
        val c = Lang.wrap(base)
        val b = base.kids.brain
        val k = b.kid
        val title = if (k == null) c.getString(R.string.app_name) else state(c, b.verdict())
        val text = if (k == null) "" else nextLine(c, b) ?: ""
        // the page behind it changes with the icon of the app
        return "$title/$text/${Faces.now(base).simpleName}" to NotificationCompat.Builder(c, TIME).setSmallIcon(R.drawable.ic_note).setColor((k?.let { hueOf(it.gender) } ?: com.familya.core.Orange).deep.toArgb()).setContentTitle(title).setContentText(text)
            .setOngoing(true).setShowWhen(false).setOnlyAlertOnce(true).setPriority(NotificationCompat.PRIORITY_LOW).setContentIntent(open(c, "home")).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build()
    }

    /** What holds now, in a few words. */
    fun state(c: Context, v: Verdict): String = when (v.mode) {
        Mode.LOCK -> c.getString(R.string.c_lock)
        Mode.SLEEP -> c.getString(R.string.c_sleep)
        Mode.STUDY -> c.getString(R.string.c_study)
        Mode.LIMIT -> c.getString(R.string.c_limit)
        Mode.FREE -> v.left?.let { c.getString(R.string.left_now, Words(c).span((it + 59) / 60)) } ?: c.getString(R.string.no_limit_today)
    }

    /** When the phone opens again, or what comes next today. */
    fun nextLine(c: Context, b: Brain): String? {
        val k = b.kid ?: return null
        val w = Words(c)
        val v = b.verdict()
        if (v.mode == Mode.SLEEP || v.mode == Mode.STUDY) return v.until?.let { c.getString(if (v.mode == Mode.STUDY) R.string.apps_at else R.string.opens_at, w.clock(it, k.zone)) }
        if (v.mode == Mode.LIMIT) return c.getString(R.string.c_limit_text)
        if (v.mode == Mode.LOCK) return c.getString(R.string.c_lock_text)
        val (at, study) = next(b) ?: return null
        return c.getString(if (study) R.string.study_at else R.string.sleep_at, w.clock(at, k.zone))
    }

    /** The next bedtime or study time within the next hours, and whether it is study. */
    private fun next(b: Brain): Pair<Long, Boolean>? {
        val near = b.now() + 20 * 3_600_000L
        return listOfNotNull(b.nextSleep()?.let { it to false }, b.nextStudy()?.let { it to true }).filter { it.first < near }.minByOrNull { it.first }
    }
    fun studyNext(b: Brain): Boolean = next(b)?.second == true

    /** The words for an answer, and whether it was a yes. */
    fun answer(c: Context, a: Asked): Pair<Boolean, String> {
        val yes = a.state == "ok"
        val w = Words(c)
        return yes to when {
            a.kind == "time" && yes -> c.getString(R.string.got_time, w.minutes(a.got ?: a.min ?: 0))
            a.kind == "time" -> c.getString(R.string.no_time)
            yes -> c.getString(R.string.got_app, w.name(a.label ?: ""))
            else -> c.getString(R.string.no_app, w.name(a.label ?: ""))
        }
    }

    /** Why the phone goes dark while the reader is off. It goes as soon as that is over. */
    const val SHUT = 8

    /** Android wants a yes for the new version of this app. */
    const val RENEW = 9
    fun drop(c: Context, id: Int) = NotificationManagerCompat.from(c).cancel(id)
    fun renew(base: Context, ask: Intent) {
        val c = Lang.wrap(base)
        word(base, c.getString(R.string.renew_title), RENEW, c.getString(R.string.renew_text), PendingIntent.getActivity(c, RENEW, ask, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    }

    @Suppress("MissingPermission") // [areNotificationsEnabled] was asked before
    fun word(base: Context, title: String, id: Int = 7, text: String? = null, tap: PendingIntent? = null) {
        val c = Lang.wrap(base)
        val m = NotificationManagerCompat.from(c)
        val k = base.kids.brain.kid ?: return
        if (!m.areNotificationsEnabled()) return
        runCatching {
            m.notify(id, NotificationCompat.Builder(c, WORD).setSmallIcon(R.drawable.ic_note).setColor(hueOf(k.gender).deep.toArgb()).setContentTitle(title).setContentText(text).setGroup("word$id").setAutoCancel(true).setTimeoutAfter(3 * 3_600_000L).setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(tap ?: open(c, "home")).build())
        }
    }
}

/**
 * Keeps everything running: the line to the server while the phone is in use, the notification with the time that is left, the filter, the
 * place, and the report when a protection was switched off.
 */
class Keeper : Service() {
    private val main = Handler(Looper.getMainLooper())
    private val brain get() = kids.brain
    private val device get() = kids.device
    private val live = Live { _, event, body -> brain.word(event, body) }
    private val nets = Networks(this) {
        Filter.fresh()
        live.hurry()
        brain.hurry()
    }
    private var power: PowerManager.WakeLock? = null
    private var held = false
    private var shown = ""
    private val rest = Runnable { hold(false) }
    private val onChange = { refresh() }
    private val round = object : Runnable {
        override fun run() {
            main.removeCallbacks(this)
            if (device.awake) main.postDelayed(this, 20_000)
            tend()
        }
    }

    private val ear = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            when (i.action) {
                Intent.ACTION_TIME_CHANGED -> brain.clockMoved(true)
                Intent.ACTION_PACKAGE_ADDED, Intent.ACTION_PACKAGE_REMOVED -> {
                    if (i.getBooleanExtra(Intent.EXTRA_REPLACING, false)) return
                    val pkg = i.data?.schemeSpecificPart ?: return
                    if (i.action == Intent.ACTION_PACKAGE_REMOVED) brain.apps[pkg]?.let { name -> brain.note("app-del") { put("label", name) } }
                    brain.scope.launch {
                        brain.renewApps()
                        if (i.action == Intent.ACTION_PACKAGE_ADDED && pkg in brain.lists().wait) Guard.me?.say(null, com.familya.core.Sign.Wait, Lang.wrap(c).getString(R.string.new_app_waits))
                        brain.hurry(i.action == Intent.ACTION_PACKAGE_ADDED)
                    }
                }
                // someone else uses the phone now, for example a guest: nothing of this app is open there
                Intent.ACTION_USER_BACKGROUND -> away = true
                Intent.ACTION_USER_FOREGROUND -> away = false
            }
            look()
        }
    }
    private var away = false

    override fun onBind(intent: Intent?): IBinder? = null
    override fun onCreate() {
        super.onCreate()
        me = this
        val (words, n) = Notes.time(this)
        shown = words
        runCatching { ServiceCompat.startForeground(this, 1, n, if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0) }.onFailure {
            Log.i("Familya", "keeper: ${it.javaClass.simpleName}")
            return stopSelf()
        }
        val simple = IntentFilter().apply {
            listOf(
                Intent.ACTION_SCREEN_ON, Intent.ACTION_SCREEN_OFF, Intent.ACTION_USER_PRESENT, Intent.ACTION_POWER_CONNECTED, Intent.ACTION_POWER_DISCONNECTED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_USER_BACKGROUND,
                Intent.ACTION_USER_FOREGROUND, LocationManager.MODE_CHANGED_ACTION, NotificationManager.ACTION_APP_BLOCK_STATE_CHANGED,
            ).forEach(::addAction)
        }
        ContextCompat.registerReceiver(this, ear, simple, ContextCompat.RECEIVER_NOT_EXPORTED)
        ContextCompat.registerReceiver(this, ear, IntentFilter().apply { addAction(Intent.ACTION_PACKAGE_ADDED); addAction(Intent.ACTION_PACKAGE_REMOVED); addDataScheme("package") }, ContextCompat.RECEIVER_NOT_EXPORTED)
        nets.start()
        brain.shout = { event, body -> brain.kid?.live?.let { live.send(it.topic, event, body) } }
        brain.watchers += onChange
        look()
    }
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!brain.paired) {
            stopSelf()
            return START_NOT_STICKY
        }
        return START_STICKY
    }

    /** The screen, the charger or something else about the phone changed. */
    private fun look() {
        val on = device.awake
        val plugged = device.plugged
        main.removeCallbacks(rest)
        if (on || plugged) hold(true) else main.postDelayed(rest, 120_000)
        // on a charger the processor may stay awake to keep the line
        if (!on && plugged) (power ?: getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "familya:line").also { power = it; it.setReferenceCounted(false) }).acquire(10 * 3_600_000L)
        else power?.release()
        brain.save()
        brain.hurry()
        round.run()
    }
    private fun hold(v: Boolean) {
        held = v
        if (v) brain.kid?.live?.let(live::start) else live.stop()
    }

    /** Something in the rules or in the family's answers changed. */
    private fun refresh() {
        if (!brain.paired) return stopSelf()
        if (held) brain.kid?.live?.let(live::start)
        Filter.follow(this)
        show()
    }
    private var shut = true // it may still stand there from before
    private fun show() {
        if (shut && (Guard.me != null || !brain.verdict().blocked)) {
            shut = false
            Notes.drop(this, Notes.SHUT)
        }
        val (words, n) = Notes.time(this)
        if (words == shown) return
        shown = words
        @Suppress("MissingPermission") runCatching { NotificationManagerCompat.from(this).notify(1, n) }
    }

    /** Every 20 seconds while the screen is on, and with every beat of the alarm. */
    private fun tend() {
        if (!brain.paired) return
        brain.clockMoved(false)
        brain.save()
        if (device.moved) brain.scope.launch { brain.renewApps() }
        Filter.follow(this)
        if (brain.keep.ready && !MainActivity.open) Faces.follow(this)
        show()
        brain.protection(device.missing().map { it.key } + if (away) listOf("user") else emptyList())
        if (brain.now() - brain.heard > 5 * 60_000) brain.hurry()
        kids.fresh.follow()
        Places.check(this)
        withoutReader()
    }

    // ---- when the reader was switched off, nothing can see or cover an app: then all the time counts, and the lock of the phone closes it
    private val born = SystemClock.elapsedRealtime()
    private var counted = born
    private fun withoutReader() {
        val t = SystemClock.elapsedRealtime()
        val dt = (t - counted).coerceIn(0, 25_000)
        counted = t
        if (Guard.me != null || !brain.keep.ready || brain.inside || !device.awake || getSystemService(android.app.KeyguardManager::class.java).isKeyguardLocked) return
        if (device.readerChosen && t - born < 5_000) {
            main.postDelayed(round, 5_100 - (t - born)) // the system is just starting it
            return
        }
        brain.count(emptyList(), dt, true)
        val calling = getSystemService(AudioManager::class.java).mode.let { it == AudioManager.MODE_IN_CALL || it == AudioManager.MODE_RINGTONE }
        if (brain.verdict().blocked && !calling && !MainActivity.open) {
            Notes.word(this, Notes.state(Lang.wrap(this), brain.verdict()), Notes.SHUT)
            shut = true
            device.lockNow()
        }
    }

    override fun onDestroy() {
        me = null
        brain.shout = { _, _ -> }
        brain.watchers -= onChange
        runCatching { unregisterReceiver(ear) }
        nets.stop()
        live.stop()
        main.removeCallbacksAndMessages(null)
        power?.release()
        brain.save()
        super.onDestroy()
    }

    companion object {
        private var me: Keeper? = null

        /** Runs as long as a child is connected. */
        fun follow(c: Context) {
            val i = Intent(c, Keeper::class.java)
            if (!c.kids.brain.paired) {
                c.stopService(i)
                Beat.stop(c)
                return
            }
            Beat.next(c)
            // from the background Android may refuse; the next beat or the next look at the app starts it
            if (me == null) runCatching { ContextCompat.startForegroundService(c, i) }.onFailure { Log.i("Familya", "keeper: ${it.javaClass.simpleName}") }
        }

        /** Look again now: a right was given or taken. */
        fun look(c: Context) {
            follow(c)
            me?.round?.run()
        }
    }
}

/** Wakes the phone for a moment every quarter of an hour: the place, new rules, and whether everything still runs. */
class Beat : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val k = c.kids
        if (!k.brain.paired) return
        val lock = c.getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "familya:beat").apply { acquire(100_000) }
        val done = goAsync()
        Keeper.follow(c)
        k.brain.scope.launch {
            try {
                runCatching { withTimeoutOrNull(20_000) { k.brain.sync() } }
                Keeper.look(c)
                withTimeoutOrNull(70_000) { while (Places.check(c)) delay(1000) }
            } finally {
                runCatching { lock.release() }
            }
        }
        // a receiver may only stay for a few seconds; the wake lock carries the rest
        done.finish()
    }

    companion object {
        private const val EVERY = 15 * 60_000L
        private fun intent(c: Context) = PendingIntent.getBroadcast(c, 1, Intent(c, Beat::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        fun next(c: Context) = c.getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + EVERY, intent(c))
        fun stop(c: Context) = c.getSystemService(AlarmManager::class.java).cancel(intent(c))
    }
}

class Boot : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val b = c.kids.brain
        if (!b.paired) return
        if (i.action == Intent.ACTION_BOOT_COMPLETED) {
            b.close() // the supervisor's section ends with the screen, and so with the power
            b.note("up")
        }
        Keeper.follow(c)
        b.hurry()
    }
}
