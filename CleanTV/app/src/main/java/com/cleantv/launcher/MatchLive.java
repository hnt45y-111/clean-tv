package com.cleantv.launcher;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.LinearInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/** «المباراة على الشاشة»: while a match of the chosen teams is on, a small score sits over everything (any app, the live player)
 *  and, in the details mode, small alerts slide in at the bottom: goal, card, VAR, penalty, substitution, half time…
 *  The score and the events are read every 5 seconds. The minute is counted here from the moment the half started
 *  (never taken from a cached clock), so it only goes forward. Everything is set from the home screen settings (المباريات). */
final class MatchLive {
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static final String API = "https://api.sofascore.com/api/v1/";
    private static volatile Thread loop;
    private static volatile int gen;
    private static Context app;

    /* ---------------------------------------------------------------- settings (written by the home settings page) */
    static final class Cfg {
        boolean on = false; String[] teams = new String[0];
        String pos = "tl", shape = "pill", font = "bold", lang = "ar", mode = "details", alert = "bar";
        boolean aGoal = true, aCard = true, aVar = true, aSub = false, aPer = true;
    }
    static Cfg cfg(Context c) {
        Cfg k = new Cfg();
        try {
            JSONObject o = new JSONObject(Media.prefs(c).getString("matchCfg", "{}"));
            k.on = o.optBoolean("on", false);
            JSONArray t = o.optJSONArray("teams"); if (t != null) { k.teams = new String[t.length()]; for (int i = 0; i < t.length(); i++) k.teams[i] = t.optString(i).toLowerCase(Locale.ROOT).replace('-', ' '); }
            k.pos = o.optString("pos", k.pos); k.shape = o.optString("shape", k.shape); k.font = o.optString("font", k.font);
            k.lang = o.optString("lang", k.lang); k.mode = o.optString("mode", k.mode); k.alert = o.optString("alert", k.alert);
            JSONObject a = o.optJSONObject("al");
            if (a != null) { k.aGoal = a.optBoolean("goal", true); k.aCard = a.optBoolean("card", true); k.aVar = a.optBoolean("var", true); k.aSub = a.optBoolean("sub", false); k.aPer = a.optBoolean("per", true); }
        } catch (Throwable ignored) { }
        return k;
    }
    static boolean enabled(Context c) { Cfg k = cfg(c); return k.on && k.teams.length > 0; }

    static void setCfg(Context c, String json) {
        Media.prefs(c).edit().putString("matchCfg", json == null ? "{}" : json).apply();
        start(c);
        H.post(new Runnable() { public void run() { restyle(); } });
    }

    /** started with the launcher and after every change of the settings */
    static synchronized void start(Context c) {
        app = c.getApplicationContext();
        final int my = ++gen;
        loop = new Thread(new Runnable() { public void run() { MatchLive.run(my); } }, "match-live");
        loop.start();
    }

    /** a little preview while the settings are being changed */
    static void demo(final Context c) {
        app = c.getApplicationContext();
        H.post(new Runnable() { public void run() {
            Cfg k = cfg(app);
            show(k, k.lang.equals("en") ? "Real Madrid" : "ريال مدريد", k.lang.equals("en") ? "Barcelona" : "برشلونة", "RMA", "BAR", "1", "0", "52'", "الدوري الإسباني");
            alert(k, "⚽", "هدف! ريال مدريد", "فينيسيوس جونيور · 52'");
            H.postDelayed(new Runnable() { public void run() { if (cur == null) hideAll(); } }, 9000);
        } });
    }

