package com.cleantv.launcher;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;
import org.xmlpull.v1.XmlPullParserFactory;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/** programme guide for the free channels we added (not the whole world): public XMLTV files are read as a stream and
 *  only the channels whose name matches one of ours are kept. The result goes to jscache/epgFree for the hub. */
final class EpgFree {
    static final String[] SOURCES = {
        // rebuilt every day from the Arabic listings (about 280 channels): this is the one that carries today's programmes
        "https://raw.githubusercontent.com/iimnm/arabic-epg/output/guide.xml.gz",
        "https://github.com/daoudeddy/xmltv-epg/releases/latest/download/epg-elcinema-ar.xml.gz",
        "https://github.com/daoudeddy/xmltv-epg/releases/latest/download/epg-bein-ar.xml.gz",
        "https://github.com/daoudeddy/xmltv-epg/releases/latest/download/epg-osn-ar.xml.gz",
    };
    private static volatile boolean busy;

    /** the same name key as nk() in hub.js */
    static String nk(String s) {
        s = s == null ? "" : s.toLowerCase(Locale.ROOT);
        s = s.replaceFirst("^[^|:]{1,6}[|:]\\s*", "").replaceAll("\\([^)]*\\)|\\[[^\\]]*\\]", " ");
        s = s.replaceAll("\\b(fhd|uhd|hd|sd|4k|hevc|h265|tv|live|backup|arabic|ar|channel)\\b|ال|قناة|تلفزيون", " ");
        return s.replaceAll("[^a-z0-9\\u0621-\\u064a]+", "");
    }

    static void run(final Context ctx, final String chansJson, final String extra) {
        if (busy) return; busy = true;
        new Thread(new Runnable() { public void run() {
            try { work(ctx, chansJson, extra); } catch (Throwable ignored) { }
            busy = false;
            MainActivity.js("window.__epgFreeDone && window.__epgFreeDone()");
        } }).start();
    }

