package com.familya.e2e

import android.app.UiAutomation
import android.graphics.Rect
import android.os.Build
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.Configurator
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import org.junit.rules.TestWatcher
import org.junit.runner.Description
import java.io.File
import java.net.Socket
import java.util.regex.Pattern

const val KIDS = "com.familya.kids"
const val PARENTS = "com.familya.app"
const val SAMPLE = "com.familya.sample"

/** The other stand-ins: an app like YouTube, a browser, and a home screen that removes apps. */
const val TUBE = "app.revanced.android.youtube"
const val WEB = "com.familya.sample.web"
const val DESK = "com.familya.sample.home"

private val inst get() = InstrumentationRegistry.getInstrumentation()
private val args get() = InstrumentationRegistry.getArguments()
val arabic get() = args.getString("lang", "ar") == "ar"
fun t(ar: String, en: String) = if (arabic) ar else en
val sdk = Build.VERSION.SDK_INT
fun note(s: String) { Log.i("e2e", s) }

/** Without this flag a test switches every accessibility service off, ours too. */
private const val FLAGS = UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES
val ui: UiDevice by lazy {
    Configurator.getInstance().setUiAutomationFlags(FLAGS).setWaitForIdleTimeout(400).setWaitForSelectorTimeout(0).setActionAcknowledgmentTimeout(300).setScrollAcknowledgmentTimeout(200)
    UiDevice.getInstance(inst)
}

// ---- the phone -------------------------------------------------------------------------------------------------
fun sh(cmd: String): String = ui.executeShellCommand(cmd).trim().also { Log.i("e2e", "$ $cmd → ${it.take(160)}") }
fun nap(ms: Long) = SystemClock.sleep(ms)
private var count = args.getString("from", "1")!!.toInt() * 100
fun shot(name: String) {
    ui.waitForIdle(400)
    sh("screencap -p /data/local/tmp/shots/${count++}-$name.png")
}

/** A sensor for fingers that the test holds in its hand. Android has it for tests only, so it is reached by name; null where it does not work. */
class Sensor private constructor(private val session: Any) {
    private fun tell(name: String) = session.javaClass.getMethod(name, Int::class.java).invoke(session, 0)
    fun touch(right: Boolean = true) = tell(if (right) "acceptAuthentication" else "rejectAuthentication")
    fun close() {
        runCatching { (session as AutoCloseable).close() }
        inst.getUiAutomation(FLAGS).dropShellPermissionIdentity()
    }
    companion object {
        fun open(): Sensor? {
            if (sdk < 31) return null
            inst.getUiAutomation(FLAGS).adoptShellPermissionIdentity()
            return runCatching {
                val m = inst.targetContext.getSystemService("biometric")!!
                val all = m.javaClass.getMethod("getSensorProperties").invoke(m) as List<*>
                val id = all.first()!!.let { it.javaClass.getMethod("getSensorId").invoke(it) as Int }
                Sensor(m.javaClass.getMethod("createTestSession", Int::class.java).invoke(m, id)!!).apply {
                    tell("startEnroll")
                    nap(1_000)
                    tell("finishEnroll")
                    nap(1_000)
                }
            }.onFailure { e ->
                note("no sensor: $e ${(e as? java.lang.reflect.InvocationTargetException)?.targetException}")
                inst.getUiAutomation(FLAGS).dropShellPermissionIdentity()
            }.getOrNull()
        }
    }
}

/** Work for the main thread of the test, where the line to the server lives. */
fun <T> main(what: () -> T): T {
    var r: Result<T>? = null
    inst.runOnMainSync { r = runCatching(what) }
    return r!!.getOrThrow()
}

/** A slow test machine sometimes says that the system does not answer; that has nothing to do with the apps. */
private fun patience() {
    ui.findObject(By.res("android:id/aerr_wait"))?.let {
        note("the system was slow")
        runCatching { it.click() }
        nap(500)
    }
}

