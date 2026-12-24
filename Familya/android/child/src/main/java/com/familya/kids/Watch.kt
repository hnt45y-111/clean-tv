package com.familya.kids

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import java.util.Locale

/** A page of the phone's settings as it stands on the screen. [whole]: all of it was read; a page that answers slowly is read only in part. */
class Leaf(val pkg: String, val cls: String = "", titles: Collection<String> = emptyList(), texts: Collection<String> = emptyList(), val whole: Boolean = true) {
    val titles = titles.map(::plain).filter { it.isNotEmpty() }.toSet()
    val texts = texts.map(::plain).filter { it.isNotEmpty() }
}

/** A line on the home screen with this app's name in it. [loose]: it stands by itself, not under an icon. */
class Named(text: String, val loose: Boolean) {
    val text = plain(text)
}

private val marks = Regex("[\u200b-\u200f\u202a-\u202e\u2066-\u2069]")
internal fun plain(s: String) = s.replace(marks, "").trim().lowercase(Locale.ROOT)

/**
 * Knows the pages that can switch the protection off or erase the phone: accessibility, reset, developer options, VPN, private DNS, other users,
 * and this app's own page with "uninstall" on it, also where the home screen itself asks that question. [titles] and [acts] come from the phone
 * itself, in its own language; the words below catch phones whose maker gave these pages another name.
 */
class Watch(own: Collection<String>, titles: Collection<String>, acts: Collection<String>, val pages: Set<String>, private val closed: Set<String> = emptySet()) {
    private val own = own.map(::plain).toSet()

    /** What the home screen is asked for. The longer names of this app contain these. */
    val names = this.own.filter { a -> this.own.none { it != a && it in a } }
    private val titles = titles.map(::plain).filter { it.length > 2 }.toSet()
    private val acts = acts.map(::plain).filter { it.length > 2 }.toSet()

    /** [web]: the website filter is on, so its connection is protected too. */
    fun forbids(p: Leaf, web: Boolean = true): Boolean {
        if (p.pkg in closed) return true
        if (p.pkg == VPN) return web
        if (CLASSES.containsMatchIn(p.cls)) return true
        val ours = p.titles.any { it in own } || p.texts.any { t -> own.any { t == it || (t.length < 90 && it in t) } }
        if ("permissioncontroller" in p.pkg) return ours && "Grant" !in p.cls
        if ("packageinstaller" in p.pkg) return ours && ("ninstall" in p.cls || p.texts.any { t -> t in acts || UNINSTALL.any { it in t } })
        if (p.titles.any { it in own }) return true
        if (p.titles.any { t -> t in titles || (t.length < 60 && WORDS.any { it in t }) }) return true
        return ours && p.texts.any { t -> t in acts || (t.length < 40 && ACTS.any { it in t }) }
    }

    /** The home screen asks whether this app shall go. [lines]: what it says with the app's name in it. [beside]: "uninstall" stands somewhere there too. */
    fun removes(lines: List<Named>, beside: Boolean): Boolean = lines.any { n -> n.text.length < 240 && own.any { it in n.text } && (GO.any { it in n.text } || (n.loose && beside)) }

