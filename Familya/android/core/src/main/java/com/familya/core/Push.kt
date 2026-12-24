package com.familya.core

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Firebase wakes a phone that sleeps. Nothing depends on it: until the server names a project, and on phones without Google's services, everything
 * works as before, only later while the phone sleeps.
 */
object Push {
    private val main = Handler(Looper.getMainLooper())
    private var info: PushInfo? = null

    /** Firebase finds this app under a new name; the server has to know it. */
    var onName: (String) -> Unit = {}

    /** A message has woken the phone. It stays awake until this is done, at most for some seconds. */
    var onWord: suspend (Map<String, String>) -> Unit = {}

    fun start(c: Context, to: PushInfo?) {
        if (to == null || to == info) return
        info = to
        runCatching {
            val options = FirebaseOptions.Builder().setApplicationId(to.app).setApiKey(to.key).setProjectId(to.project).setGcmSenderId(to.sender).build()
            val old = FirebaseApp.getApps(c).firstOrNull { it.name == FirebaseApp.DEFAULT_APP_NAME }
            if (old != null && old.options != options) old.delete()
            if (old == null || old.options != options) FirebaseApp.initializeApp(c, options)
            // the name comes to [Courier] each time
            FirebaseMessaging.getInstance().register().addOnFailureListener { Log.i("Familya", "push: ${it.javaClass.simpleName}") }
        }.onFailure { Log.i("Familya", "push: ${it.javaClass.simpleName}") }
    }
    internal fun named(name: String) {
        main.post { onName(name) }
    }
}

/** The messages come in here, on a thread of their own. */
class Courier : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        runCatching { runBlocking { withTimeoutOrNull(18_000) { Push.onWord(message.data) } } }.onFailure { Log.i("Familya", "push: ${it.javaClass.simpleName}") }
    }
    override fun onRegistered(installationId: String) = Push.named(installationId)
}
