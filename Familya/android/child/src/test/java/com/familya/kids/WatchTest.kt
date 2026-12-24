package com.familya.kids

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Which pages of the settings open only for the supervisor. The names are the ones of real phones. */
class WatchTest {
    private val phone = "com.android.settings"
    private val installer = "com.google.android.packageinstaller"
    private val rights = "com.google.android.permissioncontroller"
    private val watch = Watch(
        listOf("فاميليا", "Familya", "فاميليا للطفل", "Familya Child"),
        listOf("إمكانية الدخول", "Accessibility", "‏شبكة VPN", "إعادة ضبط الخيارات", "Reset options", "نظام أسماء النطاقات الخاص"), listOf("فرض الإيقاف", "Force stop", "إلغاء التثبيت", "Uninstall", "إيقاف"),
        setOf(phone, installer, rights, "com.android.vpndialogs", "com.samsung.accessibility"), setOf("com.samsung.accessibility"),
    )
    private fun closed(title: String, vararg texts: String, pkg: String = phone, cls: String = "$phone.SubSettings", web: Boolean = true) = watch.forbids(Leaf(pkg, cls, listOf(title), texts.toList()), web)

    @Test fun thePagesThatStopTheProtectionAreClosed() {
        for (t in listOf("إمكانية الدخول", "Accessibility", "شبكة VPN", "VPN", "إعادة ضبط الخيارات", "Reset", "إعادة التعيين", "محو جميع البيانات (إعادة الضبط على الإعدادات الأصلية)", "Erase all data (factory reset)", "خيارات المطورين", "Developer options", "Device admin apps", "تطبيقات مشرف الجهاز", "Private DNS"))
            assertTrue(t, closed(t))
        assertTrue(closed("Settings", cls = "$phone.Settings\$AccessibilitySettingsActivity"))
        assertTrue(closed("", cls = "$phone.applications.specialaccess.deviceadmin.DeviceAdminAdd"))
        assertTrue(closed("", pkg = "com.samsung.accessibility", cls = ""))
    }

    @Test fun theOtherPagesStayOpen() {
        for (t in listOf("الإعدادات", "Settings", "Wi-Fi", "الشاشة", "Display", "الصوت والاهتزاز", "Battery", "Network & internet", "الشبكة والإنترنت", "عن الهاتف", "About phone", "التطبيقات", "Apps"))
            assertFalse(t, closed(t, "Accessibility", "إعادة ضبط الخيارات", "Familya", "VPN"))
        assertFalse(closed("App info", "Clock", "Force stop", "Uninstall"))
        assertFalse(closed("معلومات التطبيق", "لعبة", "فرض الإيقاف", "إلغاء التثبيت"))
    }

    @Test fun thePageOfThisAppIsClosed() {
        assertTrue(closed("App info", "Familya", "Uninstall", "Force stop"))
        assertTrue(closed("معلومات التطبيق", "فاميليا", "إلغاء التثبيت", "فرض الإيقاف"))
        assertTrue(closed("فاميليا"))
        assertFalse("a list of all apps names it too", closed("كل التطبيقات", "فاميليا", "الساعة", "الخرائط"))
    }

    @Test fun thisAppCannotBeRemovedOrLoseARight() {
        assertTrue(closed("", "فاميليا", "هل تريد إلغاء تثبيت هذا التطبيق؟", "حسنًا", pkg = installer, cls = "com.android.packageinstaller.UninstallerActivity"))
        assertFalse("another app may go", closed("", "لعبة", "هل تريد إلغاء تثبيت هذا التطبيق؟", pkg = installer, cls = "com.android.packageinstaller.UninstallerActivity"))
        assertFalse("a new version may come", closed("", "فاميليا", "هل تريد تحديث هذا التطبيق؟", pkg = installer, cls = "com.android.packageinstaller.PackageInstallerActivity"))
        assertTrue(closed("إذن الموقع", "فاميليا", "عدم السماح", pkg = rights, cls = "com.android.permissioncontroller.permission.ui.ManagePermissionsActivity"))
        assertFalse(closed("إذن الموقع", "الخرائط", "عدم السماح", pkg = rights, cls = "com.android.permissioncontroller.permission.ui.ManagePermissionsActivity"))
        assertFalse("the question for a right is allowed", closed("", "هل تسمح لتطبيق فاميليا بالوصول إلى موقع هذا الجهاز؟", pkg = rights, cls = "com.android.permissioncontroller.permission.ui.GrantPermissionsActivity"))
    }

    @Test fun theHomeScreenMayNotRemoveThisAppEither() {
        assertEquals(setOf("فاميليا", "familya"), watch.names.toSet())
        fun asks(vararg lines: Named, beside: Boolean = false) = watch.removes(lines.toList(), beside)
        for (t in listOf("هل تريد إلغاء تثبيت «فاميليا»؟", "إلغاء تثبيت \"\u200fفاميليا\u200f\"؟", "Uninstall “Familya”?", "حذف فاميليا؟", "“Familya” is a device admin app. Deactivate and remove it?"))
            assertTrue(t, asks(Named(t, true)))
        assertTrue("the name and the button stand apart", asks(Named("فاميليا", true), beside = true))
        assertFalse("only the name", asks(Named("فاميليا", true)))
        assertFalse("another icon is being moved to “uninstall”", asks(Named("فاميليا", false), beside = true))
        assertFalse("another app may go", asks(Named("هل تريد إلغاء تثبيت «لعبة»؟", true), beside = true))
        assertFalse(asks())
    }

    @Test fun theConnectionOfTheFilterIsProtectedWhileItIsUsed() {
        assertTrue(closed("", pkg = "com.android.vpndialogs", cls = "com.android.vpndialogs.ManageDialog"))
        assertFalse(closed("", pkg = "com.android.vpndialogs", cls = "com.android.vpndialogs.ManageDialog", web = false))
    }
}
