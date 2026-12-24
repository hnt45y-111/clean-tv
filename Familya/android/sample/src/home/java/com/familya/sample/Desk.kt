package com.familya.sample

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/** A home screen that asks by itself whether an app shall be removed, as the ones of some makers do. */
class Desk : Activity() {
    private val kids = "com.familya.kids"
    private fun icon(ask: (String) -> Unit) = LinearLayout(this).apply {
        val app = packageManager.getApplicationInfo(kids, 0)
        val name = app.loadLabel(packageManager).toString()
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setPadding(40, 60, 40, 60)
        addView(ImageView(context).apply { setImageDrawable(app.loadIcon(packageManager)) }, 150, 150)
        addView(TextView(context).apply { text = name; setTextColor(Color.BLACK) })
        contentDescription = null
        setOnLongClickListener { ask(name); true }
    }
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        val ar = resources.configuration.locales[0].language == "ar"
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.rgb(200, 220, 235))
            addView(TextView(context).apply { text = "DESK"; textSize = 24f; setTextColor(Color.BLACK) })
            // one names the app in the question, the other one above it
            addView(icon { n -> ask(null, if (ar) "هل تريد إلغاء تثبيت \"$n\"؟" else "Uninstall \"$n\"?", ar) }.apply { tag = "one" }, WRAP_CONTENT, WRAP_CONTENT)
            addView(icon { n -> ask(n, if (ar) "ستُحذف كل بياناته." else "All of its data will be deleted.", ar) }.apply { tag = "two" }, WRAP_CONTENT, WRAP_CONTENT)
        })
    }
    private fun ask(title: String?, text: String, ar: Boolean) {
        AlertDialog.Builder(this).setTitle(title).setMessage(text).setNegativeButton(if (ar) "رجوع" else "Cancel", null).setPositiveButton(if (ar) "إلغاء التثبيت" else "Uninstall") { _, _ -> finish() }.show()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() = Unit
}
