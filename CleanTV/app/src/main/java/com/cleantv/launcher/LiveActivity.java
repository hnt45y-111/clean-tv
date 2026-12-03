package com.cleantv.launcher;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.BaseAdapter;
import android.widget.ListView;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackParameters;
import androidx.media3.common.Tracks;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.VideoSize;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.common.text.CueGroup;
import androidx.media3.ui.SubtitleView;
import androidx.media3.ui.CaptionStyleCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.ArrayList;
import java.util.List;

/**
 * «قنواتي»: full-screen live player. Up / down (or channel up / down) switches the channel, OK shows the info bar again,
 * Back returns to the launcher. The info bar (logo, name, quality) runs edge to edge along the bottom and hides 4 seconds
 * after the channel starts playing. ExoPlayer plays every kind of HLS stream the same on every TV box.
 */
public class LiveActivity extends Activity {
    /** the channel pack handed over by the page (a static field: big lists do not fit an Intent) */
    static volatile String PACK = null;
    /** the screen that is playing now, so the linked TV of «مشاهدة جماعية» can change its channel or pause it */
    static volatile LiveActivity NOW = null;
    private boolean quietSend = false;
    static void fromParty(final android.content.Context c, final JSONObject m) {
        final String t = m.optString("t");
        final String who = m.optString("from", "الشاشة الثانية");
        if ("hello".equals(t)) { MainActivity.js("window.toastMsg && toastMsg(" + JSONObject.quote("🎉 " + who + " انضم للمشاهدة الجماعية") + ")"); return; }
        new Handler(Looper.getMainLooper()).post(new Runnable() { public void run() {
            LiveActivity a = NOW;
            if ("start".equals(t)) {
                PACK = m.optString("pack");
                android.content.Intent i = new android.content.Intent(c, LiveActivity.class).putExtra("idx", m.optInt("idx")).putExtra("party", who)
                        .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(i);
            } else if (a != null && "zap".equals(t)) { a.quietSend = true; a.play(m.optInt("idx")); a.toastParty(who + " بدّل القناة"); }
            else if (a != null && a.player != null && "pause".equals(t)) { a.player.setPlayWhenReady(!m.optBoolean("on")); a.toastParty(who + (m.optBoolean("on") ? " وقّف مؤقتاً" : " كمّل التشغيل")); }
            else if (a != null && a.player != null && "seek".equals(t)) a.player.seekTo(m.optLong("pos"));
        } });
    }
    private void toastParty(String s) { if (state != null) { state.setText("🎉 " + s); h.postDelayed(new Runnable() { public void run() { if (state.getText().toString().startsWith("🎉")) state.setText(""); } }, 3000); } }
    private void partySend(String t, Object k, Object v) {
        if (!Party.on(this)) return;
        try { JSONObject o = new JSONObject().put("t", t); if (k != null) o.put((String) k, v); Party.send(this, o); } catch (Throwable ignored) { }
    }
    private static final int INK = Color.parseColor("#000000"), IVORY = Color.parseColor("#FFFFFF"), COPPER = Color.parseColor("#FA0023"), CHROME = Color.parseColor("#A3A3A3");
    private final List<String> names = new ArrayList<>(), urls = new ArrayList<>(), ids = new ArrayList<>(), subs = new ArrayList<>(), refs = new ArrayList<>(), uas = new ArrayList<>(), logos = new ArrayList<>();
    private DefaultHttpDataSource.Factory httpFactory;
    private int idx, failed;
    private ExoPlayer player;
    private LinearLayout panel;
    private FrameLayout logoBox;
    private ImageView logo;
    private TextView mono, nameV, subV, qualV, numV, state;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable hide = new Runnable() { public void run() {
        if (vod && player != null && !player.getPlayWhenReady()) return;      // paused: the bar stays
        ctl = -1; if (vod && ctlRow != null) updCtl();
        if (topBar != null) topBar.animate().alpha(0f).setDuration(300).withEndAction(new Runnable() { public void run() { topBar.setVisibility(View.GONE); } }).start();
        panel.animate().alpha(0f).translationY(dp(24)).setDuration(300).withEndAction(new Runnable() { public void run() { panel.setVisibility(View.GONE); } }).start(); } };
    private float d;
    private final List<Boolean> yts = new ArrayList<>();
    private final List<String> fNames = new ArrayList<>();
    private final List<int[]> fIdx = new ArrayList<>();
    private boolean vod;      // a film or episode: seek and pause instead of zapping
    private int curFolder, selFolder, chSel, focusCol, downHandled = -1;
    private boolean panelOpen;
    private FrameLayout root;
    private SurfaceView sv;
    private SubtitleView ccView;
    private WebView yt;
    private String ytWatch;
    private boolean ytFell;
    private LinearLayout listPanel;
    private ListView fList, cList;
    private View vDiv;
    private TextView listTitle, listHint;
    private int mode;                 // 0 no list, 1 channels (right arrow), 2 folders (left arrow)
    private boolean foChOpen;         // in the folders list: a folder was chosen and its channels are showing
    private BaseAdapter fAd, cAd;
    private final android.util.LruCache<String, Bitmap> logoCache = new android.util.LruCache<>(120);

    private int dp(int v) { return Math.round(v * d); }

    private TextView tv(float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setTextSize(sp); t.setTextColor(color); t.setIncludeFontPadding(false);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        d = getResources().getDisplayMetrics().density;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try {
            String raw = PACK != null ? PACK : getIntent().getStringExtra("list");
            raw = raw == null ? "[]" : raw.trim();
            JSONArray a, fo = null;
            if (raw.startsWith("{")) {
                JSONObject ob = new JSONObject(raw); a = ob.getJSONArray("list"); fo = ob.optJSONArray("folders"); curFolder = ob.optInt("fold", 0); vod = ob.optInt("vod", 0) == 1;
                packTitle = ob.optString("title");
                JSONObject x = ob.optJSONObject("xt"); if (x != null) { xtH = x.optString("h"); xtU = x.optString("u"); xtP = x.optString("p"); }
            }
            else a = new JSONArray(raw);
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                names.add(o.optString("n")); urls.add(o.optString("u")); ids.add(o.optString("i")); subs.add(o.optString("s")); refs.add(o.optString("r")); uas.add(o.optString("ua")); logos.add(o.optString("l")); yts.add(o.optBoolean("yt"));
                nos.add(o.optInt("no", 0)); sids.add(o.optString("sid")); imgs.add(o.optString("img")); favs.add(o.optInt("f", 0) == 1);
            }
            if (fo != null) for (int k = 0; k < fo.length(); k++) {
                JSONObject f = fo.getJSONObject(k); JSONArray ix = f.optJSONArray("idx"); if (ix == null) continue;
                int[] tmp = new int[ix.length()]; int c = 0;
                for (int q = 0; q < ix.length(); q++) { int v = ix.optInt(q, -1); if (v >= 0 && v < urls.size()) tmp[c++] = v; }
                if (c == 0) continue;
                fNames.add(f.optString("n")); fIdx.add(java.util.Arrays.copyOf(tmp, c));
            }
            if (fNames.isEmpty()) { int[] all = new int[urls.size()]; for (int i = 0; i < all.length; i++) all[i] = i; fNames.add("كل القنوات"); fIdx.add(all); curFolder = 0; }
            curFolder = Math.max(0, Math.min(fNames.size() - 1, curFolder));
        } catch (Throwable t) { finish(); return; }
        if (urls.isEmpty()) { finish(); return; }
        idx = Math.max(0, Math.min(urls.size() - 1, getIntent().getIntExtra("idx", 0)));

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        sv = new SurfaceView(this);
        arf = new androidx.media3.ui.AspectRatioFrameLayout(this);
        arf.addView(sv, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        root.addView(arf, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        try { aspectMode = Media.prefs(this).getInt("aspect", 0); } catch (Throwable ignored) { }
        applyAspect();
        ccView = new SubtitleView(this);
        ccView.setApplyEmbeddedStyles(false);
        ccView.setStyle(new CaptionStyleCompat(IVORY, Color.parseColor("#AA000000"), Color.TRANSPARENT, CaptionStyleCompat.EDGE_TYPE_OUTLINE, Color.BLACK, null));
        root.addView(ccView, new FrameLayout.LayoutParams(-1, -1));
        applyQuietMode();

        buildOsd();
        buildListPanel();
        setContentView(root);

        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(12000).setReadTimeoutMs(12000)
                .setUserAgent("Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/120 Safari/537.36");
        httpFactory = http;
        player = new ExoPlayer.Builder(this).setMediaSourceFactory(new DefaultMediaSourceFactory(this).setDataSourceFactory(http)).build();
        player.setVideoSurfaceView(sv);
        player.addListener(new Player.Listener() {
            @Override public void onPlaybackStateChanged(int s) {
                if (s == Player.STATE_BUFFERING) state.setText("جاري التحميل…");
                else if (s == Player.STATE_ENDED && vod) {
                    if (idx < urls.size() - 1) play(idx + 1); else { state.setText("انتهى"); showPanel(0); }
                }
                else if (s == Player.STATE_READY) {
                    state.setText(""); failed = 0; updBadges();
                    // the bar stays 4 seconds after the picture starts, then goes away
                    h.removeCallbacks(hide); h.postDelayed(hide, 4000);
                }
            }
            @Override public void onCues(CueGroup cueGroup) { ccView.setCues(cueGroup.cues); }
            @Override public void onVideoSizeChanged(VideoSize v) {
                int hgt = v.height;
                if (hgt <= 0) return;
                vidAspect = v.width * v.pixelWidthHeightRatio / hgt; applyAspect();
                qualV.setText(qName(hgt) + " " + hgt + "p"); updBadges();
            }
            @Override public void onTracksChanged(Tracks t) { updBadges(); if (sheetOpen) fillSheet(false); }
            @Override public void onIsPlayingChanged(boolean playing) { if (vod) { updCtl(); if (!playing) showPanel(0); else { h.removeCallbacks(hide); h.postDelayed(hide, 4000); } } }
            @Override public void onPlayerError(PlaybackException e) {
                failed++;
                state.setText("هذي القناة ما اشتغلت الآن (" + why(e) + "). جرّب قناة ثانية بالأسهم");
                showPanel(8000);
                if (failed < 2) h.postDelayed(new Runnable() { public void run() { quietSend = true; play(idx); } }, 2500);
            }
        });
        applyQuietMode();
        h.postDelayed(quietTick, 5 * 60000);
        NOW = this;
        String partyFrom = getIntent().getStringExtra("party");
        quietSend = true;      // the first channel was already announced by the page (or came from the other TV)
        if (partyFrom != null) toastParty(partyFrom + " شغّل هذا الآن");
        play(idx);
    }

    private final Runnable quietTick = new Runnable() { public void run() { applyQuietMode(); h.postDelayed(this, 5 * 60000); } };
    /** after the user's chosen hour at night, the sound drops on its own and subtitles grow — quiet, on by default off unless the phone app turned it on */
    private void applyQuietMode() {
        try {
            android.content.SharedPreferences p = Media.prefs(this);
            boolean on = p.getString("quietOn", "0").equals("1");
            int from = Integer.parseInt(p.getString("quietHour", "23")), to = Integer.parseInt(p.getString("quietEndHour", "7"));
            int hr = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY);
            boolean quiet = on && (from <= to ? (hr >= from && hr < to) : (hr >= from || hr < to));
            ccView.setFractionalTextSize(SubtitleView.DEFAULT_TEXT_SIZE_FRACTION * ccScale() * (quiet ? 1.6f : 1f));
            if (quiet && player != null) player.setVolume(0.45f);
            else if (player != null) player.setVolume(1f);
        } catch (Throwable ignored) { }
    }

