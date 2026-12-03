package com.cleantv.fs;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.Environment;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * «مدير الملفات» على الشبكة: the screen and the phone talk to each other over the home Wi-Fi.
 * Each device has a key (long, secret) and a code (6 digits, shown on its «الشبكة» page). A device that knows the code pairs
 * once; after that both keep each other's key, so either side can browse, send and receive. Any browser can also open
 * http://<ip>:8790 and, with the code, download and upload files.
 */
public final class FsServer extends Thread {
    public static final int PORT = 8790;
    static final String TYPE = "_cleanfiles._tcp.";
    public interface Ui { void js(String code); }
    public static volatile Ui ui;
    private static FsServer inst;

    public final FsCore core;
    final Context ctx;
    private final ExecutorService pool = Executors.newFixedThreadPool(6);
    private final ExecutorService txPool = Executors.newSingleThreadExecutor();
    private int bad = 0; private long badUntil = 0;

    private FsServer(Context c) { super("cleanfiles-http"); ctx = c.getApplicationContext(); core = new FsCore(ctx); setDaemon(true); }
    public static synchronized FsServer start(Context c) {
        if (inst == null) { inst = new FsServer(c); inst.start(); inst.register(); try { FtpServer.start(inst); } catch (Throwable ignored) { } }
        return inst;
    }
    public static FsServer get() { return inst; }
    static void js(String code) { Ui u = ui; if (u != null) try { u.js(code); } catch (Throwable ignored) { } }
    static void ev(String kind, Object o) { js("window.__fsEv&&window.__fsEv(" + JSONObject.quote(kind) + "," + (o == null ? "null" : o.toString()) + ")"); }

