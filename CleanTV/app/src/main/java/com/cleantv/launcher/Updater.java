package com.cleantv.launcher;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Downloads a new version of the launcher with a progress bar (on top of other apps too), resumes a broken download,
 *  checks the size, and keeps the file ready until the owner presses «تثبيت». */
public class Updater {
    static volatile boolean running = false;
    static volatile int pct = -1;
    /** the night update: downloads without any progress on the screen */
    static volatile boolean quiet = false;
    private static volatile long readySize = -1;
    private static long lastShow = 0;

    static File file(Context c) { return new File(c.getCacheDir(), "update.apk"); }
    static boolean ready(Context c) { File f = file(c); return !running && readySize > 0 && f.exists() && f.length() == readySize; }

    static void start(final Context ctx, final String url) { start(ctx, url, false); }
    static void start(final Context ctx, final String url, boolean q) {
        if (running) return;
        quiet = q;
        running = true; pct = 0; readySize = -1;
        final Context c = ctx.getApplicationContext();
        new Thread(new Runnable() {
            @Override public void run() {
                File out = file(c); out.delete();
                long total = -1; String err = "";
                for (int attempt = 0; attempt < 4; attempt++) {
                    try {
                        long have = out.exists() ? out.length() : 0;
                        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
                        con.setInstanceFollowRedirects(true);
                        con.setConnectTimeout(15000);
                        con.setReadTimeout(45000);
                        con.setRequestProperty("User-Agent", "CleanTV/4.0");
                        if (have > 0) con.setRequestProperty("Range", "bytes=" + have + "-");
                        int code = con.getResponseCode();
                        boolean append = have > 0 && code == 206;
                        if (!append) have = 0;
                        if (code != 200 && code != 206) throw new Exception("HTTP " + code);
                        long len = con.getContentLengthLong();
                        if (len > 0) total = have + len;
                        InputStream in = con.getInputStream();
                        OutputStream os = new FileOutputStream(out, append);
                        byte[] buf = new byte[65536]; int n; long got = have;
                        while ((n = in.read(buf)) > 0) {
                            os.write(buf, 0, n); got += n;
                            if (total > 0) { int p = (int) (got * 100 / total); if (p != pct) { pct = p; long now = System.currentTimeMillis(); if (now - lastShow > 1000 || p >= 99) { lastShow = now; show(c, p); } } }
                        }
                        os.close(); in.close(); con.disconnect();
                        if (total > 0 && out.length() != total) throw new Exception("لم يكتمل التنزيل");
                        readySize = out.length(); running = false; pct = 100;
                        Overlay.hideProgress(c);
                        MainActivity.js("window.onUpdateStatus && window.onUpdateStatus('ready')");
                        if (!MainActivity.foreground && !quiet) Overlay.showProgress(c, 100, "التحديث جاهز ✓  عُد إلى الواجهة (زر الهوم) واضغط «تثبيت»");
                        return;
                    } catch (Throwable t) {
                        err = t.getMessage() == null ? "" : t.getMessage();
                        try { Thread.sleep(3000L * (attempt + 1)); } catch (InterruptedException ignored) { }
                    }
                }
                running = false; pct = -1;
                Overlay.hideProgress(c);
                MainActivity.js("window.onUpdateStatus && window.onUpdateStatus('fail'," + org.json.JSONObject.quote("لم يكتمل التنزيل، تحقّق من الإنترنت " + err) + ")");
            }
        }).start();
    }

    private static void show(Context c, int p) {
        MainActivity.js("window.onUpdateProgress && window.onUpdateProgress(" + p + ")");
        if (MainActivity.foreground || quiet) Overlay.hideProgress(c);
        else Overlay.showProgress(c, p, "تحديث واجهة مدير الشاشات · " + p + "%");
    }

    /** the system's own installer: used when the quiet install did not go through */
    static boolean openSystem(Context c) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(Uri.parse("content://com.cleantv.launcher.update/update.apk"), "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            c.startActivity(i);
            return true;
        } catch (Throwable t) { return false; }
    }
}
