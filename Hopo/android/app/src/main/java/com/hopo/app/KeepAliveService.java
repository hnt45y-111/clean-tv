package com.hopo.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/** Keeps the process (and so the page's connection) alive in the background so incoming requests are not missed. */
public class KeepAliveService extends Service {
    static final String CH = "hopo_keep";
    private PowerManager.WakeLock wl;
    private WifiManager.WifiLock wfl;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) nm.createNotificationChannel(new NotificationChannel(CH, "Hopo", NotificationManager.IMPORTANCE_MIN));
        PendingIntent pi = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        Notification n = b.setSmallIcon(R.drawable.ic_app).setContentTitle("Hopo").setContentText("جاهز لاستلام الملفات")
                .setContentIntent(pi).setOngoing(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(77, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            else startForeground(77, n);
        } catch (Throwable t) { stopSelf(); return START_NOT_STICKY; }
        try {
            if (wl == null) { PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE); wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hopo:keep"); wl.acquire(); }
            if (wfl == null) { WifiManager wm = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE); wfl = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "hopo:wifi"); wfl.acquire(); }
        } catch (Throwable ignored) { }
        return START_STICKY;
    }

    @Override public void onDestroy() {
        try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable ignored) { }
        try { if (wfl != null && wfl.isHeld()) wfl.release(); } catch (Throwable ignored) { }
        super.onDestroy();
    }
}