/** Waits until [what] holds and gives back how long it took. */
fun until(why: String, ms: Long = 10_000, what: () -> Boolean): Long {
    val t = SystemClock.elapsedRealtime()
    var n = 0
    while (true) {
        if (++n % 10 == 0) patience()
        if (runCatching(what).getOrDefault(false)) return (SystemClock.elapsedRealtime() - t).also { note("$why: $it ms") }
        if (SystemClock.elapsedRealtime() - t > ms) throw AssertionError("waited $ms ms for: $why")
        nap(120)
    }
}

/** Whether it happens within this time. */
fun soon(ms: Long, what: () -> Boolean): Boolean {
    val t = SystemClock.elapsedRealtime()
    while (!runCatching(what).getOrDefault(false)) {
        if (SystemClock.elapsedRealtime() - t > ms) return false
        nap(120)
    }
    return true
}

/** It stays like this for a while. */
fun holds(why: String, ms: Long = 2_500, what: () -> Boolean) {
    val t = SystemClock.elapsedRealtime()
    while (SystemClock.elapsedRealtime() - t < ms) {
        if (!what()) throw AssertionError("did not stay: $why")
        nap(150)
    }
}

/** Puts a stand-in on the phone. The run has copied its file there. */
fun put(name: String) = sh("pm install -r /data/local/tmp/$name.apk").let { if ("Success" !in it) throw AssertionError("$name: $it") }
fun version(pkg: String) = ui.executeShellCommand("dumpsys package $pkg").lines().firstOrNull { "versionCode=" in it }?.substringAfter("versionCode=")?.substringBefore(' ')?.trim()
fun launch(pkg: String) {
    val name = sh("cmd package resolve-activity --brief -c android.intent.category.LAUNCHER $pkg").lines().last()
    sh("am start -n $name")
}

/** The page in front, as the system sees it: package/activity. */
fun top(): String {
    val dump = ui.executeShellCommand("dumpsys activity activities")
    return Regex("(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:] ?ActivityRecord\\{\\S+ u\\d+ (\\S+)").find(dump)?.groupValues?.get(1) ?: ""
}
fun home() {
    ui.pressHome()
    nap(500)
}

// ---- finding and touching --------------------------------------------------------------------------------------------
fun part(s: String): BySelector = By.text(Pattern.compile(".*" + Pattern.quote(s) + ".*", Pattern.DOTALL))
fun id(vararg names: String): BySelector = By.res(Pattern.compile(".*:id/(" + names.joinToString("|") + ")"))
fun has(s: BySelector) = ui.hasObject(s)
fun see(text: String, ms: Long = 10_000) { until("“$text”", ms) { has(By.text(text)) || has(By.desc(text)) } }
fun see(s: BySelector, ms: Long = 10_000) { until("$s", ms) { has(s) } }
fun find(text: String): UiObject2? = ui.findObject(By.text(text)) ?: ui.findObject(By.desc(text))

/** Looks for it and turns the page when it is further down. */
fun seek(why: String, turns: Int = 9, get: () -> UiObject2?): UiObject2 {
    for (i in 0..turns) {
        for (k in 0 until if (i == 0) 20 else 3) {
            val x = runCatching(get).getOrNull()
            // what lies under the phone's own buttons cannot be touched yet
            if (x != null) if (i == turns || runCatching { x.visibleCenter.y < ui.displayHeight * 94 / 100 }.getOrDefault(true)) return x else break
            nap(150)
        }
        patience()
        // on a small phone the lower third belongs to the buttons of the page
        ui.swipe(ui.displayWidth / 2, ui.displayHeight * 11 / 20, ui.displayWidth / 2, ui.displayHeight / 5, 25)
        nap(500)
    }
    throw AssertionError("nowhere: $why")
}
/** A page that moves in this moment gives a stale object, so it is looked for again. */
fun press(why: String, get: () -> UiObject2?) {
    for (i in 0..3) {
        if (runCatching { seek(why, get = get).click() }.onFailure { if (it is AssertionError) throw it }.isSuccess) break
        nap(400)
    }
    nap(350)
}
fun tap(text: String) = press("“$text”") { find(text) }
fun tap(s: BySelector) = press("$s") { ui.findObject(s) }
/** A question of the system does not listen in its first moment. */
fun agree(vararg names: String) {
    for (i in 0..3) {
        tap(id(*names))
        nap(700)
        if (!has(id(*names))) return
    }
}
fun tapLast(text: String) = press("last “$text”") { ui.findObjects(By.text(text)).lastOrNull() }
fun type(text: String, field: Int = 0) {
    seek("field $field") { ui.findObjects(By.clazz("android.widget.EditText")).getOrNull(field) }.text = text
    nap(300)
}

