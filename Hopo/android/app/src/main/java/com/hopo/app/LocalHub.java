package com.hopo.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * The Hopo server, built into the app: serves the web UI to computers on the same Wi-Fi, connects the devices
 * (pairing, presence, requests) and pipes each transfer between the two devices. One device on the network is the
 * "hub" (chosen automatically by {@link Discovery}); the others send their clients to it.
 * Same protocol as server/server.js. Pure Java (runs on Android and on a desktop JVM for tests).
 */
final class LocalHub {
    interface Assets { InputStream open(String path) throws IOException; }

    static final int MAX_MSG = 96 * 1024, TUN_MAX = 1024 * 1024, MAX_PAIRS = 200, MAX_ROOM_MEMBERS = 50, MAX_ROOMS_PER_DEVICE = 5;
    static final long PAIR_TTL = 5 * 60 * 1000L;
    private final Assets assets;
    private final SecureRandom rnd = new SecureRandom();
    private ServerSocket ss;
    int port;
    private volatile String redirect = null; // ws url of the network's hub when it is not us

    static final class Dev { String th, name = "", kind = "web"; final List<String> pairs = new ArrayList<>(); List<String> claims = new ArrayList<>(); }
    final class Conn {
        final Ws ws; final String id; final Set<String> rooms = new HashSet<>(); int fails; long failAt; int count; long windowAt = System.currentTimeMillis();
        final LinkedBlockingQueue<String> q = new LinkedBlockingQueue<>();
        Conn(Ws ws, String id) { this.ws = ws; this.id = id; }
    }
    static final class Room { String id, owner, salt, passHash, name; long exp; final Set<String> members = new HashSet<>(); final LinkedHashMap<String, JSONObject> offers = new LinkedHashMap<>(); }
    static final class Code { final String id; final long exp; Code(String id, long exp) { this.id = id; this.exp = exp; } }
    static final class Tun { final String id, peer, side; final Ws ws; final long at = System.currentTimeMillis(); final java.util.concurrent.CountDownLatch met = new java.util.concurrent.CountDownLatch(1); volatile Ws partner; Tun(String id, String peer, String side, Ws ws) { this.id = id; this.peer = peer; this.side = side; this.ws = ws; } }

    private final Map<String, Dev> devices = new HashMap<>();
    private final Map<String, Conn> online = new HashMap<>();
    private final Map<String, Code> codes = new HashMap<>();
    private final Map<String, Room> rooms = new HashMap<>();
    private final Map<String, Tun> tunnels = new HashMap<>();
    private static final String CLOSE_REDIRECT = "\u0000close4005";

    LocalHub(Assets assets) { this.assets = assets; }

    /** Binds the first free port from {@code preferred} and starts serving. */
    int start(int preferred) throws IOException {
        IOException last = null;
        for (int p = preferred; p < preferred + 5; p++) {
            try { ServerSocket s = new ServerSocket(); s.setReuseAddress(true); s.bind(new InetSocketAddress(p)); ss = s; port = p; break; }
            catch (IOException e) { last = e; }
        }
        if (ss == null) throw last != null ? last : new IOException("bind");
        Thread t = new Thread(this::acceptLoop, "hopo-hub"); t.setDaemon(true); t.start();
        Thread hb = new Thread(this::heartbeat, "hopo-hb"); hb.setDaemon(true); hb.start();
        return port;
    }
    void stop() { try { ss.close(); } catch (Throwable ignored) { } }

    /** null: this device is the hub. Otherwise every client here is sent to the hub. */
    void setRedirect(String hubWs) {
        List<Conn> cs;
        synchronized (this) {
            if (eq(redirect, hubWs)) return;
            redirect = hubWs;
            if (hubWs == null) return;
            cs = new ArrayList<>(online.values());
        }
        for (Conn c : cs) { c.q.offer(new JSONObject(map("t", "hub", "url", hubWs)).toString()); c.q.offer(CLOSE_REDIRECT); }
    }
    synchronized int clients() { return online.size(); }
    private static boolean eq(String a, String b) { return a == null ? b == null : a.equals(b); }