    /** the reason in a few words, so that a channel that does not play can be told apart: blocked, gone, no internet... */
    private static String why(PlaybackException e) {
        Throwable c = e.getCause();
        while (c != null) {
            if (c instanceof HttpDataSource.InvalidResponseCodeException) {
                int code = ((HttpDataSource.InvalidResponseCodeException) c).responseCode;
                return code == 403 || code == 451 ? "الخادم رفض الطلب " + code + "، غالباً محجوبة خارج بلدها" : code == 404 || code == 410 ? "الرابط ما عاد موجود " + code : "رد الخادم " + code;
            }
            if (c instanceof java.net.UnknownHostException) return "ما لگيت عنوان الخادم";
            if (c instanceof java.net.SocketTimeoutException) return "الخادم تأخر بالرد";
            if (c instanceof javax.net.ssl.SSLException) return "مشكلة شهادة الأمان";
            c = c.getCause();
        }
        return e.getErrorCodeName();
    }

    private void loadRemoteLogo(final String url, final int forIdx) {
        new Thread(new Runnable() { public void run() {
            try (InputStream in = new java.net.URL(url).openStream()) {
                final Bitmap bm = BitmapFactory.decodeStream(in);
                if (bm != null) h.post(new Runnable() { public void run() { if (idx == forIdx) logo.setImageBitmap(bm); } });
            } catch (Throwable ignored) { }
        } }).start();
    }

    private void showPanel(long ms) {
        h.removeCallbacks(hide);
        panel.animate().cancel();
        if (panel.getVisibility() != View.VISIBLE || panel.getAlpha() < 1f) { panel.setAlpha(0f); panel.setTranslationY(dp(24)); }
        panel.setVisibility(View.VISIBLE);
        if (topBar != null) { topBar.animate().cancel(); topBar.setVisibility(View.VISIBLE); topBar.animate().alpha(1f).setDuration(260).start(); }
        panel.animate().alpha(1f).translationY(0f).setDuration(260).setInterpolator(new android.view.animation.DecelerateInterpolator(1.6f)).start();
        if (ms > 0) h.postDelayed(hide, ms);
    }

    private void play(int i) {
        if (urls.isEmpty()) return;
        if (vod) saveVodPos();    // a film or episode: keep exactly where this one stopped before switching away
        idx = (i + urls.size()) % urls.size();
        if (quietSend) quietSend = false; else if (player != null) partySend("zap", "idx", idx);
        // the last folder and channel are kept, so the next start opens on them
        try { Media.prefs(this).edit().putString("liveLast", new JSONObject().put("f", fNames.get(curFolder)).put("k", urls.get(idx) + "|" + names.get(idx)).toString()).apply(); } catch (Throwable ignored) { }
        fillOsd();
        // some free streams only play with the broadcaster's own referrer / user agent
        java.util.Map<String, String> hd = new java.util.HashMap<>();
        if (refs.get(idx).length() > 0) hd.put("Referer", refs.get(idx));
        httpFactory.setDefaultRequestProperties(hd);
        httpFactory.setUserAgent(uas.get(idx).length() > 0 ? uas.get(idx) : "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/120 Safari/537.36");
        showPanel(0);          // stays until the picture is playing, then 4 more seconds
        state.setText("جاري التحميل…");
        if (yts.get(idx)) { playYT(urls.get(idx), idx); return; }
        hideYT();
        player.setMediaItem(MediaItem.fromUri(urls.get(idx)));
        player.prepare();
        if (vod) {
            long saved = Media.prefs(this).getLong(vodKey(urls.get(idx)), 0);
            if (saved > 4000) { player.seekTo(saved); state.setText("إكمال من حيث وقفت…"); }
        }
        player.setPlayWhenReady(true);
        if (speed != 1f) player.setPlaybackParameters(new PlaybackParameters(speed));
        if (vod) { h.removeCallbacks(vodPosTick); h.postDelayed(vodPosTick, 5000); h.removeCallbacks(vodTick); h.post(vodTick); }
    }

    private String vodKey(String url) { return "vodPos|" + url.hashCode(); }
    /** every film/episode remembers exactly where it stopped, so the next open picks up there — even after the TV was off for hours */
    private void saveVodPos() {
        try {
            if (player == null || idx < 0 || idx >= urls.size()) return;
            long pos = player.getCurrentPosition(), dur = player.getDuration();
            String k = vodKey(urls.get(idx));
            if (dur > 0) Media.prefs(this).edit().putLong("vodDur|" + urls.get(idx).hashCode(), dur).apply();
            if (pos > 4000 && (dur <= 0 || pos < dur - 15000)) Media.prefs(this).edit().putLong(k, pos).apply();
            else Media.prefs(this).edit().remove(k).apply();   // finished (or barely started): nothing to resume
        } catch (Throwable ignored) { }
    }
    private final Runnable vodPosTick = new Runnable() { public void run() { if (vod) { saveVodPos(); h.postDelayed(this, 5000); } } };

    private static int posIn(int[] a, int ch) { for (int i = 0; i < a.length; i++) if (a[i] == ch) return i; return -1; }

    private void zap(int dir) {
        int[] a = fIdx.get(curFolder);
        int p = posIn(a, idx); if (p < 0) p = 0;
        failed = 0;
        play(a[(p + dir + a.length) % a.length]);
    }

    // ---------------------------------------------------------------- the channel list (OK on a channel)
    private Typeface kufi, plexB, plexR;
    private Typeface font(String file, Typeface fallback) {
        try { return Typeface.createFromAsset(getAssets(), "fonts/" + file); } catch (Throwable t) { return fallback; }
    }
    private TextView ptv(float sp, int color, Typeface tf) {
        TextView t = new TextView(this);
        t.setTextSize(sp); t.setTextColor(color); t.setIncludeFontPadding(false); t.setTypeface(tf);
        return t;
    }
    /** flat dark rows like the page: no border at rest, a lighter pill when chosen, a white ring on focus */
    private GradientDrawable cardBg(boolean focused, boolean selected, int radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(focused ? Color.parseColor("#2E2E2E") : selected ? Color.parseColor("#262626") : Color.parseColor("#141414"));
        g.setCornerRadius(dp(radiusDp));
        if (focused) g.setStroke(dp(2), IVORY); else g.setStroke(0, Color.TRANSPARENT);
        return g;
    }

    private Bitmap logoFor(String id) {
        if (id == null || id.length() == 0) return null;
        Bitmap b = logoCache.get(id);
        if (b != null) return b;
        try (InputStream in = getAssets().open("logos/" + id + ".png")) {
            BitmapFactory.Options o = new BitmapFactory.Options(); o.inSampleSize = 2;
            b = BitmapFactory.decodeStream(in, null, o);
            if (b != null) logoCache.put(id, b);
        } catch (Throwable ignored) { }
        return b;
    }

    private static int tintOf(String s) {
        int h = 7; for (int i = 0; i < s.length(); i++) h = (h * 31 + s.charAt(i)) % 360;
        return Color.HSVToColor(new float[] { h, 0.30f, 0.30f });
    }

    private ListView newList() {
        ListView lv = new ListView(this);
        lv.setDivider(null); lv.setSelector(new ColorDrawable(Color.TRANSPARENT)); lv.setFocusable(false);
        lv.setVerticalScrollBarEnabled(false); lv.setOverScrollMode(View.OVER_SCROLL_NEVER); lv.setCacheColorHint(0);
        return lv;
    }

    private TextView listCount;

