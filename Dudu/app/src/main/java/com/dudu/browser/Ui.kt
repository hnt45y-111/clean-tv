package com.dudu.browser

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoSession.ContentDelegate.ContextElement
import org.mozilla.geckoview.GeckoSession.PromptDelegate.BasePrompt
import org.mozilla.geckoview.GeckoSession.PromptDelegate.PromptResponse

data class ToastMsg(
    val text: String,
    val icon: Int = R.drawable.ic_shield_ban,
    val action: String? = null,
    val onAction: (() -> Unit)? = null,
    val id: Long = System.nanoTime(),
)

class PromptReq(
    val kind: String, // alert, confirm, text, choice, auth, file, date, color, share
    val title: String,
    val message: String,
    val prompt: BasePrompt,
    val result: GeckoResult<PromptResponse>,
    val default: String = "",
) {
    var answered = false
}

class ContextReq(val tab: Tab, val el: ContextElement)

class PlayReq(val tab: Tab?, val item: MediaItem, val startMs: Long, val reel: Boolean = false) {
    val at = System.currentTimeMillis()
}

/** Requests from the browser engine that the UI must show. */
object Ui {
    var toast by mutableStateOf<ToastMsg?>(null)
    var prompt by mutableStateOf<PromptReq?>(null)
    var context by mutableStateOf<ContextReq?>(null)
    var external by mutableStateOf<String?>(null)
    var downloadAsk by mutableStateOf<MediaItem?>(null)
    /** Opens the quality picker for a detected video. */
    var downloadFor by mutableStateOf<MediaItem?>(null)
    /** Pieces of a post to choose from (Instagram carousel...). */
    var pickFrom by mutableStateOf<List<MediaItem>?>(null)
    /** Tab id waiting for a video to be detected: the download picker opens when it is. */
    var grabTab by mutableStateOf(-1L)
    var mediaSheet by mutableStateOf(false)
    var play by mutableStateOf<PlayReq?>(null)
    var pickFile: ((PromptReq) -> Unit)? = null
    /** Set by the player when the playlist ends: (tab id, next page url). */
    var nextPage by mutableStateOf<Pair<Long, String>?>(null)
    var find by mutableStateOf(false)
    var siteSheet by mutableStateOf(false)
    var menu by mutableStateOf(false)

    private val main by lazy { android.os.Handler(android.os.Looper.getMainLooper()) }
    /** Runs [f] on the main thread (from download workers). */
    fun post(f: () -> Unit) { main.post(f) }

    fun toast(text: String, icon: Int = R.drawable.ic_shield_ban, action: String? = null, onAction: (() -> Unit)? = null) {
        toast = ToastMsg(text, icon, action, onAction)
    }
}

/** Tiny navigation stack for the screens drawn above the browser. */
object Nav {
    val stack = androidx.compose.runtime.mutableStateListOf<String>()
    val top: String? get() = stack.lastOrNull()
    fun go(r: String) { if (stack.lastOrNull() != r) stack.add(r) }
    fun back(): Boolean = if (stack.isEmpty()) false else { stack.removeAt(stack.lastIndex); true }
    fun reset() = stack.clear()
}