// ---- what our app has put above everything ------------------------------------------------------------------------------
class Over(val rect: Rect, val texts: List<String>) {
    val big get() = rect.height() >= ui.displayHeight * 9 / 10
    fun says(s: String) = texts.any { s in it }
    override fun toString() = "$rect $texts"
}
fun overs(): List<Over> = runCatching {
    inst.getUiAutomation(FLAGS).windows.filter { it.type == AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY }.mapNotNull { w ->
        val root = w.root ?: return@mapNotNull null
        if (root.packageName != KIDS) return@mapNotNull null
        root.refresh()
        val texts = ArrayList<String>()
        fun walk(n: AccessibilityNodeInfo) {
            n.text?.let { texts += it.toString() }
            n.contentDescription?.let { texts += it.toString() }
            for (i in 0 until n.childCount) n.getChild(i)?.let(::walk)
        }
        walk(root)
        Over(Rect().also(w::getBoundsInScreen), texts)
    }
}.getOrDefault(emptyList())
fun cover(): Over? = overs().firstOrNull { it.big }
fun covered(text: String, ms: Long = 10_000): Long {
    var n = 0
    return until("cover “$text”", ms) {
        // the list of windows can be an old one; this makes the system send a new one
        if (++n % 15 == 0) inst.getUiAutomation(FLAGS).let { it.serviceInfo = it.serviceInfo }
        cover()?.says(text) == true
    }
}
/** A line that lets touches through is no window for a reader, but the system knows its name. The library would cut the answer into pieces and break an Arabic letter that lies on a cut. */
fun line(text: String) = ParcelFileDescriptor.AutoCloseInputStream(inst.getUiAutomation(FLAGS).executeShellCommand("dumpsys window windows")).use { it.readBytes() }.decodeToString().lines().any { "Window #" in it && text in it }
fun banner(text: String, ms: Long = 10_000) = until("banner “$text”", ms) { line(text) }
fun free(ms: Long = 10_000) = until("no cover", ms) { cover() == null }

/** The machine the emulator runs on can let the phone ring and move it to another place. */
fun console(vararg lines: String) {
    val token = args.getString("console") ?: return note("no console")
    Socket("10.0.2.2", args.getString("port", "5554")!!.toInt()).use { s ->
        s.soTimeout = 3_000
        val out = s.getOutputStream()
        for (l in listOf("auth $token") + lines) {
            out.write("$l\n".toByteArray())
            out.flush()
            nap(250)
        }
        out.write("quit\n".toByteArray())
        out.flush()
        note("console: " + runCatching { s.getInputStream().bufferedReader().readText().takeLast(120).replace('\n', ' ') }.getOrDefault(""))
    }
}

/** A picture and everything that was on the screen when something went wrong. */
class Look : TestWatcher() {
    override fun starting(d: Description) = note("=== ${d.methodName}")
    override fun failed(e: Throwable, d: Description) {
        note("FAILED ${d.methodName}: ${e.message}")
        runCatching { shot("FAIL-${d.methodName}") }
        runCatching { note("top: ${top()} overs: ${overs()}") }
        runCatching { ui.dumpWindowHierarchy(File(inst.targetContext.getExternalFilesDir(null), "${d.methodName}.xml")) }
    }
}
