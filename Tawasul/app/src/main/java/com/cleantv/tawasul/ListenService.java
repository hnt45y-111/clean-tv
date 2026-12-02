package com.cleantv.tawasul;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/** Keeps a connection to the relay open (a long poll, 25 seconds at a time) so a new message becomes a notification the moment it is sent,
 *  with the app closed. It does not depend on Firebase: the 15 minute job and the push stay as extra ways. */
public class ListenService extends Service {
    private static volatile boolean running = false;

    static void start(Context c) {
        try {
            if (MainActivity.prefs(c).getString("code", "").length() != 10) return;
            Intent i = new Intent(c, ListenService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Throwable ignored) { }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26 && nm != null) {
                NotificationChannel ch = new NotificationChannel("listen", "استقبال الرسائل", NotificationManager.IMPORTANCE_MIN);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "listen") : new Notification.Builder(this);
            b.setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle("تواصل").setContentText("يستقبل الرسائل").setOngoing(true);
            if (Build.VERSION.SDK_INT >= 29) startForeground(8, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); else startForeground(8, b.build());
        } catch (Throwable t) { stopSelf(); return START_NOT_STICKY; }
        if (!running) {
            running = true;
            final Context c = getApplicationContext();
            new Thread(() -> {
                int fails = 0;
                while (running) {
                    try {
                        if (MainActivity.prefs(c).getString("code", "").length() != 10) { Thread.sleep(15000); continue; }
                        PollJob.check(c, 25);
                        fails = 0;
                    } catch (InterruptedException e) { break; }
                    catch (Throwable t) { fails++; try { Thread.sleep(Math.min(60000, 3000L * fails)); } catch (InterruptedException e) { break; } }
                }
                running = false;
            }, "tawasul-listen").start();
        }
        return START_STICKY;
    }

    @Override public void onDestroy() { running = false; super.onDestroy(); }
}
