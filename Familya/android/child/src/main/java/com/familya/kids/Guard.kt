package com.familya.kids

import android.accessibilityservice.AccessibilityService
import android.app.ActivityOptions
import android.app.KeyguardManager
import android.app.Notification
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Rect
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import com.familya.core.Ico
import com.familya.core.Lang
import com.familya.core.Mode
import com.familya.core.Sign
import com.familya.core.Stop
import com.familya.core.Words
import kotlinx.coroutines.launch
import kotlinx.serialization.json.put
import java.util.ArrayDeque
import java.util.concurrent.Executors

/**
 * Knows which app is open, covers what must be closed, and counts the time. It looks at the names of the open windows only, with three exceptions:
 * it reads the phone's own settings, to find the pages that would switch the protection off; it asks the home screen for this app's own name, to
 * notice that the app is about to be removed; and where short videos are closed it asks YouTube and the browsers whether one is on the screen.
 * Nothing of that is kept.
 */
class Guard : AccessibilityService() {
    private val main = Handler(Looper.getMainLooper())
    private val brain get() = kids.brain
    private val device get() = kids.device
    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private val keys by lazy { getSystemService(KeyguardManager::class.java) }

    /** Reading another app's window can take seconds when that app hangs, so it never happens on the main thread, and no window waits for another one. */
    private val names = Executors.newFixedThreadPool(4)
    private val pages = Executors.newFixedThreadPool(2)
    private fun learn() = pages.execute { Watch.of(this).let { w -> main.post { watch = w } } }

