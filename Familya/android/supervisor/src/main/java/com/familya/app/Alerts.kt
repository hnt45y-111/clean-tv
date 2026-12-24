package com.familya.app

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.familya.core.Lang
import com.familya.core.Orange
import com.familya.core.Words
import com.familya.core.hueOf
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.serialization.json.put
import androidx.compose.ui.graphics.toArgb

/** Notifications: a request with its two buttons, and a warning when something on a child's phone stops protecting it. */
object Alerts {
    private const val ASK = "ask"
    private const val WARN = "warn"
    private const val SOON = "soon"
    const val QUIET = "line"

    /** The app is open on the screen, so nothing has to be announced. */
    var watching = false

    fun channels(c: Context) {
        val m = c.getSystemService(NotificationManager::class.java)
        m.createNotificationChannels(
            listOf(
                NotificationChannel(ASK, c.getString(R.string.ch_ask), NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(WARN, c.getString(R.string.ch_warn), NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(SOON, c.getString(R.string.ch_soon), NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
                NotificationChannel(QUIET, c.getString(R.string.ch_line), NotificationManager.IMPORTANCE_MIN).apply { setShowBadge(false) },
            ),
        )
    }
    fun allowed(c: Context) = NotificationManagerCompat.from(c).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

    fun open(c: Context, page: String? = null): PendingIntent = PendingIntent.getActivity(
        c, page.hashCode(), Intent(c, MainActivity::class.java).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("page", page), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    private fun box(c: Context) = c.getSharedPreferences("alerts", Context.MODE_PRIVATE)

    fun update(base: Context, f: Family) {
        val c = Lang.wrap(base)
        val box = box(c)
        val shown = box.getStringSet("asks", emptySet())!!
        val waiting = f.requests.map { it.id }.toSet()
        val m = NotificationManagerCompat.from(c)
        (shown - waiting).forEach { m.cancel(it, 1) }
        val last = box.getLong("last", -1)
        if (allowed(c) && !watching) {
            val w = Words(c)
            for (r in f.requests) if (r.id !in shown) f.child(r.child)?.let { ask(c, w, f, r, it) }
            // on the very first look at a family its history is not news
            if (last >= 0) for (e in f.events.sortedBy { it.id }) if (e.id > last) warn(c, w, f, e)
        }
        // what was seen on the screen is not announced later
        box.edit().putStringSet("asks", if (allowed(c)) waiting else emptySet()).putLong("last", maxOf(f.last, last)).apply()
    }

    @Suppress("MissingPermission") // [allowed] was asked before
    private fun post(c: Context, tag: String, n: Notification) = runCatching { NotificationManagerCompat.from(c).notify(tag, 1, n) }

    private fun ask(c: Context, w: Words, f: Family, r: Ask, k: Child) {
        val (title, note) = askText(c, w, r, k)
        fun answer(ok: Boolean) = PendingIntent.getBroadcast(
            c, (r.id + ok).hashCode(), Intent(c, Answer::class.java).putExtra("id", r.id).putExtra("ok", ok), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        post(
            c, r.id,
            NotificationCompat.Builder(c, ASK).setSmallIcon(R.drawable.ic_note).setColor(hueOf(k.gender).deep.toArgb()).setContentTitle(title).setContentText(note)
                .setGroup(r.id) // on its own: the system would put it behind another line of this app, and its buttons with it
                .setWhen(r.at).setAutoCancel(true).setCategory(NotificationCompat.CATEGORY_MESSAGE).setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(open(c, "home"))
                .addAction(0, c.getString(R.string.allow), if (c.gate.on) open(c, "yes/${r.id}") else answer(true)).addAction(0, c.getString(R.string.deny), answer(false)).build(),
        )
    }
    private fun warn(c: Context, w: Words, f: Family, e: Event) {
        val k = f.child(e.child) ?: return
        if (e.kind == "soon" && f.now - e.at < 10 * 60_000) {
            post(
                c, "soon-${k.id}",
                NotificationCompat.Builder(c, SOON).setSmallIcon(R.drawable.ic_note).setColor(hueOf(k.gender).deep.toArgb()).setContentTitle(c.getString(R.string.soon_title, w.name(k.name), w.minutes(e.text("min")?.toDoubleOrNull()?.toInt() ?: 5)))
                    .setContentText(c.getString(R.string.soon_text)).setWhen(e.at).setAutoCancel(true).setTimeoutAfter(15 * 60_000L).setPriority(NotificationCompat.PRIORITY_LOW).setContentIntent(open(c, "child/${k.id}")).build(),
            )
            return
        }
        val loud = e.kind == "off" || e.kind == "clock" || (e.kind == "guard" && e.text("what") == "remove") || (e.kind == "unpaired" && e.text("how") == "phone")
        if (!loud) return
        post(
            c, "event-${e.id}",
            NotificationCompat.Builder(c, WARN).setSmallIcon(R.drawable.ic_note).setColor(hueOf(k.gender).deep.toArgb()).setContentTitle(c.getString(R.string.warn_title, w.name(k.name))).setContentText(eventText(c, w, e).first)
                .setStyle(NotificationCompat.BigTextStyle()).setWhen(e.at).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(open(c, "child/${k.id}")).build(),
        )
    }

    /** Android wants a yes for the new version, and the app was left meanwhile. */
    fun renew(base: Context, ask: Intent) {
        val c = Lang.wrap(base)
        if (!allowed(c)) return
        val go = PendingIntent.getActivity(c, 9, ask, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        post(c, "renew", NotificationCompat.Builder(c, ASK).setSmallIcon(R.drawable.ic_note).setColor(Orange.deep.toArgb()).setContentTitle(c.getString(R.string.update_there)).setContentText(c.getString(R.string.update_tap)).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(go).build())
    }
    fun clear(c: Context) {
        NotificationManagerCompat.from(c).cancelAll()
        box(c).edit().clear().apply()
    }
}

/** The two buttons of a request notification. */
class Answer : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val id = i.getStringExtra("id") ?: return
        val done = goAsync()
        NotificationManagerCompat.from(c).cancel(id, 1)
        val hub = c.hub
        hub.scope.launch {
            // when it does not go through, the request comes back with the next refresh
            runCatching { hub.call("answer") { put("request", id); put("ok", i.getBooleanExtra("ok", false)) } }
                .onFailure { c.getSharedPreferences("alerts", Context.MODE_PRIVATE).edit().putStringSet("asks", emptySet()).apply(); hub.refresh() }
            done.finish()
        }
    }
}

/**
 * Keeps the line to the server open while the phone is awake, so a request appears at once. While the phone sleeps on battery the line rests;
 * it opens again with the screen, and [Round] looks every quarter of an hour meanwhile.
 */
class Line : Service() {
    private val main = Handler(Looper.getMainLooper())
    private var held = false
    private var power: PowerManager.WakeLock? = null
    private val rest = Runnable { hold(false) }
    private val screen = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) = look()
    }
    override fun onBind(intent: Intent?): IBinder? = null
    override fun onCreate() {
        super.onCreate()
        val c = Lang.wrap(this)
        val n = NotificationCompat.Builder(c, Alerts.QUIET).setSmallIcon(R.drawable.ic_note).setColor(Orange.deep.toArgb()).setContentTitle(c.getString(R.string.line_title)).setContentText(c.getString(R.string.line_text))
            .setOngoing(true).setShowWhen(false).setPriority(NotificationCompat.PRIORITY_MIN).setContentIntent(Alerts.open(c)).build()
        runCatching { ServiceCompat.startForeground(this, 2, n, if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0) }.onFailure {
            Log.i("Familya", "line service: ${it.javaClass.simpleName}")
            stopSelf()
            return
        }
        ContextCompat.registerReceiver(this, screen, IntentFilter().apply { listOf(Intent.ACTION_SCREEN_ON, Intent.ACTION_SCREEN_OFF, Intent.ACTION_POWER_CONNECTED, Intent.ACTION_POWER_DISCONNECTED).forEach(::addAction) }, ContextCompat.RECEIVER_NOT_EXPORTED)
        look()
    }
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int) = START_STICKY
    private fun look() {
        val on = getSystemService(PowerManager::class.java).isInteractive
        val plugged = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))?.getIntExtra("plugged", 0) != 0
        main.removeCallbacks(rest)
        if (on || plugged) hold(true) else main.postDelayed(rest, 120_000)
        // on a charger the processor may stay awake to keep the line
        if (!on && plugged) (power ?: getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "familya:line").also { power = it; it.setReferenceCounted(false) }).acquire(10 * 3600_000L)
        else power?.release()
        if (on) hub.refresh()
    }
    private fun hold(v: Boolean) {
        if (v == held) return
        held = v
        if (v) hub.hold() else hub.release()
    }
    override fun onDestroy() {
        runCatching { unregisterReceiver(screen) }
        main.removeCallbacks(rest)
        power?.release()
        hold(false)
        super.onDestroy()
    }

    companion object {
        /** Runs when someone is signed in and wants instant news. */
        fun follow(c: Context) {
            val i = Intent(c, Line::class.java)
            val want = c.hub.signedIn.value && c.hub.instant
            // from the background Android may refuse; the next time the app opens it starts again
            runCatching { if (want) ContextCompat.startForegroundService(c, i) else c.stopService(i) }
            Round.follow(c, c.hub.signedIn.value)
        }
    }
}

/** Looks for news every quarter of an hour, also when the service does not run. */
class Round : JobService() {
    private var job: Job? = null
    override fun onStartJob(p: JobParameters): Boolean {
        job = hub.scope.launch {
            runCatching { hub.load() }
            jobFinished(p, false)
        }
        return true
    }
    override fun onStopJob(p: JobParameters): Boolean {
        job?.cancel()
        return true
    }

    companion object {
        fun follow(c: Context, on: Boolean) {
            val s = c.getSystemService(JobScheduler::class.java)
            if (!on) return s.cancel(1)
            if (s.getPendingJob(1) == null) {
                s.schedule(JobInfo.Builder(1, ComponentName(c, Round::class.java)).setPeriodic(15 * 60_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build())
            }
        }
    }
}

class Boot : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) = Line.follow(c)
}
