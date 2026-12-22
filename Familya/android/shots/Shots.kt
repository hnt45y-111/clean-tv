package com.familya.shots

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.activity.ComponentActivity
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import com.familya.core.Lang
import org.junit.After
import org.junit.Rule
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Opens the real activity on a drawn phone (68 mm wide, as in the identity) and saves pictures of its pages to build/shots. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
abstract class Shots<A : ComponentActivity>(private val type: Class<A>) {
    @get:Rule
    val rule = createEmptyComposeRule()
    var open: ActivityScenario<A>? = null
    private var lang = "ar"
    val arabic get() = lang == "ar"

    fun open(language: String) {
        lang = language
        Lang.set(ApplicationProvider.getApplicationContext(), language)
        open?.close()
        open = ActivityScenario.launch(type)
        rule.waitForIdle()
    }
    fun shot(name: String) {
        rule.waitForIdle()
        lateinit var b: Bitmap
        open!!.onActivity { a -> a.window.decorView.let { v -> b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888).also { v.draw(Canvas(it)) } } }
        val f = File(System.getProperty("shots") ?: "build/shots", "$lang/$name.png")
        f.parentFile!!.mkdirs()
        f.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @After
    fun close() {
        open?.close()
    }
}
