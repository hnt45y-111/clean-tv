package com.familya.kids

import android.Manifest
import android.annotation.SuppressLint
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Uri
import android.net.VpnService
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.os.SystemClock
import android.provider.AlarmClock
import android.provider.Settings
import android.telecom.TelecomManager
import android.util.Base64
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.familya.core.Ico
import com.familya.core.Rules
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import java.io.ByteArrayOutputStream

/** What this app needs to be allowed on the phone. [key] is the name the server and the supervisor's app use for it. */
enum class Shield(val key: String, val ico: Ico) {
    Reader("reader", Ico.Apps), Admin("admin", Ico.Shield), Web("web", Ico.Web), Dns("dns", Ico.Globe), Place("place", Ico.Place), Note("note", Ico.Bell), Battery("battery", Ico.Battery)
}

/** The phone the brain lives in: its apps, its rights and its state. */
open class Device(private val c: Context) : Phone {
    lateinit var brain: Brain
    private val pm: PackageManager get() = c.packageManager
    override val model = Build.MODEL.let { m -> Build.MANUFACTURER.replaceFirstChar(Char::uppercase).let { if (m.startsWith(it, true)) m else "$it $m" } }
    override val android: String = Build.VERSION.RELEASE
    override val app = BuildConfig.VERSION_NAME

    // ---- apps -------------------------------------------------------------------------------------------------
    /** Never closed and never counted: calls, emergency, the alarm clock and this app. */
    var lifeline: Set<String> = setOf(c.packageName)
        private set
    var clock: String? = null
        private set

    /** Calls are possible here; most tablets cannot make any. */
    var dials = true
        private set

    /** The launcher. */
    var home: Set<String> = emptySet()
        private set

    private fun who(i: Intent) = runCatching { pm.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName }.getOrNull()?.takeIf { it != "android" }
    private fun system(pkg: String) = runCatching { pm.getApplicationInfo(pkg, 0).flags and ApplicationInfo.FLAG_SYSTEM != 0 }.getOrDefault(false)

