package com.cleantv.fs;

import android.app.Activity;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** window.FS for files.js: one async door (call → window.__fsCb) plus the few things that need the screen (permissions, install, open). */
public final class FsBridge {
    public interface Host {
        Activity act();
        void js(String code);
        /** plays a list of videos / songs ({list:[{n,u}],…}); false = this host has no player of its own */
        boolean play(String json, int idx);
    }
    private final Host host;
    public final FsServer srv;
    private final ExecutorService ex = Executors.newFixedThreadPool(3);

    public FsBridge(Host h) {
        host = h;
        srv = FsServer.start(h.act());
        FsServer.ui = h::js;
    }

    @JavascriptInterface public String info() {
        try {
            return srv.self(true).put("all", srv.core.allAccess()).put("media", srv.core.mediaAccess()).put("tv", srv.tv()).put("sdk", android.os.Build.VERSION.SDK_INT)
                .put("inbox", srv.inbox().getAbsolutePath()).put("pkg", srv.ctx.getPackageName()).toString();
        } catch (Throwable t) { return "{}"; }
    }

    @JavascriptInterface public void call(final String id, final String m, final String a) {
        ex.execute(() -> {
            JSONObject out = new JSONObject();
            try { out.put("r", run(m, a == null || a.length() == 0 ? new JSONObject() : new JSONObject(a))); }
            catch (SecurityException e) { try { out.put("e", "auth"); } catch (Throwable ignored) { } }
            catch (Throwable e) { try { out.put("e", String.valueOf(e.getMessage())); } catch (Throwable ignored) { } }
            host.js("window.__fsCb&&window.__fsCb(" + JSONObject.quote(id) + "," + out + ")");
        });
    }

    Object run(String m, JSONObject a) throws Exception {
        switch (m) {
            case "near": srv.discover(); return srv.nearList();
            case "probe": { JSONObject h = srv.found(a.getString("ip"), a.optInt("port", FsServer.PORT)); return h == null ? JSONObject.NULL : h; }
            case "peers": { JSONArray p = srv.peers(); return p; }
            case "pair": return srv.pair(a.getString("ip"), a.optInt("port", FsServer.PORT), a.getString("code"));
            case "forget": srv.forget(a.getString("id")); return 1;
            case "rcall": { String s = srv.rcall(a.getString("peer"), a.getString("m"), a.optJSONObject("a") == null ? new JSONObject() : a.getJSONObject("a")); return s.startsWith("[") ? new JSONArray(s) : new JSONObject(s); }
            case "push": return srv.push(a.getString("peer"), a.getJSONArray("ps"), a.optString("d"));
            case "pull": return srv.pull(a.getString("peer"), a.getJSONArray("items"), a.optString("d"));
            case "txList": return srv.txList();
            case "setName": srv.setDeviceName(a.optString("n")); return srv.self(true);
            case "resetCode": srv.resetCode(); return srv.self(true);
            case "inbox": return srv.inbox().getAbsolutePath();
            default:
                return srv.core.call(m, a, (done, total, name) -> {
                    try { FsServer.ev("copy", new JSONObject().put("done", done).put("total", total).put("n", name)); } catch (Throwable ignored) { }
                });
        }
    }

    @JavascriptInterface public void askAll() { host.act().runOnUiThread(() -> srv.core.askAll(host.act())); }
    @JavascriptInterface public void askMedia() { host.act().runOnUiThread(() -> srv.core.askMedia(host.act())); }
    @JavascriptInterface public String install(String path) { return srv.core.install(host.act(), path); }
    @JavascriptInterface public String open(String path) { return srv.core.open(host.act(), path); }
    @JavascriptInterface public String share(String paths) { try { return srv.core.share(host.act(), new JSONArray(paths)); } catch (Throwable t) { return "fail"; } }
    @JavascriptInterface public boolean play(String json, int idx) { return host.play(json, idx); }
}