    private void buildListPanel() {
        kufi = font("ReemKufi.ttf", Typeface.DEFAULT_BOLD);
        plexB = font("PlexArabic-SemiBold.ttf", Typeface.DEFAULT_BOLD);
        plexR = font("PlexArabic-Regular.ttf", Typeface.DEFAULT);
        int pw = Math.round(getResources().getDisplayMetrics().widthPixels * 0.36f);
        listPanel = new LinearLayout(this);
        listPanel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable pbg = new GradientDrawable(); pbg.setColor(Color.parseColor("#F7050505")); pbg.setCornerRadius(dp(32));
        listPanel.setBackground(pbg); listPanel.setElevation(dp(14));
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setPadding(dp(28), dp(26), dp(28), dp(12));
        TextView title = ptv(30, IVORY, plexB); title.setText("قنواتي"); listTitle = title;
        listCount = ptv(14, CHROME, plexR);
        LinearLayout.LayoutParams cl = new LinearLayout.LayoutParams(-2, -2); cl.topMargin = dp(6);
        head.addView(title); head.addView(listCount, cl);
        listPanel.addView(head, new LinearLayout.LayoutParams(-1, -2));
        LinearLayout cols = new LinearLayout(this);
        cols.setOrientation(LinearLayout.HORIZONTAL);
        cols.setPadding(dp(14), 0, dp(14), 0);
        fList = newList(); cList = newList();
        // right to left: the channels first (towards the middle of the screen), then the divider, then the folders (at the edge)
        cols.addView(cList, new LinearLayout.LayoutParams(0, -1, 0.6f));
        vDiv = new View(this); vDiv.setBackgroundColor(Color.parseColor("#262626"));
        LinearLayout.LayoutParams vp = new LinearLayout.LayoutParams(dp(1), -1); vp.setMargins(dp(8), dp(4), dp(8), dp(4));
        cols.addView(vDiv, vp);
        cols.addView(fList, new LinearLayout.LayoutParams(0, -1, 0.4f));
        listPanel.addView(cols, new LinearLayout.LayoutParams(-1, 0, 1f));
        listHint = ptv(13, CHROME, plexR);
        listHint.setPadding(dp(26), dp(10), dp(26), dp(14));
        listPanel.addView(listHint, new LinearLayout.LayoutParams(-1, -2));
        listPanel.setVisibility(View.GONE);
        FrameLayout.LayoutParams lpp = new FrameLayout.LayoutParams(pw, -1, Gravity.START); lpp.setMargins(dp(14), dp(14), dp(14), dp(14));
        root.addView(listPanel, lpp);

        fAd = new BaseAdapter() {
            public int getCount() { return fNames.size(); }
            public Object getItem(int p) { return null; }
            public long getItemId(int p) { return p; }
            public View getView(int p, View v, ViewGroup g) {
                LinearLayout r;
                if (v == null) {
                    r = new LinearLayout(LiveActivity.this); r.setGravity(Gravity.CENTER_VERTICAL);
                    r.setPadding(dp(4), dp(2), dp(4), dp(2));
                    LinearLayout card = new LinearLayout(LiveActivity.this); card.setGravity(Gravity.CENTER_VERTICAL);
                    View bar = new View(LiveActivity.this); card.addView(bar, new LinearLayout.LayoutParams(dp(5), dp(26)));
                    TextView t = ptv(17, IVORY, plexB); t.setPadding(dp(12), dp(13), dp(8), dp(13));
                    card.addView(t, new LinearLayout.LayoutParams(0, -2, 1f));
                    r.addView(card, new LinearLayout.LayoutParams(-1, -2));
                } else r = (LinearLayout) v;
                LinearLayout card = (LinearLayout) r.getChildAt(0);
                View bar = card.getChildAt(0); TextView t = (TextView) card.getChildAt(1);
                boolean sel = p == selFolder, foc = sel && focusCol == 0;
                t.setText(fNames.get(p)); t.setTextColor(sel ? IVORY : Color.parseColor("#D0D0D0"));
                bar.setBackgroundColor(Color.TRANSPARENT);
                GradientDrawable bg = cardBg(foc, sel, 22);
                if (!sel) { bg.setColor(Color.TRANSPARENT); bg.setStroke(0, Color.TRANSPARENT); }
                card.setBackground(bg);
                return r;
            }
        };
        fList.setAdapter(fAd);

        cAd = new BaseAdapter() {
            public int getCount() { return fIdx.get(selFolder).length; }
            public Object getItem(int p) { return null; }
            public long getItemId(int p) { return p; }
            public View getView(int p, View v, ViewGroup g) {
                LinearLayout r;
                if (v == null) {
                    r = new LinearLayout(LiveActivity.this); r.setPadding(dp(5), dp(4), dp(5), dp(4));
                    LinearLayout card = new LinearLayout(LiveActivity.this); card.setGravity(Gravity.CENTER_VERTICAL); card.setPadding(dp(12), dp(10), dp(14), dp(10));
                    FrameLayout box = new FrameLayout(LiveActivity.this);
                    TextView m = ptv(19, IVORY, kufi); m.setGravity(Gravity.CENTER); box.addView(m, new FrameLayout.LayoutParams(-1, -1));
                    ImageView im = new ImageView(LiveActivity.this); im.setScaleType(ImageView.ScaleType.FIT_CENTER); im.setPadding(dp(6), dp(6), dp(6), dp(6)); box.addView(im, new FrameLayout.LayoutParams(-1, -1));
                    LinearLayout.LayoutParams bl = new LinearLayout.LayoutParams(dp(58), dp(58)); bl.setMarginEnd(dp(14)); card.addView(box, bl);
                    LinearLayout col = new LinearLayout(LiveActivity.this); col.setOrientation(LinearLayout.VERTICAL);
                    TextView n = ptv(20, IVORY, plexB); n.setSingleLine(true); n.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    TextView sb = ptv(13, CHROME, plexR); sb.setSingleLine(true); sb.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    LinearLayout.LayoutParams sl = new LinearLayout.LayoutParams(-2, -2); sl.topMargin = dp(4);
                    col.addView(n); col.addView(sb, sl);
                    card.addView(col, new LinearLayout.LayoutParams(0, -2, 1f));
                    TextView live = ptv(12, IVORY, plexB); live.setText("يعرض الآن"); live.setPadding(dp(10), dp(4), dp(10), dp(4));
                    GradientDrawable lb = new GradientDrawable(); lb.setColor(COPPER); lb.setCornerRadius(dp(40)); live.setBackground(lb);
                    card.addView(live);
                    r.addView(card, new LinearLayout.LayoutParams(-1, -2));
                } else r = (LinearLayout) v;
                int ch = fIdx.get(selFolder)[p];
                LinearLayout card = (LinearLayout) r.getChildAt(0);
                FrameLayout box = (FrameLayout) card.getChildAt(0);
                TextView m = (TextView) box.getChildAt(0); ImageView im = (ImageView) box.getChildAt(1);
                LinearLayout col = (LinearLayout) card.getChildAt(1);
                String nm = names.get(ch);
                String ini = nm.replaceFirst("^ال", "").replace(" ", "");
                m.setText(ini.substring(0, Math.min(2, ini.length())));
                Bitmap lg = logoOf(ch, new Runnable() { public void run() { if (!listRedrawQueued) { listRedrawQueued = true; h.postDelayed(listRedraw, 250); } } });
                GradientDrawable bb = new GradientDrawable(); bb.setCornerRadius(dp(16)); bb.setColor(lg != null ? Color.parseColor("#1E1E22") : tintOf(nm)); box.setBackground(bb);
                int cno = nos.get(ch);
                if (cno > 0) { String sub0 = subs.get(ch); ((TextView) col.getChildAt(1)).setText(cno + "  ·  " + sub0); }
                im.setImageBitmap(lg);
                ((TextView) col.getChildAt(0)).setText(nm);
                if (cno <= 0) ((TextView) col.getChildAt(1)).setText(subs.get(ch));
                card.getChildAt(2).setVisibility(ch == idx ? View.VISIBLE : View.GONE);
                card.setBackground(cardBg(focusCol == 1 && p == chSel, p == chSel, 22));
                return r;
            }
        };
        cList.setAdapter(cAd);
    }

    private void scrollList(final ListView lv, final int pos) {
        lv.post(new Runnable() { public void run() { lv.setSelectionFromTop(Math.max(0, pos), Math.max(0, lv.getHeight() / 3)); } });
    }

    private void refreshPanel() {
        listCount.setText(mode == 2 && !foChOpen ? fNames.size() + " مجلد" : fNames.get(selFolder) + " · " + fIdx.get(selFolder).length + " قناة");
        fAd.notifyDataSetChanged(); cAd.notifyDataSetChanged();
    }