    companion object {
        private const val VPN = "com.android.vpndialogs"
        private val CLASSES = Regex("Accessib|DeviceAdmin|FactoryReset|MainClear|MasterClear|ResetDashboard|DevelopmentSettings|PrivateDns|VpnSettings|UserSettings|SecondSpace")
        private val WORDS = listOf(
            "accessibility", "إمكانية الدخول", "إمكانية الوصول", "تسهيل الاستخدام", "تسهيلات الاستخدام", "سهولة الاستخدام", "سهولة الوصول",
            "factory", "erase all", "reset", "إعادة التعيين", "إعادة تعيين", "إعادة الضبط", "إعادة ضبط", "المصنع", "محو جميع البيانات", "محو كل البيانات", "مسح جميع البيانات", "مسح كافة البيانات",
            "developer", "خيارات المطور", "خيارات مطور", "المطورين", "vpn", "private dns", "dns الخاص", "أسماء النطاقات",
            "device admin", "مشرف الجهاز", "مسؤول الجهاز", "مشرفو الجهاز", "مسؤولو الجهاز", "multiple users", "مستخدمون متعد", "second space", "المساحة الثانية",
        )
        val UNINSTALL = listOf("uninstall", "إلغاء التثبيت", "إلغاء تثبيت", "إزالة التثبيت", "إزالة هذا التطبيق", "حذف هذا التطبيق")

        /** In one line with the name of this app these mean the same. */
        private val GO = UNINSTALL + listOf("delete", "remove", "deactivate", "حذف", "إزالة", "إلغاء التنشيط")
        private val ACTS = UNINSTALL + listOf(
            "force stop", "force close", "deactivate", "clear data", "clear storage", "فرض الإيقاف", "إيقاف إجباري", "الإيقاف الإجباري", "إيقاف قسري", "إجبار", "إلغاء التنشيط",
            "مسح البيانات", "محو البيانات", "مسح سعة", "محو مساحة", "مسح مساحة",
        )
        private val TITLES = listOf(
            "accessibility_settings", "accessibility_settings_title", "main_clear_title", "main_clear_short_title", "main_clear_confirm_title", "master_clear_title", "master_clear_short_title",
            "master_clear_confirm_title", "reset_dashboard_title", "development_settings_title", "vpn_settings_title", "vpn_title", "select_private_dns_configuration_title",
            "select_private_dns_configuration_dialog_title", "user_settings_title", "device_admin_settings_title", "manage_device_admin", "device_admin_add_title", "add_device_admin_msg", "active_device_admin_msg",
        )
        private val WORDS_OF_ACTS = listOf(
            "force_stop", "uninstall_text", "disable_text", "clear_user_data_text", "remove_device_admin", "remove_and_uninstall_device_admin", "uninstall_device_admin", "uninstall_application_title", "uninstall_application_text",
        )
        private val PAGES = setOf(
            "com.android.settings", "com.samsung.accessibility", "com.samsung.android.lool", "com.miui.securitycenter", "com.miui.securitycore", "com.miui.packageinstaller", "com.huawei.systemmanager",
            "com.hihonor.systemmanager", "com.coloros.safecenter", "com.oplus.safecenter", "com.transsion.phonemaster", "com.android.packageinstaller", "com.google.android.packageinstaller",
            "com.samsung.android.packageinstaller", "com.android.permissioncontroller", "com.google.android.permissioncontroller", VPN,
        )

        /** Reads the names from the settings app of this phone. */
        fun of(c: Context): Watch {
            val pm = c.packageManager
            fun who(i: Intent) = runCatching { pm.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName }.getOrNull()?.takeIf { it != "android" }
            val main = who(Intent(Settings.ACTION_SETTINGS)) ?: "com.android.settings"
            val access = who(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            val remove = who(Intent(Intent.ACTION_DELETE, Uri.fromParts("package", c.packageName, null)))
            fun words(pkg: String, names: List<String>): List<String> {
                val r = runCatching { pm.getResourcesForApplication(pkg) }.getOrNull() ?: return emptyList()
                return names.mapNotNull { n -> r.getIdentifier(n, "string", pkg).takeIf { it != 0 }?.let { id -> runCatching { r.getString(id) }.getOrNull() } }
            }
            val own = listOf(R.string.app_name, R.string.app_new).flatMap { id ->
                listOf("ar", "en").map { l -> c.createConfigurationContext(android.content.res.Configuration(c.resources.configuration).apply { setLocale(Locale.forLanguageTag(l)) }).getString(id) }
            }
            return Watch(
                own, words(main, TITLES), words(main, WORDS_OF_ACTS) + remove?.let { words(it, WORDS_OF_ACTS) }.orEmpty(),
                PAGES + setOfNotNull(main, access, remove), // some makers keep accessibility in an app of its own; then all of it is closed
                setOfNotNull(access?.takeIf { it != main }, "com.samsung.accessibility"),
            )
        }
    }
}
