package com.familya.kids

import android.annotation.SuppressLint
import android.content.Context
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Looper
import android.os.SystemClock
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.coroutines.resume

/** Finds out where the phone is when it is time for it or when a supervisor asks. */
object Places {
    private var busy = false
    private var next = 0L

    /** Gives back whether a search is running now. */
    fun check(c: Context): Boolean {
        val k = c.kids
        if (busy) return true
        if (!k.brain.placeDue() || SystemClock.elapsedRealtime() < next || !k.device.works(Shield.Place)) return false
        busy = true
        k.brain.scope.launch {
            try {
                val l = find(c)
                // indoors without any signal: try again later instead of searching all the time
                if (l == null) next = SystemClock.elapsedRealtime() + 4 * 60_000
                else {
                    k.brain.place(Fix(k.brain.now() - age(l), l.latitude, l.longitude, if (l.hasAccuracy()) l.accuracy else null))
                    k.brain.hurry(true)
                }
            } finally {
                busy = false
            }
        }
        return true
    }
    private fun age(l: Location) = ((SystemClock.elapsedRealtimeNanos() - l.elapsedRealtimeNanos) / 1_000_000).coerceIn(0, 30 * 60_000)

    private suspend fun find(c: Context): Location? {
        val m = c.getSystemService(LocationManager::class.java)
        val on = runCatching { m.getProviders(true) }.getOrDefault(emptyList())
        var best: Location? = null
        // the phone's own mix first, then the mobile network and Wi-Fi, then the satellites when the rest is too rough
        for ((way, wait) in listOf((if (Build.VERSION.SDK_INT >= 31) LocationManager.FUSED_PROVIDER else "fused") to 25_000L, LocationManager.NETWORK_PROVIDER to 15_000L, LocationManager.GPS_PROVIDER to 45_000L)) {
            if (way !in on) continue
            val l = withTimeoutOrNull(wait) { once(m, way) } ?: continue
            if (best == null || l.accuracy < best.accuracy) best = l
            if (best.accuracy <= 80) break
        }
        return best ?: on.mapNotNull { w -> last(m, w) }.filter { age(it) < 10 * 60_000 }.minByOrNull { it.accuracy }
    }

    @SuppressLint("MissingPermission")
    private fun last(m: LocationManager, way: String): Location? = runCatching { m.getLastKnownLocation(way) }.getOrNull()

    @SuppressLint("MissingPermission")
    @Suppress("DEPRECATION")
    private suspend fun once(m: LocationManager, way: String): Location? = suspendCancellableCoroutine { go ->
        val ear = object : LocationListener {
            override fun onLocationChanged(l: Location) {
                m.removeUpdates(this)
                if (go.isActive) go.resume(l)
            }
            override fun onProviderDisabled(p: String) {
                m.removeUpdates(this)
                if (go.isActive) go.resume(null)
            }
            override fun onProviderEnabled(p: String) = Unit
            @Deprecated("needed before Android 10") override fun onStatusChanged(p: String?, s: Int, e: Bundle?) = Unit
        }
        runCatching { m.requestLocationUpdates(way, 1000L, 0f, ear, Looper.getMainLooper()) }.onFailure { if (go.isActive) go.resume(null) }
        go.invokeOnCancellation { m.removeUpdates(ear) }
    }
}