    // ---- life -----------------------------------------------------------------------------------------------
    private val onChange = { look() }
    private val ear = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            if (i.action == HOME_KEY) {
                // the child goes home on its own, so the message about the closed app goes too. A slow phone tells late about a key that was ours
                val ago = SystemClock.elapsedRealtime() - homeAt
                val ours = ago < 1_500 || (pressed && ago < 6_000)
                pressed = false
                if (!ours) dismiss()
                return
            }
            if (i.action == Intent.ACTION_SCREEN_OFF) {
                // the supervisor's section does not stay open in the child's hands
                brain.close()
                clear()
            }
            last = SystemClock.elapsedRealtime() // the time with a dark screen is nobody's screen time
            tick.run()
        }
    }
    override fun onServiceConnected() {
        me = this
        clear()
        learn()
        ContextCompat.registerReceiver(this, ear, IntentFilter().apply { addAction(Intent.ACTION_SCREEN_ON); addAction(Intent.ACTION_SCREEN_OFF); addAction(Intent.ACTION_USER_PRESENT); addAction(HOME_KEY) }, ContextCompat.RECEIVER_NOT_EXPORTED)
        brain.watchers += onChange
        Keeper.look(this)
        tick.run()
        // the supervisor has just switched it on in the settings: back to the next step
        if (brain.paired && !brain.keep.ready) runCatching { startActivity(Notes.page(this, "steps")) }
    }
    override fun onDestroy() {
        if (me === this) me = null
        runCatching { unregisterReceiver(ear) }
        brain.watchers -= onChange
        main.removeCallbacksAndMessages(null)
        clear()
        bannerPane.hide()
        names.shutdown()
        pages.shutdown()
        Keeper.look(this)
        super.onDestroy()
    }
    override fun onInterrupt() = Unit
    override fun onConfigurationChanged(n: Configuration) {
        super.onConfigurationChanged(n)
        if (cover != null) pane.full(!leaving)
        learn()
        look()
    }

    private var last = 0L
    private val tick: Runnable = object : Runnable {
        override fun run() {
            main.removeCallbacks(this)
            val t = SystemClock.elapsedRealtime()
            val dt = (t - last).coerceIn(0, 5_000)
            last = t
            if (!device.awake) return
            look(dt)
            main.postDelayed(this, pace)
        }
    }

    // ---- what is open ----------------------------------------------------------------------------------------
    // an app that waits in the background keeps its window, and its name has to be known when it comes back
    private fun <V> small() = object : LinkedHashMap<Int, V>(64, .75f, true) {
        override fun removeEldestEntry(e: MutableMap.MutableEntry<Int, V>?) = size > 300
    }
    private val owners = small<String>()
    private val classes = small<String>()

    /** The windows that have said themselves whose they are. */
    private val sure = small<Boolean>()

    /** [open]: so many questions to a window are on their way. [missed]: so often it did not answer. [next]: when it is asked again. */
    private class Question(var open: Int = 0, var missed: Int = 0, var next: Long = 0)
    private val questions = small<Question>()

    override fun onAccessibilityEvent(e: AccessibilityEvent) {
        when (e.eventType) {
            AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED -> {
                val pkg = e.packageName?.toString() ?: return
                if (e.windowId >= 0) {
                    // quick, but not always true: a part of another app on the home screen speaks in its own name
                    if (e.windowId !in sure) owners[e.windowId] = pkg
                    // the event of a dialog or a menu names a view, the one of a page names its activity
                    if (owners[e.windowId] == pkg) e.className?.toString()?.let { if (!it.startsWith("android.")) classes[e.windowId] = it }
                }
                look()
            }
            AccessibilityEvent.TYPE_WINDOWS_CHANGED -> look()
            // a call on a silent phone only shows as a notification, and a cover would hide it
            AccessibilityEvent.TYPE_NOTIFICATION_STATE_CHANGED -> {
                val n = e.parcelableData as? Notification ?: return
                if (n.category != Notification.CATEGORY_CALL || e.packageName?.toString() !in device.lifeline) return
                rings = SystemClock.elapsedRealtime() + 40_000
                if (cover != null && !keys.isKeyguardLocked) (n.fullScreenIntent ?: n.contentIntent)?.let(::show)
                look()
            }
        }
    }
    private fun show(i: PendingIntent) = runCatching {
        if (Build.VERSION.SDK_INT < 34) i.send()
        else i.send(this, 0, null, null, null, null, ActivityOptions.makeBasic().setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED).toBundle())
    }
    private var rings = 0L
    private val calling get() = SystemClock.elapsedRealtime() < maxOf(rings, aside) || audio.mode.let { it == AudioManager.MODE_RINGTONE || it == AudioManager.MODE_IN_CALL }

    /** Whose window it is. Mostly an event has told it already; then the window itself is asked once, and its answer, which comes with the next look, holds. */
    private fun owner(w: AccessibilityWindowInfo): String? {
        if (w.id !in sure) {
            val t = SystemClock.elapsedRealtime()
            val q = questions.getOrPut(w.id) { Question() }
            if (q.open < 3 && t >= q.next) {
                q.open++
                q.next = t + 1_200 // an answer can get lost on its way, so the same question soon goes out once more
                names.execute {
                    val pkg = runCatching { w.root?.packageName?.toString() }.getOrNull()
                    main.post { answered(w.id, q, pkg) }
                }
            }
        }
        return owners[w.id]
    }
    private fun answered(id: Int, q: Question, pkg: String?) {
        q.open--
        if (pkg != null) {
            sure[id] = true
            questions.remove(id)
            if (owners.put(id, pkg) != pkg) look()
            return
        }
        // a window that does not answer is asked less often, and after a while it counts as one without a name
        if (++q.missed < 4) {
            q.next = 0
            main.postDelayed({ look() }, 200)
        } else {
            q.next = SystemClock.elapsedRealtime() + 5_000
            if (id !in owners) {
                owners[id] = ""
                look()
            }
        }
    }

    /** It fills the screen or one half of it. */
    private fun whole(r: Rect, s: Rect): Boolean {
        val e = s.width() / 50
        val wide = r.left <= s.left + e && r.right >= s.right - e
        val high = r.top <= s.top + s.height() / 12 && r.bottom >= s.bottom - s.height() / 12
        return (wide && r.height() * 4 >= s.height()) || (high && r.width() * 4 >= s.width())
    }

    private var busy = false
    private fun look(dt: Long = 0) {
        // a cover that comes or goes changes the windows, and that must not start another look inside this one
        if (busy || me !== this) return
        busy = true
        try {
            see(dt)
        } catch (e: Exception) {
            Log.w("Familya", "guard", e)
        } finally {
            busy = false
        }
    }
    private fun see(dt: Long) {
        // until the supervisor has finished the steps on this phone nothing is closed
        if (!brain.paired || !brain.keep.ready || !device.awake) return clear()
        val screen = Pane.screen(this)
        val list = windows.sortedByDescending { it.layer }
        val bounds = HashMap<Int, Rect>()
        val seen = ArrayList<Seen>()
        for (w in list) {
            val app = w.type == AccessibilityWindowInfo.TYPE_APPLICATION
            if (!app && w.type != AccessibilityWindowInfo.TYPE_SYSTEM) continue
            val pkg = owner(w)
            val r = Rect().also(w::getBoundsInScreen)
            // a system window counts only when an app drew it above the others: a chat bubble or a floating player
            if (!app && (pkg !in brain.apps || r.width() * r.height() > screen.width() * screen.height() * .6f)) continue
            bounds[w.id] = r
            seen += Seen(w.id, pkg, app && whole(r, screen), w.isInPictureInPictureMode)
        }
        val v = brain.verdict()
        val guarded = keys.isKeyguardLocked
        val watch = watch.takeIf { brain.kid?.policy?.guard == true && !brain.inside }
        fun apps(which: (String) -> Boolean) = list.filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION && owners[it.id]?.let(which) == true }
        val settings = if (watch == null) emptyList() else apps { it in watch.pages }
        val homes = if (watch == null) emptyList() else apps { it in device.home && it !in watch.pages }
        val videos = if (!clips || cover != null || guarded) emptyList() else apps { it in Shorts.APPS || it in device.browsers }.filterNot { it.isInPictureInPictureMode }
        pace = if (settings.isNotEmpty()) 350 else if (homes.isNotEmpty() || videos.isNotEmpty()) 500 else 1_000
        // while the supervisor's section is open the phone's settings are open too, whatever else holds
        val free = if (brain.inside) device.lifeline + (this.watch?.pages ?: emptySet()) else device.lifeline
        val scene = Scene(seen, v, brain.lists(), brain.apps.keys, free, device.home, calling, guarded, led)

        settings.forEach { read(it, watch!!) }
        homes.forEach { ask(it, watch!!) }
        videos.forEach { clip(it) }
        if (leaving && list.none { it.id == bad }) left()
        val next = scene.cover(cover.takeIf { it != Cover.Page })
        // the message about a closed page stays until it was read, or until its buttons have led to the supervisor's section or to a call
        if (cover != Cover.Page || (led && scene.free) || next is Cover.Rest || calling || guarded) put(next)
        if (scene.away) home()
        smaller(scene, list, bounds)
        if (cover == null && !guarded) brain.count(scene.open, dt, scene.counts)
        warn()
        if (Log.isLoggable("Familya", Log.DEBUG)) tell("${v.mode} $cover${if (led) " led" else ""}${if (guarded) " guarded" else ""}${if (calling) " calling" else ""} home=${device.home} " + seen.joinToString(" ") { "${it.id}:${it.pkg}${if (it.pip) "/pip" else if (it.whole) "" else "/small"}" })
    }

    /** For looking for faults. A phone does this only when it was told to. */
    private var said = ""
    private fun tell(s: String) {
        if (s != said) Log.d("Familya", s)
        said = s
    }

    // ---- covering ----------------------------------------------------------------------------------------------
    private var cover by mutableStateOf<Cover?>(null)
    // on a slow phone the back key that was pressed here for the page behind can arrive when that page is already gone; it must not take the message away
    private val pane = Pane(this, onBack = { if (SystemClock.elapsedRealtime() - backAt > 1_500) dismiss() }) { cover?.let { CoverPage(it, facts(it), acts) } }
    private fun clear() {
        put(null)
        boxes.values.forEach(Pane::hide)
        boxes.clear()
    }
    private fun put(c: Cover?) {
        if (c == cover && (c == null || pane.shown)) return
        val before = cover
        led = false
        if (c == null) {
            cover = null
            leaving = false
            pane.hide()
            silence(false)
            return
        }
        cover = c
        pane.full(!leaving)
        if (c != Cover.Page && (before == null || (c is Cover.Rest && before !is Cover.Rest))) silence(true)
    }

    /** The child is done with the message on the screen. A resting phone keeps its cover. */
    private fun dismiss() {
        when (cover) {
            is Cover.App -> put(null)
            Cover.Page -> if (leaving) enough = true else put(null)
            else -> Unit
        }
        look()
    }
    private var homeAt = 0L
    private var pressed = false // the phone has not told yet about the home key that was pressed here
    private fun home() {
        if (SystemClock.elapsedRealtime() - homeAt >= 1_200) press()
    }
    private fun press() {
        homeAt = SystemClock.elapsedRealtime()
        pressed = true
        performGlobalAction(GLOBAL_ACTION_HOME)
    }

    /** Asks other apps to stop their sound. Whoever may go on is simply started again by the child. */
    private fun silence(on: Boolean) {
        val had = focus
        if (!on) {
            focus = null
            if (had != null) audio.abandonAudioFocusRequest(had)
        } else if (had == null && audio.mode == AudioManager.MODE_NORMAL) {
            val r = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build()).setOnAudioFocusChangeListener({}, main).build()
            if (audio.requestAudioFocus(r) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) focus = r
        }
    }
    private var focus: AudioFocusRequest? = null

    // a floating video or an app in a small frame: closed, and hidden when it cannot be closed
    private val boxes = HashMap<Int, Pane>()
    private val pushed = small<Int>()
    private fun smaller(scene: Scene, list: List<AccessibilityWindowInfo>, bounds: Map<Int, Rect>) {
        val bad = scene.small
        (boxes.keys - bad.map { it.id }.toSet()).forEach { boxes.remove(it)?.hide() }
        for (s in bad) {
            val w = list.first { it.id == s.id }
            val n = pushed[s.id] ?: 0
            if (n < 4) {
                pushed[s.id] = n + 1
                if (s.pip) names.execute { runCatching { w.root?.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_DISMISS.id) } }
                else if (n > 0 && w.isFocused && cover == null) performGlobalAction(GLOBAL_ACTION_BACK)
            }
            if (n > 0 && cover == null) boxes.getOrPut(s.id) { Pane(this) { brain.kid?.let { SmallCover(it) } } }.over(bounds.getValue(s.id)) else boxes.remove(s.id)?.hide()
        }
    }

    // ---- what stands on a cover -----------------------------------------------------------------------------------
    private fun app(pkg: String) = OpenApp(pkg, device.label(pkg), device.picture(pkg))
    private fun facts(c: Cover): CoverFacts {
        val k = brain.kid ?: return CoverFacts(Kid(0, "", "", "boy"))
        val l = brain.lists()
        val open = when {
            c is Cover.Rest && c.mode == Mode.LOCK -> listOfNotNull(device.clock)
            c is Cover.Rest -> listOfNotNull(device.clock) + l.always.filter { it in brain.apps && it !in l.no && it !in l.wait }
            c is Cover.App && c.why == Stop.STUDY -> listOfNotNull(device.clock) + (l.study + l.always).filter { it in brain.apps && it !in l.no && it !in l.wait }
            else -> emptyList()
        }
        return CoverFacts(
            k, brain.verdict().until, (c as? Cover.App)?.let { app(it.pkg) }, open.take(12).map(::app),
            if (c is Cover.App) k.requests.any { it.kind == "app" && it.pkg == c.pkg && it.state == "wait" } else brain.waiting != null, device.dials,
        )
    }
    private fun launch(i: Intent) = runCatching { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.onFailure { Log.i("Familya", "open: ${it.javaClass.simpleName}") }

    /** A button of the cover was used, so what it opens may come in front of a message. */
    private var led = false
    private var goal: Intent? = null
    private fun lead(i: Intent) {
        led = true
        goal = i
        launch(i)
        main.removeCallbacks(detour)
        main.postDelayed(detour, if (device.shy) 2_500 else 8_000)
    }

    /** Some makers let no app open a page from the background. Then the home screen, and nothing but it, is open for a moment, and the child goes on from there. */
    private var aside = 0L
    private val detour = Runnable {
        val i = goal
        if (!led || cover == null || i == null) return@Runnable
        if (cover !is Cover.Rest) put(null)
        press()
        aside = homeAt + 15_000
        val pkg = i.component?.packageName ?: i.`package` ?: packageManager.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
        val c = Lang.wrap(this)
        val name = if (pkg == packageName) c.getString(R.string.app_name) else pkg?.let(device::label)
        say(Ico.Home, null, if (name == null) c.getString(R.string.by_hand_any) else c.getString(R.string.by_hand, Words(c).name(name)))
        look()
    }
    private val acts = CoverActs(
        ask = { lead(Notes.page(this, "ask")) },
        askApp = { pkg ->
            brain.scope.launch {
                val sent = runCatching { brain.askApp(pkg) }.isSuccess
                say(null, if (sent) Sign.Wait else Sign.Stop, Lang.wrap(this@Guard).getString(if (sent) R.string.asked else R.string.not_sent))
            }
        },
        back = {
            if (cover == Cover.Page && leaving) performGlobalAction(GLOBAL_ACTION_HOME)
            dismiss()
        },
        call = { lead(Intent(Intent.ACTION_DIAL)) },
        code = { lead(Notes.page(this, "code")) },
        open = { pkg -> packageManager.getLaunchIntentForPackage(pkg)?.let(::lead) },
    )

    // ---- the phone's settings ----------------------------------------------------------------------------------------
    private var watch: Watch? = null

    /** How soon the next look comes when nothing happens. */
    private var pace = 1_000L
    private val guarding get() = !brain.inside && brain.keep.ready && brain.kid?.policy?.guard == true

    /** A closed page is still open behind the cover; the cover must not take the keys that lead out of it. */
    private var leaving = false

    /** The child is done with the message while that page is still open, so both go together. */
    private var enough = false
    private var tries = 0
    private var backAt = 0L
    private val noted = HashMap<Boolean, Long>()
    private val reading = HashMap<Int, Long>()

    private fun read(w: AccessibilityWindowInfo, watch: Watch) {
        val pkg = owners[w.id] ?: return
        val cls = classes[w.id] ?: ""
        val web = brain.kid?.policy?.web?.on == true
        // the name of the page is often enough, and it is known at once
        if (watch.forbids(Leaf(pkg, cls, listOfNotNull(w.title?.toString())), web)) return leave(w.id)
        beside(w, { leaf(w, pkg, cls) }) { leaf ->
            if (this.watch !== watch || !guarding) return@beside
            if (watch.forbids(leaf, web)) leave(w.id) else if (leaf.whole && leaving && bad == w.id) left()
        }
    }

    /** Looks into a window on another thread, one look at a time, and goes on with what it [found]. A window that does not answer changes nothing. */
    private fun <T : Any> beside(w: AccessibilityWindowInfo, look: () -> T?, found: (T) -> Unit) {
        val t = SystemClock.elapsedRealtime()
        if (reading[w.id].let { it != null && t - it < 3_000 }) return
        reading[w.id] = t
        pages.execute {
            val r = runCatching(look).getOrNull()
            main.post {
                if (reading[w.id] == t) reading.remove(w.id)
                if (r != null) found(r)
            }
        }
    }

    /** On some phones the home screen itself asks whether an app shall be removed, without a page of the system. */
    private fun ask(w: AccessibilityWindowInfo, watch: Watch) = beside(w, { removing(w, watch) }) { yes ->
        if (this.watch !== watch || !guarding) return@beside
        if (yes) leave(w.id, true) else if (leaving && bad == w.id) left()
    }
    private fun removing(w: AccessibilityWindowInfo, watch: Watch): Boolean? {
        val root = w.root ?: return null
        val lines = watch.names.flatMap { root.findAccessibilityNodeInfosByText(it).orEmpty() }.map { n ->
            // an icon can be held to move it, a question cannot
            Named("${n.text ?: ""} ${n.contentDescription ?: ""}", generateSequence(n) { it.parent }.take(4).none { it.isLongClickable })
        }
        return watch.removes(lines, lines.any { it.loose } && Watch.UNINSTALL.any { root.findAccessibilityNodeInfosByText(it).orEmpty().isNotEmpty() })
    }
    private fun leaf(w: AccessibilityWindowInfo, pkg: String, cls: String): Leaf? {
        val root = w.root ?: return null
        val texts = ArrayList<String>()
        val titles = listOfNotNull(w.title?.toString(), root.paneTitle()).toMutableList()
        val todo = ArrayDeque<Pair<AccessibilityNodeInfo, Boolean>>().apply { add(root to false) }
        val end = SystemClock.elapsedRealtime() + 2_500
        var n = 0
        while (todo.isNotEmpty() && n++ < 350 && SystemClock.elapsedRealtime() < end) {
            val (x, inside) = todo.poll()!!
            val words = listOfNotNull(x.text?.toString(), x.contentDescription?.toString())
            texts += words
            // the name of a page stands above its list, and some versions of Android write it nowhere else
            if (!inside) titles += words
            val list = inside || x.collectionInfo != null || x.className?.let { "RecyclerView" in it || "ListView" in it } == true
            for (i in 0 until x.childCount) x.getChild(i)?.let { todo += it to list }
        }
        return Leaf(pkg, cls, titles, texts, todo.isEmpty() || n >= 350)
    }
    private fun AccessibilityNodeInfo.paneTitle(): String? = if (Build.VERSION.SDK_INT >= 28) paneTitle?.toString() else null

    private var bad = -1
    private fun leave(window: Int, home: Boolean = false) {
        val t = SystemClock.elapsedRealtime()
        if (cover != Cover.Page || !leaving) {
            leaving = true
            enough = false
            // one closed page often lies behind another one
            if (t - backAt > 4_000) {
                tries = 0
                backAt = 0
            }
            put(Cover.Page)
            pane.full(false)
            if (noted[home].let { it == null || t - it > 10 * 60_000 }) {
                noted[home] = t
                brain.note("guard") { if (home) put("what", "remove") }
                brain.hurry(true)
            }
        }
        bad = window
        if (t - backAt < 700) return
        backAt = t
        val n = tries++
        when {
            n < (if (home) 2 else 3) -> performGlobalAction(GLOBAL_ACTION_BACK)
            // the page came back every time: the settings start again from their first page
            n == 3 && !home -> launch(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK))
            else -> press()
        }
        main.postDelayed({ look() }, 750)
    }

    /** The closed page is gone; now the cover is only a message and takes the back key itself. */
    private fun left() {
        leaving = false
        bad = -1
        if (cover == Cover.Page) if (enough) put(null) else pane.full(true)
    }

    // ---- short videos ------------------------------------------------------------------------------------------------
    private val clips get() = !brain.inside && brain.keep.ready && brain.kid?.policy?.shorts?.contains("yt") == true
    private var outs = 0
    private var outAt = 0L
    private fun clip(w: AccessibilityWindowInfo) = beside(w, { w.root?.let { Shorts.playing(owners[w.id] ?: "", it, Rect().also(w::getBoundsInScreen)) } }) { if (it && clips && cover == null) out(w) }

    /** One step back leads to the page before, and the app stays open. When that does not help, it leads home. */
    private fun out(w: AccessibilityWindowInfo) {
        val t = SystemClock.elapsedRealtime()
        if (t - outAt < 900) return
        if (t - outAt > 5_000) outs = 0
        outAt = t
        if (outs++ < 2 && w.isFocused) performGlobalAction(GLOBAL_ACTION_BACK) else press()
        if (outs == 1) say(null, Sign.Stop, Lang.wrap(this).getString(R.string.no_shorts))
    }

    // ---- short words above the open app -------------------------------------------------------------------------------
    private class Line(val icon: Ico?, val sign: Sign?, val text: String)
    private var line by mutableStateOf<Line?>(null)
    private val bannerPane = Pane(this) { line?.let { l -> brain.kid?.let { Banner(it, l.icon, l.sign, l.text) } } }
    private val quiet = Runnable { bannerPane.hide() }

    /** Says something at the top of the screen for a moment. False when nobody looks at it. */
    fun say(icon: Ico?, sign: Sign?, text: String): Boolean {
        if (!device.awake || keys.isKeyguardLocked) return false
        line = Line(icon, sign, text)
        // it has to lie above a cover, so it is put on the screen again
        bannerPane.hide()
        bannerPane.line(text)
        main.removeCallbacks(quiet)
        main.postDelayed(quiet, 5_000)
        return true
    }

    private var told = 99
    private var toldFor: Mode? = null

    /** 15, 5 and 1 minute before the phone closes. */
    private fun warn() {
        val stop = brain.nextStop()
        val min = stop?.let { ((it.first - brain.now() + 59_999) / 60_000).toInt() } ?: 99
        if (stop == null || min > 15 || stop.second != toldFor) {
            told = 99
            toldFor = stop?.second
        }
        val step = STEPS.firstOrNull { min <= it } ?: return
        if (step >= told) return
        told = step
        if (cover != null || keys.isKeyguardLocked) return
        val w = Words(Lang.wrap(this))
        val text = when (stop!!.second) { Mode.SLEEP -> R.string.soon_sleep; Mode.STUDY -> R.string.soon_study; else -> R.string.soon_limit }
        say(when (stop.second) { Mode.SLEEP -> Ico.Sleep; Mode.STUDY -> Ico.Book; else -> Ico.Clock }, null, Lang.wrap(this).getString(text, w.minutes(min)))
        if (step == 5 && stop.second == Mode.LIMIT) {
            brain.note("soon") { put("min", min) }
            brain.hurry(true)
        }
    }

    companion object {
        private val STEPS = listOf(1, 5, 15)

        /** The phone tells this whenever its home or recents key is used. */
        @Suppress("DEPRECATION") private const val HOME_KEY = Intent.ACTION_CLOSE_SYSTEM_DIALOGS

        /** The running service, or null while it is switched off. */
        var me: Guard? = null
            private set
    }
}