    /* ================================================================ who this device is */
    SharedPreferences sp() { return core.prefs(); }
    static String rnd(int n, String abc) { SecureRandom r = new SecureRandom(); StringBuilder b = new StringBuilder(); for (int i = 0; i < n; i++) b.append(abc.charAt(r.nextInt(abc.length()))); return b.toString(); }
    synchronized String pref(String k, int n, String abc) { String v = sp().getString(k, ""); if (v.length() == 0) { v = rnd(n, abc); sp().edit().putString(k, v).apply(); } return v; }
    public String id() { return pref("id", 12, "abcdefghijkmnpqrstuvwxyz23456789"); }
    public String key() { return pref("key", 28, "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"); }
    public String code() { return pref("code", 6, "0123456789"); }
    public boolean tv() { PackageManager pm = ctx.getPackageManager(); return pm.hasSystemFeature("android.software.leanback") || pm.hasSystemFeature(PackageManager.FEATURE_TELEVISION); }
    public String name() { String n = sp().getString("name", ""); if (n.length() > 0) return n; String m = Build.MODEL == null ? "" : Build.MODEL; return (tv() ? "شاشة " : "موبايل ") + m; }
    public static String ip() {
        try {
            String best = "";
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    String h = a.getHostAddress(); String n = ni.getName();
                    if (n.startsWith("wlan") || n.startsWith("eth")) return h;
                    if (best.length() == 0) best = h;
                }
            }
            return best;
        } catch (Throwable t) { return ""; }
    }
    public JSONObject self(boolean secret) throws Exception {
        JSONObject o = new JSONObject().put("id", id()).put("name", name()).put("kind", tv() ? "tv" : "phone").put("ip", ip()).put("port", PORT).put("ftp", FtpServer.PORT);
        if (secret) o.put("code", code()).put("key", key());
        return o;
    }
    public void setDeviceName(String n) { sp().edit().putString("name", n == null ? "" : n.trim()).apply(); unregister(); register(); }
    /** new code and key: every paired device and browser has to pair again */
    public void resetCode() { sp().edit().remove("code").remove("key").putString("peers", "[]").apply(); }

    /* ================================================================ paired devices */
    public synchronized JSONArray peers() { try { return new JSONArray(sp().getString("peers", "[]")); } catch (Throwable t) { return new JSONArray(); } }
    synchronized void savePeer(JSONObject p) throws Exception {
        JSONArray a = peers(), out = new JSONArray();
        for (int i = 0; i < a.length(); i++) if (!a.getJSONObject(i).optString("id").equals(p.optString("id"))) out.put(a.getJSONObject(i));
        out.put(p); sp().edit().putString("peers", out.toString()).apply();
    }
    public synchronized void forget(String id) {
        JSONArray a = peers(), out = new JSONArray();
        for (int i = 0; i < a.length(); i++) if (!a.optJSONObject(i).optString("id").equals(id)) out.put(a.optJSONObject(i));
        sp().edit().putString("peers", out.toString()).apply();
    }
    JSONObject peer(String id) throws Exception {
        JSONArray a = peers();
        for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optString("id").equals(id)) {
            JSONObject p = a.getJSONObject(i); JSONObject n = near.get(id);
            if (n != null && !n.optString("ip").equals(p.optString("ip"))) { p.put("ip", n.optString("ip")).put("port", n.optInt("port", PORT)); savePeer(p); }
            return p;
        }
        return null;
    }
    String base(JSONObject p) { return "http://" + p.optString("ip") + ":" + p.optInt("port", PORT); }

    /* ================================================================ finding each other (mDNS) */
    final Map<String, JSONObject> near = Collections.synchronizedMap(new LinkedHashMap<>());
    private NsdManager.RegistrationListener reg;
    private NsdManager.DiscoveryListener disc;
    private long discUntil = 0;
    private final List<NsdServiceInfo> resolveQ = new ArrayList<>(); private boolean resolving = false;
    NsdManager nsd() { return (NsdManager) ctx.getSystemService(Context.NSD_SERVICE); }
    void register() {
        try {
            NsdServiceInfo s = new NsdServiceInfo(); s.setServiceName(name()); s.setServiceType(TYPE); s.setPort(PORT);
            s.setAttribute("id", id()); s.setAttribute("kind", tv() ? "tv" : "phone");
            reg = new NsdManager.RegistrationListener() {
                public void onRegistrationFailed(NsdServiceInfo i, int e) { } public void onUnregistrationFailed(NsdServiceInfo i, int e) { }
                public void onServiceRegistered(NsdServiceInfo i) { } public void onServiceUnregistered(NsdServiceInfo i) { }
            };
            nsd().registerService(s, NsdManager.PROTOCOL_DNS_SD, reg);
        } catch (Throwable ignored) { }
    }
    void unregister() { try { if (reg != null) nsd().unregisterService(reg); } catch (Throwable ignored) { } reg = null; }
    /** looks for the other devices for a minute; each one found is reported to the page («near») */
    public synchronized void discover() {
        discUntil = System.currentTimeMillis() + 60000;
        if (disc != null) return;
        disc = new NsdManager.DiscoveryListener() {
            public void onStartDiscoveryFailed(String t, int e) { disc = null; }
            public void onStopDiscoveryFailed(String t, int e) { }
            public void onDiscoveryStarted(String t) { }
            public void onDiscoveryStopped(String t) { }
            public void onServiceFound(NsdServiceInfo s) { synchronized (resolveQ) { resolveQ.add(s); } nextResolve(); }
            public void onServiceLost(NsdServiceInfo s) { }
        };
        try { nsd().discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, disc); } catch (Throwable t) { disc = null; }
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new Runnable() { public void run() {
            if (System.currentTimeMillis() < discUntil - 500) { new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this, discUntil - System.currentTimeMillis()); return; }
            synchronized (FsServer.this) { try { if (disc != null) nsd().stopServiceDiscovery(disc); } catch (Throwable ignored) { } disc = null; }
        } }, 60000);
    }
    void nextResolve() {
        NsdServiceInfo s;
        synchronized (resolveQ) { if (resolving || resolveQ.isEmpty()) return; resolving = true; s = resolveQ.remove(0); }
        try {
            nsd().resolveService(s, new NsdManager.ResolveListener() {
                public void onResolveFailed(NsdServiceInfo i, int e) { done(); }
                public void onServiceResolved(final NsdServiceInfo i) {
                    pool.execute(() -> { try { found(i.getHost().getHostAddress(), i.getPort()); } catch (Throwable ignored) { } });
                    done();
                }
                void done() { synchronized (resolveQ) { resolving = false; } nextResolve(); }
            });
        } catch (Throwable t) { synchronized (resolveQ) { resolving = false; } }
    }
    /** asks a found (or typed) address who it is */
    public JSONObject found(String ip, int port) throws Exception {
        JSONObject h = new JSONObject(http("http://" + ip + ":" + port + "/fs/hello", "GET", null, 4000));
        if (h.optString("id").equals(id()) || !h.optString("app").equals("cleanfiles")) return null;
        h.put("ip", ip).put("port", port);
        JSONObject p = peer(h.optString("id"));
        h.put("paired", p != null ? 1 : 0);
        if (p != null && !p.optString("ip").equals(ip)) { p.put("ip", ip).put("port", port).put("name", h.optString("name")); savePeer(p); }
        near.put(h.optString("id"), h);
        ev("near", h);
        return h;
    }
    public JSONArray nearList() { synchronized (near) { return new JSONArray(near.values()); } }

    /* ================================================================ client side: pair, ask, send, fetch */
    public static String http(String url, String method, byte[] body, int timeout) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(timeout); c.setReadTimeout(Math.max(timeout, 20000)); c.setRequestMethod(method);
        if (body != null) { c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json"); c.setFixedLengthStreamingMode(body.length); try (OutputStream o = c.getOutputStream()) { o.write(body); } }
        int code = c.getResponseCode();
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
        if (in != null) { while ((n = in.read(buf)) > 0) b.write(buf, 0, n); in.close(); }
        String s = b.toString("UTF-8");
        if (code == 403) throw new SecurityException(s);
        if (code >= 400) throw new java.io.IOException(code + " " + s);
        return s;
    }
    static String enc(String s) { try { return URLEncoder.encode(s, "UTF-8"); } catch (Throwable t) { return s; } }
    public JSONObject pair(String ip, int port, String code) throws Exception {
        JSONObject me = self(false).put("key", key()).put("code", code);
        JSONObject r = new JSONObject(http("http://" + ip + ":" + port + "/fs/pair", "POST", me.toString().getBytes(StandardCharsets.UTF_8), 5000));
        JSONObject p = new JSONObject().put("id", r.getString("id")).put("name", r.optString("name")).put("kind", r.optString("kind")).put("ip", ip).put("port", port).put("key", r.getString("key"));
        savePeer(p);
        JSONObject h = new JSONObject(p.toString()); h.remove("key"); h.put("paired", 1).put("app", "cleanfiles"); near.put(p.getString("id"), h);
        return p;
    }
    public String rcall(String peerId, String m, JSONObject a) throws Exception {
        JSONObject p = peer(peerId); if (p == null) throw new SecurityException("unpaired");
        return http(base(p) + "/fs/api?m=" + enc(m) + "&a=" + enc(a.toString()) + "&k=" + enc(p.getString("key")), "GET", null, 6000);
    }

    /* ---------------- transfers: one at a time, each one reported («tx») */
    final Map<String, JSONObject> txs = Collections.synchronizedMap(new LinkedHashMap<>());
    public JSONArray txList() { synchronized (txs) { return new JSONArray(txs.values()); } }
    JSONObject tx(String dir, String peerName, String name) throws Exception {
        JSONObject t = new JSONObject().put("id", Long.toString(System.nanoTime(), 36)).put("dir", dir).put("peer", peerName).put("n", name).put("done", 0).put("total", 0).put("state", "wait");
        txs.put(t.getString("id"), t); ev("tx", t); return t;
    }
    /** sends files / folders from here to a paired device's folder (empty = its «المستلمة») */
    public JSONObject push(final String peerId, final JSONArray paths, final String remoteDir) throws Exception {
        final JSONObject p = peer(peerId); if (p == null) throw new SecurityException("unpaired");
        final JSONObject t = tx("up", p.optString("name"), paths.length() == 1 ? new File(paths.getString(0)).getName() : paths.length() + " ملفات");
        txPool.execute(() -> {
            try {
                List<String[]> files = new ArrayList<>(); long total = 0;
                for (int i = 0; i < paths.length(); i++) { File f = new File(paths.getString(i)); total += collect(f, f.getName(), files); }
                t.put("total", total).put("state", "run"); long[] done = {0}; long[] last = {0};
                for (String[] f : files) {
                    File src = new File(f[0]);
                    HttpURLConnection c = (HttpURLConnection) new URL(base(p) + "/fs/put?k=" + enc(p.getString("key")) + "&d=" + enc(remoteDir == null ? "" : remoteDir) + "&n=" + enc(f[1]) + "&t=" + src.lastModified()).openConnection();
                    c.setConnectTimeout(6000); c.setReadTimeout(60000); c.setRequestMethod("PUT"); c.setDoOutput(true); c.setFixedLengthStreamingMode(src.length());
                    c.setRequestProperty("X-From", name());
                    try (InputStream in = new FileInputStream(src); OutputStream o = c.getOutputStream()) {
                        byte[] b = new byte[131072]; int n;
                        while ((n = in.read(b)) > 0) { o.write(b, 0, n); done[0] += n; if (done[0] - last[0] > 1_500_000) { last[0] = done[0]; t.put("done", done[0]); ev("tx", t); } }
                    }
                    if (c.getResponseCode() >= 400) throw new java.io.IOException("put " + c.getResponseCode());
                    c.getInputStream().close();
                }
                t.put("done", total).put("state", "ok");
            } catch (Throwable e) { try { t.put("state", "err").put("err", String.valueOf(e.getMessage())); } catch (Throwable ignored) { } }
            ev("tx", t);
        });
        return t;
    }
    static long collect(File f, String rel, List<String[]> out) {
        if (f.isDirectory()) { long s = 0; File[] c = f.listFiles(); if (c != null) for (File x : c) s += collect(x, rel + "/" + x.getName(), out); return s; }
        out.add(new String[]{f.getAbsolutePath(), rel}); return f.length();
    }
    /** fetches files / folders from a paired device into a folder here (empty = «المستلمة») */
    public JSONObject pull(final String peerId, final JSONArray items, final String localDir) throws Exception {
        final JSONObject p = peer(peerId); if (p == null) throw new SecurityException("unpaired");
        final JSONObject t = tx("down", p.optString("name"), items.length() == 1 ? items.getJSONObject(0).optString("n") : items.length() + " ملفات");
        txPool.execute(() -> {
            try {
                File dir = localDir == null || localDir.length() == 0 ? inbox() : new File(localDir); dir.mkdirs();
                List<Object[]> files = new ArrayList<>(); long total = 0;
                for (int i = 0; i < items.length(); i++) total += rcollect(peerId, items.getJSONObject(i), dir, files);
                t.put("total", total).put("state", "run"); long done = 0, last = 0; List<String> got = new ArrayList<>();
                for (Object[] f : files) {
                    File out = (File) f[1]; out.getParentFile().mkdirs(); out = FsCore.unique(out.getParentFile(), out.getName());
                    HttpURLConnection c = (HttpURLConnection) new URL(base(p) + "/fs/get?k=" + enc(p.getString("key")) + "&p=" + enc((String) f[0])).openConnection();
                    c.setConnectTimeout(6000); c.setReadTimeout(60000);
                    try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(out)) {
                        byte[] b = new byte[131072]; int n;
                        while ((n = in.read(b)) > 0) { o.write(b, 0, n); done += n; if (done - last > 1_500_000) { last = done; t.put("done", done); ev("tx", t); } }
                    }
                    got.add(out.getAbsolutePath());
                }
                scan(got);
                t.put("done", total).put("state", "ok").put("dir", "down").put("to", dir.getAbsolutePath()).put("files", new JSONArray(got));
            } catch (Throwable e) { try { t.put("state", "err").put("err", String.valueOf(e.getMessage())); } catch (Throwable ignored) { } }
            ev("tx", t);
        });
        return t;
    }
    long rcollect(String peerId, JSONObject it, File dir, List<Object[]> out) throws Exception {
        if (it.optInt("d") == 1) {
            JSONObject l = new JSONObject(rcall(peerId, "list", new JSONObject().put("p", it.getString("p"))));
            JSONArray a = l.optJSONArray("items"); long s = 0; File sub = new File(dir, it.optString("n"));
            for (int i = 0; a != null && i < a.length(); i++) s += rcollect(peerId, a.getJSONObject(i), sub, out);
            return s;
        }
        out.add(new Object[]{it.getString("p"), new File(dir, it.optString("n"))}); return it.optLong("s");
    }
    /** where received files go: Download/المستلمة (or this app's own folder while it may not touch the shared storage) */
    public File inbox() {
        File d = core.allAccess() ? new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "المستلمة") : new File(ctx.getExternalFilesDir(null), "المستلمة");
        d.mkdirs(); return d;
    }
    void scan(List<String> ps) { try { MediaScannerConnection.scanFile(ctx, ps.toArray(new String[0]), null, null); } catch (Throwable ignored) { } }

    /* ================================================================ the server */
    @Override public void run() {
        ServerSocket ss = null;
        for (int i = 0; i < 20 && ss == null; i++) { try { ss = new ServerSocket(); ss.setReuseAddress(true); ss.bind(new java.net.InetSocketAddress(PORT)); } catch (Throwable t) { ss = null; try { Thread.sleep(3000); } catch (Throwable ignored) { } } }
        if (ss == null) return;
        while (true) {
            try { final Socket s = ss.accept(); pool.execute(() -> serve(s)); } catch (Throwable t) { try { Thread.sleep(200); } catch (Throwable ignored) { } }
        }
    }
    static String line(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream(); int c;
        while ((c = in.read()) >= 0) { if (c == '\n') break; if (c != '\r') b.write(c); if (b.size() > 16384) break; }
        if (c < 0 && b.size() == 0) return null;
        return b.toString("UTF-8");
    }
    void serve(Socket s) {
        try {
            s.setSoTimeout(30000);
            InputStream in = new BufferedInputStream(s.getInputStream(), 65536); OutputStream out = s.getOutputStream();
            String rl = line(in); if (rl == null) { s.close(); return; }
            String[] parts = rl.split(" "); if (parts.length < 2) { s.close(); return; }
            String method = parts[0], target = parts[1];
            Map<String, String> h = new HashMap<>(); String l;
            while ((l = line(in)) != null && l.length() > 0) { int i = l.indexOf(':'); if (i > 0) h.put(l.substring(0, i).trim().toLowerCase(Locale.ROOT), l.substring(i + 1).trim()); }
            String path = target; Map<String, String> q = new HashMap<>();
            int qi = target.indexOf('?');
            if (qi >= 0) { path = target.substring(0, qi); for (String kv : target.substring(qi + 1).split("&")) { int e = kv.indexOf('='); if (e > 0) q.put(URLDecoder.decode(kv.substring(0, e), "UTF-8"), URLDecoder.decode(kv.substring(e + 1), "UTF-8")); } }
            route(method, path, q, h, in, out);
            out.flush();
        } catch (Throwable ignored) { }
        try { s.close(); } catch (Throwable ignored) { }
    }
    static void send(OutputStream o, int code, String type, byte[] body) throws Exception {
        String st = code == 200 ? "OK" : code == 206 ? "Partial Content" : code == 403 ? "Forbidden" : code == 404 ? "Not Found" : code == 416 ? "Range Not Satisfiable" : "Error";
        o.write(("HTTP/1.1 " + code + " " + st + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        o.write(body);
    }
    static void json(OutputStream o, int code, Object j) throws Exception { send(o, code, "application/json; charset=utf-8", String.valueOf(j).getBytes(StandardCharsets.UTF_8)); }

    void route(String method, String path, Map<String, String> q, Map<String, String> h, InputStream in, OutputStream out) throws Exception {
        if (method.equals("OPTIONS")) { out.write("HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, PUT\r\nAccess-Control-Allow-Headers: *\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.UTF_8)); return; }
        if (path.equals("/") || path.equals("/index.html")) { send(out, 200, "text/html; charset=utf-8", WebPage.html(name()).getBytes(StandardCharsets.UTF_8)); return; }
        if (path.equals("/fs/hello")) { json(out, 200, self(false).put("app", "cleanfiles").put("v", 1)); return; }
        if (path.equals("/fs/pair") && method.equals("POST")) {
            if (System.currentTimeMillis() < badUntil) { json(out, 403, "{\"err\":\"wait\"}"); return; }
            int len = Integer.parseInt(h.getOrDefault("content-length", "0")); if (len > 65536) { json(out, 403, "{}"); return; }
            byte[] b = new byte[len]; int r = 0; while (r < len) { int n = in.read(b, r, len - r); if (n < 0) break; r += n; }
            JSONObject req = new JSONObject(new String(b, 0, r, StandardCharsets.UTF_8));
            if (!code().equals(req.optString("code").trim())) { if (++bad >= 6) { bad = 0; badUntil = System.currentTimeMillis() + 5 * 60000; } json(out, 403, "{\"err\":\"code\"}"); return; }
            bad = 0;
            if (req.optString("id").length() > 0 && req.optString("key").length() > 0) {
                JSONObject p = new JSONObject().put("id", req.getString("id")).put("name", req.optString("name")).put("kind", req.optString("kind")).put("ip", req.optString("ip")).put("port", req.optInt("port", PORT)).put("key", req.getString("key"));
                savePeer(p); JSONObject e = new JSONObject(p.toString()); e.remove("key"); e.put("paired", 1); near.put(p.getString("id"), e); ev("paired", e);
            }
            json(out, 200, self(false).put("key", key())); return;
        }
        if (!key().equals(q.get("k"))) { json(out, 403, "{\"err\":\"key\"}"); return; }
        switch (path) {
            case "/fs/api": {
                String m = q.getOrDefault("m", "");
                if (!FsCore.remoteOk(m)) { json(out, 403, "{\"err\":\"m\"}"); return; }
                JSONObject a = new JSONObject(q.getOrDefault("a", "{}"));
                try { json(out, 200, core.call(m, a, null)); } catch (Throwable t) { json(out, 500, new JSONObject().put("err", String.valueOf(t.getMessage()))); }
                return;
            }
            case "/fs/thumb": {
                File t = core.thumb(q.getOrDefault("p", ""), Integer.parseInt(q.getOrDefault("s", "320")));
                if (t == null) { send(out, 404, "text/plain", new byte[0]); return; }
                file(out, t, t.getName().endsWith(".png") ? "image/png" : "image/jpeg", null, false); return;
            }
            case "/fs/get": {
                File f = new File(q.getOrDefault("p", ""));
                if (!f.isFile()) { send(out, 404, "text/plain", new byte[0]); return; }
                file(out, f, FsCore.mime(f.getName()), h.get("range"), "1".equals(q.get("dl"))); return;
            }
            case "/fs/put": {
                long len = Long.parseLong(h.getOrDefault("content-length", "-1"));
                String d = q.getOrDefault("d", ""), rel = q.getOrDefault("n", "file");
                File dir = d.length() == 0 ? inbox() : new File(d);
                String[] segs = rel.split("/"); for (int i = 0; i < segs.length - 1; i++) { String sg = FsCore.clean(segs[i]); if (sg.length() == 0 || sg.equals("..") || sg.equals(".")) continue; dir = new File(dir, sg); }
                dir.mkdirs();
                String fn = FsCore.clean(segs[segs.length - 1]); if (fn.length() == 0 || fn.equals("..")) fn = "file";
                File f = FsCore.unique(dir, fn);
                long got = 0;
                try (OutputStream o = new FileOutputStream(f)) {
                    byte[] b = new byte[131072]; int n;
                    while ((len < 0 || got < len) && (n = in.read(b, 0, (int) (len < 0 ? b.length : Math.min(b.length, len - got)))) > 0) { o.write(b, 0, n); got += n; }
                }
                if (len >= 0 && got < len) { f.delete(); json(out, 500, "{\"err\":\"cut\"}"); return; }
                try { long t = Long.parseLong(q.getOrDefault("t", "0")); if (t > 0) f.setLastModified(t); } catch (Throwable ignored) { }
                List<String> one = new ArrayList<>(); one.add(f.getAbsolutePath()); scan(one);
                ev("recv", new JSONObject().put("n", f.getName()).put("p", f.getAbsolutePath()).put("s", got).put("from", h.getOrDefault("x-from", "")));
                json(out, 200, new JSONObject().put("ok", 1).put("p", f.getAbsolutePath())); return;
            }
            default: send(out, 404, "text/plain", new byte[0]);
        }
    }
    /** a file with Range support (videos play and seek straight from the other device) */
    static void file(OutputStream o, File f, String type, String range, boolean dl) throws Exception {
        long len = f.length(), a = 0, b = len - 1; boolean part = false;
        if (range != null && range.startsWith("bytes=")) {
            String r = range.substring(6).split(",")[0].trim(); int i = r.indexOf('-');
            try {
                if (i == 0) { a = Math.max(0, len - Long.parseLong(r.substring(1))); }
                else { a = Long.parseLong(r.substring(0, i)); if (i < r.length() - 1) b = Math.min(len - 1, Long.parseLong(r.substring(i + 1))); }
                part = true;
            } catch (Throwable ignored) { }
            if (a >= len) { o.write(("HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */" + len + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8)); return; }
        }
        long n = b - a + 1;
        StringBuilder hd = new StringBuilder("HTTP/1.1 ").append(part ? "206 Partial Content" : "200 OK").append("\r\nContent-Type: ").append(type)
            .append("\r\nContent-Length: ").append(n).append("\r\nAccept-Ranges: bytes\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n");
        if (part) hd.append("Content-Range: bytes ").append(a).append('-').append(b).append('/').append(len).append("\r\n");
        if (dl) hd.append("Content-Disposition: attachment; filename*=UTF-8''").append(enc(f.getName()).replace("+", "%20")).append("\r\n");
        o.write(hd.append("\r\n").toString().getBytes(StandardCharsets.UTF_8));
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) {
            r.seek(a); byte[] buf = new byte[131072]; long left = n; int k;
            while (left > 0 && (k = r.read(buf, 0, (int) Math.min(buf.length, left))) > 0) { o.write(buf, 0, k); left -= k; }
        }
    }
}
