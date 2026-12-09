package com.hopo.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.UiModeManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.documentfile.provider.DocumentFile;
import androidx.webkit.WebViewAssetLoader;

import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/** Hopo: the page (assets/index.html) is the whole UI; this host gives it files, saving, scanning, notifications and sharing. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/assets/index.html";
    private static final int REQ_PICK = 21, REQ_TREE = 22, REQ_NOTIF = 23;
    private WebView web;
    private WebViewAssetLoader loader;
    private boolean tv;
    private boolean pageReady = false;
    private String pendingShare = null;
    private boolean visible = false;
    private final AtomicInteger ids = new AtomicInteger(1);
    private final Map<Integer, Src> srcs = new HashMap<>();
    private final Map<Integer, Sink> sinks = new HashMap<>();
    private final Map<String, Uri> views = new HashMap<>();

    /* the built-in server: one per app process, alive as long as the app (the keep-alive service keeps it running) */
    static LocalHub hub; static Discovery disc; static int hubPort = 0;
    private static android.net.wifi.WifiManager.MulticastLock mlock;
    void startHub() {
        if (hub != null) return;
        final android.content.res.AssetManager am = getApplicationContext().getAssets();
        try {
            LocalHub h = new LocalHub(p -> am.open(p));
            hubPort = h.start(47800);
            hub = h;
        } catch (Throwable t) { hub = null; return; }
        try {
            android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
            mlock = wm.createMulticastLock("hopo"); mlock.setReferenceCounted(false); mlock.acquire();
        } catch (Throwable ignored) { }
        String hid = prefs().getString("hid", null);
        if (hid == null) { hid = Long.toHexString(new java.security.SecureRandom().nextLong() | 0x1000000000000000L); prefs().edit().putString("hid", hid).apply(); }
        disc = new Discovery(hid, tv ? "tv" : "phone", hubPort, (ws, http) -> { LocalHub h = hub; if (h != null) h.setRedirect(ws); });
        disc.start();
    }

    static class Src { Uri uri; ParcelFileDescriptor pfd; FileChannel ch; }
    static class Sink { Uri uri; File file; OutputStream os; String name; boolean media; }

    SharedPreferences prefs() { return getSharedPreferences("hopo", MODE_PRIVATE); }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        UiModeManager um = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        tv = (um != null && um.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) || getPackageManager().hasSystemFeature("android.software.leanback");
        getWindow().setStatusBarColor(Color.parseColor("#080B12"));
        getWindow().setNavigationBarColor(Color.parseColor("#080B12"));
        loader = new WebViewAssetLoader.Builder().setDomain(HOST).addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#080B12"));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW); // the server may be plain ws:// on a LAN
        s.setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "HopoBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.getPath() != null && u.getPath().startsWith("/__dl/") && (HOST.equals(u.getHost()) || "127.0.0.1".equals(u.getHost()))) return serveView(u, r);
                return HOST.equals(u.getHost()) ? loader.shouldInterceptRequest(u) : null;
            }
            @Override public void onPageFinished(WebView v, String url) { pageReady = true; flushShare(); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { String h = r.getUrl().getHost(); return !(HOST.equals(h) || "127.0.0.1".equals(h)); }
        });
        startHub();
        web.loadUrl(hub != null ? "http://127.0.0.1:" + hubPort + "/" : HOME);
        handleIntent(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); handleIntent(i); }
    @Override protected void onResume() { super.onResume(); visible = true; }
    @Override protected void onPause() { visible = false; super.onPause(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(window.__hopoBack&&window.__hopoBack())===true", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }

    @Override protected void onDestroy() {
        for (Src s : new ArrayList<>(srcs.values())) closeSrc(s);
        srcs.clear();
        for (Integer id : new ArrayList<>(sinks.keySet())) abortSink(id);
        web.destroy();
        super.onDestroy();
    }

    void js(String code) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); }); }
    static String q(String s) { return JSONObject.quote(s == null ? "" : s); }

    /* ---------------- sources (files we send) ---------------- */
    JSONObject describe(Uri uri, String path) {
        try {
            String name = "file", type = null; long size = 0;
            try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME), si = c.getColumnIndex(OpenableColumns.SIZE);
                    if (ni >= 0) name = c.getString(ni);
                    if (si >= 0 && !c.isNull(si)) size = c.getLong(si);
                }
            } catch (Throwable ignored) { }
            type = getContentResolver().getType(uri);
            Src s = new Src(); s.uri = uri;
            s.pfd = getContentResolver().openFileDescriptor(uri, "r");
            if (s.pfd == null) return null;
            s.ch = new FileInputStream(s.pfd.getFileDescriptor()).getChannel();
            if (size <= 0) size = s.pfd.getStatSize() > 0 ? s.pfd.getStatSize() : 0;
            int id = ids.getAndIncrement(); srcs.put(id, s);
            JSONObject o = new JSONObject();
            o.put("nid", id); o.put("name", name); o.put("size", size); o.put("type", type == null ? "" : type); o.put("path", path == null ? "" : path);
            return o;
        } catch (Throwable t) { return null; }
    }
    void closeSrc(Src s) { try { if (s.ch != null) s.ch.close(); } catch (Throwable ignored) { } try { if (s.pfd != null) s.pfd.close(); } catch (Throwable ignored) { } }

    void walk(DocumentFile dir, String rel, JSONArray out, int[] budget) {
        DocumentFile[] list = dir.listFiles();
        for (DocumentFile f : list) {
            if (budget[0] <= 0) return;
            if (f.isDirectory()) walk(f, rel.isEmpty() ? f.getName() : rel + "/" + f.getName(), out, budget);
            else { JSONObject o = describe(f.getUri(), rel); if (o != null) { out.put(o); budget[0]--; } }
        }
    }

    void pick(String kind) {
        if ("folder".equals(kind)) { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), REQ_TREE); return; }
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        if ("images".equals(kind)) i.setType("image/*");
        else if ("video".equals(kind)) i.setType("video/*");
        else i.setType("*/*");
        startActivityForResult(i, REQ_PICK);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_PICK && req != REQ_TREE) return;
        final Intent d = res == RESULT_OK ? data : null;
        new Thread(() -> {
            JSONArray out = new JSONArray();
            try {
                if (d != null && req == REQ_PICK) {
                    List<Uri> us = new ArrayList<>();
                    if (d.getClipData() != null) for (int i = 0; i < d.getClipData().getItemCount(); i++) us.add(d.getClipData().getItemAt(i).getUri());
                    else if (d.getData() != null) us.add(d.getData());
                    for (Uri u : us) { JSONObject o = describe(u, ""); if (o != null) out.put(o); }
                } else if (d != null && d.getData() != null) {
                    DocumentFile root = DocumentFile.fromTreeUri(this, d.getData());
                    if (root != null) walk(root, root.getName() == null ? "" : root.getName(), out, new int[]{2000});
                }
            } catch (Throwable ignored) { }
            js("window.__hopoPicked&&window.__hopoPicked(" + q(out.toString()) + ")");
        }).start();
    }

    /* ---------------- share intent ---------------- */
    void handleIntent(Intent i) {
        if (i == null) return;
        String a = i.getAction();
        if (!Intent.ACTION_SEND.equals(a) && !Intent.ACTION_SEND_MULTIPLE.equals(a)) return;
        final Intent it = i;
        new Thread(() -> {
            try {
                JSONObject res = new JSONObject();
                List<Uri> us = new ArrayList<>();
                if (Intent.ACTION_SEND.equals(it.getAction())) {
                    Uri u = it.getParcelableExtra(Intent.EXTRA_STREAM);
                    if (u != null) us.add(u);
                    else if (it.getStringExtra(Intent.EXTRA_TEXT) != null) res.put("text", it.getStringExtra(Intent.EXTRA_TEXT));
                } else {
                    ArrayList<Uri> l = it.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                    if (l != null) us.addAll(l);
                }
                if (!us.isEmpty()) { JSONArray arr = new JSONArray(); for (Uri u : us) { JSONObject o = describe(u, ""); if (o != null) arr.put(o); } res.put("files", arr); }
                if (res.length() == 0) return;
                synchronized (this) { pendingShare = res.toString(); }
                runOnUiThread(this::flushShare);
            } catch (Throwable ignored) { }
        }).start();
    }
    void flushShare() {
        String p; synchronized (this) { p = pendingShare; if (!pageReady || p == null) return; pendingShare = null; }
        final String fp = p;
        web.postDelayed(() -> js("window.__hopoShared&&window.__hopoShared(" + q(fp) + ")"), 800);
    }

    /* ---------------- saving (files we receive) ---------------- */
    static String cleanRel(String rel) {
        StringBuilder sb = new StringBuilder();
        if (rel != null) for (String p : rel.split("[\\\\/]+")) { if (p.isEmpty() || p.equals(".") || p.equals("..")) continue; if (sb.length() > 0) sb.append('/'); sb.append(p.replaceAll("[:*?\"<>|]", "_")); }
        return sb.toString();
    }
    static String cleanName(String n) { n = n == null ? "file" : n.replaceAll("[\\\\/:*?\"<>|]", "_").trim(); return n.isEmpty() ? "file" : n; }

    int saveOpen(String name, String mime, String rel) {
        try {
            name = cleanName(name); rel = cleanRel(rel);
            if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
            Sink k = new Sink(); k.name = name;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Hopo" + (rel.isEmpty() ? "" : "/" + rel));
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                k.uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (k.uri == null) return -1;
                k.os = getContentResolver().openOutputStream(k.uri);
                k.media = true;
            } else {
                File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Hopo" + (rel.isEmpty() ? "" : "/" + rel));
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
                File f = new File(dir, name); int n = 1;
                while (f.exists()) { int dot = name.lastIndexOf('.'); f = new File(dir, dot > 0 ? name.substring(0, dot) + " (" + n + ")" + name.substring(dot) : name + " (" + n + ")"); n++; }
                k.file = f; k.os = new FileOutputStream(f);
            }
            if (k.os == null) return -1;
            int id = ids.getAndIncrement(); sinks.put(id, k); return id;
        } catch (Throwable t) { return -1; }
    }
    boolean saveWrite(int id, String b64) {
        Sink k = sinks.get(id); if (k == null) return false;
        try { k.os.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Throwable t) { return false; }
    }
    String saveClose(int id) {
        Sink k = sinks.remove(id); if (k == null) return "";
        try {
            k.os.flush(); k.os.close();
            if (k.media) { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(k.uri, v, null, null); return k.uri.toString(); }
            return Uri.fromFile(k.file).toString();
        } catch (Throwable t) { return ""; }
    }
    void abortSink(int id) {
        Sink k = sinks.remove(id); if (k == null) return;
        try { k.os.close(); } catch (Throwable ignored) { }
        try { if (k.media) getContentResolver().delete(k.uri, null, null); else if (k.file != null) k.file.delete(); } catch (Throwable ignored) { }
    }

    /* ---------------- playing / opening received files ---------------- */
    String mimeOf(String name, String fallback) {
        String ext = MimeTypeMap.getFileExtensionFromUrl(name.replace(" ", "_"));
        String m = ext == null || ext.isEmpty() ? null : MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext.toLowerCase(Locale.ROOT));
        return m != null ? m : (fallback == null || fallback.isEmpty() ? "application/octet-stream" : fallback);
    }
    String nameOf(Uri u) {
        if ("file".equals(u.getScheme())) return new File(u.getPath()).getName();
        try (Cursor c = getContentResolver().query(u, null, null, null, null)) { if (c != null && c.moveToFirst()) { int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (i >= 0) return c.getString(i); } } catch (Throwable ignored) { }
        return "file";
    }
    String viewUrl(String uri) {
        Uri u = Uri.parse(uri); String tok = Long.toHexString(System.nanoTime()) + ids.getAndIncrement();
        synchronized (views) { if (views.size() > 200) views.clear(); views.put(tok, u); }
        return (hub != null ? "http://127.0.0.1:" + hubPort : "https://" + HOST) + "/__dl/" + tok + "/" + Uri.encode(nameOf(u));
    }
    WebResourceResponse serveView(Uri u, WebResourceRequest r) {
        try {
            List<String> seg = u.getPathSegments(); Uri src; synchronized (views) { src = views.get(seg.size() > 1 ? seg.get(1) : ""); }
            if (src == null) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), null);
            String mime = mimeOf(nameOf(src), getContentResolver().getType(src));
            ParcelFileDescriptor pfd = getContentResolver().openFileDescriptor(src, "r");
            if (pfd == null) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), null);
            long total = pfd.getStatSize(); FileInputStream in = new FileInputStream(pfd.getFileDescriptor());
            Map<String, String> h = new HashMap<>(); h.put("Accept-Ranges", "bytes"); h.put("Access-Control-Allow-Origin", "*");
            String rg = r.getRequestHeaders().get("Range");
            if (rg != null && rg.startsWith("bytes=") && total > 0) {
                String[] p = rg.substring(6).split("-", 2); long a = p[0].isEmpty() ? 0 : Long.parseLong(p[0]);
                long z = p.length > 1 && !p[1].isEmpty() ? Long.parseLong(p[1]) : total - 1; z = Math.min(z, total - 1);
                if (a > z) a = 0;
                in.getChannel().position(a);
                final long len = z - a + 1; final FileInputStream fin = in; final ParcelFileDescriptor fp = pfd; final long[] left = {len};
                InputStream lim = new InputStream() {
                    @Override public int read() throws java.io.IOException { if (left[0] <= 0) return -1; int c = fin.read(); if (c >= 0) left[0]--; return c; }
                    @Override public int read(byte[] b, int o, int l) throws java.io.IOException { if (left[0] <= 0) return -1; int n = fin.read(b, o, (int) Math.min(l, left[0])); if (n > 0) left[0] -= n; return n; }
                    @Override public void close() throws java.io.IOException { fin.close(); fp.close(); }
                };
                h.put("Content-Range", "bytes " + a + "-" + z + "/" + total); h.put("Content-Length", String.valueOf(len));
                return new WebResourceResponse(mime, null, 206, "Partial Content", h, lim);
            }
            if (total > 0) h.put("Content-Length", String.valueOf(total));
            return new WebResourceResponse(mime, null, 200, "OK", h, in);
        } catch (Throwable t) { return new WebResourceResponse("text/plain", "utf-8", 500, "Error", new HashMap<>(), null); }
    }
    void openUri(String uri, String mime) {
        try {
            Uri u = Uri.parse(uri); if ("file".equals(u.getScheme())) u = FileProvider.getUriForFile(this, "com.hopo.app.files", new File(u.getPath()));
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, mimeOf(nameOf(Uri.parse(uri)), mime)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Throwable t) { js("window.Hopo&&Hopo.ui&&Hopo.ui.toast('لا يوجد تطبيق لفتح هذا الملف')"); }
    }

    /* ---------------- notifications ---------------- */
    void notifyUser(String title, String body) {
        if (visible) return;
        try {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("hopo_ev", "Hopo", NotificationManager.IMPORTANCE_HIGH));
            PendingIntent pi = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            android.app.Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new android.app.Notification.Builder(this, "hopo_ev") : new android.app.Notification.Builder(this);
            nm.notify((int) (System.currentTimeMillis() & 0xfffffff), b.setSmallIcon(R.drawable.ic_app).setContentTitle(title).setContentText(body).setAutoCancel(true).setContentIntent(pi).build());
        } catch (Throwable ignored) { }
    }

    /* ---------------- the bridge the page calls ---------------- */
    class Bridge {
        @JavascriptInterface public String info() {
            try { JSONObject o = new JSONObject(); o.put("kind", tv ? "tv" : "phone"); o.put("server", BuildConfig.DEFAULT_SERVER); o.put("version", BuildConfig.VERSION_NAME); return o.toString(); } catch (Throwable t) { return "{}"; }
        }
        @JavascriptInterface public String lanBase() { Discovery d = disc; return d == null ? "" : d.httpBase(); }
        @JavascriptInterface public void pickFiles(String kind) { runOnUiThread(() -> pick(kind)); }
        @JavascriptInterface public String readB64(int nid, double off, double len) {
            Src s = srcs.get(nid); if (s == null) return null;
            try {
                int n = (int) Math.min(len, 1 << 20); ByteBuffer bb = ByteBuffer.allocate(n); long pos = (long) off; int got = 0;
                while (got < n) { int r = s.ch.read(bb, pos + got); if (r < 0) break; got += r; }
                return Base64.encodeToString(bb.array(), 0, got, Base64.NO_WRAP);
            } catch (Throwable t) { return null; }
        }
        @JavascriptInterface public void release(int nid) { Src s = srcs.remove(nid); if (s != null) closeSrc(s); }
        @JavascriptInterface public int openRead(String uri) {
            try {
                Uri u = Uri.parse(uri); Src s = new Src(); s.uri = u;
                if ("file".equals(u.getScheme())) s.pfd = ParcelFileDescriptor.open(new File(u.getPath()), ParcelFileDescriptor.MODE_READ_ONLY); else s.pfd = getContentResolver().openFileDescriptor(u, "r");
                if (s.pfd == null) return -1;
                s.ch = new FileInputStream(s.pfd.getFileDescriptor()).getChannel();
                int id = ids.getAndIncrement(); srcs.put(id, s); return id;
            } catch (Throwable t) { return -1; }
        }
        @JavascriptInterface public int saveOpen(String name, String mime, String rel) { return MainActivity.this.saveOpen(name, mime, rel); }
        @JavascriptInterface public boolean saveWriteB64(int id, String b64) { return saveWrite(id, b64); }
        @JavascriptInterface public String saveClose(int id) { return MainActivity.this.saveClose(id); }
        @JavascriptInterface public void saveAbort(int id) { abortSink(id); }
        @JavascriptInterface public String viewUrl(String uri) { return MainActivity.this.viewUrl(uri); }
        @JavascriptInterface public void openUri(String uri, String mime) { runOnUiThread(() -> MainActivity.this.openUri(uri, mime)); }
        @JavascriptInterface public boolean deleteUri(String uri) {
            try { Uri u = Uri.parse(uri); if ("file".equals(u.getScheme())) return new File(u.getPath()).delete(); return getContentResolver().delete(u, null, null) > 0; } catch (Throwable t) { return false; }
        }
        @JavascriptInterface public void copyText(String t) { runOnUiThread(() -> { ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE); if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Hopo", t)); }); }
        @JavascriptInterface public String readClip() {
            final String[] out = {""}; final Object lock = new Object(); final boolean[] done = {false};
            runOnUiThread(() -> { try { ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE); ClipData d = cm == null ? null : cm.getPrimaryClip(); if (d != null && d.getItemCount() > 0 && d.getItemAt(0).getText() != null) out[0] = d.getItemAt(0).getText().toString(); } catch (Throwable ignored) { } synchronized (lock) { done[0] = true; lock.notifyAll(); } });
            synchronized (lock) { try { if (!done[0]) lock.wait(1500); } catch (InterruptedException ignored) { } }
            return out[0];
        }
        @JavascriptInterface public void notify(String title, String body) { notifyUser(title, body); }
        @JavascriptInterface public void requestNotifPermission() { runOnUiThread(() -> { if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF); }); }
        @JavascriptInterface public void setKeepAlive(boolean on) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(MainActivity.this, KeepAliveService.class);
                    if (on) { if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i); } else stopService(i);
                } catch (Throwable ignored) { }
            });
        }
        @JavascriptInterface public void scanQr() {
            runOnUiThread(() -> {
                try {
                    GmsBarcodeScanning.getClient(MainActivity.this, new GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build())
                            .startScan().addOnSuccessListener(b -> js("window.__hopoScan&&window.__hopoScan(" + q(b.getRawValue()) + ")"))
                            .addOnFailureListener(e -> { if (e == null || String.valueOf(e.getMessage()).toLowerCase(Locale.ROOT).contains("cancel")) return; js("window.__hopoScan&&window.__hopoScan('', true)"); });
                } catch (Throwable t) { js("window.__hopoScan&&window.__hopoScan('', true)"); }
            });
        }
    }
}