    /* ---------------------------------------------------------------- the loop */
    private static String cur;            // the event on the screen
    private static void run(int my) {
        Set<String> seen = new HashSet<>();
        String seenFor = "";
        int lastMin = -1, lastCode = -1;
        while (my == gen) {
            Cfg k = cfg(app);
            if (!k.on || k.teams.length == 0) { hideSoon(); nap(60000); continue; }
            String id = null;
            try {
                JSONArray ev = new JSONObject(get(API + "sport/football/events/live")).optJSONArray("events");
                for (int i = 0; ev != null && i < ev.length() && id == null; i++) { JSONObject e = ev.getJSONObject(i); if (follows(k, e)) id = e.optString("id"); }
            } catch (Throwable ignored) { }
            if (id == null) { hideSoon(); tStart = 0; nap(20000); continue; }
            // the match is on: score + events every 5 seconds
            long until = System.currentTimeMillis() + 4 * 3600000L, lastList = System.currentTimeMillis();
            while (my == gen && System.currentTimeMillis() < until) {
                k = cfg(app);
                if (!k.on) break;
                boolean ended = false;
                try {
                    JSONObject e = new JSONObject(get(API + "event/" + id)).getJSONObject("event");
                    JSONObject st = e.optJSONObject("status"); int code = st == null ? 0 : st.optInt("code");
                    String type = st == null ? "" : st.optString("type");
                    JSONObject ht = e.getJSONObject("homeTeam"), at = e.getJSONObject("awayTeam");
                    String hs = score(e.optJSONObject("homeScore")), as = score(e.optJSONObject("awayScore"));
                    // the minute: counted from the start of the half, never backwards inside the same half
                    String clock; int m = minute(e, code);
                    if (code != lastCode) { lastCode = code; lastMin = -1; }
                    if (m >= 0) { if (m < lastMin) m = lastMin; lastMin = m; }
                    clock = clockText(e, code, m);
                    /* the running half: the overlay's clock then ticks every second on its own, between two reads of the score */
                    JSONObject tt = e.optJSONObject("time"); long ps = tt == null ? 0 : tt.optLong("currentPeriodStartTimestamp", 0);
                    int base = code == 6 ? 0 : code == 7 ? 45 : code == 41 ? 90 : code == 42 ? 105 : -1;
                    if (ps > 0 && base >= 0 && !"finished".equals(type)) { tStart = ps; tBase = base; tEnd = code == 6 ? 45 : code == 7 ? 90 : code == 41 ? 105 : 120; } else tStart = 0;
                    if ("finished".equals(type)) { clock = k.lang.equals("en") ? "FT" : "انتهت"; ended = true; }
                    String lg = e.optJSONObject("tournament") != null ? e.getJSONObject("tournament").optString("name") : "";
                    final Cfg kk = k; final String hn = name(ht, k), an = name(at, k), ha = abbr(ht), aa = abbr(at), c2 = clock, lg2 = lg, hs2 = hs, as2 = as;
                    cur = id;
                    H.post(new Runnable() { public void run() { show(kk, hn, an, ha, aa, hs2, as2, c2, lg2); } });
                    // the events: only the new ones make an alert
                    JSONArray inc = new JSONObject(get(API + "event/" + id + "/incidents")).optJSONArray("incidents");
                    boolean first = !id.equals(seenFor);
                    if (first) { seen.clear(); seenFor = id; }
                    for (int i = inc == null ? -1 : inc.length() - 1; i >= 0; i--) {     // oldest first
                        JSONObject x = inc.getJSONObject(i);
                        String key = x.has("id") ? x.optString("id") : x.optString("incidentType") + x.optInt("time") + x.optInt("addedTime") + x.optString("text") + (x.optJSONObject("player") != null ? x.getJSONObject("player").optString("name") : "");
                        if (!seen.add(key) || first) continue;
                        incident(k, x, hn, an, hs, as);
                    }
                } catch (Throwable ignored) { }
                if (ended) { tStart = 0; nap(60000); H.post(new Runnable() { public void run() { hideAll(); } }); cur = null; break; }
                nap(3000);
                if (System.currentTimeMillis() - lastList > 15 * 60000L) break;    // look again which match is on (a later match of another team)
            }
        }
    }