    override fun apps(): Map<String, String> {
        val telecom = c.getSystemService(TelecomManager::class.java)
        val dialers = setOfNotNull(runCatching { telecom?.defaultDialerPackage }.getOrNull(), who(Intent(Intent.ACTION_DIAL)), if (Build.VERSION.SDK_INT >= 29) runCatching { telecom?.systemDialerPackage }.getOrNull() else null)
        clock = (listOfNotNull(who(Intent(AlarmClock.ACTION_SHOW_ALARMS))) + CLOCKS).firstOrNull(::system)
        lifeline = CALLS + dialers + setOfNotNull(clock) + c.packageName
        dials = who(Intent(Intent.ACTION_DIAL)) != null
        val launch = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        home = setOfNotNull(who(launch)).ifEmpty { pm.queryIntentActivities(launch, 0).map { it.activityInfo.packageName }.toSet() } - "com.android.settings"
        return pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0).map { it.activityInfo.applicationInfo }.distinctBy { it.packageName }
            .filter { it.packageName !in lifeline && it.packageName !in home }.associate { it.packageName to (it.loadLabel(pm).toString().trim().ifEmpty { it.packageName }) }
    }
    fun label(pkg: String): String = brain.apps[pkg] ?: runCatching { pm.getApplicationInfo(pkg, 0).loadLabel(pm).toString() }.getOrDefault(pkg)

    private fun draw(pkg: String, size: Int): Bitmap? = runCatching {
        val d = pm.getApplicationIcon(pkg)
        Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).also { d.setBounds(0, 0, size, size); d.draw(Canvas(it)) }
    }.getOrNull()

    @Suppress("DEPRECATION")
    override fun icon(pkg: String): String? {
        for ((size, quality) in listOf(96 to 85, 72 to 70, 48 to 60)) {
            val b = draw(pkg, size) ?: return null
            val out = ByteArrayOutputStream()
            b.compress(Bitmap.CompressFormat.WEBP, quality, out)
            Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP).let { if (it.length <= 12_000) return it }
        }
        return null
    }
    private val pictures = HashMap<String, ImageBitmap?>()
    open fun picture(pkg: String): ImageBitmap? = pictures.getOrPut(pkg) { draw(pkg, 144)?.asImageBitmap() }

    // ---- state -------------------------------------------------------------------------------------------------
    val awake: Boolean get() = c.getSystemService(PowerManager::class.java).isInteractive
    val plugged: Boolean get() = battery()?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0).let { it != null && it != 0 }
    private fun battery(): Intent? = c.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    override fun status(): JsonObject = buildJsonObject {
        put("day", brain.day())
        put("used", brain.used())
        battery()?.let { b ->
            val (level, scale) = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) to b.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
            if (level >= 0 && scale > 0) put("battery", level * 100 / scale)
            put("charging", b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0)
        }
        put("screen", awake)
        put("mode", brain.verdict().mode.name.lowercase())
        // before the steps are finished nothing is reported as an event, but the supervisor sees what is still missing
        putJsonArray("off") { for (s in if (brain.keep.ready) brain.keep.off else missing().map { it.key }) add(JsonPrimitive(s)) }
    }

    // ---- rights -------------------------------------------------------------------------------------------------
    val admin = ComponentName(c, Admin::class.java)
    private val policies: DevicePolicyManager get() = c.getSystemService(DevicePolicyManager::class.java)
    private val born = SystemClock.elapsedRealtime()

    /** Switched on in the settings. It may still take a moment until the system starts it. */
    val readerChosen: Boolean get() = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty().split(':').any { ComponentName.unflattenFromString(it)?.let { n -> n.packageName == c.packageName } == true }

    open fun works(s: Shield): Boolean = when (s) {
        Shield.Reader -> Guard.me != null || (readerChosen && SystemClock.elapsedRealtime() - born < 20_000)
        Shield.Admin -> policies.isAdminActive(admin)
        // asking also takes the connection back when another VPN pushed ours away
        Shield.Web -> runCatching { VpnService.prepare(c) == null }.getOrDefault(false) && !Filter.failed
        Shield.Dns -> !strictDns()
        Shield.Place -> granted(Manifest.permission.ACCESS_FINE_LOCATION) && (Build.VERSION.SDK_INT < 29 || granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION)) && locationOn()
        Shield.Note -> NotificationManagerCompat.from(c).areNotificationsEnabled()
        Shield.Battery -> c.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(c.packageName)
    }
    fun granted(p: String) = ContextCompat.checkSelfPermission(c, p) == PackageManager.PERMISSION_GRANTED
    fun locationOn(): Boolean = c.getSystemService(LocationManager::class.java).let { m -> if (Build.VERSION.SDK_INT >= 28) m.isLocationEnabled else m.isProviderEnabled(LocationManager.GPS_PROVIDER) || m.isProviderEnabled(LocationManager.NETWORK_PROVIDER) }

    /** A DNS server chosen by hand in the network settings goes past the website filter. */
    private fun strictDns(): Boolean = Build.VERSION.SDK_INT >= 28 && c.getSystemService(ConnectivityManager::class.java).let { m -> m.activeNetwork?.let(m::getLinkProperties)?.privateDnsServerName != null }

    /** What the rules of this child need. A chosen DNS server is only named when there is one. */
    fun needed(r: Rules): List<Shield> = Shield.entries.filter { when (it) { Shield.Web -> r.web.on; Shield.Dns -> r.web.on && !works(it); Shield.Place -> r.place.on; else -> true } }
    fun missing(): List<Shield> = brain.kid?.let { k -> needed(k.policy).filterNot(::works) }.orEmpty()

    /**
     * Android keeps some rights closed for an app that did not come from a store, until they are allowed once on the app's own page.
     * Null: this phone does not tell; most versions keep it to themselves.
     */
    open fun restricted(): Int? = if (Build.VERSION.SDK_INT < 33) AppOpsManager.MODE_ALLOWED
    else runCatching { c.getSystemService(AppOpsManager::class.java).unsafeCheckOpNoThrow("android:access_restricted_settings", Process.myUid(), c.packageName) }.getOrNull()

    /** A name out of the phone's own settings, in the language of the phone. */
    fun phrase(name: String): String? {
        val pkg = who(Intent(Settings.ACTION_SETTINGS)) ?: return null
        val r = runCatching { pm.getResourcesForApplication(pkg) }.getOrNull() ?: return null
        return r.getIdentifier(name, "string", pkg).takeIf { it != 0 }?.let { runCatching { r.getString(it) }.getOrNull() }?.takeIf { it.isNotBlank() }
    }

    /** Without the reader nothing can cover an app; then the lock of the phone itself closes it. */
    fun lockNow() = runCatching { policies.lockNow() }.isSuccess

    override fun release() {
        Filter.follow(c)
        Keeper.follow(c)
        Guard.me?.let { g -> runCatching { g.disableSelf() } }
        runCatching { policies.removeActiveAdmin(admin) }
        NotificationManagerCompat.from(c).cancelAll()
        if (!MainActivity.open) Faces.follow(c) // an open page would close with its icon; it does this when it is left
    }

    @SuppressLint("BatteryLife") // the whole purpose of this app is to keep running
    fun askBattery(): Intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.fromParts("package", c.packageName, null))

    /** Some makers stop apps in the background unless they are named on a list of their own. */
    open fun autostart(): Intent? = AUTOSTART.firstNotNullOfOrNull { (maker, names) ->
        if (!by(*maker.toTypedArray())) null
        else names.map { Intent().setComponent(ComponentName.unflattenFromString(it)) }.firstOrNull { pm.resolveActivity(it, 0) != null }
    }

    private fun by(vararg makers: String) = makers.any { it.equals(Build.MANUFACTURER, true) || it.equals(Build.BRAND, true) }

    /** Its maker may keep an app from opening pages from the background. */
    val shy: Boolean get() = if (by("xiaomi", "redmi", "poco")) popupsAllowed() != true else by("vivo", "iqoo", "oppo", "realme", "oneplus", "huawei", "honor", "meizu")

    /** Xiaomi lets an app open nothing from the background, not even by a button of its own cover, until that is allowed on this page. */
    open fun popups(): Intent? = if (!by("xiaomi", "redmi", "poco")) null
    else Intent("miui.intent.action.APP_PERM_EDITOR").setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity").putExtra("extra_pkgname", c.packageName).takeIf { pm.resolveActivity(it, 0) != null }

    /** Null: the phone does not tell. */
    @SuppressLint("DiscouragedPrivateApi") // there is no public name for a right that only one maker has
    fun popupsAllowed(): Boolean? = runCatching {
        val int = Int::class.javaPrimitiveType
        AppOpsManager::class.java.getMethod("checkOpNoThrow", int, int, String::class.java).invoke(c.getSystemService(AppOpsManager::class.java), 10021, Process.myUid(), c.packageName) == AppOpsManager.MODE_ALLOWED
    }.getOrNull()

    private companion object {
        val CALLS = setOf(
            "com.android.incallui", "com.samsung.android.incallui", "com.android.server.telecom", "com.android.phone", "com.android.emergency", "com.samsung.android.emergency", "com.sec.android.app.safetyassurance",
            "com.google.android.apps.safetyhub", "com.android.cellbroadcastreceiver", "com.google.android.cellbroadcastreceiver", "com.android.cellbroadcastreceiver.module",
        )
        val CLOCKS = listOf("com.google.android.deskclock", "com.android.deskclock", "com.sec.android.app.clockpackage", "com.huawei.deskclock", "com.hihonor.deskclock", "com.coloros.alarmclock", "com.oneplus.deskclock", "com.transsion.deskclock", "com.android.BBKClock")
        val AUTOSTART = listOf(
            listOf("xiaomi", "redmi", "poco") to listOf("com.miui.securitycenter/com.miui.permcenter.autostart.AutoStartManagementActivity"),
            listOf("huawei") to listOf("com.huawei.systemmanager/.startupmgr.ui.StartupNormalAppListActivity", "com.huawei.systemmanager/.optimize.process.ProtectActivity"),
            listOf("honor") to listOf("com.hihonor.systemmanager/.startupmgr.ui.StartupNormalAppListActivity", "com.huawei.systemmanager/.startupmgr.ui.StartupNormalAppListActivity"),
            listOf("oppo", "realme", "oneplus") to listOf("com.coloros.safecenter/.startupapp.StartupAppListActivity", "com.coloros.safecenter/.permission.startup.StartupAppListActivity", "com.oplus.safecenter/.startupapp.view.StartupAppListActivity"),
            listOf("vivo") to listOf("com.vivo.permissionmanager/.activity.BgStartUpManagerActivity"),
            listOf("infinix", "tecno", "itel", "transsion") to listOf("com.transsion.phonemaster/com.cyin.himgr.autostart.AutoStartActivity"),
        )
    }
}

/** The icon of the app: orange until a child is connected, then blue or pink. */
object Faces {
    private fun wanted(c: Context) = when (c.kids.brain.kid?.gender) { null -> New::class.java; "girl" -> Girl::class.java; else -> Boy::class.java }

    /** The page that carries the right colour already while it opens. */
    fun now(c: Context): Class<out MainActivity> = listOf(New::class.java, Boy::class.java, Girl::class.java).firstOrNull { c.packageManager.getComponentEnabledSetting(ComponentName(c, it)).let { s -> s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED || (s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && it == New::class.java) } } ?: New::class.java

    /** The new icon comes before the old one goes, so the phone never shows none. */
    fun follow(c: Context) {
        val want = wanted(c)
        if (now(c) == want) return
        for (f in listOf(want) + listOf(New::class.java, Boy::class.java, Girl::class.java).filter { it != want })
            c.packageManager.setComponentEnabledSetting(ComponentName(c, f), if (f == want) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
    }
}
