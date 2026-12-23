package com.familya.app

import android.app.Activity
import android.app.Application
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.annotation.StringRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.familya.core.ApiError
import com.familya.core.Caller
import com.familya.core.Lang
import com.familya.core.LocalStage
import com.familya.core.Look
import com.familya.core.Orange
import com.familya.core.Stage
import com.familya.core.StageLayer
import com.familya.core.Words
import com.familya.core.hueOf
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

open class App : Application() {
    lateinit var hub: Hub

    /** Tests put their own server here. */
    protected open val caller: Caller? = null
    override fun onCreate() {
        super.onCreate()
        hub = Hub(this, caller)
        Alerts.channels(Lang.wrap(this))
    }
}
val Context.hub: Hub get() = (applicationContext as App).hub

class MainActivity : ComponentActivity() {
    private val nav = mutableStateOf<String?>(null)
    override fun attachBaseContext(base: Context) = super.attachBaseContext(Lang.wrap(base))
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(SystemBarStyle.light(0, 0), SystemBarStyle.light(0, 0))
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) nav.value = intent.getStringExtra("page")
        setContent { SupervisorApp(hub, nav.value) { nav.value = null } }
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        nav.value = intent.getStringExtra("page")
    }
    override fun onStart() {
        super.onStart()
        Alerts.watching = true
        hub.hold()
        hub.refresh(fresh = true)
        Line.follow(this)
    }
    override fun onStop() {
        Alerts.watching = false
        hub.release()
        super.onStop()
    }
}

/** The pages. The first four are the tabs of the bottom bar. */
enum class P { Home, Report, Map, Settings, Add, Pair, Child, Limit, Sleep, Study, Apps, Web, Place, Log, Code, Account, People, Device }

data class Route(val page: P, val child: String? = null)

@Stable
class Nav(start: List<Route> = listOf(Route(P.Home))) {
    val stack = mutableStateListOf<Route>().apply { addAll(start) }
    val top get() = stack.last()
    fun go(page: P, child: String? = null) {
        stack.add(Route(page, child))
    }
    fun back() {
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
    }
    fun tab(page: P, child: String? = null) {
        stack.clear()
        stack.add(Route(P.Home))
        if (page != P.Home) stack.add(Route(page, child))
    }

    /** Leaves [from] and everything above it. */
    fun leave(from: P) {
        while (stack.size > 1 && stack.any { it.page == from }) stack.removeAt(stack.lastIndex)
    }

    companion object {
        val saver = listSaver<Nav, String>({ n -> n.stack.map { "${it.page}/${it.child ?: ""}" } }, { l -> Nav(l.map { r -> Route(P.valueOf(r.substringBefore('/')), r.substringAfter('/').ifEmpty { null }) }) })
    }
}

val LocalHub = staticCompositionLocalOf<Hub> { error("no hub") }
val LocalNav = staticCompositionLocalOf<Nav> { error("no nav") }
val LocalWords = staticCompositionLocalOf<Words> { error("no words") }

@Composable
fun s(@StringRes id: Int, vararg a: Any): String = stringResource(id, *a)

/** One running action: its button waits, trouble is told in words, and it goes on when the page is left. */
@Stable
class Work(private val hub: Hub, private val stage: Stage, private val words: Words) {
    var busy by mutableStateOf<String?>(null)
        private set

    fun run(key: String = "", done: String? = null, job: suspend () -> Unit) {
        if (busy != null) return
        busy = key
        hub.scope.launch {
            try {
                job()
                if (done != null) stage.say(done)
            } catch (e: CancellationException) {
                throw e
            } catch (e: ApiError) {
                stage.say(words.error(e.code))
            } catch (e: Exception) {
                android.util.Log.w("Familya", e)
                stage.say(words.error("server"))
            } finally {
                busy = null
            }
        }
    }
}

@Composable
fun rememberWork(): Work {
    val hub = LocalHub.current
    val stage = LocalStage.current
    val words = LocalWords.current
    return remember(hub, stage, words) { Work(hub, stage, words) }
}

/** The server's time, renewed while the screen is open. */
@Composable
fun rememberNow(every: Long = 10_000): State<Long> {
    val hub = LocalHub.current
    return produceState(hub.now(), hub, every) {
        while (true) {
            value = hub.now()
            delay(every)
        }
    }
}

@Composable
fun SupervisorApp(hub: Hub, page: String? = null, nav: Nav = rememberSaveable(saver = Nav.saver) { Nav() }, onPage: () -> Unit = {}) {
    val c = LocalContext.current
    val stage = remember { Stage() }
    val words = remember(c) { Words(c) }
    val signedIn by hub.signedIn.collectAsStateWithLifecycle()
    val family by hub.family.collectAsStateWithLifecycle()
    LaunchedEffect(page) {
        if (page == null) return@LaunchedEffect
        if (page.startsWith("child/")) {
            nav.tab(P.Home)
            nav.go(P.Child, page.substringAfter('/'))
        } else nav.tab(P.Home)
        onPage()
    }
    LaunchedEffect(signedIn) { if (!signedIn) nav.tab(P.Home) }
    CompositionLocalProvider(LocalHub provides hub, LocalNav provides nav, LocalStage provides stage, LocalWords provides words) {
        Look(Orange) {
            Box(Modifier.fillMaxSize().background(Orange.tint)) {
                if (!signedIn) Door()
                else {
                    BackHandler(nav.stack.size > 1) { nav.back() }
                    val keep = rememberSaveableStateHolder()
                    AnimatedContent(nav.top, transitionSpec = { fadeIn(tween(140)) togetherWith fadeOut(tween(90)) }, label = "page") { r ->
                        keep.SaveableStateProvider("${r.page}/${r.child}") {
                            val f = family
                            if (f == null) Waiting() else Show(r, f)
                        }
                    }
                }
                StageLayer(stage)
            }
        }
    }
}

/** The pages of one child wear the child's colour, so it is always clear whose rules are being changed. */
@Composable
private fun Show(r: Route, f: Family) {
    val nav = LocalNav.current
    val child = f.child(r.child)
    if (r.child != null && child == null && r.page != P.Report && r.page != P.Map) {
        LaunchedEffect(Unit) { nav.tab(P.Home) }
        return
    }
    when (r.page) {
        P.Home -> HomePage(f)
        P.Report -> ReportPage(f, r.child)
        P.Map -> MapPage(f, r.child)
        P.Settings -> SettingsPage(f)
        P.Add -> AddPage()
        P.Account -> AccountPage(f)
        P.People -> PeoplePage(f)
        P.Log -> if (child == null) LogPage(f, null) else Look(hueOf(child.gender)) { LogPage(f, child) }
        else -> Look(hueOf(child!!.gender)) {
            when (r.page) {
                P.Pair -> PairPage(child)
                P.Child -> ChildPage(f, child)
                P.Limit -> LimitPage(child)
                P.Sleep -> SleepPage(child)
                P.Study -> StudyPage(child)
                P.Apps -> AppsPage(child)
                P.Web -> WebPage(child)
                P.Place -> PlacePage(f, child)
                P.Code -> CodePage(child)
                else -> DevicePage(child)
            }
        }
    }
}

/** A changed language needs a new activity context. */
fun Context.setLanguage(lang: String) {
    Lang.set(this, lang)
    Alerts.channels(Lang.wrap(applicationContext))
    var c: Context = this
    while (c is android.content.ContextWrapper && c !is Activity) c = c.baseContext
    (c as? Activity)?.recreate()
}
