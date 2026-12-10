package com.dudu.browser

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.mutableStateOf
import kotlin.properties.ReadWriteProperty
import kotlin.reflect.KProperty

/** Every user setting, observable by Compose and saved on each change. */
object S {
    lateinit var sp: SharedPreferences
        private set

    fun init(c: Context) {
        sp = c.getSharedPreferences("dudu", Context.MODE_PRIVATE)
    }

    private class P<T>(
        private val key: String,
        private val def: T,
        private val read: (SharedPreferences, String, T) -> T,
        private val write: (SharedPreferences.Editor, String, T) -> Unit,
    ) : ReadWriteProperty<Any?, T> {
        private val state: MutableState<T> by lazy { mutableStateOf(read(sp, key, def)) }
        override fun getValue(thisRef: Any?, property: KProperty<*>): T = state.value
        override fun setValue(thisRef: Any?, property: KProperty<*>, value: T) {
            state.value = value
            sp.edit().also { write(it, key, value) }.apply()
        }
    }

    private fun int(k: String, d: Int): ReadWriteProperty<Any?, Int> =
        P(k, d, { s, key, def -> s.getInt(key, def) }, { e, key, v -> e.putInt(key, v) })

    private fun long(k: String, d: Long): ReadWriteProperty<Any?, Long> =
        P(k, d, { s, key, def -> s.getLong(key, def) }, { e, key, v -> e.putLong(key, v) })

    private fun bool(k: String, d: Boolean): ReadWriteProperty<Any?, Boolean> =
        P(k, d, { s, key, def -> s.getBoolean(key, def) }, { e, key, v -> e.putBoolean(key, v) })

    private fun str(k: String, d: String): ReadWriteProperty<Any?, String> =
        P(k, d, { s, key, def -> s.getString(key, def) ?: def }, { e, key, v -> e.putString(key, v) })

    private fun list(k: String, d: List<String>): ReadWriteProperty<Any?, List<String>> =
        P(k, d, { s, key, def ->
            val raw = s.getString(key, null)
            if (raw == null) def else raw.split('\n').filter { it.isNotEmpty() }
        }, { e, key, v -> e.putString(key, v.joinToString("\n")) })

    // first run
    var onboarded by bool("onboarded", false)
    var langChosen by bool("langChosen", false)

    // protection: 0 off, 1 weak, 2 medium, 3 strong
    var adLevel by int("adLevel", 2)
    var exceptions by list("exceptions", emptyList())

    // appearance: mode 0 dark, 1 light, 2 amoled, 3 system
    var themeMode by int("themeMode", 0)
    var accent by int("accent", 0)
    // background: 0 solid, 1 gradient, 2 image, 3 blur
    var background by int("background", 1)
    var bgImage by str("bgImage", "")

    // browser
    var engine by int("engine", 0)
    // search bar: 0 top, 1 bottom, 2 hide on scroll, 3 hidden (swipe to show)
    var barMode by int("barMode", 0)
    var tools by list("tools", Tools.DEFAULT)
    var restoreTabs by bool("restoreTabs", true)
    var savedTabs by list("savedTabs", emptyList())

    // player
    var autoOpenPlayer by bool("autoOpenPlayer", true)
    var autoplayNext by bool("autoplayNext", true)
    var playerSpeed by str("playerSpeed", "1.0")

    // downloads
    var connections by int("connections", 16)
    /** Download accelerator: adapts connections to the line, drops slow ones, races the last pieces. */
    var accelerate by bool("accelerate", false)
    /** Sound downloads: "mp3", "m4a" or "" (keep the site's format), and the bitrate for converting. */
    var audioFormat by str("audioFormat", "mp3")
    var audioKbps by int("audioKbps", 192)
    var wifiOnly by bool("wifiOnly", false)
    var parallelDownloads by int("parallelDownloads", 3)

    // statistics
    var statAds by long("statAds", 0L)
    var statPopups by long("statPopups", 0L)
    var statRedirects by long("statRedirects", 0L)

    fun isExempt(url: String?): Boolean {
        val h = Url.host(url) ?: return false
        return exceptions.any { h == it || h.endsWith(".${it}") }
    }

    fun toggleException(host: String) {
        val h = host.removePrefix("www.")
        exceptions = if (exceptions.contains(h)) exceptions - h else exceptions + h
    }

    fun savePosition(url: String, ms: Long) {
        sp.edit().putLong("pos:" + url.hashCode(), ms).apply()
    }

    fun position(url: String): Long = sp.getLong("pos:" + url.hashCode(), 0L)
}

/** Customisable toolbar tools. */
object Tools {
    data class Tool(val id: String, val label: String, val icon: Int)

    val ALL = listOf(
        Tool("back", tr("رجوع"), R.drawable.ic_arrow_right),
        Tool("forward", tr("تقدّم"), R.drawable.ic_arrow_left),
        Tool("reload", tr("تحديث"), R.drawable.ic_rotate_cw),
        Tool("home", tr("الرئيسية"), R.drawable.ic_house),
        Tool("tabs", tr("التبويبات"), R.drawable.ic_layers),
        Tool("downloads", tr("التحميلات"), R.drawable.ic_download),
        Tool("media", tr("الفيديوهات المكتشفة"), R.drawable.ic_list_video),
        Tool("share", tr("مشاركة"), R.drawable.ic_share_2),
        Tool("bookmark", tr("إضافة للمفضلة"), R.drawable.ic_star),
        Tool("bookmarks", tr("المفضلة"), R.drawable.ic_bookmark),
        Tool("history", tr("السجل"), R.drawable.ic_history),
        Tool("find", tr("بحث في الصفحة"), R.drawable.ic_text_search),
        Tool("desktop", tr("وضع سطح المكتب"), R.drawable.ic_monitor),
        Tool("shield", tr("حماية الموقع"), R.drawable.ic_shield_check),
        Tool("newtab", tr("تبويب جديد"), R.drawable.ic_plus),
        Tool("private", tr("تبويب خفي"), R.drawable.ic_eye_off),
        Tool("settings", tr("الإعدادات"), R.drawable.ic_settings),
    )
    val DEFAULT = listOf("back", "forward", "home", "tabs", "downloads")
    const val MAX_IN_BAR = 6

    fun byId(id: String) = ALL.firstOrNull { it.id == id }
}
