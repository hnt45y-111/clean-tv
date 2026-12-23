package com.familya.kids

import android.accessibilityservice.AccessibilityService
import android.content.pm.ActivityInfo
import android.graphics.PixelFormat
import android.graphics.Rect
import android.os.Build
import android.util.Log
import android.view.Gravity
import android.view.KeyEvent
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import android.widget.FrameLayout
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.ComposeView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import com.familya.core.Lang

/** A window above everything, the status bar included. No activity carries it, so it brings its own life for the drawing library. */
class Pane(private val service: AccessibilityService, private val onBack: () -> Unit = {}, private val content: @Composable () -> Unit) {
    private val wm by lazy { service.getSystemService(WindowManager::class.java) } // the service has no context yet while it is being made
    private var held: Held? = null
    private var last: LayoutParams? = null
    val shown get() = held != null

    private inner class Held : FrameLayout(service), SavedStateRegistryOwner {
        private val life = LifecycleRegistry(this)
        private val saved = SavedStateRegistryController.create(this)
        override val lifecycle: Lifecycle get() = life
        override val savedStateRegistry get() = saved.savedStateRegistry

        init {
            saved.performRestore(null)
            life.currentState = Lifecycle.State.CREATED
            setViewTreeLifecycleOwner(this)
            setViewTreeSavedStateRegistryOwner(this)
            addView(ComposeView(Lang.wrap(service)).apply { setContent { content() } }, LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
        }
        fun live(on: Boolean) {
            life.currentState = if (on) Lifecycle.State.RESUMED else Lifecycle.State.DESTROYED
        }
        override fun dispatchKeyEvent(e: KeyEvent): Boolean {
            if (e.keyCode != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(e)
            if (e.action == KeyEvent.ACTION_UP && !e.isCanceled) onBack()
            return true
        }
    }

    private fun put(p: LayoutParams) {
        val h = held
        try {
            if (h == null) {
                held = Held().also {
                    wm.addView(it, p)
                    it.live(true)
                }
            } else if (last.let { it == null || it.copyFrom(p) != 0 }) wm.updateViewLayout(h, p)
            last = LayoutParams().apply { copyFrom(p) }
        } catch (e: Exception) {
            Log.w("Familya", "pane", e) // the service is just being switched off
            if (h == null) held = null
        }
    }

    /** The whole screen. [keys]: it takes the keys too, so the app behind it stops listening. */
    fun full(keys: Boolean = true) {
        val size = screen(service)
        put(base(size.width(), size.height()).apply {
            gravity = Gravity.TOP or Gravity.LEFT
            // nothing lies beside it. But without this flag Android 8 does not tell the reader any more what is open behind it, and the cover would never go
            flags = flags or LayoutParams.FLAG_NOT_TOUCH_MODAL
            if (!keys) flags = flags or LayoutParams.FLAG_NOT_FOCUSABLE
            screenOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        })
    }

    /** Exactly over another window. */
    fun over(r: Rect) = put(base(r.width(), r.height()).apply {
        gravity = Gravity.TOP or Gravity.LEFT
        x = r.left
        y = r.top
        flags = flags or LayoutParams.FLAG_NOT_FOCUSABLE
    })

    /** A line at the top that lets every touch through. */
    fun line(name: String) = put(base(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT).apply {
        title = name
        gravity = Gravity.TOP
        flags = flags or LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_NOT_TOUCHABLE
        format = PixelFormat.TRANSLUCENT
    })

    private fun base(w: Int, h: Int) = LayoutParams(
        w, h, LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, LayoutParams.FLAG_LAYOUT_IN_SCREEN or LayoutParams.FLAG_LAYOUT_NO_LIMITS or LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.OPAQUE,
    ).apply {
        if (Build.VERSION.SDK_INT >= 30) {
            fitInsetsTypes = 0
            layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
        } else if (Build.VERSION.SDK_INT >= 28) layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    }

    fun hide() {
        val h = held ?: return
        held = null
        last = null
        h.live(false)
        runCatching { wm.removeViewImmediate(h) }
    }

    companion object {
        /** The real size of the screen, with the bars of the system. */
        fun screen(s: AccessibilityService): Rect {
            val wm = s.getSystemService(WindowManager::class.java)
            if (Build.VERSION.SDK_INT >= 30) return wm.maximumWindowMetrics.bounds
            val p = android.graphics.Point()
            @Suppress("DEPRECATION") wm.defaultDisplay.getRealSize(p)
            return Rect(0, 0, p.x, p.y)
        }
    }
}
