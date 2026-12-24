package com.familya.kids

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
import com.familya.core.ApiError
import com.familya.core.Caller
import com.familya.core.Lang
import com.familya.core.LocalStage
import com.familya.core.Look
import com.familya.core.Orange
import com.familya.core.Push
import com.familya.core.Renewal
import com.familya.core.Sign
import com.familya.core.Stage
import com.familya.core.StageLayer
import com.familya.core.Words
import com.familya.core.hueOf
import com.familya.core.json
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.jsonObject

open class Kids : Application() {
    lateinit var device: Device
        private set
    lateinit var brain: Brain
        private set
    lateinit var fresh: Fresh
        private set

    /** Tests put their own server and their own phone here. */
    protected open val caller: Caller? = null
    protected open fun phone(): Device = Device(this)
    override fun onCreate() {
        super.onCreate()
        device = phone()
        brain = Brain(this, device, caller)
        device.brain = brain
        fresh = Fresh(this)
        device.news = { fresh.word }
        fresh.renewal.onAsk = { i -> if (MainActivity.open) runCatching { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } else Notes.renew(this, i) }
        fresh.renewal.onStep = {
            if (fresh.renewal.step != Renewal.Step.Ask) Notes.drop(this, Notes.RENEW)
            brain.hurry(true)
        }
        Push.onName = brain::named
        Push.onWord = ::woken
        brain.tell = { a ->
            val (yes, text) = Notes.answer(Lang.wrap(this), a)
            if (Guard.me?.say(null, if (yes) Sign.Ok else Sign.Stop, text) != true) Notes.word(this, text)
        }
        Notes.channels(Lang.wrap(this))
        brain.scope.launch { brain.renewApps() }
        brain.watchers += ::follow
        follow()
        Keeper.follow(this)
    }

    /** What the server's last word asks of the app itself. */
    private fun follow() {
        Push.start(this, brain.kid?.push)
        fresh.follow()
    }

    /** A message has come in, mostly while the phone slept. It may sleep again when this is done. */
    private suspend fun woken(data: Map<String, String>) = withContext(Dispatchers.Main) {
        if (!brain.paired) return@withContext
        Keeper.follow(this@Kids)
        data["order"]?.let { brain.word("lock", json.parseToJsonElement(it).jsonObject) }
        brain.sync(true)
        Keeper.look(this@Kids)
    }
}
val Context.kids: Kids get() = applicationContext as Kids

/** The three classes below are the same page with another icon; only one of them is switched on. */
open class MainActivity : ComponentActivity() {
    private val page = mutableStateOf<String?>(null)
    override fun attachBaseContext(base: Context) = super.attachBaseContext(Lang.wrap(base))
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(SystemBarStyle.light(0, 0), SystemBarStyle.light(0, 0))
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) page.value = intent.getStringExtra("page")
        setContent { ChildApp(kids, page.value) { page.value = null } }
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        page.value = intent.getStringExtra("page")
    }
    override fun onStart() {
        super.onStart()
        open = true
        kids.brain.hurry()
        Keeper.look(this)
    }
    override fun onStop() {
        open = false
        // a changed icon ends the page that carries the old one, so it waits until the page is left and the steps are done
        if (!isChangingConfigurations && kids.brain.let { !it.paired || it.keep.ready }) {
            Faces.follow(this)
            Keeper.look(this)
        }
        super.onStop()
    }

    companion object {
        /** The app is in front of the child now. */
        var open = false
            private set
    }
}
class New : MainActivity()
class Boy : MainActivity()
class Girl : MainActivity()

enum class P { Home, Steps, Day, Seen, Code }

@Stable
class Nav(start: List<P> = listOf(P.Home)) {
    val stack = mutableStateListOf<P>().apply { addAll(start) }
    val top get() = stack.last()
    fun go(page: P) {
        if (top != page) stack.add(page)
    }
    fun back() {
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
    }
    fun home() {
        while (stack.size > 1) stack.removeAt(stack.lastIndex)
    }

