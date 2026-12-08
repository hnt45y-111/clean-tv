package com.worder.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Worder: one activity, one WebView. All the viewers (PDF, Word, Excel, PowerPoint) are bundled
 * JavaScript libraries served from assets, so nothing ever leaves the device.
 * The document bytes are streamed to the page through shouldInterceptRequest (no base64 copies).
 */
public class MainActivity extends Activity {
    private static final String HOST = "worder.local";
    private static final int REQ_PICK = 11;

    private WebView web;
    private boolean pageReady = false;
    private String pendingOpen = null;
    private final Set<String> allowed = Collections.synchronizedSet(new HashSet<String>());
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "application/javascript");
        MIME.put("css", "text/css"); MIME.put("json", "application/json");
        MIME.put("png", "image/png"); MIME.put("svg", "image/svg+xml");
        MIME.put("woff2", "font/woff2"); MIME.put("bcmap", "application/octet-stream");
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return blocked();
                String path = u.getPath() == null ? "/" : u.getPath();
                if (path.equals("/_file")) return serveDocument(u.getQueryParameter("u"));
                if (path.equals("/")) path = "/index.html";
                return serveAsset(path.substring(1));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }

            @Override
            public void onPageFinished(WebView v, String url) {
                pageReady = true;
                if (pendingOpen != null) { js("window.WorderOpen(" + pendingOpen + ")"); pendingOpen = null; }
            }
        });
        web.loadUrl("https://" + HOST + "/index.html");
        handleIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        handleIntent(i);
    }

    // ---------- incoming files (Open with / Share) ----------
    private void handleIntent(Intent i) {
        if (i == null) return;
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(i.getAction())) uri = i.getData();
        else if (Intent.ACTION_SEND.equals(i.getAction())) {
            if (Build.VERSION.SDK_INT >= 33) uri = i.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class);
            else uri = i.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        if (uri == null) return;
        String json = describe(uri, i.getType(), true);
        if (json == null) return;
        // consume it so a rotation or a re-launch does not reopen the same file
        i.setAction(Intent.ACTION_MAIN);
        i.setData(null);
        if (pageReady) js("window.WorderOpen(" + json + ")");
        else pendingOpen = json;
    }

    /** Builds the {uri,name,size,mime} object the page needs, and whitelists the URI for streaming. */
    private String describe(Uri uri, String mime, boolean fromIntent) {
        String name = null; long size = -1;
        try {
            if ("content".equals(uri.getScheme())) {
                try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
                    if (c != null && c.moveToFirst()) {
                        int n = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                        int z = c.getColumnIndex(OpenableColumns.SIZE);
                        if (n >= 0) name = c.getString(n);
                        if (z >= 0 && !c.isNull(z)) size = c.getLong(z);
                    }
                }
            }
            if (name == null) name = uri.getLastPathSegment();
            if (mime == null || mime.isEmpty()) mime = getContentResolver().getType(uri);
            // prove we can actually read it before telling the page about it
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) return null;
            }
            allowed.add(uri.toString());
            if (fromIntent && "content".equals(uri.getScheme())) {
                try { getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION); }
                catch (Exception ignored) { /* the sender only gave a temporary grant: fine */ }
            }
            JSONObject o = new JSONObject();
            o.put("uri", uri.toString());
            o.put("name", name == null ? "file" : name);
            o.put("size", size);
            o.put("mime", mime == null ? "" : mime);
            return o.toString();
        } catch (Exception e) {
            return null;
        }
    }

    // ---------- WebView resource serving ----------
    private WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", new HashMap<String, String>(), null);
    }

    private WebResourceResponse serveAsset(String path) {
        try {
            InputStream in = getAssets().open(path);
            String ext = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : "";
            String mt = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            return new WebResourceResponse(mt, "utf-8", in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<String, String>(), null);
        }
    }

    private WebResourceResponse serveDocument(String uriStr) {
        try {
            if (uriStr == null || !allowed.contains(uriStr)) return blocked();
            InputStream in = getContentResolver().openInputStream(Uri.parse(uriStr));
            if (in == null) throw new IOException();
            return new WebResourceResponse("application/octet-stream", null, in);
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<String, String>(), null);
        }
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { public void run() { web.evaluateJavascript(code, null); } });
    }

    // ---------- results ----------
    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_PICK && res == RESULT_OK && data != null && data.getData() != null) {
            Uri uri = data.getData();
            try { getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION); }
            catch (Exception ignored) { }
            String json = describe(uri, null, false);
            if (json != null) js("window.WorderOpen(" + json + ")");
            else js("window.WorderError('read')");
        }
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration c) {
        super.onConfigurationChanged(c);
        js("window.WorderTheme&&window.WorderTheme()");
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.WorderBack()", new android.webkit.ValueCallback<String>() {
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) finish();
            }
        });
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.removeJavascriptInterface("Android"); web.destroy(); }
        super.onDestroy();
    }

    // ---------- bridge (called from the page) ----------
    private class Bridge {
        @JavascriptInterface
        public void pickFile() {
            runOnUiThread(new Runnable() { public void run() {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                        "application/pdf", "application/msword",
                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                        "application/vnd.ms-excel",
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        "application/vnd.ms-powerpoint",
                        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                        "text/csv", "application/octet-stream"});
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                startActivityForResult(i, REQ_PICK);
            }});
        }

        /** Re-opens a file from the recent list (needs a persisted permission). */
        @JavascriptInterface
        public String reopen(String uriStr) {
            try { return describe(Uri.parse(uriStr), null, false); } catch (Exception e) { return null; }
        }

        /** mode: "portrait" | "landscape" | "auto" */
        @JavascriptInterface
        public void setOrientation(final String mode) {
            runOnUiThread(new Runnable() { public void run() {
                int o = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
                if ("portrait".equals(mode)) o = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
                else if ("landscape".equals(mode)) o = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE;
                setRequestedOrientation(o);
            }});
        }

        @JavascriptInterface
        public boolean isNight() {
            return (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                    == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        }

        @JavascriptInterface
        public boolean isLandscape() {
            return getResources().getConfiguration().orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE;
        }

        @JavascriptInterface
        public void setFullscreen(final boolean on) {
            runOnUiThread(new Runnable() { public void run() {
                View d = getWindow().getDecorView();
                int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
                if (on) f |= View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
                else f |= lightFlags;
                d.setSystemUiVisibility(f);
            }});
        }

        private int lightFlags = 0;

        /** Colours the system bars to match the page (color like "#F5F6FB", light = dark icons). */
        @JavascriptInterface
        public void setBars(final String color, final boolean light) {
            runOnUiThread(new Runnable() { public void run() {
                try {
                    int c = Color.parseColor(color);
                    Window w = getWindow();
                    w.setStatusBarColor(c);
                    w.setNavigationBarColor(c);
                    int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
                    if (light && Build.VERSION.SDK_INT >= 23) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (light && Build.VERSION.SDK_INT >= 26) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    lightFlags = f & ~View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
                    getWindow().getDecorView().setSystemUiVisibility(f);
                    web.setBackgroundColor(c);
                } catch (Exception ignored) { }
            }});
        }

        /** Sends the file to another app, never back to Worder itself. */
        @JavascriptInterface
        public void openExternal(final String uriStr, final String mime) {
            runOnUiThread(new Runnable() { public void run() {
                try {
                    Intent v = new Intent(Intent.ACTION_VIEW);
                    v.setDataAndType(Uri.parse(uriStr), mime == null || mime.isEmpty() ? "*/*" : mime);
                    v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent c = Intent.createChooser(v, null);
                    if (Build.VERSION.SDK_INT >= 24)
                        c.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[]{new ComponentName(MainActivity.this, MainActivity.class)});
                    startActivity(c);
                } catch (Exception ignored) { }
            }});
        }

        @JavascriptInterface
        public void shareFile(final String uriStr, final String mime) {
            runOnUiThread(new Runnable() { public void run() {
                try {
                    Intent s = new Intent(Intent.ACTION_SEND);
                    s.setType(mime == null || mime.isEmpty() ? "*/*" : mime);
                    s.putExtra(Intent.EXTRA_STREAM, Uri.parse(uriStr));
                    s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(s, null));
                } catch (Exception ignored) { }
            }});
        }

        /** Opens the system screen where the user picks the default app for a file type. */
        @JavascriptInterface
        public void openDefaultsSettings() {
            runOnUiThread(new Runnable() { public void run() {
                try { startActivity(new Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS)); }
                catch (Exception e) {
                    try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
                    catch (Exception ignored) { }
                }
            }});
        }

        @JavascriptInterface
        public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public void quit() { runOnUiThread(new Runnable() { public void run() { finish(); } }); }
    }
}