    private static boolean follows(Cfg k, JSONObject e) {
        try {
            String[] n = { e.getJSONObject("homeTeam").optString("name"), e.getJSONObject("homeTeam").optString("shortName"), e.getJSONObject("awayTeam").optString("name"), e.getJSONObject("awayTeam").optString("shortName"),
                    e.getJSONObject("homeTeam").optString("id"), e.getJSONObject("awayTeam").optString("id") };
            for (String t : k.teams) for (String x : n) { String y = x.toLowerCase(Locale.ROOT).replace('-', ' '); if (y.length() > 0 && (y.equals(t) || (t.length() > 3 && y.contains(t)))) return true; }
        } catch (Throwable ignored) { }
        return false;
    }
    private static String score(JSONObject s) { return s == null ? "0" : String.valueOf(s.optInt("current", s.optInt("display", 0))); }
    private static String name(JSONObject t, Cfg k) {
        if ("ar".equals(k.lang)) {
            JSONObject f = t.optJSONObject("fieldTranslations"); JSONObject n = f == null ? null : f.optJSONObject("nameTranslation");
            String ar = n == null ? "" : n.optString("ar"); if (ar.length() > 0) return ar;
        }
        String s = t.optString("shortName"); return s.length() > 0 ? s : t.optString("name");
    }
    private static String abbr(JSONObject t) { String a = t.optString("nameCode"); return a.length() > 0 ? a : t.optString("name").length() > 3 ? t.optString("name").substring(0, 3).toUpperCase(Locale.ROOT) : t.optString("name"); }

    /** minute of play, counted from the start of the current half: 1st half code 6, 2nd 7, extra time 41/42 */
    private static int minute(JSONObject e, int code) {
        JSONObject t = e.optJSONObject("time"); if (t == null) return -1;
        long start = t.optLong("currentPeriodStartTimestamp", 0); if (start <= 0) return -1;
        int base = code == 6 ? 0 : code == 7 ? 45 : code == 41 ? 90 : code == 42 ? 105 : -1;
        if (base < 0) return -1;
        long sec = System.currentTimeMillis() / 1000 - start;
        return base + (int) Math.max(0, sec / 60) + 1;
    }
    private static String clockText(JSONObject e, int code, int m) {
        if (code == 31) return "استراحة";
        if (code == 33) return "قبل الإضافي";
        if (code == 50) return "ركلات ترجيح";
        if (m < 0) { JSONObject st = e.optJSONObject("status"); return st == null ? "" : st.optString("description"); }
        int end = code == 6 ? 45 : code == 7 ? 90 : code == 41 ? 105 : 120;
        return m > end ? end + "+" + (m - end) + "'" : m + "'";
    }

