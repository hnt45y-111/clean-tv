package com.dudu.browser

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/** Keeps downloads alive in the background and shows their progress. */
class DownloadService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var loop: Job? = null
    private var wake: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_PAUSE_ALL) {
            Downloads.pauseAll()
        }
        if (intent?.action == ACTION_PAUSE) {
            val id = intent.getLongExtra("id", -1)
            Downloads.items.firstOrNull { it.id == id }?.let { Downloads.pause(it) }
        }
        channels(this)
        val n = build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        } else startForeground(ID, n)
        if (wake == null) {
            wake = (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dudu:download").apply {
                setReferenceCounted(false)
                acquire(6 * 60 * 60 * 1000L)
            }
        }
        if (loop == null) loop = scope.launch {
            while (isActive) {
                delay(1000)
                if (Downloads.running == 0) {
                    perFile()
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf()
                    break
                }
                getSystemService(NotificationManager::class.java).notify(ID, build())
                perFile()
            }
        }
        return START_NOT_STICKY
    }

    private fun build(): Notification {
        val running = Downloads.items.filter { it.status == DStatus.RUNNING }
        val total = running.sumOf { it.total.coerceAtLeast(0) }
        val done = running.sumOf { it.done }
        val pct = if (total > 0) (done * 100 / total).toInt() else 0
        val title = when (running.size) {
            0 -> "dudu"
            1 -> running[0].name
            else -> tr("{0} تحميلات جارية", running.size)
        }
        val open = PendingIntent.getActivity(this, 1, Intent(this, MainActivity::class.java).putExtra("open", "downloads").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val pause = PendingIntent.getService(this, 2, Intent(this, DownloadService::class.java).setAction(ACTION_PAUSE_ALL), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, CH_PROGRESS)
            .setSmallIcon(R.drawable.ic_download)
            .setContentTitle(title)
            .setContentText("${pct}% · ${formatBytes(Downloads.totalSpeed)}/s")
            .setProgress(100, pct, total <= 0)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .setGroup(GROUP)
            .setGroupSummary(true)
            .addAction(Notification.Action.Builder(null, tr("إيقاف الكل"), pause).build())
            .build()
    }

    /** One notification per file, each with its own progress and pause button. */
    private val showing = HashSet<Long>()

    private fun perFile() {
        val nm = getSystemService(NotificationManager::class.java)
        val running = Downloads.items.filter { it.status == DStatus.RUNNING || it.status == DStatus.QUEUED }
        for (it in running) {
            val pct = if (it.total > 0) (it.done * 100 / it.total).toInt().coerceIn(0, 100) else 0
            val open = PendingIntent.getActivity(this, 1, Intent(this, MainActivity::class.java).putExtra("open", "downloads").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val pause = PendingIntent.getService(this, it.id.toInt(), Intent(this, DownloadService::class.java).setAction(ACTION_PAUSE).putExtra("id", it.id), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val text = if (it.status == DStatus.QUEUED) tr("في الانتظار") else if (it.note.isNotEmpty()) it.note
            else listOfNotNull(
                "${pct}%",
                if (it.total > 0) "${formatBytes(it.done)} / ${formatBytes(it.total)}" else formatBytes(it.done),
                if (it.speed > 0) tr("{0}/ث", formatBytes(it.speed)) else null,
            ).joinToString(" · ")
            val n = Notification.Builder(this, CH_PROGRESS)
                .setSmallIcon(R.drawable.ic_download)
                .setContentTitle(it.name)
                .setContentText(text)
                .setSubText(it.quality.ifBlank { null })
                .setProgress(100, pct, it.total <= 0 && it.status == DStatus.RUNNING)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setGroup(GROUP)
                .setContentIntent(open)
                .addAction(Notification.Action.Builder(null, tr("إيقاف مؤقت"), pause).build())
                .build()
            try { nm.notify(it.id.toInt(), n); showing += it.id } catch (e: SecurityException) { }
        }
        // stopped ones: done / failed are shown by their own notice, paused ones are just removed
        val ids = running.map { it.id }.toSet()
        showing.filter { it !in ids }.forEach { id ->
            val item = Downloads.items.firstOrNull { it.id == id }
            when (item?.status) {
                DStatus.DONE -> notifyDone(this, item) // over a late progress notice, without a second sound
                DStatus.FAILED -> notifyFailed(this, item)
                else -> nm.cancel(id.toInt())
            }
            showing.remove(id)
        }
    }

    override fun onDestroy() {
        loop?.cancel()
        wake?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }

    companion object {
        private const val ID = 7001
        private const val CH_PROGRESS = "downloads"
        private const val CH_DONE = "downloads_done"
        const val ACTION_PAUSE_ALL = "com.dudu.browser.PAUSE_ALL"
        const val ACTION_PAUSE = "com.dudu.browser.PAUSE"
        private const val GROUP = "dudu_downloads"

        fun notifyFailed(c: Context, it: DItem) {
            try {
                val open = PendingIntent.getActivity(c, 1, Intent(c, MainActivity::class.java).putExtra("open", "downloads").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                val n = Notification.Builder(c, CH_DONE)
                    .setSmallIcon(R.drawable.ic_download)
                    .setContentTitle(tr("تعذّر التحميل: {0}", it.name))
                    .setContentText(it.error.ifBlank { tr("اضغط لإعادة المحاولة") })
                    .setAutoCancel(true)
                    .setContentIntent(open)
                    .build()
                c.getSystemService(NotificationManager::class.java).notify(it.id.toInt(), n)
            } catch (e: SecurityException) { }
        }

        fun channels(c: Context) {
            val nm = c.getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(NotificationChannel(CH_PROGRESS, tr("التحميلات الجارية"), NotificationManager.IMPORTANCE_LOW))
            nm.createNotificationChannel(NotificationChannel(CH_DONE, tr("اكتمال التحميل"), NotificationManager.IMPORTANCE_DEFAULT))
        }

        fun notifyDone(c: Context, it: DItem) {
            try {
                channels(c)
                val open = PendingIntent.getActivity(c, it.id.toInt(), Intent(c, MainActivity::class.java).putExtra("open", "downloads").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                val n = Notification.Builder(c, CH_DONE)
                    .setSmallIcon(R.drawable.ic_circle_check)
                    .setContentTitle(tr("اكتمل التحميل"))
                    .setContentText(it.name)
                    .setOnlyAlertOnce(true)
                    .setAutoCancel(true)
                    .setContentIntent(open)
                    .build()
                c.getSystemService(NotificationManager::class.java).notify(it.id.toInt(), n)
            } catch (e: SecurityException) { /* notifications not allowed */ }
        }
    }
}
