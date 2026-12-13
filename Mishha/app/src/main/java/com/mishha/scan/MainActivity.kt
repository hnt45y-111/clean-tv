package com.mishha.scan

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.mishha.scan.core.Prefs
import com.mishha.scan.core.tr
import com.mishha.scan.ui.AppRoot
import com.mishha.scan.ui.MishhaTheme

/** Something another app handed to us. */
sealed class Incoming {
    data class Pdf(val uri: Uri) : Incoming()
    data class Office(val uri: Uri) : Incoming()
    data class Images(val uris: List<Uri>) : Incoming()
}

class MainActivity : FragmentActivity() {
    var locked by mutableStateOf(false); private set
    var incoming by mutableStateOf<Incoming?>(null)
    private var stoppedAt = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        setTheme(R.style.Theme_Mishha)
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        locked = Prefs.appLock && savedInstanceState == null
        handle(intent)
        setContent {
            MishhaTheme {
                AppRoot(this)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    override fun onStop() {
        super.onStop()
        stoppedAt = SystemClock.elapsedRealtime()
    }

    override fun onStart() {
        super.onStart()
        // lock again after 30 seconds in the background
        if (Prefs.appLock && stoppedAt > 0 && SystemClock.elapsedRealtime() - stoppedAt > 30_000) locked = true
    }

    fun canUseBiometric(): Boolean =
        BiometricManager.from(this).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL) ==
            BiometricManager.BIOMETRIC_SUCCESS

    fun authenticate(onResult: (Boolean) -> Unit = {}) {
        if (!canUseBiometric()) { locked = false; onResult(true); return }
        val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { locked = false; onResult(true) }
            override fun onAuthenticationError(errorCode: Int, errString: CharSequence) { onResult(false) }
        })
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle(tr("فتح مسحة", "Unlock Mishha"))
            .setSubtitle(tr("استخدم البصمة أو رمز القفل", "Use your fingerprint or screen lock"))
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK or BiometricManager.Authenticators.DEVICE_CREDENTIAL)
            .build()
        prompt.authenticate(info)
    }

    private fun handle(intent: Intent?) {
        intent ?: return
        val mimeOf = { u: Uri -> intent.type ?: contentResolver.getType(u) ?: "" }
        when (intent.action) {
            Intent.ACTION_VIEW, Intent.ACTION_EDIT -> intent.data?.let { u ->
                val m = mimeOf(u)
                val name = com.mishha.scan.ui.OfficeSession.displayName(this, u).lowercase()
                incoming = if (m.contains("pdf") || name.endsWith(".pdf") || u.toString().lowercase().endsWith(".pdf")) Incoming.Pdf(u) else Incoming.Office(u)
            }
            Intent.ACTION_SEND -> {
                val u: Uri? = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
                else @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_STREAM)
                if (u != null) incoming = if (mimeOf(u).contains("pdf")) Incoming.Pdf(u) else Incoming.Images(listOf(u))
            }
            Intent.ACTION_SEND_MULTIPLE -> {
                val list: List<Uri>? = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
                else @Suppress("DEPRECATION") intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
                if (!list.isNullOrEmpty()) incoming = Incoming.Images(list)
            }
        }
    }
}
