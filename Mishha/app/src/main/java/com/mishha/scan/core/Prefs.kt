package com.mishha.scan.core

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

enum class ThemeMode { SYSTEM, LIGHT, DARK }
enum class LangMode { AR, EN, SYSTEM }

/** App settings, observable from Compose. */
object Prefs {
    private lateinit var sp: SharedPreferences

    @set:JvmName("_theme") var theme by mutableStateOf(ThemeMode.SYSTEM); private set
    @set:JvmName("_lang") var lang by mutableStateOf(LangMode.AR); private set
    @set:JvmName("_appLock") var appLock by mutableStateOf(false); private set
    @set:JvmName("_autoCapture") var autoCapture by mutableStateOf(true); private set
    @set:JvmName("_defaultFilter") var defaultFilter by mutableStateOf("enhanced"); private set
    @set:JvmName("_smartNaming") var smartNaming by mutableStateOf(true); private set
    @set:JvmName("_ocrAccurate") var ocrAccurate by mutableStateOf(true); private set
    @set:JvmName("_ocrAuto") var ocrAuto by mutableStateOf(true); private set
    @set:JvmName("_flash") var flash by mutableStateOf(false); private set
    @set:JvmName("_gridView") var gridView by mutableStateOf(false); private set

    fun init(context: Context) {
        sp = context.getSharedPreferences("mishha", Context.MODE_PRIVATE)
        theme = runCatching { ThemeMode.valueOf(sp.getString("theme", "SYSTEM")!!) }.getOrDefault(ThemeMode.SYSTEM)
        lang = runCatching { LangMode.valueOf(sp.getString("lang", "AR")!!) }.getOrDefault(LangMode.AR)
        appLock = sp.getBoolean("lock", false)
        autoCapture = sp.getBoolean("auto", true)
        defaultFilter = sp.getString("filter", "enhanced")!!
        smartNaming = sp.getBoolean("naming", true)
        ocrAccurate = sp.getBoolean("ocrAcc", true)
        ocrAuto = sp.getBoolean("ocrAuto", true)
        flash = sp.getBoolean("flash", false)
        gridView = sp.getBoolean("grid", false)
        applyLang()
    }

    private fun applyLang() {
        Lang.arabic = when (lang) {
            LangMode.AR -> true
            LangMode.EN -> false
            LangMode.SYSTEM -> java.util.Locale.getDefault().language in setOf("ar", "fa", "ur", "ckb", "ku")
        }
    }

    fun setTheme(v: ThemeMode) { theme = v; sp.edit().putString("theme", v.name).apply() }
    fun setLang(v: LangMode) { lang = v; sp.edit().putString("lang", v.name).apply(); applyLang() }
    fun setAppLock(v: Boolean) { appLock = v; sp.edit().putBoolean("lock", v).apply() }
    fun setAutoCapture(v: Boolean) { autoCapture = v; sp.edit().putBoolean("auto", v).apply() }
    fun setDefaultFilter(v: String) { defaultFilter = v; sp.edit().putString("filter", v).apply() }
    fun setSmartNaming(v: Boolean) { smartNaming = v; sp.edit().putBoolean("naming", v).apply() }
    fun setOcrAccurate(v: Boolean) { ocrAccurate = v; sp.edit().putBoolean("ocrAcc", v).apply() }
    fun setOcrAuto(v: Boolean) { ocrAuto = v; sp.edit().putBoolean("ocrAuto", v).apply() }
    fun setFlash(v: Boolean) { flash = v; sp.edit().putBoolean("flash", v).apply() }
    fun setGridView(v: Boolean) { gridView = v; sp.edit().putBoolean("grid", v).apply() }

    // raw access for License / Quota
    internal fun raw(): SharedPreferences = sp
}
