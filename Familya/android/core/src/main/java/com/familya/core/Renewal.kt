package com.familya.core

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.IntentCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

/** The file of a new version: where it lies, and how it has to look when it has arrived. */
@Serializable
data class Parcel(val code: Int, val name: String, val url: String, val size: Long, val sha: String)

/**
 * Brings the new version of this app from the family's server and hands it to Android. Android takes it only when it carries the same signature.
 * Since version 12 it does so without a question, as long as the phone allows this app to install.
 */
class Renewal(private val c: Context, private val http: OkHttpClient = Api.client) {
    /** [Load]: the file is on its way. [Install]: Android has it. [Ask]: Android wants a yes from whoever holds the phone. */
    enum class Step { Rest, Load, Install, Ask }

    var step by mutableStateOf(Step.Rest)
        private set

    /** How much of the file is there, 0 to 1. */
    var part by mutableFloatStateOf(0f)
        private set

    /** The last try did not work: "net", "file" or "install". */
    var trouble by mutableStateOf<String?>(null)
        private set
    val busy get() = step == Step.Load || step == Step.Install

    /** Shows Android's question. */
    var onAsk: (Intent) -> Unit = {}

    /** Something of the above has changed. */
    var onStep: () -> Unit = {}

    /** The phone lets this app install. A right that is given on a page of its own. */
    val allowed: Boolean get() = c.packageManager.canRequestPackageInstalls()
    fun way(): Intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.fromParts("package", c.packageName, null))

    init {
        me = this
    }

    suspend fun run(p: Parcel) = withContext(Dispatchers.Main.immediate) {
        if (busy) return@withContext
        go(Step.Load)
        // the phone may not fall asleep on the way
        val awake = c.getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "familya:new").apply { acquire(10 * 60_000L) }
        try {
            val file = File(c.cacheDir, "new.apk")
            withContext(Dispatchers.IO) {
                if (!good(file, p)) fetch(file, p)
                if (!good(file, p)) {
                    file.delete()
                    throw ApiError("file")
                }
            }
            go(Step.Install)
            withContext(Dispatchers.IO) { hand(file) }
        } catch (e: Exception) {
            val code = when { e is ApiError -> e.code; step == Step.Install -> "install"; e is IOException -> "net"; else -> "install" }
            if (e !is ApiError) Log.w("Familya", "renewal", e)
            go(Step.Rest, code)
            throw if (e is ApiError) e else ApiError(code)
        } finally {
            runCatching { awake.release() }
        }
    }
    private fun go(s: Step, code: String? = null) {
        step = s
        trouble = code
        onStep()
    }
    private fun good(f: File, p: Parcel): Boolean {
        if (f.length() != p.size) return false
        val d = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { i ->
            val b = ByteArray(1 shl 16)
            while (true) {
                val n = i.read(b)
                if (n < 0) break
                d.update(b, 0, n)
            }
        }
        return d.digest().joinToString("") { "%02x".format(it) } == p.sha
    }
    private fun fetch(f: File, p: Parcel) {
        val client = http.newBuilder().callTimeout(10, TimeUnit.MINUTES).build()
        client.newCall(Request.Builder().url(p.url).build()).execute().use { r ->
            if (!r.isSuccessful) throw ApiError("file")
            val main = Handler(Looper.getMainLooper())
            r.body!!.byteStream().use { i ->
                f.outputStream().use { o ->
                    val b = ByteArray(1 shl 16)
                    var n = 0L
                    while (true) {
                        val k = i.read(b)
                        // a file that does not end is not ours
                        if (k < 0 || n > p.size) break
                        o.write(b, 0, k)
                        n += k
                        val now = n.toFloat() / p.size
                        main.post { part = now }
                    }
                }
            }
        }
    }
    private fun hand(f: File) {
        val i = c.packageManager.packageInstaller
        for (old in i.mySessions) runCatching { i.abandonSession(old.sessionId) }
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(c.packageName)
            setSize(f.length())
            setInstallReason(PackageManager.INSTALL_REASON_USER)
            if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        }
        val id = i.createSession(params)
        i.openSession(id).use { s ->
            s.openWrite("app", 0, f.length()).use { o ->
                f.inputStream().use { it.copyTo(o) }
                s.fsync(o)
            }
            // the system writes its answer into this message
            val open = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
            s.commit(PendingIntent.getBroadcast(c, id, Intent(c, Installed::class.java), PendingIntent.FLAG_UPDATE_CURRENT or open).intentSender)
        }
    }
    internal fun answered(status: Int, ask: Intent?) {
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                go(Step.Ask)
                ask?.let(onAsk)
            }
            // done: the new version has already taken over. Or whoever was asked said no
            PackageInstaller.STATUS_SUCCESS, PackageInstaller.STATUS_FAILURE_ABORTED -> go(Step.Rest)
            else -> go(Step.Rest, "install")
        }
    }

    companion object {
        internal var me: Renewal? = null
    }
}

/** What Android says about the new version. */
class Installed : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (!i.hasExtra(PackageInstaller.EXTRA_STATUS)) return
        val status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        Log.i("Familya", "new version: $status ${i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: ""}")
        Renewal.me?.answered(status, IntentCompat.getParcelableExtra(i, Intent.EXTRA_INTENT, Intent::class.java))
    }
}