    /* ---------------- http ---------------- */
    private void acceptLoop() {
        while (!ss.isClosed()) {
            try { Socket s = ss.accept(); Thread t = new Thread(() -> serve(s), "hopo-conn"); t.setDaemon(true); t.start(); }
            catch (Throwable e) { if (ss.isClosed()) return; }
        }
    }
    private static String readLine(InputStream in) throws IOException {
        StringBuilder sb = new StringBuilder(); int c;
        while ((c = in.read()) >= 0) { if (c == '\n') break; if (c != '\r') sb.append((char) c); if (sb.length() > 8192) throw new IOException("line"); }
        if (c < 0 && sb.length() == 0) throw new IOException("eof");
        return sb.toString();
    }
    private void serve(Socket s) {
        try {
            s.setTcpNoDelay(true); s.setSoTimeout(15000);
            InputStream in = new BufferedInputStream(s.getInputStream(), 65536);
            String[] rl = readLine(in).split(" ");
            if (rl.length < 2) { s.close(); return; }
            Map<String, String> h = new HashMap<>();
            for (int n = 0; n < 100; n++) { String l = readLine(in); if (l.isEmpty()) break; int i = l.indexOf(':'); if (i > 0) h.put(l.substring(0, i).trim().toLowerCase(Locale.ROOT), l.substring(i + 1).trim()); }
            String target = rl[1], path = target, query = "";
            int qi = target.indexOf('?'); if (qi >= 0) { path = target.substring(0, qi); query = target.substring(qi + 1); }
            if ("websocket".equalsIgnoreCase(h.get("upgrade")) && h.get("sec-websocket-key") != null && (path.equals("/ws") || path.equals("/tun"))) {
                OutputStream o = s.getOutputStream();
                o.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept(h.get("sec-websocket-key")) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                o.flush();
                s.setSoTimeout(0);
                if (path.equals("/ws")) onSignal(new Ws(s, in, MAX_MSG)); else onTunnel(new Ws(s, in, TUN_MAX), parseQuery(query));
                return;
            }
            serveFile(s, rl[0], path);
        } catch (Throwable e) { try { s.close(); } catch (Throwable ignored) { } }
    }
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html; charset=utf-8"); MIME.put("js", "text/javascript; charset=utf-8"); MIME.put("css", "text/css; charset=utf-8");
        MIME.put("json", "application/json; charset=utf-8"); MIME.put("svg", "image/svg+xml"); MIME.put("png", "image/png"); MIME.put("ttf", "font/ttf");
        MIME.put("woff2", "font/woff2"); MIME.put("txt", "text/plain; charset=utf-8"); MIME.put("ico", "image/x-icon");
    }
    private void serveFile(Socket s, String method, String path) throws IOException {
        OutputStream o = s.getOutputStream();
        try { path = URLDecoder.decode(path, "UTF-8"); } catch (Throwable e) { path = "/"; }
        byte[] body = null; String type = "text/plain; charset=utf-8"; int status = 200;
        if (path.equals("/healthz")) body = "ok".getBytes(StandardCharsets.UTF_8);
        else {
            if (path.equals("/") || path.startsWith("/r/")) path = "/index.html";
            if (path.contains("..") || path.contains("\\") || path.startsWith("/__")) { status = 404; }
            else {
                try (InputStream f = assets.open(path.substring(1))) {
                    if (f == null) throw new IOException("nf");
                    ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
                    while ((n = f.read(b)) > 0) bo.write(b, 0, n);
                    body = bo.toByteArray();
                    int dot = path.lastIndexOf('.'); String ext = dot >= 0 ? path.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
                    type = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
                } catch (Throwable e) { status = 404; }
            }
        }
        if (body == null) body = "Not found".getBytes(StandardCharsets.UTF_8);
        String head = "HTTP/1.1 " + status + (status == 200 ? " OK" : " Not Found") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length +
                "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
        o.write(head.getBytes(StandardCharsets.US_ASCII));
        if (!"HEAD".equals(method)) o.write(body);
        o.flush(); s.close();
    }
    static String accept(String key) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-1");
        return b64(md.digest((key.trim() + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)));
    }
    static String b64(byte[] d) {
        String a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; StringBuilder sb = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int b = (d[i] & 0xFF) << 16 | (i + 1 < d.length ? (d[i + 1] & 0xFF) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 0xFF : 0);
            sb.append(a.charAt(b >>> 18 & 63)).append(a.charAt(b >>> 12 & 63)).append(i + 1 < d.length ? a.charAt(b >>> 6 & 63) : '=').append(i + 2 < d.length ? a.charAt(b & 63) : '=');
        }
        return sb.toString();
    }
    static Map<String, String> parseQuery(String q) {
        Map<String, String> m = new HashMap<>();
        for (String kv : q.split("&")) { int i = kv.indexOf('='); if (i <= 0) continue; try { m.put(URLDecoder.decode(kv.substring(0, i), "UTF-8"), URLDecoder.decode(kv.substring(i + 1), "UTF-8")); } catch (Throwable ignored) { } }
        return m;
    }

    /* ---------------- helpers ---------------- */
    static String sha(String s) {
        try { byte[] d = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)); StringBuilder sb = new StringBuilder(); for (byte b : d) sb.append(String.format("%02x", b & 0xFF)); return sb.toString(); }
        catch (Exception e) { throw new RuntimeException(e); }
    }
    static boolean isId(Object o) { return o instanceof String && ((String) o).matches("[a-f0-9]{16,40}"); }
    static String clean(Object o, int n) {
        String s = o == null || o == JSONObject.NULL ? "" : String.valueOf(o);
        s = s.replaceAll("[\\u0000-\\u001f<>]", "").trim();
        return s.length() > n ? s.substring(0, n) : s;
    }
    static Map<String, Object> map(Object... kv) { Map<String, Object> m = new LinkedHashMap<>(); for (int i = 0; i + 1 < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]); return m; }
    private String hex(int bytes) { byte[] b = new byte[bytes]; rnd.nextBytes(b); StringBuilder sb = new StringBuilder(); for (byte x : b) sb.append(String.format("%02x", x & 0xFF)); return sb.toString(); }

    private JSONObject info(String id) {
        Dev d = devices.get(id); if (d == null) return null;
        return new JSONObject(map("id", id, "name", d.name, "kind", d.kind, "online", online.containsKey(id)));
    }
    private void send(String id, JSONObject m) { Conn c = online.get(id); if (c != null) send(c, m); }
    private void send(Conn c, JSONObject m) { if (c.q.size() < 5000) c.q.offer(m.toString()); else c.ws.close(1011, "slow"); }
    private JSONObject msg(Object... kv) { return new JSONObject(map(kv)); }
    private boolean paired(String a, String b) { Dev d = devices.get(a); return d != null && d.pairs.contains(b); }
    private boolean allowed(String a, String b) { return online.containsKey(a) && online.containsKey(b); } // everyone here is on the same network
    private JSONArray nearbyOf(String id) {
        JSONArray out = new JSONArray();
        if (!online.containsKey(id)) return out;
        for (String o : online.keySet()) { if (o.equals(id) || paired(id, o)) continue; Dev d = devices.get(o); out.put(new JSONObject(map("id", o, "name", d.name, "kind", d.kind))); }
        return out;
    }
    private void pushNearby() { for (String id : online.keySet()) send(id, msg("t", "nearby", "list", nearbyOf(id))); }
    private void link(String a, String b) {
        Dev da = devices.get(a), db = devices.get(b);
        if (da == null || db == null || a.equals(b)) return;
        if (!da.pairs.contains(b)) da.pairs.add(b);
        if (!db.pairs.contains(a)) db.pairs.add(a);
        send(a, msg("t", "paired", "peer", info(b))); send(b, msg("t", "paired", "peer", info(a)));
        pushNearby();
    }
    private void unlink(String a, String b) {
        Dev da = devices.get(a), db = devices.get(b);
        if (da != null) { da.pairs.remove(b); da.claims.remove(b); }
        if (db != null) { db.pairs.remove(a); db.claims.remove(a); }
        send(a, msg("t", "unpaired", "id", b)); send(b, msg("t", "unpaired", "id", a));
        pushNearby();
    }
    private void presence(String id) { Dev d = devices.get(id); if (d == null) return; for (String p : d.pairs) send(p, msg("t", "presence", "peer", info(id))); }
    private JSONObject roomPublic(Room r) {
        JSONArray mem = new JSONArray(); for (String m : r.members) { JSONObject i = info(m); if (i != null) mem.put(i); }
        JSONArray offs = new JSONArray(); for (JSONObject o : r.offers.values()) offs.put(o);
        return new JSONObject(map("id", r.id, "name", r.name, "exp", r.exp, "owner", r.owner, "locked", !r.passHash.isEmpty(), "members", mem, "offers", offs));
    }
    private void roomBroadcast(Room r, JSONObject m) { for (String id : r.members) send(id, m); }
    private void leaveRoom(String id, String rid, boolean silent) {
        Room r = rooms.get(rid); Conn c = online.get(id);
        if (c != null) c.rooms.remove(rid);
        if (r == null) return;
        r.members.remove(id);
        r.offers.values().removeIf(o -> id.equals(o.optString("owner")));
        if (!silent) send(id, msg("t", "room-left", "rid", rid));
        roomBroadcast(r, msg("t", "room", "room", roomPublic(r)));
    }
    private void closeRoom(String rid) {
        Room r = rooms.remove(rid); if (r == null) return;
        for (String m : r.members) { Conn c = online.get(m); if (c != null) c.rooms.remove(rid); send(m, msg("t", "room-closed", "rid", rid)); }
    }

    /* ---------------- signaling sockets ---------------- */
    private void onSignal(Ws ws) {
        String hub = redirect;
        if (hub != null) { try { ws.sendText(new JSONObject(map("t", "hub", "url", hub)).toString()); } catch (Throwable ignored) { } ws.close(4005, "hub"); return; }
        Conn c = null;
        try {
            Ws.Msg first = null;
            ws.sock.setSoTimeout(10000);
            while (first == null) { Ws.Msg m = ws.read(); if (m.text) first = m; }
            ws.sock.setSoTimeout(0);
            JSONObject h = new JSONObject(first.str());
            if (!"hello".equals(h.optString("t"))) { ws.close(4001, "hello"); return; }
            c = hello(ws, h);
            if (c == null) return;
            final Conn conn = c;
            Thread w = new Thread(() -> writer(conn), "hopo-w"); w.setDaemon(true); w.start();
            while (true) {
                Ws.Msg m = ws.read();
                if (!m.text) continue;
                long now = System.currentTimeMillis();
                if (now - c.windowAt > 10000) { c.windowAt = now; c.count = 0; }
                if (++c.count > 400) { ws.close(4008, "rate"); break; }
                JSONObject j; try { j = new JSONObject(m.str()); } catch (Throwable e) { continue; }
                synchronized (this) { if (online.get(c.id) != c) break; try { handle(c, j); } catch (Throwable ignored) { } }
            }
        } catch (Throwable ignored) {
        } finally {
            ws.close(1000, "");
            if (c != null) gone(c);
        }
    }
    private void writer(Conn c) {
        try {
            while (!c.ws.closed) {
                String s = c.q.take();
                if (CLOSE_REDIRECT.equals(s)) { c.ws.close(4005, "hub"); return; }
                c.ws.sendText(s);
            }
        } catch (Throwable e) { c.ws.close(1011, ""); }
    }
    private synchronized Conn hello(Ws ws, JSONObject m) throws IOException {
        String id = m.optString("id"), token = m.optString("token");
        if (!isId(id) || token.length() < 16 || token.length() > 128) { ws.close(4002, "bad"); return null; }
        String th = sha(token);
        Dev d = devices.get(id);
        if (d != null && !d.th.equals(th)) { ws.sendText("{\"t\":\"error\",\"reason\":\"auth\"}"); ws.close(4003, "auth"); return null; }
        if (d == null) { d = new Dev(); d.th = th; devices.put(id, d); }
        String name = clean(m.opt("name"), 40); if (!name.isEmpty()) d.name = name; if (d.name.isEmpty()) d.name = "جهاز";
        String kind = m.optString("kind"); d.kind = kind.equals("phone") || kind.equals("tv") || kind.equals("pc") ? kind : "web";
        d.claims = new ArrayList<>();
        JSONArray cl = m.optJSONArray("claims");
        if (cl != null) for (int i = 0; i < cl.length() && d.claims.size() < MAX_PAIRS; i++) if (isId(cl.opt(i))) d.claims.add(cl.optString(i));
        for (String c : d.claims) { // pairs both sides still remember (the hub may have changed)
            Dev o = devices.get(c);
            if (o != null && !c.equals(id) && o.claims.contains(id) && !d.pairs.contains(c)) { d.pairs.add(c); if (!o.pairs.contains(id)) o.pairs.add(id); }
        }
        Conn old = online.get(id);
        if (old != null) old.ws.close(4000, "replaced");
        Conn c = new Conn(ws, id);
        online.put(id, c);
        JSONArray peers = new JSONArray(); for (String p : d.pairs) { JSONObject i = info(p); if (i != null) peers.put(i); }
        send(c, new JSONObject(map("t", "welcome", "id", id, "ice", new JSONArray(), "tun", true, "serverTime", System.currentTimeMillis(), "peers", peers, "nearby", nearbyOf(id))));
        presence(id);
        pushNearby();
        return c;
    }
    private synchronized void gone(Conn c) {
        if (online.get(c.id) != c) return;
        for (String rid : new ArrayList<>(c.rooms)) leaveRoom(c.id, rid, true);
        online.remove(c.id);
        codes.values().removeIf(p -> p.id.equals(c.id));
        presence(c.id);
        pushNearby();
    }
    private void heartbeat() {
        while (!ss.isClosed()) {
            try { Thread.sleep(15000); } catch (InterruptedException e) { return; }
            List<Conn> cs;
            synchronized (this) {
                long now = System.currentTimeMillis();
                for (Iterator<Map.Entry<String, Room>> it = rooms.entrySet().iterator(); it.hasNext(); ) { Room r = it.next().getValue(); if (r.exp <= now) { it.remove(); for (String m : r.members) { Conn c = online.get(m); if (c != null) c.rooms.remove(r.id); send(m, msg("t", "room-closed", "rid", r.id)); } } }
                codes.values().removeIf(p -> p.exp <= now);
                tunnels.values().removeIf(t -> { if (now - t.at > 35000) { t.ws.close(1000, ""); t.met.countDown(); return true; } return false; });
                cs = new ArrayList<>(online.values());
            }
            for (Conn c : cs) {
                if (System.currentTimeMillis() - c.ws.lastSeen > 70000) { c.ws.close(1001, "timeout"); continue; }
                c.q.offer("{\"t\":\"hb\"}");
                try { c.ws.ping(); } catch (Throwable ignored) { }
            }
        }
    }

    /* ---------------- messages (same as server.js) ---------------- */
    private void handle(Conn c, JSONObject m) {
        String id = c.id;
        switch (m.optString("t")) {
            case "rename": {
                String name = clean(m.opt("name"), 40); if (name.isEmpty()) return;
                devices.get(id).name = name; presence(id); pushNearby();
                for (String rid : c.rooms) { Room r = rooms.get(rid); if (r != null) roomBroadcast(r, msg("t", "room", "room", roomPublic(r))); }
                return;
            }
            case "pair-create": {
                codes.values().removeIf(p -> p.id.equals(id));
                String code; do { code = String.format(Locale.ROOT, "%06d", rnd.nextInt(1000000)); } while (codes.containsKey(code));
                codes.put(code, new Code(id, System.currentTimeMillis() + PAIR_TTL));
                send(c, msg("t", "pair-code", "code", code, "ttl", PAIR_TTL));
                return;
            }
            case "pair-join": {
                long now = System.currentTimeMillis();
                if (now - c.failAt > 60000) c.fails = 0;
                if (c.fails >= 6) { send(c, msg("t", "pair-fail", "reason", "many")); return; }
                String code = clean(m.opt("code"), 8).replaceAll("\\s", "");
                Code p = codes.get(code);
                if (p == null || p.exp <= now || !online.containsKey(p.id)) { c.fails++; c.failAt = now; send(c, msg("t", "pair-fail", "reason", "bad")); return; }
                if (p.id.equals(id)) { send(c, msg("t", "pair-fail", "reason", "self")); return; }
                if (devices.get(id).pairs.size() >= MAX_PAIRS || devices.get(p.id).pairs.size() >= MAX_PAIRS) { send(c, msg("t", "pair-fail", "reason", "limit")); return; }
                codes.remove(code);
                link(id, p.id);
                return;
            }
            case "pair-request": {
                String to = m.optString("to");
                if (!isId(to) || !online.containsKey(to) || paired(id, to)) { send(c, msg("t", "pair-fail", "reason", "bad")); return; }
                send(to, msg("t", "pair-request", "from", info(id)));
                return;
            }
            case "pair-reply": {
                String to = m.optString("to");
                if (!isId(to) || !online.containsKey(to)) return;
                if (m.optBoolean("accept")) link(id, to); else send(to, msg("t", "pair-denied", "id", id));
                return;
            }
            case "unpair": { if (isId(m.opt("id"))) unlink(id, m.optString("id")); return; }
            case "relay": {
                String to = m.optString("to"); JSONObject data = m.optJSONObject("data");
                if (!isId(to) || data == null) return;
                if (!allowed(id, to)) { send(c, msg("t", "relay-fail", "to", to)); return; }
                send(to, msg("t", "relay", "from", id, "data", data));
                return;
            }
            case "room-create": {
                int mine = 0; for (Room r : rooms.values()) if (r.owner.equals(id)) mine++;
                if (mine >= MAX_ROOMS_PER_DEVICE) { send(c, msg("t", "room-fail", "reason", "limit")); return; }
                int ttl = Math.min(1440, Math.max(5, m.optInt("ttl", 120)));
                String abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; StringBuilder rid = new StringBuilder();
                do { rid.setLength(0); for (int i = 0; i < 6; i++) rid.append(abc.charAt(rnd.nextInt(abc.length()))); } while (rooms.containsKey(rid.toString()));
                Room r = new Room(); r.id = rid.toString(); r.owner = id; r.exp = System.currentTimeMillis() + ttl * 60000L; r.salt = hex(8);
                String pass = clean(m.opt("pass"), 64); r.passHash = pass.isEmpty() ? "" : sha(r.salt + pass);
                r.name = clean(m.opt("name"), 40); if (r.name.isEmpty()) r.name = "غرفة";
                r.members.add(id); rooms.put(r.id, r); c.rooms.add(r.id);
                send(c, msg("t", "room-joined", "room", roomPublic(r)));
                return;
            }
            case "room-join": {
                Room r = rooms.get(clean(m.opt("rid"), 12));
                if (r == null || r.exp <= System.currentTimeMillis()) { send(c, msg("t", "room-fail", "reason", "none")); return; }
                if (!r.passHash.isEmpty() && !sha(r.salt + clean(m.opt("pass"), 64)).equals(r.passHash)) { send(c, msg("t", "room-fail", "reason", "pass", "rid", r.id)); return; }
                if (!r.members.contains(id) && r.members.size() >= MAX_ROOM_MEMBERS) { send(c, msg("t", "room-fail", "reason", "full")); return; }
                r.members.add(id); c.rooms.add(r.id);
                send(c, msg("t", "room-joined", "room", roomPublic(r)));
                roomBroadcast(r, msg("t", "room", "room", roomPublic(r)));
                return;
            }
            case "room-leave": leaveRoom(id, clean(m.opt("rid"), 12), false); return;
            case "room-close": { Room r = rooms.get(clean(m.opt("rid"), 12)); if (r != null && r.owner.equals(id)) closeRoom(r.id); return; }
            case "room-offer": {
                Room r = rooms.get(clean(m.opt("rid"), 12)); JSONObject o = m.optJSONObject("offer");
                if (r == null || !r.members.contains(id) || o == null) return;
                String key = clean(o.opt("id"), 40); if (key.isEmpty()) return;
                if (m.optBoolean("del")) { JSONObject cur = r.offers.get(key); if (cur != null && id.equals(cur.optString("owner"))) r.offers.remove(key); }
                else {
                    if (r.offers.size() >= 200) return;
                    r.offers.put(key, new JSONObject(map("id", key, "owner", id, "name", clean(o.opt("name"), 200), "size", Math.max(0, o.optDouble("size", 0)), "once", o.optBoolean("once"), "kind", clean(o.opt("kind"), 80))));
                }
                roomBroadcast(r, msg("t", "room", "room", roomPublic(r)));
                return;
            }
            default:
        }
    }

    /* ---------------- tunnels: a transfer's two sockets piped together ---------------- */
    private void onTunnel(Ws ws, Map<String, String> q) {
        String tid = q.getOrDefault("tid", ""), side = q.getOrDefault("side", ""), id = q.getOrDefault("id", ""), peer = q.getOrDefault("peer", ""), token = q.getOrDefault("token", "");
        Tun other, mine = null;
        synchronized (this) {
            Dev d = devices.get(id);
            if (!tid.matches("[a-f0-9]{8,32}") || !(side.equals("in") || side.equals("out")) || !isId(id) || !isId(peer) || d == null || !d.th.equals(sha(token)) || !allowed(id, peer)) { ws.close(4003, "denied"); return; }
            Tun w = tunnels.get(tid);
            if (w != null && !w.side.equals(side) && w.id.equals(peer) && w.peer.equals(id) && !w.ws.closed) { tunnels.remove(tid); other = w; }
            else {
                if (w != null) { w.ws.close(1000, ""); w.met.countDown(); }
                mine = new Tun(id, peer, side, ws);
                tunnels.put(tid, mine);
                other = null;
            }
        }
        if (other == null) { // first side: wait (up to 30 s) for the other one, then pipe our direction
            try { mine.met.await(30, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            synchronized (this) { if (tunnels.get(tid) == mine) tunnels.remove(tid); }
            Ws p = mine.partner;
            if (p == null) { ws.close(1000, ""); return; }
            pipe(ws, p);
            return;
        }
        final Ws a = other.ws, b = ws;
        try { a.sendText("{\"t\":\"_open\"}"); b.sendText("{\"t\":\"_open\"}"); } catch (Throwable e) { a.close(1011, ""); b.close(1011, ""); other.met.countDown(); return; }
        other.partner = b; other.met.countDown(); // the waiting thread pipes a -> b
        pipe(b, a);
    }
    private static void pipe(Ws from, Ws to) {
        try { while (true) { Ws.Msg m = from.read(); to.sendMsg(m); } }
        catch (Throwable e) { from.close(1000, ""); to.close(1000, ""); }
    }
}
