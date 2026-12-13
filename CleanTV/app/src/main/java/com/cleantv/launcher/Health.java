package com.cleantv.launcher;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Environment;
import android.os.StatFs;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** «صحة الجهاز»: storage, memory, Wi-Fi signal, uptime, the biggest apps, and a speed test. */
public class Health {
    static final String OOKLA = "org.zwanoo.android.speedtest";
    static volatile boolean speedRunning = false;

    /** {stTotal, stFree, ramTotal, ramFree, wifi:{on, rssi, level(0..4), ssid, mbps}, up(ms), ookla} — sizes in bytes */
    static String info(Context c) {
        JSONObject o = new JSONObject();
        try {
            StatFs fs = new StatFs(Environment.getDataDirectory().getPath());
            o.put("stTotal", fs.getTotalBytes()); o.put("stFree", fs.getAvailableBytes());
        } catch (Throwable ignored) { }
        try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo(); am.getMemoryInfo(m);
            o.put("ramTotal", m.totalMem); o.put("ramFree", m.availMem); o.put("ramLow", m.lowMemory);
        } catch (Throwable ignored) { }
        try {
            JSONObject w = new JSONObject();
            WifiManager wm = (WifiManager) c.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            boolean on = wm != null && wm.isWifiEnabled();
            w.put("on", on);
            if (on) {
                WifiInfo wi = wm.getConnectionInfo();
                if (wi != null && wi.getNetworkId() != -1) {
                    int rssi = wi.getRssi();
                    w.put("rssi", rssi); w.put("level", WifiManager.calculateSignalLevel(rssi, 5)); w.put("mbps", wi.getLinkSpeed());
                    String ss = wi.getSSID(); if (ss != null && !ss.contains("unknown")) w.put("ssid", ss.replace("\"", ""));
                }
            }
            android.net.ConnectivityManager cm = (android.net.ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            w.put("eth", nc != null && nc.hasTransport(android.net.NetworkCapabilities.TRANSPORT_ETHERNET));
            w.put("net", nc != null && nc.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET));
            o.put("wifi", w);
        } catch (Throwable ignored) { }
        try { o.put("up", SystemClock.elapsedRealtime()); } catch (Throwable ignored) { }
        try { o.put("ookla", has(c, OOKLA)); } catch (Throwable ignored) { }
        return o.toString();
    }

    static boolean has(Context c, String pkg) {
        try { c.getPackageManager().getApplicationInfo(pkg, 0); return true; } catch (Throwable t) { return false; }
    }

    /** the biggest installed apps: [{pkg, name, size}] — the exact size (app + data + cache) when usage access is granted, else the installed files */
    static String bigApps(Context c, int max) {
        JSONArray a = new JSONArray();
        try {
            PackageManager pm = c.getPackageManager();
            List<Object[]> l = new ArrayList<>();
            Object ssm = null;
            if (android.os.Build.VERSION.SDK_INT >= 26) { try { ssm = c.getSystemService(Context.STORAGE_STATS_SERVICE); } catch (Throwable ignored) { } }
            for (ApplicationInfo ai : pm.getInstalledApplications(0)) {
                if (ai.packageName.equals(c.getPackageName())) continue;
                if ((ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0 && (ai.flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0) continue;
                long sz = -1;
                if (ssm != null && android.os.Build.VERSION.SDK_INT >= 26) {
                    try {
                        android.app.usage.StorageStats st = ((android.app.usage.StorageStatsManager) ssm).queryStatsForPackage(ai.storageUuid, ai.packageName, android.os.Process.myUserHandle());
                        sz = st.getAppBytes() + st.getDataBytes() + st.getCacheBytes();
                    } catch (Throwable ignored) { }
                }
                if (sz < 0) {
                    sz = new File(ai.sourceDir).length();
                    if (ai.splitSourceDirs != null) for (String s : ai.splitSourceDirs) sz += new File(s).length();
                }
                l.add(new Object[]{ sz, ai });
            }
            Collections.sort(l, (x, y) -> Long.compare((Long) y[0], (Long) x[0]));
            for (int i = 0; i < l.size() && i < max; i++) {
                ApplicationInfo ai = (ApplicationInfo) l.get(i)[1];
                JSONObject o = new JSONObject();
                o.put("pkg", ai.packageName); o.put("name", String.valueOf(pm.getApplicationLabel(ai))); o.put("size", l.get(i)[0]);
                a.put(o);
            }
        } catch (Throwable ignored) { }
        return a.toString();
    }

    /** the test source: Fast.com (Netflix servers) first, Cloudflare when Fast.com cannot be reached */
    static String httpText(String u) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(u).openConnection();
        con.setConnectTimeout(8000); con.setReadTimeout(8000);
        con.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) CleanTV");
        java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
        InputStream in = con.getInputStream(); byte[] b = new byte[8192]; int n;
        while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 600000) break; }
        in.close(); con.disconnect();
        return o.toString("UTF-8");
    }

    /** the download targets Fast.com would use: its page names a script, the script holds a token, the API lists the servers */
    static String[] fastTargets() {
        try {
            String html = httpText("https://fast.com/");
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("src=\"(/app-[^\"]+\\.js)\"").matcher(html);
            if (!m.find()) return null;
            String js = httpText("https://fast.com" + m.group(1));
            java.util.regex.Matcher t = java.util.regex.Pattern.compile("token:\"([A-Za-z0-9]+)\"").matcher(js);
            if (!t.find()) return null;
            String api = httpText("https://api.fast.com/netflix/speedtest/v2?https=true&token=" + t.group(1) + "&urlCount=3");
            java.util.regex.Matcher u = java.util.regex.Pattern.compile("\"url\":\"([^\"]+)\"").matcher(api);
            java.util.ArrayList<String> l = new java.util.ArrayList<>();
            while (u.find()) l.add(u.group(1).replace("\\/", "/"));
            return l.isEmpty() ? null : l.toArray(new String[0]);
        } catch (Throwable e) { return null; }
    }

    /** downloads from every target at once for about 8 seconds and reports the running speed through window.onSpeed(mbps, done) */
    static double measure(final String[] urls) {
        final java.util.concurrent.atomic.AtomicLong bytes = new java.util.concurrent.atomic.AtomicLong();
        final long start = System.currentTimeMillis();
        final boolean[] stop = { false };
        java.util.ArrayList<Thread> ts = new java.util.ArrayList<>();
        for (final String u : urls) {
            Thread t = new Thread(() -> {
                try {
                    HttpURLConnection con = (HttpURLConnection) new URL(u).openConnection();
                    con.setConnectTimeout(8000); con.setReadTimeout(8000);
                    con.setRequestProperty("User-Agent", "CleanTV/4.0");
                    InputStream in = con.getInputStream(); byte[] buf = new byte[65536]; int n;
                    while (!stop[0] && (n = in.read(buf)) > 0) bytes.addAndGet(n);
                    try { in.close(); con.disconnect(); } catch (Throwable ignored) { }
                } catch (Throwable ignored) { }
            });
            t.start(); ts.add(t);
        }
        double best = -1; long lastRep = start, mark = 0, markAt = 0;
        while (System.currentTimeMillis() - start < 8000) {
            try { Thread.sleep(250); } catch (Throwable e) { break; }
            long now = System.currentTimeMillis(), got = bytes.get();
            if (markAt == 0 && now - start > 1200) { mark = got; markAt = now; }   /* the first second is connection set-up: leave it out */
            if (markAt > 0 && now > markAt) {
                best = (got - mark) * 8.0 / ((now - markAt) / 1000.0) / 1e6;
                if (now - lastRep > 400) { lastRep = now; MainActivity.js("window.onSpeed && window.onSpeed(" + String.format(java.util.Locale.US, "%.1f", best) + ",0)"); }
            }
            boolean alive = false; for (Thread t : ts) if (t.isAlive()) alive = true;
            if (!alive) break;
        }
        stop[0] = true;
        return best;
    }

    static void speed(final Context c) {
        if (speedRunning) return;
        speedRunning = true;
        new Thread(() -> {
            double best = -1;
            try {
                String[] f = fastTargets();
                if (f != null) { MainActivity.js("window.onSpeedSrc && window.onSpeedSrc('Fast.com')"); best = measure(f); }
                if (best <= 0) {
                    MainActivity.js("window.onSpeedSrc && window.onSpeedSrc('Cloudflare')");
                    best = measure(new String[] { "https://speed.cloudflare.com/__down?bytes=100000000", "https://speed.cloudflare.com/__down?bytes=100000001" });
                }
            } catch (Throwable t) { best = -1; }
            speedRunning = false;
            MainActivity.js("window.onSpeed && window.onSpeed(" + String.format(java.util.Locale.US, "%.1f", best) + ",1)");
        }).start();
    }

    static boolean openOokla(Context c) {
        try {
            PackageManager pm = c.getPackageManager();
            Intent i = pm.getLeanbackLaunchIntentForPackage(OOKLA);
            if (i == null) i = pm.getLaunchIntentForPackage(OOKLA);
            if (i == null) return false;
            c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (Throwable t) { return false; }
    }

    static void openStorageSettings(Context c) {
        String[] acts = { android.provider.Settings.ACTION_INTERNAL_STORAGE_SETTINGS, android.provider.Settings.ACTION_MEMORY_CARD_SETTINGS, android.provider.Settings.ACTION_SETTINGS };
        for (String a : acts) { try { c.startActivity(new Intent(a).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return; } catch (Throwable ignored) { } }
    }

    static void openUsageAccess(Context c) {
        try { c.startActivity(new Intent(android.provider.Settings.ACTION_USAGE_ACCESS_SETTINGS).setData(Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (Throwable t) { try { c.startActivity(new Intent(android.provider.Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Throwable ignored) { } }
    }
}