    companion object {
        val saver = listSaver<Nav, String>({ n -> n.stack.map { it.name } }, { l -> Nav(l.map(P::valueOf)) })
    }
}

val LocalKids = staticCompositionLocalOf<Kids> { error("no app") }
val LocalNav = staticCompositionLocalOf<Nav> { error("no nav") }
val LocalWords = staticCompositionLocalOf<Words> { error("no words") }

@Composable
fun s(@StringRes id: Int, vararg a: Any): String = stringResource(id, *a)

/** One running action: its button waits, trouble is told in words, and it goes on when the page is left. */
@Stable
class Work(private val brain: Brain, private val stage: Stage, private val words: Words) {
    var busy by mutableStateOf(false)
        private set

    fun run(done: String? = null, job: suspend () -> Unit) {
        if (busy) return
        busy = true
        brain.scope.launch {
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
                busy = false
            }
        }
    }
}

@Composable
fun rememberWork(): Work {
    val brain = LocalKids.current.brain
    val stage = LocalStage.current
    val words = LocalWords.current
    return remember(brain, stage, words) { Work(brain, stage, words) }
}

/** The server's time, renewed while the screen is open; whatever depends on the time is asked again with it. */
@Composable
fun rememberNow(every: Long = 2_000): State<Long> {
    val brain = LocalKids.current.brain
    return produceState(brain.now(), brain, every) {
        while (true) {
            value = brain.now()
            delay(every)
        }
    }
}

@Composable
fun ChildApp(kids: Kids, page: String? = null, nav: Nav = rememberSaveable(saver = Nav.saver) { Nav() }, onPage: () -> Unit = {}) {
    val c = LocalContext.current
    val brain = kids.brain
    val stage = remember { Stage() }
    val words = remember(c) { Words(c) }
    val kid = brain.kid
    LaunchedEffect(page) {
        if (page == null) return@LaunchedEffect
        stage.hide()
        nav.home()
        when (page) {
            "ask" -> if (brain.keep.ready) stage.show { AskSheet() }
            "code" -> nav.go(P.Code)
            "steps" -> if (brain.keep.ready) nav.go(P.Steps) // before that they are open anyway
        }
        onPage()
    }
    LaunchedEffect(kid?.id) { if (kid == null) nav.home() }
    CompositionLocalProvider(LocalKids provides kids, LocalNav provides nav, LocalStage provides stage, LocalWords provides words) {
        Look(if (kid == null) Orange else hueOf(kid.gender)) {
            Box(Modifier.fillMaxSize().background(com.familya.core.LocalHue.current.tint)) {
                when {
                    kid == null || !brain.paired -> PairPage()
                    !brain.keep.ready -> StepsPage(kid, null)
                    else -> {
                        BackHandler(nav.stack.size > 1) { nav.back() }
                        val keep = rememberSaveableStateHolder()
                        AnimatedContent(nav.top, transitionSpec = { fadeIn(tween(140)) togetherWith fadeOut(tween(90)) }, label = "page") { p ->
                            keep.SaveableStateProvider(p.name) {
                                when (p) {
                                    P.Home -> HomePage(kid)
                                    P.Steps -> StepsPage(kid, nav::back)
                                    P.Day -> DayPage(kid)
                                    P.Seen -> SeenPage(kid)
                                    P.Code -> CodePage(kid)
                                }
                            }
                        }
                    }
                }
                StageLayer(stage)
            }
        }
    }
}

/** The activity behind a composable's context. */
tailrec fun Context.page(): Activity? = this as? Activity ?: (this as? android.content.ContextWrapper)?.baseContext?.page()

/** A changed language needs a new activity context. */
fun Context.setLanguage(lang: String) {
    Lang.set(this, lang)
    Notes.channels(Lang.wrap(applicationContext))
    Keeper.look(this)
    page()?.recreate()
}