    private static void incident(Cfg k, JSONObject x, String hn, String an, String hs, String as) throws Exception {
        String type = x.optString("incidentType"), cls = x.optString("incidentClass");
        boolean home = x.optBoolean("isHome", true);
        String team = home ? hn : an, pl = x.optJSONObject("player") != null ? x.getJSONObject("player").optString("shortName", x.getJSONObject("player").optString("name")) : "";
        String when = x.has("time") ? x.optInt("time") + (x.optInt("addedTime", 0) > 0 ? "+" + x.optInt("addedTime") : "") + "'" : "";
        String ic = null, t1 = null, t2 = (pl.length() > 0 ? pl + " · " : "") + when;
        if ("goal".equals(type) && k.aGoal) { ic = "⚽"; t1 = ("ownGoal".equals(cls) ? "هدف عكسي! " : "penalty".equals(cls) ? "هدف من ضربة جزاء! " : "هدف! ") + team; t2 = hn + " " + x.optInt("homeScore", 0) + " - " + x.optInt("awayScore", 0) + " " + an + (pl.length() > 0 ? " · " + pl : "") + " · " + when; }
        else if ("card".equals(type) && k.aCard) { boolean red = "red".equals(cls) || "yellowRed".equals(cls); ic = red ? "🟥" : "🟨"; t1 = (red ? "طرد · " : "إنذار · ") + team; }
        else if ("varDecision".equals(type) && k.aVar) { ic = "📺"; t1 = "الفار · " + team; String d = x.optString("incidentClass"); t2 = (d.length() > 0 ? varText(d) + " · " : "") + when; }
        else if ("inGamePenalty".equals(type) && k.aGoal) { ic = "🎯"; t1 = ("missed".equals(cls) ? "ضاعت ضربة جزاء · " : "ضربة جزاء · ") + team; }
        else if ("substitution".equals(type) && k.aSub) { ic = "🔁"; t1 = "تبديل · " + team; JSONObject in = x.optJSONObject("playerIn"), out = x.optJSONObject("playerOut"); t2 = (in != null ? "دخل " + in.optString("shortName", in.optString("name")) : "") + (out != null ? " · طلع " + out.optString("shortName", out.optString("name")) : "") + " · " + when; }
        else if ("period".equals(type) && k.aPer) { String tx = x.optString("text"); ic = "⏱"; t1 = "HT".equals(tx) ? "نهاية الشوط الأول" : "FT".equals(tx) ? "نهاية المباراة" : "صافرة"; t2 = hn + " " + hs + " - " + as + " " + an; }
        else if ("injuryTime".equals(type) && k.aPer) { ic = "⏱"; t1 = "وقت بدل ضائع: " + x.optInt("length") + " دقائق"; t2 = ""; }
        if (ic == null) return;
        if (!"details".equals(k.mode) && !"⚽".equals(ic)) return;          // the small icon mode only tells about goals
        final String a = ic, b = t1, c = t2; final Cfg kk = k;
        H.post(new Runnable() { public void run() { alert(kk, a, b, c); } });
    }
    private static String varText(String c) {
        if (c.contains("goalAwarded")) return "هدف محتسب"; if (c.contains("goalNotAwarded")) return "هدف ملغي";
        if (c.contains("penaltyAwarded")) return "ضربة جزاء"; if (c.contains("penaltyNotAwarded")) return "لا ضربة جزاء";
        if (c.contains("redCard")) return "طرد"; return "مراجعة";
    }

