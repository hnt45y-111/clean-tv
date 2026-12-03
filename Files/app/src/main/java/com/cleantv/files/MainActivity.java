package com.cleantv.files;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import com.cleantv.fs.FsBridge;
import com.cleantv.fs.FsCore;
import com.cleantv.fs.FsProvider;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;

/** «مدير الملفات» على الموبايل: the same page as the screen (files.js, touch layout) over the shared Java core. */
public class MainActivity extends Activity {
    private WebView web;
    private boolean ready = false;
    private String pendingShare = null;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.parseColor("#151B27"));
        getWindow().setNavigationBarColor(Color.parseColor("#1B2231"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#151B27"));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        web.addJavascriptInterface(new FsBridge(new FsBridge.Host() {
            @Override public Activity act() { return MainActivity.this; }
            @Override public void js(String code) { MainActivity.this.js(code); }
            @Override public boolean play(String json, int idx) { return MainActivity.this.play(json, idx); }
        }), "FS");
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String u) { ready = true; flushShare(); }
        });
        handle(getIntent());
        web.loadUrl("file:///android_asset/index.html");
    }

    private void js(final String code) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); }); }

    /** a video or a song: the phone's own player (a file here → content uri, a file on the screen → its http link) */
    private boolean play(String json, int idx) {
        try {
            JSONObject o = new JSONObject(json);
            JSONObject it = o.getJSONArray("list").getJSONObject(idx);
            String u = it.getString("u"), n = it.optString("n", u);
            String mime = FsCore.mime(n);
            if (mime == null || mime.length() == 0) mime = "video/*";
            Uri uri = u.startsWith("http") ? Uri.parse(u) : FsProvider.uri(this, new File(u));
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, n).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            return true;
        } catch (Throwable t) { return false; }
    }

    /** «مشاركة» from another app: the files are copied here, then the page asks which device gets them */
    private void handle(Intent i) {
        if (i == null) return;
        String a = i.getAction();
        if (!Intent.ACTION_SEND.equals(a) && !Intent.ACTION_SEND_MULTIPLE.equals(a)) return;
        final ArrayList<Uri> us = new ArrayList<>();
        try {
            if (Intent.ACTION_SEND.equals(a)) { Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) us.add(u); }
            else { ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (l != null) us.addAll(l); }
        } catch (Throwable ignored) { }
        if (us.isEmpty()) return;
        new Thread(() -> {
            JSONArray out = new JSONArray();
            File dir = new File(getCacheDir(), "shared"); dir.mkdirs();
            for (Uri u : us) {
                try {
                    String name = "file";
                    Cursor c = getContentResolver().query(u, null, null, null, null);
                    if (c != null) { try { if (c.moveToFirst()) { int k = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (k >= 0 && c.getString(k) != null) name = c.getString(k); } } finally { c.close(); } }
                    File f = new File(dir, name.replace('/', '_'));
                    try (InputStream in = getContentResolver().openInputStream(u); OutputStream o = new FileOutputStream(f)) {
                        byte[] buf = new byte[131072]; int n; while (in != null && (n = in.read(buf)) > 0) o.write(buf, 0, n);
                    }
                    out.put(new JSONObject().put("p", f.getAbsolutePath()).put("n", f.getName()).put("s", f.length()));
                } catch (Throwable ignored) { }
            }
            pendingShare = out.toString();
            runOnUiThread(this::flushShare);
        }).start();
    }
    private void flushShare() { if (!ready || pendingShare == null) return; String s = pendingShare; pendingShare = null; js("window.__fsShareIn&&window.__fsShareIn(" + s + ")"); }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); handle(i); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.evaluateJavascript("window.Files&&window.Files.resume()", null); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){return window.Files&&window.Files.back()?1:0})()", v -> { if (!"1".equals(v)) super.onBackPressed(); });
    }

    final class Bridge {
        @JavascriptInterface public void toast(String t) { runOnUiThread(() -> Toast.makeText(MainActivity.this, t, Toast.LENGTH_SHORT).show()); }
        /** the screen's QR code (cleanfiles://ip:port/code) → window.__fsQr(text) */
        @JavascriptInterface public void scanQr() {
            runOnUiThread(() -> {
                try {
                    GmsBarcodeScannerOptions o = new GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build();
                    GmsBarcodeScanning.getClient(MainActivity.this, o).startScan()
                            .addOnSuccessListener(bc -> js("window.__fsQr&&window.__fsQr(" + JSONObject.quote(bc.getRawValue() == null ? "" : bc.getRawValue()) + ")"));
                } catch (Throwable t) { Toast.makeText(MainActivity.this, "ماسح QR غير متوفر", Toast.LENGTH_SHORT).show(); }
            });
        }
    }
}
