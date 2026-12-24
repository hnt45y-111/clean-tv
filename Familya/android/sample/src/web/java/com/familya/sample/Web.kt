package com.familya.sample

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout

/** A browser as another app sees it: only its address can be read. */
class Web : Activity() {
    private lateinit var address: EditText
    private val before = ArrayList<String>()
    private fun open(to: String) {
        before += address.text.toString()
        address.setText(to)
    }
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        address = EditText(this).apply { setText("example.com"); setTextColor(Color.BLACK); isFocusable = false }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            fitsSystemWindows = true
            setBackgroundColor(Color.WHITE)
            addView(address)
            addView(Button(context).apply { text = "LONG"; setOnClickListener { open("m.youtube.com/watch?v=abc") } })
            addView(Button(context).apply { text = "SHORT"; setOnClickListener { open("m.youtube.com/shorts/abc") } })
        })
    }

    @Deprecated("Deprecated in Java")
    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (before.isEmpty()) super.onBackPressed() else address.setText(before.removeAt(before.lastIndex))
    }
}