    /* ---------------------------------------------------------------- drawing over the screen */
    private static FrameLayout box; private static TextView boxText, boxSub; private static View alertV;
    private static int dp(float v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, app.getResources().getDisplayMetrics()); }
    private static WindowManager wm() { return (WindowManager) app.getSystemService(Context.WINDOW_SERVICE); }
    private static WindowManager.LayoutParams lp(int grav, boolean wide) {
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(wide ? WindowManager.LayoutParams.MATCH_PARENT : WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
        p.gravity = grav; p.x = dp(24); p.y = dp(22); return p;
    }
    private static int grav(String pos) {
        switch (pos) {
            case "tr": return Gravity.TOP | Gravity.RIGHT; case "bl": return Gravity.BOTTOM | Gravity.LEFT; case "br": return Gravity.BOTTOM | Gravity.RIGHT;
            case "tc": return Gravity.TOP | Gravity.CENTER_HORIZONTAL; case "bc": return Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL; default: return Gravity.TOP | Gravity.LEFT;
        }
    }
    private static Typeface face(Cfg k) { return "light".equals(k.font) ? Typeface.create("sans-serif-light", Typeface.NORMAL) : "normal".equals(k.font) ? Typeface.DEFAULT : Typeface.DEFAULT_BOLD; }
    private static GradientDrawable bg(Cfg k, int color, int alpha) {
        GradientDrawable g = new GradientDrawable(); g.setColor(Color.argb(alpha, Color.red(color), Color.green(color), Color.blue(color)));
        g.setCornerRadius("pill".equals(k.shape) ? dp(40) : "card".equals(k.shape) ? dp(12) : dp(3));
        if (!"flat".equals(k.shape)) g.setStroke(dp(1.5f), Color.parseColor("#5538BDF8"));
        return g;
    }
    private static TextView tv(float sp, int color, Typeface f) { TextView t = new TextView(app); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); t.setTextColor(color); t.setTypeface(f); t.setSingleLine(true); t.setEllipsize(TextUtils.TruncateAt.END); return t; }

    private static String lastShown = "";
    /* the ticking clock: minute and second of the half, counted on the screen from the half's start time */
    private static volatile long tStart = 0; private static volatile int tBase = 0, tEnd = 45; private static String tMain = "";
    private static String tickText() {
        long sec = Math.max(0, System.currentTimeMillis() / 1000 - tStart);
        int m = tBase + (int) (sec / 60), s = (int) (sec % 60);
        String ss = (s < 10 ? "0" : "") + s;
        return m >= tEnd ? tEnd + "+" + (m - tEnd) + ":" + ss : m + ":" + ss;
    }
    private static final Runnable TICK = new Runnable() { public void run() {
        if (box == null || boxText == null || tStart <= 0) return;
        try { boxText.setText("⁧" + tMain + "⁩  ·  " + tickText()); } catch (Throwable ignored) { }
        H.postDelayed(this, 1000);
    } };
    static void show(Cfg k, String hn, String an, String ha, String aa, String hs, String as, String clock, String lg) {
        if (app == null || !Overlay.allowed(app)) return;
        boolean icon = !"details".equals(k.mode);
        String main = icon ? ha + "  " + hs + " - " + as + "  " + aa : hn + "  " + hs + " - " + as + "  " + an;
        String sig = k.pos + k.shape + k.font + k.mode + main + clock + lg;
        if (box != null && sig.equals(lastShown)) return;
        try {
            if (box == null || !(k.pos + k.shape + k.font + k.mode).equals(boxStyle)) { removeBox(); build(k); }
            lastShown = sig; tMain = main;
            boxText.setText("⁧" + main + "⁩  ·  " + (tStart > 0 ? tickText() : clock));
            H.removeCallbacks(TICK); if (tStart > 0) H.postDelayed(TICK, 1000);
            boxSub.setText(lg); boxSub.setVisibility(icon || lg.length() == 0 ? View.GONE : View.VISIBLE);
        } catch (Throwable ignored) { }
    }
    private static String boxStyle = "";
    private static void build(Cfg k) {
        boolean icon = !"details".equals(k.mode);
        box = new FrameLayout(app);
        LinearLayout col = new LinearLayout(app); col.setOrientation(LinearLayout.VERTICAL); col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setBackground(bg(k, Color.parseColor("#0B1220"), 225)); col.setPadding(dp(icon ? 14 : 18), dp(icon ? 6 : 9), dp(icon ? 14 : 18), dp(icon ? 6 : 9));
        boxText = tv(icon ? 15 : 18, Color.WHITE, face(k)); boxText.setTextDirection(View.TEXT_DIRECTION_RTL);
        boxSub = tv(12, Color.parseColor("#94A3B8"), Typeface.DEFAULT);
        col.addView(boxText); col.addView(boxSub);
        box.addView(col);
        wm().addView(box, lp(grav(k.pos), false));
        boxStyle = k.pos + k.shape + k.font + k.mode;
    }
    private static void removeBox() { H.removeCallbacks(TICK); if (box != null) { try { wm().removeView(box); } catch (Throwable ignored) { } box = null; lastShown = ""; } }
    private static void restyle() { if (box != null) { lastShown = ""; boxStyle = ""; } if (app != null && !cfg(app).on) hideAll(); }
    private static void hideSoon() { H.post(new Runnable() { public void run() { if (cur != null) { cur = null; hideAll(); } } }); }
    static void hideAll() { removeBox(); removeAlert(); }

    private static void removeAlert() { if (alertV != null) { try { wm().removeView(alertV); } catch (Throwable ignored) { } alertV = null; } }
    /** small alerts on the screen only: a bar at the bottom, a line that moves across, or a little icon by the score */
    static void alert(Cfg k, String ic, String t1, String t2) {
        if (app == null || !Overlay.allowed(app)) return;
        removeAlert();
        try {
            if ("ticker".equals(k.alert)) {
                FrameLayout strip = new FrameLayout(app); strip.setBackgroundColor(Color.parseColor("#E60B1220"));
                final TextView t = tv(19, Color.WHITE, face(k)); t.setText(ic + "  " + t1 + (t2.length() > 0 ? "   ·   " + t2 : "")); t.setPadding(0, dp(8), 0, dp(8));
                strip.addView(t, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER_VERTICAL | Gravity.LEFT));
                View acc = new View(app); acc.setBackgroundColor(Color.parseColor("#38BDF8")); strip.addView(acc, new FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP));
                WindowManager.LayoutParams p = lp(Gravity.BOTTOM, true); p.x = 0; p.y = 0;
                wm().addView(strip, p); alertV = strip;
                final int w = app.getResources().getDisplayMetrics().widthPixels;
                t.post(new Runnable() { public void run() {
                    ValueAnimator va = ValueAnimator.ofFloat(-t.getWidth(), w); va.setDuration(Math.max(7000, (w + t.getWidth()) * 9L)); va.setInterpolator(new LinearInterpolator());
                    va.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() { public void onAnimationUpdate(ValueAnimator a) { t.setTranslationX((Float) a.getAnimatedValue()); } });
                    va.start();
                } });
                later(Math.max(8000, (w + 1200) * 9L));
            } else if ("icon".equals(k.alert)) {
                LinearLayout b = new LinearLayout(app); b.setGravity(Gravity.CENTER_VERTICAL); b.setBackground(bg(k, Color.parseColor("#38BDF8"), 240)); b.setPadding(dp(12), dp(6), dp(14), dp(6));
                TextView a = tv(18, Color.parseColor("#04111F"), Typeface.DEFAULT_BOLD); a.setText(ic + " " + t1); b.addView(a);
                WindowManager.LayoutParams p = lp(grav(k.pos), false); p.y = dp(22) + dp(56);
                wm().addView(b, p); alertV = b; later(7000);
            } else {
                LinearLayout b = new LinearLayout(app); b.setOrientation(LinearLayout.HORIZONTAL); b.setGravity(Gravity.CENTER_VERTICAL); b.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
                b.setBackground(bg(k, Color.parseColor("#0B1220"), 240)); b.setPadding(dp(18), dp(10), dp(18), dp(10));
                TextView i = tv(26, Color.WHITE, Typeface.DEFAULT); i.setText(ic); b.addView(i);
                LinearLayout c = new LinearLayout(app); c.setOrientation(LinearLayout.VERTICAL); c.setPadding(dp(14), 0, dp(4), 0);
                TextView a = tv(18, Color.WHITE, face(k)); a.setText(t1); c.addView(a);
                if (t2.length() > 0) { TextView s = tv(14, Color.parseColor("#94A3B8"), Typeface.DEFAULT); s.setText(t2); c.addView(s); }
                b.addView(c);
                WindowManager.LayoutParams p = lp(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL, false); p.y = dp(40);
                wm().addView(b, p); alertV = b;
                b.setAlpha(0f); b.setTranslationY(dp(30)); b.animate().alpha(1f).translationY(0).setDuration(250).start();
                later(7000);
            }
        } catch (Throwable ignored) { }
    }
    private static Runnable alertOff;
    private static void later(long ms) {
        if (alertOff != null) H.removeCallbacks(alertOff);
        final View v = alertV;
        alertOff = new Runnable() { public void run() { if (alertV == v) removeAlert(); } };
        H.postDelayed(alertOff, ms);
    }

    /* ---------------------------------------------------------------- net */
    private static void nap(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { } }
    static String get(String url) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setConnectTimeout(8000); con.setReadTimeout(8000); con.setUseCaches(false);
        con.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36");
        con.setRequestProperty("Accept", "application/json"); con.setRequestProperty("Cache-Control", "no-cache");
        try (BufferedReader r = new BufferedReader(new InputStreamReader(con.getInputStream(), StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder(); String line; while ((line = r.readLine()) != null) sb.append(line); return sb.toString();
        } finally { con.disconnect(); }
    }
}