    /* right arrow: the channels of the folder that is playing, as a list on the right.
       left arrow: all the folders on the left; choosing one shows its channels next to it. OK only chooses. */
    private void layoutPanel() {
        int w = getResources().getDisplayMetrics().widthPixels;
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) listPanel.getLayoutParams();
        LinearLayout.LayoutParams fl = (LinearLayout.LayoutParams) fList.getLayoutParams(), cl = (LinearLayout.LayoutParams) cList.getLayoutParams();
        if (mode == 1) {
            lp.gravity = Gravity.START; lp.width = Math.round(w * 0.34f);
            fList.setVisibility(View.GONE); vDiv.setVisibility(View.GONE); cList.setVisibility(View.VISIBLE); cl.weight = 1f;
            listTitle.setText("القنوات"); listHint.setText("▲ ▼ تنقل · OK تشغيل القناة · رجوع للإغلاق");
        } else {
            lp.gravity = Gravity.END; lp.width = Math.round(w * (foChOpen ? 0.62f : 0.27f));
            fList.setVisibility(View.VISIBLE); vDiv.setVisibility(foChOpen ? View.VISIBLE : View.GONE); cList.setVisibility(foChOpen ? View.VISIBLE : View.GONE);
            fl.weight = foChOpen ? 0.4f : 1f; cl.weight = 0.6f;
            listTitle.setText("المجلدات"); listHint.setText(foChOpen ? "▲ ▼ تنقل · OK تشغيل · ► القنوات ◄ المجلدات · رجوع" : "▲ ▼ تنقل · OK اختيار المجلد · رجوع للإغلاق");
        }
        listPanel.setLayoutParams(lp); fList.setLayoutParams(fl); cList.setLayoutParams(cl);
        pip(true);
    }

    /** while a list is open the picture keeps playing in the free corner instead of hiding behind the list */
    private View pipFrame;
    private void pip(boolean on) {
        if (sv == null) return;
        if (pipFrame == null) {
            pipFrame = new View(this);
            GradientDrawable g = new GradientDrawable(); g.setColor(Color.BLACK); g.setStroke(dp(3), COPPER); g.setCornerRadius(dp(14));
            pipFrame.setBackground(g); pipFrame.setVisibility(View.GONE);
            root.addView(pipFrame, 0, new FrameLayout.LayoutParams(1, 1));
        }
        View[] vs = yt != null && yt.getVisibility() == View.VISIBLE ? new View[]{ arf, ccView, yt } : new View[]{ arf, ccView };
        if (!on || !panelOpen) {
            for (View v : vs) v.setLayoutParams(new FrameLayout.LayoutParams(-1, -1));
            pipFrame.setVisibility(View.GONE); return;
        }
        int w = getResources().getDisplayMetrics().widthPixels;
        float used = mode == 1 ? 0.34f : (foChOpen ? 0.62f : 0.27f);
        int bw = Math.round(w * (1f - used) * 0.86f), bh = bw * 9 / 16, m = dp(28);
        int grav = (mode == 1 ? Gravity.END : Gravity.START) | Gravity.CENTER_VERTICAL;
        for (View v : vs) { FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(bw, bh, grav); p.setMarginStart(m); p.setMarginEnd(m); v.setLayoutParams(p); }
        FrameLayout.LayoutParams fp = new FrameLayout.LayoutParams(bw + dp(12), bh + dp(12), grav); fp.setMarginStart(m - dp(6)); fp.setMarginEnd(m - dp(6));
        pipFrame.setLayoutParams(fp); pipFrame.setVisibility(View.VISIBLE);
    }

    private void openChannels() {
        mode = 1; panelOpen = true; selFolder = curFolder; focusCol = 1; foChOpen = false;
        chSel = Math.max(0, posIn(fIdx.get(selFolder), idx));
        h.removeCallbacks(hide); panel.setVisibility(View.GONE); if (topBar != null) topBar.setVisibility(View.GONE);
        layoutPanel(); slideIn();
        refreshPanel(); scrollList(cList, chSel);
    }

    private void openFolders() {
        mode = 2; panelOpen = true; selFolder = curFolder; focusCol = 0; foChOpen = false;
        chSel = Math.max(0, posIn(fIdx.get(selFolder), idx));
        h.removeCallbacks(hide); panel.setVisibility(View.GONE); if (topBar != null) topBar.setVisibility(View.GONE);
        layoutPanel(); slideIn();
        refreshPanel(); scrollList(fList, selFolder);
    }

    /** the sheet glides in from the edge it belongs to (transform + alpha only, smooth on weak boxes) */
    private void slideIn() {
        int w = ((FrameLayout.LayoutParams) listPanel.getLayoutParams()).width;
        listPanel.animate().cancel();
        listPanel.setVisibility(View.VISIBLE);
        listPanel.setAlpha(0f); listPanel.setTranslationX((mode == 1 ? 1 : -1) * Math.min(w, dp(120)));
        listPanel.animate().alpha(1f).translationX(0f).setDuration(240).setInterpolator(new android.view.animation.DecelerateInterpolator(1.8f)).start();
    }

    private void closePanel() {
        panelOpen = false; int was = mode; mode = 0; foChOpen = false;
        listPanel.animate().cancel(); pip(false);
        listPanel.animate().alpha(0f).translationX((was == 1 ? 1 : -1) * dp(60)).setDuration(180).withEndAction(new Runnable() { public void run() { if (!panelOpen) listPanel.setVisibility(View.GONE); } }).start();
    }

    private boolean panelKey(int code) {
        int[] cur = fIdx.get(selFolder);
        switch (code) {
            case KeyEvent.KEYCODE_BACK:
                if (mode == 2 && foChOpen) { foChOpen = false; focusCol = 0; layoutPanel(); refreshPanel(); scrollList(fList, selFolder); }
                else closePanel();
                return true;
            case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_DPAD_DOWN: {
                int dir = code == KeyEvent.KEYCODE_DPAD_DOWN ? 1 : -1;
                if (focusCol == 0) {
                    int n = Math.max(0, Math.min(fNames.size() - 1, selFolder + dir));
                    if (n != selFolder) { selFolder = n; chSel = Math.max(0, posIn(fIdx.get(n), idx)); refreshPanel(); scrollList(fList, selFolder); if (foChOpen) scrollList(cList, chSel); }
                } else {
                    chSel = Math.max(0, Math.min(cur.length - 1, chSel + dir)); refreshPanel(); scrollList(cList, chSel);
                }
                return true;
            }
            case KeyEvent.KEYCODE_DPAD_RIGHT:      // folders sit on the left, their channels on the right of them
                if (mode == 2 && foChOpen && focusCol == 0 && cur.length > 0) { focusCol = 1; refreshPanel(); }
                return true;
            case KeyEvent.KEYCODE_DPAD_LEFT:
                if (mode == 2 && foChOpen && focusCol == 1) { focusCol = 0; refreshPanel(); }
                return true;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
                if (mode == 2 && focusCol == 0) {          // OK on a folder: show its channels
                    foChOpen = true; focusCol = 1; chSel = Math.max(0, posIn(fIdx.get(selFolder), idx)); layoutPanel(); refreshPanel(); scrollList(cList, chSel);
                } else if (cur.length > 0) {              // OK on a channel: play it
                    curFolder = selFolder; failed = 0; int target = cur[Math.min(chSel, cur.length - 1)]; closePanel(); play(target);
                }
                return true;
            default: return false;
        }
    }

    private int keyRepeat;
    private boolean handleKey(int code) {
        if (sheetOpen) return sheetKey(code);
        if (panelOpen) return panelKey(code);
        if (code == KeyEvent.KEYCODE_MENU || code == KeyEvent.KEYCODE_INFO || code == KeyEvent.KEYCODE_SETTINGS) { openSheet(vod ? "الصوت" : "القناة"); return true; }
        if (code == KeyEvent.KEYCODE_CAPTIONS) { openSheet("الترجمة"); return true; }
        if (code == KeyEvent.KEYCODE_MEDIA_AUDIO_TRACK) { openSheet("الصوت"); return true; }
        if (code == KeyEvent.KEYCODE_GUIDE && !vod) { openSheet("القناة"); return true; }
        if (vod && player != null) {
            boolean shown = panel.getVisibility() == View.VISIBLE && panel.getAlpha() > 0.5f;
            if (nextCard.getVisibility() == View.VISIBLE && (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER) && ctl < 0) { play(idx + 1); return true; }
            switch (code) {
                case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: seekBy(1, keyRepeat + 5); return true;
                case KeyEvent.KEYCODE_MEDIA_REWIND: seekBy(-1, keyRepeat + 5); return true;
                case KeyEvent.KEYCODE_MEDIA_NEXT: if (idx < urls.size() - 1) play(idx + 1); return true;
                case KeyEvent.KEYCODE_MEDIA_PREVIOUS: if (idx > 0) play(idx - 1); return true;
                case KeyEvent.KEYCODE_MEDIA_PLAY: player.setPlayWhenReady(true); return true;
                case KeyEvent.KEYCODE_MEDIA_PAUSE: player.setPlayWhenReady(false); return true;
                case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: ctlDo("pp"); showPanel(4000); return true;
                case KeyEvent.KEYCODE_BACK:
                    if (ctl >= 0) { ctl = -1; updCtl(); showPanel(4000); return true; }
                    if (shown && player.getPlayWhenReady()) { h.removeCallbacks(hide); hide.run(); return true; }
                    finish(); return true;
                case KeyEvent.KEYCODE_DPAD_RIGHT: case KeyEvent.KEYCODE_DPAD_LEFT: {
                    boolean left = code == KeyEvent.KEYCODE_DPAD_LEFT;     // right to left: left goes forward
                    if (ctl >= 0) { ctl = Math.max(0, Math.min(ctlIds.size() - 1, ctl + (left ? 1 : -1))); updCtl(); showPanel(5000); }
                    else seekBy(left ? 1 : -1, keyRepeat);
                    return true;
                }
                case KeyEvent.KEYCODE_DPAD_DOWN:
                    if (!shown) { showPanel(5000); return true; }
                    if (ctl < 0) { ctl = ctlIds.indexOf("pp"); updCtl(); }
                    showPanel(5000); return true;
                case KeyEvent.KEYCODE_DPAD_UP:
                    if (ctl >= 0) { ctl = -1; updCtl(); showPanel(5000); return true; }
                    if (!shown) showPanel(5000); else openSheet("الصوت");
                    return true;
                case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
                    if (ctl >= 0) { ctlDo(ctlIds.get(ctl)); showPanel(5000); }
                    else { ctlDo("pp"); showPanel(player.getPlayWhenReady() ? 3000 : 0); }
                    return true;
                default: break;
            }
            if (code >= KeyEvent.KEYCODE_0 && code <= KeyEvent.KEYCODE_9 && player.getDuration() > 0) { player.seekTo(player.getDuration() * (code - KeyEvent.KEYCODE_0) / 10); showPanel(4000); return true; }
            return false;
        }
        if (code >= KeyEvent.KEYCODE_0 && code <= KeyEvent.KEYCODE_9) { digit(code - KeyEvent.KEYCODE_0); return true; }
        if (code >= KeyEvent.KEYCODE_NUMPAD_0 && code <= KeyEvent.KEYCODE_NUMPAD_9) { digit(code - KeyEvent.KEYCODE_NUMPAD_0); return true; }
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_CHANNEL_UP: case KeyEvent.KEYCODE_PAGE_UP: case KeyEvent.KEYCODE_MEDIA_NEXT: zap(1); return true;
            case KeyEvent.KEYCODE_DPAD_DOWN: case KeyEvent.KEYCODE_CHANNEL_DOWN: case KeyEvent.KEYCODE_PAGE_DOWN: case KeyEvent.KEYCODE_MEDIA_PREVIOUS: zap(-1); return true;
            case KeyEvent.KEYCODE_DPAD_RIGHT: openChannels(); return true;
            case KeyEvent.KEYCODE_DPAD_LEFT: openFolders(); return true;
            case KeyEvent.KEYCODE_PROG_RED: { int ch = idx; boolean on = !favs.get(ch); favs.set(ch, on); MainActivity.js("window.__liveFav && window.__liveFav(" + JSONObject.quote(urls.get(ch)) + "," + JSONObject.quote(names.get(ch)) + ")"); flash(on ? "⭐ انضافت للمفضلة" : "انشالت من المفضلة"); return true; }
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
                if (digits.length() > 0) { h.removeCallbacks(digitGo); digitGo.run(); return true; }
                if (panel.getVisibility() != View.VISIBLE || panel.getAlpha() < 0.5f) { showPanel(5000); return true; }
                openSheet("القناة"); return true;
            case KeyEvent.KEYCODE_BACK:
                if (digits.length() > 0) { digits = ""; numBox.setVisibility(View.GONE); return true; }
                finish(); return true;
            default: return false;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        if (e.getAction() == KeyEvent.ACTION_DOWN) { keyRepeat = e.getRepeatCount(); if (handleKey(code)) { downHandled = code; return true; } }
        else if (e.getAction() == KeyEvent.ACTION_UP && downHandled == code) { downHandled = -1; return true; }
        return super.dispatchKeyEvent(e);
    }

    // ================================================================ the on-screen display (live: mockup «101», films: seek bar + controls)
    private static final int GOLD = Color.parseColor("#E2B04A"), DIM = Color.parseColor("#A8A49A"), RED = Color.parseColor("#D83A3A");
    private final List<Integer> nos = new ArrayList<>();
    private final List<String> sids = new ArrayList<>(), imgs = new ArrayList<>();
    private final List<Boolean> favs = new ArrayList<>();
    private String xtH = "", xtU = "", xtP = "", packTitle = "";
    private androidx.media3.ui.AspectRatioFrameLayout arf;
    private float vidAspect = 16f / 9f;
    private int aspectMode = 0;           // 0 fit · 1 fill · 2 zoom · 3 16:9 · 4 4:3
    private float speed = 1f;
    private LinearLayout topBar, liveBox, vodBox, ctlRow, sheet, sheetTabs;
    private TextView liveBadge, qBadge, aBadge, clockV, dateV, titleV, title2V, nowV, nextV, posV, remV, numBox, nextCard, hintV, sheetTitle;
    private FrameLayout nowTrack, seekTrack;
    private View nowFill, seekFill;
    private ListView sheetList;
    private BaseAdapter sheetAd;
    private final List<String> optN = new ArrayList<>(), tabN = new ArrayList<>(), ctlIds = new ArrayList<>();
    private final List<Boolean> optOn = new ArrayList<>();
    private final List<Runnable> optDo = new ArrayList<>();
    private int sheetTab, sheetSel, ctl = -1;
    private boolean sheetOpen, seekPending;
    private long seekTarget;
    private String digits = "";
    private static class Prog { String t, d; long s, e; }
    private final java.util.HashMap<String, List<Prog>> epg = new java.util.HashMap<>();
    private final java.util.HashMap<String, Long> epgAt = new java.util.HashMap<>();
    private final java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(3);
    private final java.util.Set<String> logoBusy = new java.util.HashSet<>();
    private static final String[] DAYS = { "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت" };

    private GradientDrawable round(int color, int r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(r)); return g; }
    private TextView chip(String s, int bg, int fg) { TextView t = tv(17, fg, true); t.setText(s); t.setBackground(round(bg, 10)); t.setPadding(dp(12), dp(5), dp(12), dp(5)); return t; }
    private FrameLayout track(int hgt) {
        FrameLayout f = new FrameLayout(this); f.setBackground(round(Color.parseColor("#40FFFFFF"), hgt));
        View fill = new View(this); fill.setBackground(round(GOLD, hgt));
        f.addView(fill, new FrameLayout.LayoutParams(0, -1, Gravity.START));
        return f;
    }
    private void setBar(final FrameLayout t, final float frac) {
        if (t == null) return;
        t.post(new Runnable() { public void run() {
            View fill = t.getChildAt(0); FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) fill.getLayoutParams();
            p.width = Math.round(t.getWidth() * Math.max(0f, Math.min(1f, frac))); fill.setLayoutParams(p);
        } });
    }
    private static String fmt(long ms) { if (ms < 0) ms = 0; long s = ms / 1000, hh = s / 3600, m = (s % 3600) / 60, x = s % 60; return hh > 0 ? String.format(java.util.Locale.US, "%d:%02d:%02d", hh, m, x) : String.format(java.util.Locale.US, "%d:%02d", m, x); }
    private static String hm(long t) { java.util.Calendar c = java.util.Calendar.getInstance(); c.setTimeInMillis(t); return String.format(java.util.Locale.US, "%02d:%02d", c.get(java.util.Calendar.HOUR_OF_DAY), c.get(java.util.Calendar.MINUTE)); }
    private static String qName(int hg) { return hg >= 2000 ? "4K" : hg >= 1000 ? "FHD" : hg >= 700 ? "HD" : "SD"; }
    private static String langName(String l) {
        if (l == null || l.length() == 0 || "und".equals(l)) return "";
        try { String n = new java.util.Locale(l).getDisplayLanguage(new java.util.Locale("ar")); return n == null || n.length() == 0 ? l : n; } catch (Throwable t) { return l; }
    }

    private void buildOsd() {
        state = tv(24, IVORY, false);
        state.setGravity(Gravity.CENTER); state.setShadowLayer(8, 0, 0, Color.BLACK);
        root.addView(state, new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER));

        // ---- top: badges (right) and the clock (left), on a dark fade
        topBar = new LinearLayout(this); topBar.setOrientation(LinearLayout.HORIZONTAL); topBar.setGravity(Gravity.CENTER_VERTICAL);
        GradientDrawable tg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{ Color.parseColor("#D0000000"), Color.TRANSPARENT });
        topBar.setBackground(tg); topBar.setPadding(dp(40), dp(26), dp(40), dp(50));
        LinearLayout tl = new LinearLayout(this); tl.setOrientation(LinearLayout.VERTICAL);
        titleV = tv(30, IVORY, true); title2V = tv(17, DIM, false);
        tl.addView(titleV); LinearLayout.LayoutParams t2 = new LinearLayout.LayoutParams(-2, -2); t2.topMargin = dp(4); tl.addView(title2V, t2);
        topBar.addView(tl, new LinearLayout.LayoutParams(-2, -2));
        liveBadge = chip("● مباشر", RED, IVORY); qBadge = chip("…", Color.parseColor("#33FFFFFF"), IVORY); aBadge = chip("", Color.parseColor("#33FFFFFF"), IVORY);
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(-2, -2); bp.setMarginStart(dp(12));
        topBar.addView(liveBadge, bp); topBar.addView(qBadge, new LinearLayout.LayoutParams(bp)); topBar.addView(aBadge, new LinearLayout.LayoutParams(bp));
        topBar.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));
        LinearLayout cl = new LinearLayout(this); cl.setOrientation(LinearLayout.VERTICAL); cl.setGravity(Gravity.END);
        clockV = tv(34, IVORY, true); dateV = tv(15, DIM, false);
        cl.addView(clockV); cl.addView(dateV);
        topBar.addView(cl, new LinearLayout.LayoutParams(-2, -2));
        root.addView(topBar, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));

        // ---- bottom
        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{ Color.parseColor("#F0000000"), Color.parseColor("#A0000000"), Color.TRANSPARENT });
        panel.setBackground(bg); panel.setPadding(dp(40), dp(60), dp(40), dp(26));

        // live: number · logo · name, now / next with the progress of the programme, the keys
        liveBox = new LinearLayout(this); liveBox.setOrientation(LinearLayout.HORIZONTAL); liveBox.setGravity(Gravity.CENTER_VERTICAL);
        liveBox.setBackground(round(Color.parseColor("#E6121214"), 26)); liveBox.setPadding(dp(26), dp(18), dp(26), dp(18));
        numV = tv(46, GOLD, true); numV.setMinWidth(dp(90)); numV.setGravity(Gravity.CENTER);
        liveBox.addView(numV, new LinearLayout.LayoutParams(-2, -2));
        logoBox = new FrameLayout(this);
        logoBox.setBackground(round(Color.parseColor("#1E1E22"), 18));
        mono = tv(28, IVORY, true); mono.setGravity(Gravity.CENTER);
        logoBox.addView(mono, new FrameLayout.LayoutParams(-1, -1));
        logo = new ImageView(this); logo.setScaleType(ImageView.ScaleType.FIT_CENTER); logo.setPadding(dp(8), dp(8), dp(8), dp(8));
        logoBox.addView(logo, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(dp(150), dp(96)); llp.setMarginStart(dp(14)); llp.setMarginEnd(dp(24));
        liveBox.addView(logoBox, llp);
        LinearLayout col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout nr = new LinearLayout(this); nr.setGravity(Gravity.CENTER_VERTICAL);
        nameV = tv(32, IVORY, true); nameV.setSingleLine(true); nameV.setEllipsize(android.text.TextUtils.TruncateAt.END);
        nr.addView(nameV, new LinearLayout.LayoutParams(-2, -2));
        qualV = chip("…", Color.parseColor("#33E2B04A"), GOLD);
        LinearLayout.LayoutParams ql = new LinearLayout.LayoutParams(-2, -2); ql.setMarginStart(dp(14)); nr.addView(qualV, ql);
        subV = tv(17, DIM, false); LinearLayout.LayoutParams sl = new LinearLayout.LayoutParams(-2, -2); sl.setMarginStart(dp(14)); nr.addView(subV, sl);
        col.addView(nr);
        nowV = tv(21, IVORY, false); nowV.setSingleLine(true); nowV.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams nl = new LinearLayout.LayoutParams(-1, -2); nl.topMargin = dp(10); col.addView(nowV, nl);
        nowTrack = track(4); LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(-1, dp(5)); tp.topMargin = dp(8); col.addView(nowTrack, tp);
        nextV = tv(17, DIM, false); nextV.setSingleLine(true); nextV.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams xl = new LinearLayout.LayoutParams(-1, -2); xl.topMargin = dp(8); col.addView(nextV, xl);
        liveBox.addView(col, new LinearLayout.LayoutParams(0, -2, 1f));
        hintV = tv(15, DIM, false); hintV.setGravity(Gravity.CENTER); hintV.setLineSpacing(dp(6), 1f);
        hintV.setText("▲ ▼  القناة\nOK  الخيارات\n◄  القنوات   ►  المجلدات\n0-9  رقم القناة");
        LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(-2, -2); hl.setMarginStart(dp(26));
        liveBox.addView(hintV, hl);
        panel.addView(liveBox, new LinearLayout.LayoutParams(-1, -2));

        // films / episodes: elapsed · bar · remaining, then the buttons
        vodBox = new LinearLayout(this); vodBox.setOrientation(LinearLayout.VERTICAL);
        LinearLayout sr = new LinearLayout(this); sr.setGravity(Gravity.CENTER_VERTICAL);
        posV = tv(20, IVORY, true); remV = tv(20, DIM, true);
        sr.addView(posV); seekTrack = track(6);
        LinearLayout.LayoutParams stp = new LinearLayout.LayoutParams(0, dp(8), 1f); stp.setMargins(dp(18), 0, dp(18), 0);
        sr.addView(seekTrack, stp); sr.addView(remV);
        vodBox.addView(sr, new LinearLayout.LayoutParams(-1, -2));
        ctlRow = new LinearLayout(this); ctlRow.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams crp = new LinearLayout.LayoutParams(-1, -2); crp.topMargin = dp(18);
        vodBox.addView(ctlRow, crp);
        panel.addView(vodBox, new LinearLayout.LayoutParams(-1, -2));
        FrameLayout.LayoutParams pl = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM);
        root.addView(panel, pl);

        // the number being typed, and the «next episode» card
        numBox = tv(64, GOLD, true); numBox.setBackground(round(Color.parseColor("#E6101012"), 20)); numBox.setPadding(dp(30), dp(6), dp(30), dp(6)); numBox.setVisibility(View.GONE);
        FrameLayout.LayoutParams nbp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END); nbp.setMargins(dp(40), dp(120), dp(40), 0);
        root.addView(numBox, nbp);
        nextCard = tv(20, IVORY, true); nextCard.setBackground(round(Color.parseColor("#F0141416"), 18)); nextCard.setPadding(dp(24), dp(16), dp(24), dp(16)); nextCard.setVisibility(View.GONE);
        FrameLayout.LayoutParams ncp = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.END); ncp.setMargins(dp(40), 0, dp(40), dp(200));
        root.addView(nextCard, ncp);

        // ---- the options sheet: audio, subtitles, size, quality, speed, picture, episodes
        sheet = new LinearLayout(this); sheet.setOrientation(LinearLayout.VERTICAL);
        sheet.setBackground(round(Color.parseColor("#F5101012"), 28)); sheet.setPadding(dp(22), dp(22), dp(22), dp(18)); sheet.setElevation(dp(14));
        sheetTitle = tv(26, IVORY, true); sheet.addView(sheetTitle);
        android.widget.HorizontalScrollView hs = new android.widget.HorizontalScrollView(this); hs.setHorizontalScrollBarEnabled(false);
        sheetTabs = new LinearLayout(this); hs.addView(sheetTabs);
        LinearLayout.LayoutParams stl = new LinearLayout.LayoutParams(-1, -2); stl.topMargin = dp(14); stl.bottomMargin = dp(10); sheet.addView(hs, stl);
        sheetList = newList(); sheet.addView(sheetList, new LinearLayout.LayoutParams(-1, 0, 1f));
        TextView sh = tv(14, DIM, false); sh.setText("▲ ▼ اختيار · ◄ ► بين الأقسام · OK تطبيق · رجوع للإغلاق"); sh.setPadding(0, dp(10), 0, 0); sheet.addView(sh);
        sheet.setVisibility(View.GONE);
        FrameLayout.LayoutParams shp = new FrameLayout.LayoutParams(Math.round(getResources().getDisplayMetrics().widthPixels * 0.32f), -1, Gravity.START); shp.setMargins(dp(24), dp(24), dp(24), dp(24));
        root.addView(sheet, shp);
        sheetAd = new BaseAdapter() {
            public int getCount() { return optN.size(); }
            public Object getItem(int p) { return null; }
            public long getItemId(int p) { return p; }
            public View getView(int p, View v, ViewGroup g) {
                TextView t = v == null ? tv(20, IVORY, false) : (TextView) v;
                if (v == null) { t.setPadding(dp(18), dp(14), dp(18), dp(14)); t.setSingleLine(true); t.setEllipsize(android.text.TextUtils.TruncateAt.END); }
                boolean on = optOn.get(p), act = optDo.get(p) != null;
                t.setText((on ? "✓  " : "     ") + optN.get(p));
                t.setTextColor(on ? GOLD : act ? IVORY : DIM);
                GradientDrawable b = round(p == sheetSel ? Color.parseColor("#2A2618") : Color.TRANSPARENT, 14);
                if (p == sheetSel) b.setStroke(dp(2), GOLD);
                t.setBackground(b);
                return t;
            }
        };
        sheetList.setAdapter(sheetAd);
        h.post(clockTick);
    }

    private final Runnable clockTick = new Runnable() { public void run() {
        java.util.Calendar c = java.util.Calendar.getInstance();
        if (clockV != null) { clockV.setText(hm(c.getTimeInMillis())); dateV.setText(DAYS[c.get(java.util.Calendar.DAY_OF_WEEK) - 1] + " " + c.get(java.util.Calendar.DAY_OF_MONTH) + "/" + (c.get(java.util.Calendar.MONTH) + 1)); }
        if (!vod && idx >= 0 && idx < urls.size()) showEpg(idx);
        h.postDelayed(this, 20000);
    } };

    /** the OSD shows what this item is; the live bar and the film bar are two faces of the same panel */
    private void fillOsd() {
        String n = names.get(idx);
        liveBox.setVisibility(vod ? View.GONE : View.VISIBLE);
        vodBox.setVisibility(vod ? View.VISIBLE : View.GONE);
        liveBadge.setVisibility(vod ? View.GONE : View.VISIBLE);
        titleV.setText(vod ? n : "");
        titleV.setVisibility(vod ? View.VISIBLE : View.GONE);
        String t2 = vod ? (packTitle.length() > 0 ? packTitle + (urls.size() > 1 ? "  ·  " + (idx + 1) + " من " + urls.size() : "") : subs.get(idx)) : "";
        title2V.setText(t2); title2V.setVisibility(t2.length() > 0 ? View.VISIBLE : View.GONE);
        qBadge.setText("…"); aBadge.setVisibility(View.GONE);
        if (vod) { buildCtl(); updSeek(); nextCard.setVisibility(View.GONE); return; }
        nameV.setText(n); qualV.setText("…");
        subV.setText(subs.get(idx));
        int no = nos.get(idx);
        if (no <= 0) { int[] zo = fIdx.get(curFolder); int zp = posIn(zo, idx); no = zp < 0 ? 1 : zp + 1; }
        numV.setText(String.valueOf(no));
        String ini = n.replaceFirst("^ال", "").replace(" ", "");
        mono.setText(ini.substring(0, Math.min(2, ini.length())));
        logo.setImageBitmap(null);
        final int forIdx = idx;
        Bitmap lg = logoOf(idx, new Runnable() { public void run() { if (idx == forIdx) { Bitmap b = logoCache.get(logos.get(forIdx)); if (b != null) logo.setImageBitmap(b); } } });
        if (lg != null) logo.setImageBitmap(lg);
        showEpg(idx); loadEpg(idx);
    }

    /** a channel's logo from its address (the account's icon, or the free channel's logo): kept in memory, fetched three at a time */
    private Bitmap logoOf(int ch, final Runnable done) {
        final String u = logos.get(ch);
        if (u == null || !u.startsWith("http")) return null;
        Bitmap b = logoCache.get(u);
        if (b != null) return b;
        if (logoBusy.contains(u)) return null;
        logoBusy.add(u);
        pool.execute(new Runnable() { public void run() {
            Bitmap bm = null;
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                c.setConnectTimeout(8000); c.setReadTimeout(10000); c.setInstanceFollowRedirects(true);
                c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/120 Safari/537.36");
                try (InputStream in = c.getInputStream()) {
                    byte[] all = readAll(in, 3000000);
                    BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true;
                    BitmapFactory.decodeByteArray(all, 0, all.length, o);
                    int s = 1; while (o.outWidth / (s * 2) >= 240) s *= 2;
                    BitmapFactory.Options o2 = new BitmapFactory.Options(); o2.inSampleSize = s;
                    bm = BitmapFactory.decodeByteArray(all, 0, all.length, o2);
                }
            } catch (Throwable ignored) { }
            final Bitmap fb = bm;
            h.post(new Runnable() { public void run() { if (fb != null) logoCache.put(u, fb); if (fb != null && done != null) done.run(); } });
        } });
        return null;
    }
    private static byte[] readAll(InputStream in, int max) throws java.io.IOException {
        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n, tot = 0;
        while ((n = in.read(buf)) > 0 && tot < max) { bo.write(buf, 0, n); tot += n; }
        return bo.toByteArray();
    }
    private boolean listRedrawQueued;
    private final Runnable listRedraw = new Runnable() { public void run() { listRedrawQueued = false; if (cAd != null) cAd.notifyDataSetChanged(); } };

    // ---------------------------------------------------------------- programme guide: from the subscription, when it has one
    private void loadEpg(final int ch) {
        final String sid = sids.get(ch);
        if (sid.length() == 0 || xtH.length() == 0) return;
        Long at = epgAt.get(sid);
        if (at != null && System.currentTimeMillis() - at < 10 * 60000) return;
        epgAt.put(sid, System.currentTimeMillis());
        pool.execute(new Runnable() { public void run() {
            final List<Prog> out = new ArrayList<>();
            try {
                String u = xtH + "/player_api.php?username=" + java.net.URLEncoder.encode(xtU, "UTF-8") + "&password=" + java.net.URLEncoder.encode(xtP, "UTF-8") + "&action=get_short_epg&stream_id=" + sid + "&limit=5";
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                c.setConnectTimeout(10000); c.setReadTimeout(15000);
                c.setRequestProperty("User-Agent", uas.get(ch).length() > 0 ? uas.get(ch) : "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/120 Safari/537.36");
                String s;
                try (InputStream in = c.getInputStream()) { s = new String(readAll(in, 2000000), "UTF-8"); }
                JSONObject o = new JSONObject(s); JSONArray a = o.optJSONArray("epg_listings");
                long now = System.currentTimeMillis();
                for (int i = 0; a != null && i < a.length(); i++) {
                    JSONObject e = a.getJSONObject(i); Prog p = new Prog();
                    p.t = b64(e.optString("title")); p.d = b64(e.optString("description"));
                    p.s = e.optLong("start_timestamp") * 1000; p.e = e.optLong("stop_timestamp") * 1000;
                    if (p.s > 0 && p.e > now) out.add(p);
                }
                java.util.Collections.sort(out, new java.util.Comparator<Prog>() { public int compare(Prog x, Prog y) { return Long.compare(x.s, y.s); } });
            } catch (Throwable ignored) { }
            h.post(new Runnable() { public void run() { epg.put(sid, out); if (idx == ch) showEpg(ch); } });
        } });
    }
    private static String b64(String s) {
        if (s == null || s.length() == 0) return "";
        try { return new String(android.util.Base64.decode(s, android.util.Base64.DEFAULT), "UTF-8").trim(); } catch (Throwable t) { return s; }
    }
    private void showEpg(int ch) {
        if (nowV == null || vod) return;
        String sid = sids.get(ch);
        if (sid.length() == 0) { nowV.setText(xtH.length() > 0 && subs.get(ch).length() == 0 ? "" : "دليل البرامج يجي من اشتراك IPTV"); nowTrack.setVisibility(View.GONE); nextV.setVisibility(View.GONE); return; }
        List<Prog> l = epg.get(sid);
        if (l == null) { nowV.setText("جاري جلب دليل البرامج…"); nowTrack.setVisibility(View.GONE); nextV.setVisibility(View.GONE); return; }
        long now = System.currentTimeMillis();
        Prog cur = null, nx = null;
        for (Prog p : l) { if (p.e <= now) continue; if (p.s <= now && cur == null) cur = p; else if (p.s > now && nx == null) nx = p; }
        if (cur == null && nx == null) { nowV.setText("الاشتراك ما يوفر دليل برامج لهذي القناة"); nowTrack.setVisibility(View.GONE); nextV.setVisibility(View.GONE); return; }
        if (cur != null) {
            nowV.setText("الآن  \u2066" + hm(cur.s) + " - " + hm(cur.e) + "\u2069   " + cur.t);
            nowTrack.setVisibility(View.VISIBLE); setBar(nowTrack, (now - cur.s) / (float) Math.max(1, cur.e - cur.s));
        } else { nowV.setText("ماكو برنامج معروف هسه"); nowTrack.setVisibility(View.GONE); }
        if (nx != null) { nextV.setText("التالي  " + hm(nx.s) + "   " + nx.t); nextV.setVisibility(View.VISIBLE); } else nextV.setVisibility(View.GONE);
    }

    // ---------------------------------------------------------------- picture size
    private void applyAspect() {
        if (arf == null) return;
        int[] modes = { androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_FIT, androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_FILL, androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_ZOOM, androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_FIT, androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_FIT };
        arf.setResizeMode(modes[aspectMode]);
        arf.setAspectRatio(aspectMode == 3 ? 16f / 9f : aspectMode == 4 ? 4f / 3f : vidAspect);
    }

    // ---------------------------------------------------------------- the badges at the top: quality, frames, HDR, sound
    private void updBadges() {
        if (player == null || qBadge == null) return;
        Format v = player.getVideoFormat(), a = player.getAudioFormat();
        if (v != null && v.height > 0) {
            String s = qName(v.height) + " · " + v.height + "p";
            if (v.frameRate > 0) s += " · " + Math.round(v.frameRate) + "fps";
            if (v.colorInfo != null && (v.colorInfo.colorTransfer == C.COLOR_TRANSFER_ST2084 || v.colorInfo.colorTransfer == C.COLOR_TRANSFER_HLG)) s += " · HDR";
            qBadge.setText(s); qualV.setText(qName(v.height) + " " + v.height + "p");
        }
        if (a != null) {
            String l = langName(a.language), ch = a.channelCount >= 6 ? "5.1" : a.channelCount == 2 ? "ستيريو" : "";
            String s = (l.length() > 0 ? "🔊 " + l : "🔊") + (ch.length() > 0 ? " · " + ch : "");
            aBadge.setText(s); aBadge.setVisibility(View.VISIBLE);
        }
    }

    // ---------------------------------------------------------------- film controls
    private void buildCtl() {
        ctlIds.clear(); ctlRow.removeAllViews();
        boolean many = urls.size() > 1;
        ctlIds.add("aud"); ctlIds.add("sub"); ctlIds.add("q");
        if (many) ctlIds.add("prev");
        ctlIds.add("rw"); ctlIds.add("pp"); ctlIds.add("ff");
        if (many) { ctlIds.add("next"); ctlIds.add("eps"); }
        ctlIds.add("spd"); ctlIds.add("asp");
        for (String id : ctlIds) {
            TextView t = tv(id.equals("pp") ? 26 : 18, IVORY, true); t.setGravity(Gravity.CENTER);
            t.setPadding(dp(id.equals("pp") ? 26 : 18), dp(12), dp(id.equals("pp") ? 26 : 18), dp(12));
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.setMargins(dp(6), 0, dp(6), 0);
            if (id.equals("prev") || (id.equals("rw") && !many)) p.setMarginStart(dp(40));
            if (id.equals("spd") || (id.equals("eps"))) p.setMarginStart(id.equals("eps") || !many ? dp(40) : dp(6));
            ctlRow.addView(t, p);
        }
        updCtl();
    }
    private String ctlText(String id) {
        boolean pl = player != null && player.getPlayWhenReady();
        switch (id) {
            case "aud": return "🔊 الصوت"; case "sub": return "💬 الترجمة"; case "q": return "⚙ الجودة";
            case "prev": return "⏮ السابق"; case "rw": return "↻ 10"; case "pp": return pl ? "⏸" : "▶"; case "ff": return "10 ↺";
            case "next": return "التالي ⏭"; case "eps": return "☰ الحلقات"; case "spd": return "⏱ " + (speed == 1f ? "السرعة" : speed + "×"); case "asp": return "▭ الشاشة";
            default: return id;
        }
    }
    private void updCtl() {
        for (int i = 0; i < ctlRow.getChildCount(); i++) {
            TextView t = (TextView) ctlRow.getChildAt(i); String id = ctlIds.get(i);
            t.setText(ctlText(id));
            boolean f = i == ctl;
            GradientDrawable b = round(f ? GOLD : id.equals("pp") ? Color.parseColor("#33E2B04A") : Color.parseColor("#26FFFFFF"), 40);
            t.setBackground(b); t.setTextColor(f ? Color.parseColor("#17120A") : IVORY);
        }
    }
    private void updSeek() {
        if (player == null || posV == null) return;
        long dur = player.getDuration(), pos = seekPending ? seekTarget : player.getCurrentPosition();
        posV.setText(fmt(pos));
        remV.setText(dur > 0 ? "-" + fmt(dur - pos) : "--:--");
        setBar(seekTrack, dur > 0 ? pos / (float) dur : 0f);
    }
    private final Runnable vodTick = new Runnable() { public void run() {
        if (!vod || player == null) return;
        if (panel.getVisibility() == View.VISIBLE) updSeek();
        long dur = player.getDuration(), pos = player.getCurrentPosition();
        if (idx < urls.size() - 1 && dur > 60000 && dur - pos < 20000 && dur - pos > 0) {
            nextCard.setText("الحلقة التالية: " + names.get(idx + 1) + "  ·  خلال " + Math.max(1, (dur - pos) / 1000) + "  ·  OK للتشغيل الآن");
            nextCard.setVisibility(View.VISIBLE);
        } else nextCard.setVisibility(View.GONE);
        h.postDelayed(this, 500);
    } };
    private final Runnable applySeek = new Runnable() { public void run() { if (player != null && seekPending) { player.seekTo(seekTarget); partySend("seek", "pos", seekTarget); } seekPending = false; } };
    /** each press moves 10 s, a held key moves faster (30 s, then a minute); the jump happens once the keys stop */
    private void seekBy(int dir, int repeat) {
        if (player == null) return;
        long step = repeat > 12 ? 60000 : repeat > 4 ? 30000 : 10000;
        long dur = player.getDuration();
        if (!seekPending) seekTarget = player.getCurrentPosition();
        seekTarget = Math.max(0, seekTarget + dir * step);
        if (dur > 0) seekTarget = Math.min(dur - 1000, seekTarget);
        seekPending = true; updSeek(); showPanel(5000);
        h.removeCallbacks(applySeek); h.postDelayed(applySeek, 650);
    }
    private void ctlDo(String id) {
        switch (id) {
            case "aud": openSheet("الصوت"); break;
            case "sub": openSheet("الترجمة"); break;
            case "q": openSheet("الجودة"); break;
            case "spd": openSheet("السرعة"); break;
            case "asp": openSheet("الشاشة"); break;
            case "eps": openSheet("الحلقات"); break;
            case "prev": if (idx > 0) play(idx - 1); break;
            case "next": if (idx < urls.size() - 1) play(idx + 1); break;
            case "rw": seekBy(-1, 0); break;
            case "ff": seekBy(1, 0); break;
            case "pp": player.setPlayWhenReady(!player.getPlayWhenReady()); partySend("pause", "on", !player.getPlayWhenReady()); break;
            default: break;
        }
        updCtl();
    }

    // ---------------------------------------------------------------- the options sheet
    private void openSheet(String tab) {
        tabN.clear();
        if (!vod) tabN.add("القناة");
        tabN.add("الصوت"); tabN.add("الترجمة"); tabN.add("حجم الخط"); tabN.add("الجودة");
        if (vod) tabN.add("السرعة");
        tabN.add("الشاشة");
        if (vod && urls.size() > 1) tabN.add("الحلقات");
        sheetTab = Math.max(0, tabN.indexOf(tab));
        sheetOpen = true; sheetSel = 0;
        sheet.setVisibility(View.VISIBLE); sheet.setAlpha(0f); sheet.setTranslationX(dp(60));
        sheet.animate().alpha(1f).translationX(0f).setDuration(220).start();
        fillSheet(true);
    }
    private void closeSheet() { sheetOpen = false; sheet.setVisibility(View.GONE); }
    private void opt(String n, boolean on, Runnable r) { optN.add(n); optOn.add(on); optDo.add(r); }
    private void fillSheet(boolean jump) {
        optN.clear(); optOn.clear(); optDo.clear();
        String t = tabN.get(sheetTab);
        sheetTitle.setText(vod ? names.get(idx) : nos.get(idx) > 0 ? nos.get(idx) + "  ·  " + names.get(idx) : names.get(idx));
        sheetTabs.removeAllViews();
        for (int i = 0; i < tabN.size(); i++) {
            TextView c = tv(18, i == sheetTab ? Color.parseColor("#17120A") : IVORY, true); c.setText(tabN.get(i));
            c.setBackground(round(i == sheetTab ? GOLD : Color.parseColor("#22FFFFFF"), 30)); c.setPadding(dp(16), dp(8), dp(16), dp(8));
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.setMarginEnd(dp(8)); sheetTabs.addView(c, p);
        }
        if ("القناة".equals(t)) {
            final int ch = idx;
            opt(favs.get(ch) ? "★ شيلها من المفضلة" : "☆ أضفها للمفضلة", false, new Runnable() { public void run() {
                boolean on = !favs.get(ch); favs.set(ch, on);
                MainActivity.js("window.__liveFav && window.__liveFav(" + JSONObject.quote(urls.get(ch)) + "," + JSONObject.quote(names.get(ch)) + ")");
                flash(on ? "⭐ انضافت للمفضلة" : "انشالت من المفضلة");
            } });
            String sid = sids.get(ch); List<Prog> l = sid.length() > 0 ? epg.get(sid) : null;
            if (sid.length() == 0) opt("دليل البرامج: ما متوفر لهذي القناة", false, null);
            else if (l == null) opt("دليل البرامج: جاري الجلب…", false, null);
            else if (l.isEmpty()) opt("الاشتراك ما يوفر دليل برامج لهذي القناة", false, null);
            else for (Prog p : l) opt("\u2066" + hm(p.s) + " - " + hm(p.e) + "\u2069   " + p.t, p.s <= System.currentTimeMillis(), null);
        } else if ("الصوت".equals(t) || "الترجمة".equals(t) || "الجودة".equals(t)) {
            final int type = "الصوت".equals(t) ? C.TRACK_TYPE_AUDIO : "الترجمة".equals(t) ? C.TRACK_TYPE_TEXT : C.TRACK_TYPE_VIDEO;
            List<Tracks.Group> gs = new ArrayList<>(); List<Integer> ix = new ArrayList<>(); boolean any = false;
            if (player != null) for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
                if (g.getType() != type) continue;
                for (int i = 0; i < g.length; i++) if (g.isTrackSupported(i)) { gs.add(g); ix.add(i); if (g.isTrackSelected(i)) any = true; }
            }
            boolean ovr = false;
            if (player != null) for (androidx.media3.common.TrackGroup tg : player.getTrackSelectionParameters().overrides.keySet()) if (tg.type == type) ovr = true;
            if (type == C.TRACK_TYPE_TEXT) opt("إيقاف الترجمة", !any, new Runnable() { public void run() { pickAuto(type, true); } });
            if (type == C.TRACK_TYPE_VIDEO && gs.size() > 0) opt("تلقائي (حسب سرعة النت)", !ovr, new Runnable() { public void run() { pickAuto(type, false); } });
            for (int k = 0; k < gs.size(); k++) {
                final Tracks.Group g = gs.get(k); final int i = ix.get(k);
                opt(label(type, g.getTrackFormat(i)), g.isTrackSelected(i) && (type != C.TRACK_TYPE_VIDEO || ovr), new Runnable() { public void run() { pickTrack(type, g, i); } });
            }
            if (gs.isEmpty()) opt(type == C.TRACK_TYPE_TEXT ? "هذا البث ما بيه ترجمة" : type == C.TRACK_TYPE_AUDIO ? "هذا البث بيه صوت واحد" : "هذا البث بيه جودة وحدة", false, null);
        } else if ("حجم الخط".equals(t)) {
            final float[] sz = { 0.8f, 1f, 1.3f, 1.65f }; String[] nm = { "صغير", "عادي", "كبير", "كبير جداً" };
            float cur = ccScale();
            for (int i = 0; i < sz.length; i++) { final float z = sz[i]; opt(nm[i], Math.abs(cur - z) < 0.01f, new Runnable() { public void run() { Media.prefs(LiveActivity.this).edit().putFloat("ccScale", z).apply(); applyQuietMode(); } }); }
        } else if ("السرعة".equals(t)) {
            final float[] sp = { 0.5f, 0.75f, 1f, 1.25f, 1.5f, 2f };
            for (final float z : sp) opt(z == 1f ? "عادية" : z + "×", Math.abs(speed - z) < 0.01f, new Runnable() { public void run() { speed = z; if (player != null) player.setPlaybackParameters(new PlaybackParameters(z)); } });
        } else if ("الشاشة".equals(t)) {
            String[] nm = { "ملائمة (بدون قص)", "ملء الشاشة (مطّ)", "تكبير (قص الأطراف)", "16:9", "4:3" };
            for (int i = 0; i < nm.length; i++) { final int m = i; opt(nm[i], aspectMode == m, new Runnable() { public void run() { aspectMode = m; Media.prefs(LiveActivity.this).edit().putInt("aspect", m).apply(); applyAspect(); } }); }
        } else if ("الحلقات".equals(t)) {
            for (int i = 0; i < urls.size(); i++) { final int k = i; opt(names.get(i), i == idx, new Runnable() { public void run() { closeSheet(); play(k); } }); }
            if (jump) sheetSel = idx;
        }
        if (jump && !"الحلقات".equals(t)) { sheetSel = 0; for (int i = 0; i < optOn.size(); i++) if (optOn.get(i)) { sheetSel = i; break; } }
        sheetSel = Math.max(0, Math.min(optN.size() - 1, sheetSel));
        sheetAd.notifyDataSetChanged(); scrollList(sheetList, sheetSel);
    }
    private String label(int type, Format f) {
        if (type == C.TRACK_TYPE_VIDEO) return (f.height > 0 ? qName(f.height) + " · " + f.height + "p" : "جودة") + (f.frameRate > 0 ? " · " + Math.round(f.frameRate) + "fps" : "") + (f.bitrate > 0 ? " · " + String.format(java.util.Locale.US, "%.1f Mbps", f.bitrate / 1e6) : "");
        String ln = langName(f.language), lb = f.label != null ? f.label : "";
        String s = lb.length() > 0 ? lb : ln.length() > 0 ? ln : (type == C.TRACK_TYPE_AUDIO ? "صوت" : "ترجمة");
        if (lb.length() > 0 && ln.length() > 0 && !lb.contains(ln)) s += " · " + ln;
        if (type == C.TRACK_TYPE_AUDIO && f.channelCount > 0) s += " · " + (f.channelCount >= 6 ? "5.1" : f.channelCount == 2 ? "ستيريو" : f.channelCount == 1 ? "أحادي" : f.channelCount + "ch");
        return s;
    }
    private void pickTrack(int type, Tracks.Group g, int i) {
        if (player == null) return;
        player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setTrackTypeDisabled(type, false)
                .setOverrideForType(new androidx.media3.common.TrackSelectionOverride(g.getMediaTrackGroup(), i)).build());
    }
    private void pickAuto(int type, boolean off) {
        if (player == null) return;
        player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().clearOverridesOfType(type).setTrackTypeDisabled(type, off).build());
    }
    private float ccScale() { try { return Media.prefs(this).getFloat("ccScale", 1f); } catch (Throwable t) { return 1f; } }
    private void flash(String s) {
        state.setText(s);
        h.postDelayed(new Runnable() { public void run() { if (player == null || player.getPlaybackState() == Player.STATE_READY) state.setText(""); } }, 2200);
    }
    private boolean sheetKey(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BACK: case KeyEvent.KEYCODE_MENU: closeSheet(); return true;
            case KeyEvent.KEYCODE_DPAD_UP: if (sheetSel > 0) { sheetSel--; sheetAd.notifyDataSetChanged(); scrollList(sheetList, sheetSel); } return true;
            case KeyEvent.KEYCODE_DPAD_DOWN: if (sheetSel < optN.size() - 1) { sheetSel++; sheetAd.notifyDataSetChanged(); scrollList(sheetList, sheetSel); } return true;
            case KeyEvent.KEYCODE_DPAD_LEFT: if (sheetTab < tabN.size() - 1) { sheetTab++; fillSheet(true); } return true;
            case KeyEvent.KEYCODE_DPAD_RIGHT: if (sheetTab > 0) { sheetTab--; fillSheet(true); } return true;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: {
                Runnable r = sheetSel < optDo.size() ? optDo.get(sheetSel) : null;
                if (r != null) {
                    r.run();
                    if (sheetOpen) { fillSheet(false); h.postDelayed(new Runnable() { public void run() { if (sheetOpen) fillSheet(false); } }, 600); }
                    updCtlSafe();
                }
                return true;
            }
            default: return false;
        }
    }
    private void updCtlSafe() { if (vod && ctlRow != null) updCtl(); }

    // ---------------------------------------------------------------- number keys: jump to the channel with that number
    private final Runnable digitGo = new Runnable() { public void run() {
        numBox.setVisibility(View.GONE);
        if (digits.length() == 0) return;
        int want = Integer.parseInt(digits); digits = "";
        int found = -1;
        for (int i = 0; i < nos.size(); i++) if (nos.get(i) == want) { found = i; break; }
        if (found < 0) { int[] a = fIdx.get(curFolder); if (want >= 1 && want <= a.length && !hasNos()) found = a[want - 1]; }
        if (found < 0) { flash("ماكو قناة برقم " + want); return; }
        if (posIn(fIdx.get(curFolder), found) < 0) for (int f = 0; f < fIdx.size(); f++) if (posIn(fIdx.get(f), found) >= 0) { curFolder = f; break; }
        failed = 0; play(found);
    } };
    private boolean hasNos() { for (int n : nos) if (n > 0) return true; return false; }
    private void digit(int d) {
        if (digits.length() >= 5) digits = "";
        digits += d; numBox.setText(digits); numBox.setVisibility(View.VISIBLE);
        h.removeCallbacks(digitGo); h.postDelayed(digitGo, 1500);
    }

    // ---------------------------------------------------------------- YouTube links play inside the app (embedded player)
    private void ensureYT() {
        if (yt != null) return;
        yt = new WebView(this);
        yt.setBackgroundColor(Color.BLACK); yt.setFocusable(false);
        WebSettings ws = yt.getSettings();
        ws.setJavaScriptEnabled(true); ws.setDomStorageEnabled(true); ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setUserAgentString("Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36");
        yt.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) {
                if (ytFell) { for (int i = 1; i <= 4; i++) h.postDelayed(new Runnable() { public void run() { if (yt != null) yt.evaluateJavascript("var v=document.querySelector('video');if(v){v.muted=false;v.play();}", null); } }, i * 1800L); }
            }
        });
        yt.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface public void fail() { h.post(new Runnable() { public void run() { ytFallback(); } }); }
        }, "YtB");
        root.addView(yt, 1, new FrameLayout.LayoutParams(-1, -1));
    }

    private void hideYT() {
        if (yt == null) return;
        yt.loadUrl("about:blank"); yt.setVisibility(View.GONE);
    }

    private static String ytEmbed(String url) {
        Matcher m = Pattern.compile("(?:[?&]v=|youtu\\.be/|/live/|/embed/|/shorts/)([\\w-]{11})").matcher(url);
        String tail = "?autoplay=1&rel=0&playsinline=1&controls=0&modestbranding=1";
        if (m.find()) return "https://www.youtube.com/embed/" + m.group(1) + tail;
        m = Pattern.compile("/channel/(UC[\\w-]{22})").matcher(url);
        if (m.find()) return "https://www.youtube.com/embed/live_stream" + tail + "&channel=" + m.group(1);
        // a channel page (@name/live): ask YouTube which video is live there
        try {
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
            c.setConnectTimeout(10000); c.setReadTimeout(15000);
            c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/120 Safari/537.36");
            c.setRequestProperty("Accept-Language", "en");
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) { byte[] buf = new byte[16384]; int n, tot = 0; while ((n = in.read(buf)) > 0 && tot < 900000) { bo.write(buf, 0, n); tot += n; } }
            String page = bo.toString("UTF-8");
            Matcher k = Pattern.compile("rel=\"canonical\" href=\"https://www\\.youtube\\.com/watch\\?v=([\\w-]{11})").matcher(page);
            if (k.find()) return "https://www.youtube.com/embed/" + k.group(1) + tail;
            k = Pattern.compile("\"videoId\":\"([\\w-]{11})\"").matcher(page);
            if (k.find()) return "https://www.youtube.com/embed/" + k.group(1) + tail;
        } catch (Throwable ignored) { }
        return null;
    }

    /** the normal YouTube page of the same video / live channel: used when the owner does not allow the embedded player (error 152) */
    private static String ytWatchOf(String url) {
        Matcher m = Pattern.compile("(?:[?&]v=|youtu\\.be/|/live/|/embed/|/shorts/)([\\w-]{11})").matcher(url);
        if (m.find()) return "https://m.youtube.com/watch?v=" + m.group(1);
        m = Pattern.compile("/channel/(UC[\\w-]{22})").matcher(url);
        if (m.find()) return "https://m.youtube.com/channel/" + m.group(1) + "/live";
        return url.replace("://www.youtube.com", "://m.youtube.com");
    }

    private void ytFallback() {
        if (yt == null || ytWatch == null || ytFell) return;
        ytFell = true;
        yt.getSettings().setUserAgentString("Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36");
        yt.loadUrl(ytWatch);
    }

    private void playYT(final String url, final int forIdx) {
        ytWatch = ytWatchOf(url); ytFell = false;
        if (player != null) player.stop();
        qualV.setText("YouTube");
        new Thread(new Runnable() { public void run() {
            final String src = ytEmbed(url);
            h.post(new Runnable() { public void run() {
                if (isFinishing() || idx != forIdx) return;
                if (src == null) { state.setText("ما گدرت أشغّل رابط يوتيوب هذا داخل البرنامج"); showPanel(8000); return; }
                ensureYT();
                yt.setVisibility(View.VISIBLE);
                String api = src + (src.contains("?") ? "&" : "?") + "enablejsapi=1&origin=https://www.youtube.com";
                String html = "<!doctype html><html><body style=\"margin:0;background:#000\"><iframe id=\"f\" src=\"" + api + "\" allow=\"autoplay; encrypted-media; fullscreen\" allowfullscreen frameborder=\"0\" style=\"position:fixed;left:0;top:0;width:100%;height:100%;border:0\"></iframe>"
                        + "<script>var f=document.getElementById('f');function L(){try{f.contentWindow.postMessage(JSON.stringify({event:'listening',id:1,channel:'widget'}),'*');f.contentWindow.postMessage(JSON.stringify({event:'command',func:'addEventListener',args:['onError']}),'*');}catch(e){}}"
                        + "f.onload=function(){L();setTimeout(L,1200);setTimeout(L,3000);};"
                        + "window.addEventListener('message',function(e){try{var d=typeof e.data==='string'?JSON.parse(e.data):e.data;if(d&&(d.event==='onError'||(d.info&&d.info.errorCode)||(d.event==='infoDelivery'&&d.info&&d.info.playerState===-1&&false))){YtB.fail();}}catch(x){}});"
                        + "setTimeout(function(){L();},800);</script></body></html>";
                yt.loadDataWithBaseURL("https://www.youtube.com", html, "text/html", "utf-8", null);
                state.setText("");
                h.removeCallbacks(hide); h.postDelayed(hide, 5000);
            } });
        } }).start();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (vod) saveVodPos();
        if (NOW == this) NOW = null;
        try { pool.shutdownNow(); } catch (Throwable ignored) { }
        if (player != null) { player.release(); player = null; }
        if (yt != null) { try { yt.destroy(); } catch (Throwable ignored) { } yt = null; }
        h.removeCallbacksAndMessages(null);
        finish();
    }
}
