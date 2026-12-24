package com.familya.sample

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

/** Built like a video app: a first page with a low row of short videos, a bar at the bottom, and a page that plays the short ones. */
class Tube : Activity() {
    private var page = "first"
    private fun word(s: String, go: (() -> Unit)? = null) = TextView(this).apply {
        text = s
        textSize = 18f
        gravity = Gravity.CENTER
        setTextColor(Color.BLACK)
        setPadding(24, 36, 24, 36)
        if (go != null) setOnClickListener { go() }
    }
    private fun show(to: String) {
        page = to
        val body = FrameLayout(this).apply { setBackgroundColor(if (to == "first") Color.WHITE else Color.LTGRAY) }
        when (to) {
            "first" -> body.addView(LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                addView(word("LONG VIDEOS"))
                // the row on the first page: the same part, but it does not fill the page
                addView(FrameLayout(context).apply { id = R.id.reel_recycler; setBackgroundColor(Color.YELLOW); addView(word("ROW")) }, LinearLayout.LayoutParams(MATCH_PARENT, 300))
                addView(word("OTHER NAMES") { show("other") })
            })
            "short" -> body.addView(FrameLayout(this).apply { id = R.id.reel_recycler; addView(word("SHORT VIDEO"), FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT)) }, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            // a newer version, whose parts have other names; the tab is still chosen
            else -> body.addView(word("NEW PLAYER"), FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            fitsSystemWindows = true
            addView(body, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
            addView(LinearLayout(context).apply {
                addView(word("Home") { show("first") }.apply { isSelected = to == "first" }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
                addView(word("Shorts") { show("short") }.apply { isSelected = to == "other" }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
            })
        } as View)
    }
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        show("first")
    }

    @Deprecated("Deprecated in Java")
    @Suppress("DEPRECATION")
    override fun onBackPressed() = if (page == "first") super.onBackPressed() else show("first")
}
