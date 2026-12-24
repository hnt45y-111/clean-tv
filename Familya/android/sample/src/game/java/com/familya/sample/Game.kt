package com.familya.sample

import android.app.Activity
import android.app.PictureInPictureParams
import android.graphics.Color
import android.os.Bundle
import android.util.Rational
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** An app like any other, for the tests: one page, and a small floating window. */
class Game : Activity() {
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.rgb(230, 240, 225))
            addView(TextView(context).apply { text = "SAMPLE GAME"; textSize = 24f; setTextColor(Color.BLACK); gravity = Gravity.CENTER })
            addView(Button(context).apply { text = "FLOAT"; setOnClickListener { enterPictureInPictureMode(PictureInPictureParams.Builder().setAspectRatio(Rational(1, 1)).build()) } }, LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        })
    }
}
