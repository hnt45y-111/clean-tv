package com.familya.kids

import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Finds out whether a short video is on the screen. YouTube is asked for the parts of the page that plays them, a browser for their address.
 * The rest of YouTube stays open: the row of small pictures on its first page is made of other parts.
 */
object Shorts {
    const val YOUTUBE = "com.google.android.youtube"

    /** YouTube, and its well known copies. */
    val APPS = setOf(YOUTUBE, "app.revanced.android.youtube", "app.rvx.android.youtube", "com.vanced.android.youtube")
    private val PARTS = listOf("reel_recycler", "reel_player_page_container", "reel_watch_fragment_root", "reel_watch_player")
    private const val TAB = "Shorts"
    private const val ADDRESS = "youtube.com/shorts"

    fun playing(pkg: String, root: AccessibilityNodeInfo, window: Rect): Boolean = if (pkg in APPS) player(pkg, root, window) || tab(root) else root.findAccessibilityNodeInfosByText(ADDRESS).orEmpty().isNotEmpty()

    /** The player fills the page; what lies ready but hidden, or is only a small picture, does not count. */
    private fun player(pkg: String, root: AccessibilityNodeInfo, window: Rect) = setOf(YOUTUBE, pkg).any { p ->
        PARTS.any { part ->
            root.findAccessibilityNodeInfosByViewId("$p:id/$part").orEmpty().any { n ->
                val r = Rect().also(n::getBoundsInScreen)
                n.isVisibleToUser && r.width() * 10 >= window.width() * 8 && r.height() * 10 >= window.height() * 6
            }
        }
    }

    /** Its own tab in the bar at the bottom is chosen. This still holds when a new version gives the parts other names. */
    private fun tab(root: AccessibilityNodeInfo) = root.findAccessibilityNodeInfosByText(TAB).orEmpty().any { it.isSelected && it.isVisibleToUser }
}