    private static void work(Context ctx, String chansJson, String extra) throws Exception {
        // our channels: name key -> channel keys
        Map<String, List<String>> want = new HashMap<>();
        JSONArray a = new JSONArray(chansJson);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i); JSONArray ks = o.optJSONArray("a"); if (ks == null) continue;
            for (int j = 0; j < ks.length(); j++) { String k = ks.optString(j); if (k.length() < 3) continue; List<String> l = want.get(k); if (l == null) want.put(k, l = new ArrayList<>()); if (!l.contains(o.optString("k"))) l.add(o.optString("k")); }
        }
        if (want.isEmpty()) return;
        List<String> srcs = new ArrayList<>();
        if (extra != null) for (String u : extra.split("\\s*[\\n,]\\s*")) if (u.startsWith("http")) srcs.add(u);
        for (String u : SOURCES) srcs.add(u);
        long now = System.currentTimeMillis(), from = now - 3 * 3600000L, to = now + 20 * 3600000L;
        Map<String, JSONArray> out = new HashMap<>();
        File dir = new File(ctx.getCacheDir(), "epg"); dir.mkdirs();
        for (String src : srcs) {
            File f = new File(dir, Integer.toHexString(src.hashCode()) + ".xml");
            try {
                if (!f.exists() || now - f.lastModified() > 10 * 3600000L) download(src, f);
                if (f.exists()) parse(f, want, out, from, to);
            } catch (Throwable ignored) { }
        }
        JSONObject m = new JSONObject();
        for (Map.Entry<String, JSONArray> e : out.entrySet()) m.put(e.getKey(), e.getValue());
        String js = new JSONObject().put("t", now).put("m", m).toString();
        File d = new File(ctx.getFilesDir(), "jscache"); d.mkdirs();
        File t = new File(d, "epgFree.tmp");
        try (OutputStream o = new FileOutputStream(t)) { o.write(js.getBytes("UTF-8")); }
        t.renameTo(new File(d, "epgFree"));
    }

    private static void download(String src, File f) throws Exception {
        URL u = new URL(src); HttpURLConnection c = null;
        for (int hop = 0; hop < 5; hop++) {          // github sends the file through redirects
            c = (HttpURLConnection) u.openConnection(); c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 11) CleanTV");
            int code = c.getResponseCode();
            if (code / 100 == 3) { u = new URL(u, c.getHeaderField("Location")); c.disconnect(); continue; }
            if (code != 200) { c.disconnect(); return; }
            break;
        }
        File tmp = new File(f.getPath() + ".part");
        InputStream in = new BufferedInputStream(c.getInputStream(), 65536);
        in.mark(4); int b0 = in.read(), b1 = in.read(); in.reset();
        if (b0 == 0x1f && b1 == 0x8b) in = new GZIPInputStream(in, 65536);
        try (OutputStream o = new FileOutputStream(tmp)) { byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) o.write(buf, 0, n); }
        finally { in.close(); c.disconnect(); }
        tmp.renameTo(f);
    }

    private static long time(String s) {
        try {
            s = s.trim(); String d = s.length() >= 14 ? s.substring(0, 14) : s, z = s.length() > 15 ? s.substring(15).trim() : "+0000";
            SimpleDateFormat p = new SimpleDateFormat("yyyyMMddHHmmss Z", Locale.US);
            return p.parse(d + " " + (z.length() == 5 ? z : "+0000")).getTime();
        } catch (Throwable t) { return 0; }
    }

    private static void parse(File f, Map<String, List<String>> want, Map<String, JSONArray> out, long from, long to) throws Exception {
        XmlPullParser x = XmlPullParserFactory.newInstance().newPullParser();
        try (InputStream in = new BufferedInputStream(new FileInputStream(f), 65536)) {
            x.setInput(in, "UTF-8");
            Map<String, List<String>> ids = new HashMap<>();     // xmltv channel id -> our channel keys
            String chId = null, pCh = null, title = null, desc = null, tag = null; long ps = 0, pe = 0;
            for (int ev = x.getEventType(); ev != XmlPullParser.END_DOCUMENT; ev = x.next()) {
                if (ev == XmlPullParser.START_TAG) {
                    tag = x.getName();
                    if ("channel".equals(tag)) { chId = x.getAttributeValue(null, "id"); List<String> l = chId == null ? null : want.get(nk(chId.split("\\.")[0])); if (l != null) ids.put(chId, l); }
                    else if ("programme".equals(tag)) { pCh = x.getAttributeValue(null, "channel"); ps = time(String.valueOf(x.getAttributeValue(null, "start"))); pe = time(String.valueOf(x.getAttributeValue(null, "stop"))); title = null; desc = null; }
                } else if (ev == XmlPullParser.TEXT && tag != null) {
                    String t = x.getText();
                    if ("display-name".equals(tag) && chId != null) { List<String> l = want.get(nk(t)); if (l != null) { List<String> cur = ids.get(chId); if (cur == null) ids.put(chId, l); else for (String k : l) if (!cur.contains(k)) cur.add(k); } }
                    else if ("title".equals(tag) && pCh != null && title == null) title = t.trim();
                    else if ("desc".equals(tag) && pCh != null && desc == null) desc = t.trim();
                } else if (ev == XmlPullParser.END_TAG) {
                    String n = x.getName(); tag = null;
                    if ("channel".equals(n)) chId = null;
                    else if ("programme".equals(n)) {
                        List<String> ks = pCh == null ? null : ids.get(pCh);
                        if (ks != null && title != null && pe > from && ps < to && pe > ps) {
                            JSONArray p = new JSONArray().put(ps).put(pe).put(title).put(desc == null ? "" : desc.length() > 220 ? desc.substring(0, 220) + "…" : desc);
                            for (String k : ks) { JSONArray l = out.get(k); if (l == null) out.put(k, l = new JSONArray()); if (l.length() < 40) l.put(p); }
                        }
                        pCh = null;
                    }
                }
            }
        }
    }
}
