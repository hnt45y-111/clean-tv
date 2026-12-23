package com.familya.kids

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent
import com.familya.core.Lang

/** Being an administrator of the phone keeps the app from being removed; it uses no other right than locking the screen. */
class Admin : DeviceAdminReceiver() {
    override fun onDisableRequested(c: Context, i: Intent): CharSequence = Lang.wrap(c).getString(R.string.admin_off)
    override fun onEnabled(c: Context, i: Intent) = Keeper.look(c)
    override fun onDisabled(c: Context, i: Intent) = Keeper.look(c)
}
