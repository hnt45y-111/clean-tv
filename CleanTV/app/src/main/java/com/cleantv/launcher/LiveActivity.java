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
        if (topBar != null) topBar.animate().alpha(0f).setDuration(motionMs(300)).withEndAction(new Runnable() { public void run() { topBar.setVisibility(View.GONE); } }).start();
        panel.animate().alpha(0f).translationY(dp(24)).setDuration(motionMs(300)).withEndAction(new Runnable() { public void run() { panel.setVisibility(View.GONE); } }).start(); } };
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
        loadTheme();
        d = getResources().getDisplayMetrics().density;
        openedAt = android.os.SystemClock.uptimeMillis();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try {
            String raw = PACK != null ? PACK : getIntent().getStringExtra("list");
            raw = raw == null ? "[]" : raw.trim();
            JSONArray a, fo = null;
            if (raw.startsWith("{")) {
                JSONObject ob = new JSONObject(raw); a = ob.getJSONArray("list"); fo = ob.optJSONArray("folders"); curFolder = ob.optInt("fold", 0); vod = ob.optInt("vod", 0) == 1;
                packTitle = ob.optString("title"); try { Media.prefs(this).edit().putInt("dualLayout", Math.max(0, Math.min(5, ob.optInt("dl", Media.prefs(this).getInt("dualLayout", 0))))).apply(); } catch (Throwable ignored) { }
                JSONObject inf = ob.optJSONObject("info"); if (inf != null) { vodDesc = inf.optString("d"); vodMeta = inf.optString("m"); }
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
                if (s == Player.STATE_BUFFERING) state.setText("جارٍ التحميل…");
                else if (s == Player.STATE_ENDED && vod) {
                    if (idx < urls.size() - 1) play(idx + 1); else { state.setText("انتهى"); showPanel(0); }
                }
                else if (s == Player.STATE_READY) {
                    state.setText(""); failed = 0; updBadges();
                    if (idx2 >= 0) dualVol();
                    // the bar stays 4 seconds after the picture starts, then goes away
                    h.removeCallbacks(hide); h.postDelayed(hide, 4000);
                }
            }
            @Override public void onCues(CueGroup cueGroup) { ccView.setCues(cueGroup.cues); }
            @Override public void onVideoSizeChanged(VideoSize v) {
                int hgt = v.height;
                if (hgt <= 0) return;
                vidAspect = v.width * v.pixelWidthHeightRatio / hgt; applyAspect();
                updBadges();
            }
            @Override public void onTracksChanged(Tracks t) { updBadges(); if (sheetOpen) fillSheet(false); }
            @Override public void onIsPlayingChanged(boolean playing) { if (vod) { updCtl(); if (!playing) showPanel(0); else { h.removeCallbacks(hide); h.postDelayed(hide, 4000); } } }
            @Override public void onPlayerError(PlaybackException e) {
                failed++;
                state.setText("تعذّر تشغيل هذه القناة (" + why(e) + "). جرّب قناة أخرى بالأسهم");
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
            if (idx2 >= 0) dualVol(); else if (quiet && player != null) player.setVolume(0.45f);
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
            if (c instanceof java.net.UnknownHostException) return "لم يُعثر على عنوان الخادم";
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

    /** «الحركات» (الإعدادات): off makes every movement instant */
    private Boolean motionOn;
    private long motionMs(long ms) { if (motionOn == null) motionOn = !"0".equals(Media.prefs(this).getString("motion", "1")); return motionOn ? ms : 0; }
    private void showPanel(long ms) {
        if (idx2 >= 0) return;
        h.removeCallbacks(hide);
        panel.animate().cancel();
        if (panel.getVisibility() != View.VISIBLE || panel.getAlpha() < 1f) { panel.setAlpha(0f); panel.setTranslationY(dp(24)); }
        panel.setVisibility(View.VISIBLE);
        if (topBar != null) { topBar.animate().cancel(); topBar.setVisibility(View.VISIBLE); topBar.animate().alpha(1f).setDuration(motionMs(300)).start(); }
        panel.animate().alpha(1f).translationY(0f).setDuration(motionMs(340)).setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();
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
        state.setText("جارٍ التحميل…");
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

    private String vodKey(String url) { return "vodPos|" + BaytiScan.stable(url).hashCode(); }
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
        g.setColor(focused ? Color.parseColor("#24344D") : selected ? TH_PAN2 : TH_PAN);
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
        return Color.HSVToColor(new float[] { h, 0.68f, 0.66f });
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
        listPanel = new LinearLayout(this);
        listPanel.setOrientation(LinearLayout.VERTICAL);
        LinearLayout head = new LinearLayout(this); head.setGravity(Gravity.CENTER_VERTICAL);
        head.setPadding(P(8), 0, P(8), P(14));
        listIcon = new Icon(this, "menu", LG); head.addView(listIcon, lpw(28, 28));
        listTitle = T(26, LG, tjB); LinearLayout.LayoutParams ltp = new LinearLayout.LayoutParams(-2, -2); ltp.setMarginStart(P(12)); head.addView(listTitle, ltp);
        listCount = T(20, Color.parseColor("#94A3B8"), tjM); listCount.setVisibility(View.GONE); listCount.setSingleLine(true);
        head.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f)); head.addView(listCount);
        listHeadLine = new View(this); listHeadLine.setBackgroundColor(Color.parseColor("#14FFFFFF"));
        listPanel.addView(head, new LinearLayout.LayoutParams(-1, -2));
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(-1, Math.max(1, P(2))); hlp.bottomMargin = P(18); listPanel.addView(listHeadLine, hlp);
        LinearLayout cols = new LinearLayout(this);
        cols.setOrientation(LinearLayout.HORIZONTAL);
        fList = newList(); cList = newList();
        cols.addView(cList, new LinearLayout.LayoutParams(0, -1, 0.6f));
        vDiv = new View(this); vDiv.setBackgroundColor(Color.parseColor("#2EFFFFFF"));
        LinearLayout.LayoutParams vp = new LinearLayout.LayoutParams(Math.max(1, P(1.5f)), -1); vp.setMargins(P(14), P(4), P(14), P(4));
        cols.addView(vDiv, vp);
        cols.addView(fList, new LinearLayout.LayoutParams(0, -1, 0.4f));
        listPanel.addView(cols, new LinearLayout.LayoutParams(-1, 0, 1f));
        listHint = T(18, Color.parseColor("#94A3B8"), tjM);
        listHint.setPadding(P(8), P(14), P(8), 0);
        listPanel.addView(listHint, new LinearLayout.LayoutParams(-1, -2));
        listPanel.setVisibility(View.GONE);
        root.addView(listPanel, new FrameLayout.LayoutParams(P(430), -1, Gravity.START));

        fAd = new BaseAdapter() {
            public int getCount() { return fNames.size(); }
            public Object getItem(int p) { return null; }
            public long getItemId(int p) { return p; }
            public View getView(int p, View v, ViewGroup g) {
                LinearLayout r;
                if (v == null) {
                    r = new LinearLayout(LiveActivity.this); r.setPadding(0, P(3), 0, P(3));
                    LinearLayout card = new LinearLayout(LiveActivity.this); card.setGravity(Gravity.CENTER_VERTICAL); card.setPadding(P(24), 0, P(20), 0);
                    TextView t = T(24, IVORY, tjM); t.setSingleLine(true); t.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    card.addView(t, new LinearLayout.LayoutParams(0, -2, 1f));
                    TextView c = T(18, Color.parseColor("#64748B"), tjM); c.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); card.addView(c);
                    r.addView(card, lpw(-1, 66));
                } else r = (LinearLayout) v;
                LinearLayout card = (LinearLayout) r.getChildAt(0);
                TextView t = (TextView) card.getChildAt(0), c = (TextView) card.getChildAt(1);
                boolean sel = p == selFolder, foc = sel && focusCol == 0;
                t.setText(fNames.get(p)); c.setText(String.valueOf(fIdx.get(p).length));
                t.setTypeface(sel ? tjB : tjM); t.setTextColor(sel ? LG : Color.parseColor("#CBD5E1")); c.setTextColor(sel ? LG : Color.parseColor("#64748B"));
                card.setBackground(sel ? rr(Color.parseColor("#2A38BDF8"), 12, LG, foc ? 2 : 0) : null);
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
                    r = new LinearLayout(LiveActivity.this); r.setPadding(0, P(4), 0, P(4));
                    LinearLayout card = new LinearLayout(LiveActivity.this); card.setGravity(Gravity.CENTER_VERTICAL); card.setPadding(P(20), 0, P(20), 0);
                    TextView no = T(24, IVORY, tjB); no.setGravity(Gravity.CENTER); no.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
                    card.addView(no, lpw(56, -2));
                    FrameLayout box = new FrameLayout(LiveActivity.this);
                    TextView m = T(18, IVORY, tjX); m.setGravity(Gravity.CENTER); box.addView(m, new FrameLayout.LayoutParams(-1, -1));
                    ImageView im = new ImageView(LiveActivity.this); im.setScaleType(ImageView.ScaleType.FIT_CENTER); im.setPadding(P(5), P(5), P(5), P(5)); box.addView(im, new FrameLayout.LayoutParams(-1, -1));
                    LinearLayout.LayoutParams bl = lpw(64, 64); bl.setMarginStart(P(10)); bl.setMarginEnd(P(18)); card.addView(box, bl);
                    LinearLayout col = new LinearLayout(LiveActivity.this); col.setOrientation(LinearLayout.VERTICAL);
                    TextView n = T(27, IVORY, tjB); n.setSingleLine(true); n.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    TextView sb = T(19, Color.parseColor("#94A3B8"), tjM); sb.setSingleLine(true); sb.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    LinearLayout.LayoutParams sl = new LinearLayout.LayoutParams(-2, -2); sl.topMargin = P(6);
                    col.addView(n); col.addView(sb, sl);
                    FrameLayout pb = track(LG, Color.parseColor("#1FFFFFFF"), 2);
                    LinearLayout.LayoutParams pbl = new LinearLayout.LayoutParams(-1, P(4)); pbl.topMargin = P(9); col.addView(pb, pbl);
                    card.addView(col, new LinearLayout.LayoutParams(0, -2, 1f));
                    r.addView(card, lpw(-1, 96));
                } else r = (LinearLayout) v;
                int ch = fIdx.get(selFolder)[p];
                LinearLayout card = (LinearLayout) r.getChildAt(0);
                TextView no = (TextView) card.getChildAt(0);
                FrameLayout box = (FrameLayout) card.getChildAt(1);
                TextView m = (TextView) box.getChildAt(0); ImageView im = (ImageView) box.getChildAt(1);
                LinearLayout col = (LinearLayout) card.getChildAt(2);
                String nm = names.get(ch);
                boolean foc = p == chSel, live = ch == idx;
                int cno = nos.get(ch); no.setText(cno > 0 ? String.valueOf(cno) : String.valueOf(p + 1));
                Bitmap lg = logoOf(ch, new Runnable() { public void run() { if (!listRedrawQueued) { listRedrawQueued = true; h.postDelayed(listRedraw, 250); } } });
                box.setBackground(rr(lg != null ? IVORY : tintOf(nm), 10, 0, 0));
                m.setText(lg != null ? "" : abbr(nm)); im.setImageBitmap(lg);
                ((TextView) col.getChildAt(0)).setText(nm);
                String sb = subs.get(ch); List<Prog> l = sids.get(ch).length() > 0 ? epg.get(sids.get(ch)) : null;
                float frac = -1f;
                if (l != null) { long now = System.currentTimeMillis(); for (Prog pg : l) if (pg.s <= now && pg.e > now) { sb = pg.t; frac = (now - pg.s) / (float) Math.max(1, pg.e - pg.s); break; } }
                ((TextView) col.getChildAt(1)).setText(sb);
                FrameLayout pb = (FrameLayout) col.getChildAt(2);
                pb.setVisibility(frac >= 0 ? View.VISIBLE : View.GONE);
                if (frac >= 0) { pb.setBackground(rr(foc ? (0x33 << 24) | (TH_ON & 0xFFFFFF) : Color.parseColor("#1FFFFFFF"), 2, 0, 0)); pb.getChildAt(0).setBackground(rr(foc ? TH_ON : LG, 2, 0, 0)); setBar(pb, frac); }
                int dark = TH_ON;
                no.setTextColor(foc ? dark : Color.parseColor("#64748B")); ((TextView) col.getChildAt(0)).setTextColor(foc ? dark : IVORY); ((TextView) col.getChildAt(1)).setTextColor(foc ? dark : Color.parseColor("#94A3B8"));
                card.setBackground(foc ? rr(LG, 18, 0, 0) : live ? rr(Color.parseColor("#0FFFFFFF"), 18, (0x80 << 24) | (LG & 0xFFFFFF), 1.5f) : null);
                r.setAlpha(1f);
                return r;
            }
        };
        cList.setAdapter(cAd);
    }
    private Icon listIcon;
    private View listHeadLine;

    private void scrollList(final ListView lv, final int pos) {
        lv.post(new Runnable() { public void run() { lv.setSelectionFromTop(Math.max(0, pos), Math.max(0, lv.getHeight() / 3)); } });
    }

    private void refreshPanel() {
        if (mode == 1) {
            listTitle.setText(fNames.get(selFolder));
            listCount.setText("‹  " + (selFolder + 1) + " من " + fNames.size() + " · " + fIdx.get(selFolder).length + " قناة  ›");
        } else listTitle.setText(mode == 2 && !foChOpen ? "المجلدات" : fNames.get(selFolder) + " • " + fIdx.get(selFolder).length + " قناة");
        fAd.notifyDataSetChanged(); cAd.notifyDataSetChanged();
    }

    /* right arrow: the channels of the folder that is playing, as a list on the right.
       left arrow: all the folders on the left; choosing one shows its channels next to it. OK only chooses. */
    private void layoutPanel() {
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) listPanel.getLayoutParams();
        LinearLayout.LayoutParams fl = (LinearLayout.LayoutParams) fList.getLayoutParams(), cl = (LinearLayout.LayoutParams) cList.getLayoutParams();
        if (mode == 1) {        // the channels of the group: the right third of the screen, from the top to the bottom
            lp.gravity = Gravity.TOP | Gravity.RIGHT; lp.width = P(640); lp.height = -1; lp.setMargins(0, 0, 0, 0);
            GradientDrawable lg2 = new GradientDrawable(GradientDrawable.Orientation.RIGHT_LEFT, new int[]{ (0xFA << 24) | (TH_BG & 0xFFFFFF), (0xF0 << 24) | (TH_BG & 0xFFFFFF) });
            android.graphics.drawable.LayerDrawable ld = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[]{ new android.graphics.drawable.ColorDrawable(LG), lg2 });
            ld.setLayerInset(1, Math.max(2, P(3)), 0, 0, 0);
            listPanel.setBackground(ld); listPanel.setPadding(P(30), P(40), P(30), P(30)); listPanel.setElevation(P(24));
            fList.setVisibility(View.GONE); vDiv.setVisibility(View.GONE); cList.setVisibility(View.VISIBLE); cl.weight = 1f;
            listIcon.setVisibility(View.GONE); listCount.setVisibility(View.VISIBLE); listHeadLine.setVisibility(View.VISIBLE);
            listTitle.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, P(34));
            listHint.setVisibility(View.VISIBLE);
            listHint.setText("▲▼ تنقّل      OK تشغيل      ◄► المجموعة      رجوع إغلاق");
        } else {
            listIcon.setVisibility(View.VISIBLE); listCount.setVisibility(View.GONE); listHeadLine.setVisibility(View.GONE); listPanel.setElevation(0);
            listTitle.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, P(26));
            lp.gravity = Gravity.TOP | Gravity.LEFT; lp.width = P(foChOpen ? 1040 : 460); lp.height = -1; lp.setMargins(P(40), P(40), 0, P(40));
            listPanel.setBackground(rr(Color.parseColor("#F20B1220"), 26, Color.parseColor("#661E293B"), 1.5f)); listPanel.setPadding(P(26), P(28), P(26), P(22));
            fList.setVisibility(View.VISIBLE); vDiv.setVisibility(foChOpen ? View.VISIBLE : View.GONE); cList.setVisibility(foChOpen ? View.VISIBLE : View.GONE);
            fl.weight = foChOpen ? 0.42f : 1f; cl.weight = 0.58f;
            listHint.setVisibility(View.VISIBLE);
            listHint.setText(foChOpen ? "▲▼ تنقّل   OK تشغيل   ◄► بين العمودين" : "▲▼ تنقّل   OK فتح المجلد");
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
            GradientDrawable g = new GradientDrawable(); g.setColor(Color.BLACK); g.setStroke(P(3), LG); g.setCornerRadius(P(16));
            pipFrame.setBackground(g); pipFrame.setVisibility(View.GONE);
            root.addView(pipFrame, 0, new FrameLayout.LayoutParams(1, 1));
        }
        View[] vs = yt != null && yt.getVisibility() == View.VISIBLE ? new View[]{ arf, ccView, yt } : new View[]{ arf, ccView };
        if (!on || !panelOpen || mode == 1) {
            for (View v : vs) v.setLayoutParams(new FrameLayout.LayoutParams(-1, -1));
            pipFrame.setVisibility(View.GONE); return;
        }
        int w = getResources().getDisplayMetrics().widthPixels;
        float used = (foChOpen ? 1080f : 500f) / 1920f;
        int bw = Math.round(w * (1f - used) * 0.86f), bh = bw * 9 / 16, m = dp(28);
        int grav = Gravity.RIGHT | Gravity.CENTER_VERTICAL;
        for (View v : vs) { FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(bw, bh, grav); p.rightMargin = m; v.setLayoutParams(p); }
        FrameLayout.LayoutParams fp = new FrameLayout.LayoutParams(bw + P(12), bh + P(12), grav); fp.rightMargin = m - P(6);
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
        listPanel.animate().alpha(1f).translationX(0f).setDuration(motionMs(280)).setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();
    }

    /** the channel list: left / right moves to the next / previous group (right to left), with a short slide */
    private void groupStep(int d) {
        int n = fNames.size(); if (n < 2) return;
        selFolder = (selFolder + d + n) % n;
        chSel = Math.max(0, posIn(fIdx.get(selFolder), idx));
        cList.animate().cancel(); cList.setAlpha(0f); cList.setTranslationX(-d * dp(40));
        refreshPanel(); scrollList(cList, chSel);
        cList.animate().alpha(1f).translationX(0f).setDuration(motionMs(220)).setInterpolator(new android.view.animation.DecelerateInterpolator(1.8f)).start();
    }

    private void closePanel() {
        panelOpen = false; int was = mode; mode = 0; foChOpen = false;
        if (was == 1) { h.removeCallbacks(hide); h.postDelayed(hide, 3000); }
        listPanel.animate().cancel(); pip(false);
        listPanel.animate().alpha(0f).translationX((was == 1 ? 1 : -1) * dp(60)).setDuration(motionMs(200)).withEndAction(new Runnable() { public void run() { if (!panelOpen) listPanel.setVisibility(View.GONE); } }).start();
    }

    private boolean panelKey(int code) {
        int[] cur = fIdx.get(selFolder);
        switch (code) {
            case KeyEvent.KEYCODE_BACK:
                pickPip = false;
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
                if (mode == 1) { groupStep(-1); return true; }
                if (mode == 2 && foChOpen && focusCol == 0 && cur.length > 0) { focusCol = 1; refreshPanel(); }
                return true;
            case KeyEvent.KEYCODE_DPAD_LEFT:
                if (mode == 1) { groupStep(1); return true; }
                if (mode == 2 && foChOpen && focusCol == 1) { focusCol = 0; refreshPanel(); }
                return true;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
                if (mode == 2 && focusCol == 0) {          // OK on a folder: show its channels
                    foChOpen = true; focusCol = 1; chSel = Math.max(0, posIn(fIdx.get(selFolder), idx)); layoutPanel(); refreshPanel(); scrollList(cList, chSel);
                } else if (cur.length > 0 && pickPip) {   // choosing the second channel (or the new channel of one tile)
                    pickPip = false; int target = cur[Math.min(chSel, cur.length - 1)]; closePanel();
                    if (idx2 >= 0 && pickTile == 0) { if (target == idx2) flash("هذه هي القناة الثانية نفسها"); else { failed = 0; play(target); dualPaint(); } }
                    else startPip(target);
                } else if (cur.length > 0) {              // OK on a channel: play it
                    curFolder = selFolder; failed = 0; int target = cur[Math.min(chSel, cur.length - 1)]; closePanel(); play(target);
                }
                return true;
            default: return false;
        }
    }

    private int keyRepeat;
    private long lastOk, openedAt;
    private long lastOkEv = 0;
    private boolean handleKey(int code) {
        if (sheetOpen) return sheetKey(code);
        if (panelOpen) return panelKey(code);
        if (code == KeyEvent.KEYCODE_MENU || code == KeyEvent.KEYCODE_INFO || code == KeyEvent.KEYCODE_SETTINGS) { openSheet(vod ? "الصوت" : "القناة"); return true; }
        if (code == KeyEvent.KEYCODE_CAPTIONS) { openSheet("الترجمة"); return true; }
        if (code == KeyEvent.KEYCODE_MEDIA_AUDIO_TRACK) { openSheet("الصوت"); return true; }
        if (code == KeyEvent.KEYCODE_GUIDE && !vod) { openSheet("القناة"); return true; }
        if (!vod && dualOn() && dualKey(code)) return true;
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
            case KeyEvent.KEYCODE_PROG_RED: { int ch = idx; boolean on = !favs.get(ch); favs.set(ch, on); MainActivity.js("window.__liveFav && window.__liveFav(" + JSONObject.quote(urls.get(ch)) + "," + JSONObject.quote(names.get(ch)) + ")"); flash(on ? "⭐ أُضيفت إلى المفضلة" : "أُزيلت من المفضلة"); return true; }
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
                /* one press of OK is one press: some remotes send DPAD_CENTER and ENTER together, and the press that opened the player must not count again */
                { long up = android.os.SystemClock.uptimeMillis(); boolean twin = up - lastOkEv < 160 || up - openedAt < 450 || keyRepeat > 0; lastOkEv = up; if (twin) return true; }
                if (digits.length() > 0) { h.removeCallbacks(digitGo); digitGo.run(); return true; }
                if (System.currentTimeMillis() - lastOk < 600) { lastOk = 0; openSheet("القناة"); return true; }
                lastOk = System.currentTimeMillis(); showPanel(5000); return true;
            case KeyEvent.KEYCODE_BACK:
                if (digits.length() > 0) { digits = ""; numBox.setVisibility(View.GONE); return true; }
                if (idx2 >= 0) { stopPip(); return true; }
                finish(); return true;
            default: return false;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        if (e.getDownTime() < openedAt) return true;
        if (e.getAction() == KeyEvent.ACTION_DOWN) { keyRepeat = e.getRepeatCount(); if (handleKey(code)) { downHandled = code; return true; } }
        else if (e.getAction() == KeyEvent.ACTION_UP && downHandled == code) { downHandled = -1; return true; }
        return super.dispatchKeyEvent(e);
    }

    // ================================================================ the on-screen display (live: mockup «101», films: seek bar + controls)
    private static int GOLD = Color.parseColor("#38BDF8"); private static final int DIM = Color.parseColor("#94A3B8"), RED = Color.parseColor("#D83A3A");
    private final List<Integer> nos = new ArrayList<>();
    private final List<String> sids = new ArrayList<>(), imgs = new ArrayList<>();
    private final List<Boolean> favs = new ArrayList<>();
    private String xtH = "", xtU = "", xtP = "", packTitle = "";
    private androidx.media3.ui.AspectRatioFrameLayout arf;
    private float vidAspect = 16f / 9f;
    private int aspectMode = 0;           // 0 fit · 1 fill · 2 zoom · 3 16:9 · 4 4:3
    private float speed = 1f;
    // ---- every size below is a pixel of the 1920 × 1080 mockups, scaled to the real screen
    private float S = 1f;
    private int P(float v) { return Math.round(v * S); }
    private Typeface tjR, tjM, tjB, tjX, reem;
    private TextView T(float px, int color, Typeface tf) {
        TextView t = new TextView(this);
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, px * S); t.setTextColor(color); t.setIncludeFontPadding(false); t.setTypeface(tf);
        return t;
    }
    private GradientDrawable rr(int fill, float r, int stroke, float sw) {
        GradientDrawable g = new GradientDrawable(); g.setColor(fill); g.setCornerRadius(P(r));
        if (sw > 0) g.setStroke(Math.max(1, P(sw)), stroke);
        return g;
    }
    private TextView pill(String s, float txt, int fg, GradientDrawable bg, float hgt, float padX) {
        TextView t = T(txt, fg, tjB); t.setText(s); t.setGravity(Gravity.CENTER); t.setBackground(bg);
        t.setPadding(P(padX), 0, P(padX), 0); t.setHeight(P(hgt)); t.setMinWidth(P(hgt));
        return t;
    }
    private LinearLayout.LayoutParams lpw(float w, float hgt) { return new LinearLayout.LayoutParams(w < 0 ? (int) w : P(w), hgt < 0 ? (int) hgt : P(hgt)); }
    private View div() { View v = new View(this); v.setBackgroundColor(Color.parseColor("#2EFFFFFF")); return v; }
    private View barDiv() { View v = new View(this); v.setBackgroundColor(Color.parseColor("#1FFFFFFF")); return v; }
    private LinearLayout.LayoutParams barDivLp() { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(Math.max(1, P(2)), -1); p.topMargin = P(34); p.bottomMargin = P(34); return p; }
    private TextView barClock, barDay;
    private static int LG = Color.parseColor("#38BDF8"), VRED = LG, VCYAN = LG;
    private static final int LRED = Color.parseColor("#E52B2B");
    /* the interface in use lends the player its colours (written by side.js through setPref): accent, text on it, surface, panels */
    private static int TH_BG = Color.parseColor("#0B1220"), TH_PAN = Color.parseColor("#111A2C"), TH_PAN2 = Color.parseColor("#1E293B"), TH_ON = Color.parseColor("#04111F");
    private void loadTheme() {
        try {
            android.content.SharedPreferences sp = Media.prefs(this);
            String a = sp.getString("thAcc", ""), bg = sp.getString("thBg", ""), p1 = sp.getString("thPan", ""), p2 = sp.getString("thPan2", ""), on = sp.getString("thOn", "");
            int acc = a.isEmpty() ? Color.parseColor("#38BDF8") : Color.parseColor(a);
            GOLD = LG = VRED = VCYAN = acc;
            TH_BG = bg.isEmpty() ? Color.parseColor("#0B1220") : Color.parseColor(bg);
            TH_PAN = p1.isEmpty() ? Color.parseColor("#111A2C") : Color.parseColor(p1);
            TH_PAN2 = p2.isEmpty() ? Color.parseColor("#1E293B") : Color.parseColor(p2);
            TH_ON = on.isEmpty() ? Color.parseColor("#04111F") : Color.parseColor(on);
        } catch (Throwable ignored) { }
    }

    private FrameLayout topBar, liveTop, vodTop, knob;
    private LinearLayout liveBox, vodBox, ctlRow, sheet, sheetTabs, hintRow, nextCard;
    private String vodDesc = "", vodMeta = "";
    private TextView descV;
    private TextView liveBadge, qBadge, fpsBadge, aBadge, clockV, dateV, titleV, title2V, nowV, nextV, posV, remV, numBox, hintV, sheetTitle;
    private TextView nowLbl, startV, endV, nextLbl, nextTimeV, audChip, epgChip, vClock, vq, vhdr, vch, nextT1, nextT2, seekTip;
    private ImageView nextImg;
    private FrameLayout nowTrack, seekTrack, nextBar;
    private View nowFill, seekFill;
    private Icon sheetIcon;
    private android.widget.HorizontalScrollView sheetScroll;
    private ListView sheetList;
    private BaseAdapter sheetAd;
    private final List<String> optN = new ArrayList<>(), optTag = new ArrayList<>(), tabN = new ArrayList<>(), ctlIds = new ArrayList<>();
    private final java.util.HashMap<String, View> ctlViews = new java.util.HashMap<>();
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

    private GradientDrawable round(int color, int r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(dp(r)); return g; }
    /** a thin bar that fills from the left (times read left to right, as in the mockups) */
    private FrameLayout track(int fill, int back, float hgt) {
        FrameLayout f = new FrameLayout(this); f.setBackground(rr(back, hgt, 0, 0)); f.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        View v = new View(this); v.setBackground(rr(fill, hgt, 0, 0));
        f.addView(v, new FrameLayout.LayoutParams(0, -1, Gravity.LEFT));
        return f;
    }
    private void setBar(final FrameLayout t, final float frac) {
        if (t == null) return;
        t.post(new Runnable() { public void run() {
            View fill = t.getChildAt(0); FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) fill.getLayoutParams();
            p.width = Math.round(t.getWidth() * Math.max(0f, Math.min(1f, frac))); fill.setLayoutParams(p);
            if (t == seekTrack && knob != null) { FrameLayout.LayoutParams k = (FrameLayout.LayoutParams) knob.getLayoutParams(); k.leftMargin = p.width - P(16); knob.setLayoutParams(k);
                if (seekTip != null) { FrameLayout.LayoutParams q = (FrameLayout.LayoutParams) seekTip.getLayoutParams(); q.leftMargin = Math.max(0, p.width - P(60)); seekTip.setLayoutParams(q); } }
        } });
    }
    private static String fmt(long ms) { if (ms < 0) ms = 0; long s = ms / 1000, hh = s / 3600, m = (s % 3600) / 60, x = s % 60; return hh > 0 ? String.format(java.util.Locale.US, "%d:%02d:%02d", hh, m, x) : String.format(java.util.Locale.US, "%d:%02d", m, x); }
    private static String hm(long t) { java.util.Calendar c = java.util.Calendar.getInstance(); c.setTimeInMillis(t); return String.format(java.util.Locale.US, "%02d:%02d", c.get(java.util.Calendar.HOUR_OF_DAY), c.get(java.util.Calendar.MINUTE)); }
    private static String qName(int hg) { return hg >= 2000 ? "4K" : hg >= 1000 ? "FHD" : hg >= 700 ? "HD" : "SD"; }
    private static String langName(String l) {
        if (l == null || l.length() == 0 || "und".equals(l)) return "";
        try { String n = new java.util.Locale(l).getDisplayLanguage(new java.util.Locale("ar")); return n == null || n.length() == 0 ? l : n; } catch (Throwable t) { return l; }
    }
    private LinearLayout iconChip(String txt, String ic) {
        LinearLayout c = new LinearLayout(this); c.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); c.setGravity(Gravity.CENTER_VERTICAL);
        c.setBackground(rr(Color.parseColor("#CC111111"), 10, 0, 0)); c.setPadding(P(16), 0, P(16), 0);
        TextView t = T(20, Color.parseColor("#E6E6E6"), tjM); t.setText(txt); c.addView(t);
        LinearLayout.LayoutParams ip = lpw(22, 22); ip.leftMargin = P(10); c.addView(new Icon(this, ic, Color.parseColor("#E6E6E6")), ip);
        return c;
    }

    private void buildOsd() {
        S = getResources().getDisplayMetrics().widthPixels / 1920f;
        tjR = font("Tajawal-Regular.ttf", Typeface.DEFAULT); tjM = font("Tajawal-Medium.ttf", Typeface.DEFAULT); tjB = font("Tajawal-Bold.ttf", Typeface.DEFAULT_BOLD); tjX = font("Tajawal-ExtraBold.ttf", Typeface.DEFAULT_BOLD);
        reem = font("ReemKufi.ttf", Typeface.DEFAULT_BOLD);
        state = T(30, IVORY, tjB);
        state.setGravity(Gravity.CENTER); state.setShadowLayer(10, 0, 0, Color.BLACK);
        root.addView(state, new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER));
        dateV = T(1, 0, tjR);

        // ================= top
        topBar = new FrameLayout(this);
        // live (mockup «101»): ● LIVE · FHD · 50fps · AR · clock, at the top left
        liveTop = new FrameLayout(this);
        LinearLayout lb = new LinearLayout(this); lb.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); lb.setGravity(Gravity.CENTER_VERTICAL);
        liveBadge = pill("● LIVE", 22, IVORY, rr(LRED, 10, 0, 0), 52, 18);
        int dk = Color.parseColor("#D9111A2C");
        qBadge = pill("FHD", 21, IVORY, rr(dk, 10, 0, 0), 52, 14); fpsBadge = pill("", 21, IVORY, rr(dk, 10, 0, 0), 52, 14);
        aBadge = pill("", 21, IVORY, rr(dk, 10, 0, 0), 52, 14); clockV = pill("", 21, IVORY, rr(dk, 10, 0, 0), 52, 14);
        lb.addView(liveBadge);
        for (TextView t : new TextView[]{ qBadge, fpsBadge, aBadge, clockV }) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.leftMargin = P(12); lb.addView(t, p); }
        FrameLayout.LayoutParams lbp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.LEFT); lbp.leftMargin = P(60); lbp.topMargin = P(50);
        liveTop.addView(lb, lbp);
        topBar.addView(liveTop, new FrameLayout.LayoutParams(-1, -2));
        // films (mockup «بيت الجدة»): back circle · title · season and episode on the right, clock and 4K / HDR10 / 5.1 on the left
        vodTop = new FrameLayout(this);
        GradientDrawable vtg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{ Color.parseColor("#B3000000"), Color.TRANSPARENT });
        vodTop.setBackground(vtg); vodTop.setPadding(0, 0, 0, P(80));
        LinearLayout vr = new LinearLayout(this); vr.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        FrameLayout bk = new FrameLayout(this); bk.setBackground(rr(Color.parseColor("#33FFFFFF"), 32, 0, 0));
        bk.addView(new Icon(this, "back", IVORY), new FrameLayout.LayoutParams(P(30), P(30), Gravity.CENTER));
        LinearLayout.LayoutParams bkp = lpw(64, 64); bkp.topMargin = P(2); vr.addView(bk, bkp);
        LinearLayout tcol = new LinearLayout(this); tcol.setOrientation(LinearLayout.VERTICAL); tcol.setGravity(Gravity.RIGHT);
        titleV = T(52, IVORY, reem); title2V = T(26, Color.parseColor("#94A3B8"), tjM);
        tcol.addView(titleV); LinearLayout.LayoutParams t2 = new LinearLayout.LayoutParams(-2, -2); t2.topMargin = P(10); tcol.addView(title2V, t2);
        // paused (OK): the details of the film show under its title
        descV = T(24, Color.parseColor("#CBD5E1"), tjM); descV.setMaxLines(4); descV.setEllipsize(android.text.TextUtils.TruncateAt.END); descV.setGravity(Gravity.RIGHT); descV.setLineSpacing(0, 1.25f); descV.setVisibility(View.GONE);
        LinearLayout.LayoutParams dvp = new LinearLayout.LayoutParams(P(1100), -2); dvp.topMargin = P(18); tcol.addView(descV, dvp);
        LinearLayout.LayoutParams tcp = new LinearLayout.LayoutParams(-2, -2); tcp.rightMargin = P(28); vr.addView(tcol, tcp);
        FrameLayout.LayoutParams vrp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.RIGHT); vrp.rightMargin = P(80); vrp.topMargin = P(56);
        vodTop.addView(vr, vrp);
        LinearLayout vl = new LinearLayout(this); vl.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); vl.setGravity(Gravity.CENTER_VERTICAL);
        vClock = T(32, IVORY, tjB); vl.addView(vClock);
        int ol = Color.parseColor("#99FFFFFF");
        vq = pill("", 19, IVORY, rr(Color.TRANSPARENT, 8, ol, 2), 46, 12); vhdr = pill("HDR", 19, IVORY, rr(Color.TRANSPARENT, 8, ol, 2), 46, 12); vch = pill("", 19, IVORY, rr(Color.TRANSPARENT, 8, ol, 2), 46, 12);
        for (TextView t : new TextView[]{ vq, vhdr, vch }) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.leftMargin = P(16); vl.addView(t, p); }
        FrameLayout.LayoutParams vlp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.LEFT); vlp.leftMargin = P(96); vlp.topMargin = P(80);
        vodTop.addView(vl, vlp);
        topBar.addView(vodTop, new FrameLayout.LayoutParams(-1, -2));
        root.addView(topBar, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));

        // ================= bottom
        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{ Color.parseColor("#D9000000"), Color.parseColor("#66000000"), Color.TRANSPARENT });
        panel.setBackground(bg); panel.setPadding(P(50), P(140), P(50), P(46));

        // live: the hints over the bar (left), then the bar: number | logo + name | now showing | next
        hintRow = new LinearLayout(this); hintRow.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        String[][] hs = { { "القناة", "updown" }, { "قائمة القنوات", "list" }, { "الدليل", "cal" }, { "المفضلة", "star" } };
        for (int i = 0; i < hs.length; i++) { LinearLayout.LayoutParams p = lpw(-2, 50); if (i > 0) p.leftMargin = P(26); hintRow.addView(iconChip(hs[i][0], hs[i][1]), p); }
        LinearLayout.LayoutParams hrp = new LinearLayout.LayoutParams(-2, -2, 0f); hrp.bottomMargin = P(20); hrp.leftMargin = P(56); hrp.gravity = Gravity.LEFT;
        panel.addView(hintRow, hrp);

        liveBox = new LinearLayout(this); liveBox.setLayoutDirection(View.LAYOUT_DIRECTION_RTL); liveBox.setGravity(Gravity.CENTER_VERTICAL);
        GradientDrawable lbg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{ (0xF5 << 24) | (TH_PAN & 0xFFFFFF), (0xFA << 24) | (TH_BG & 0xFFFFFF) });
        android.graphics.drawable.LayerDrawable lbl = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[]{ new android.graphics.drawable.ColorDrawable(LG), lbg });
        lbl.setLayerInset(1, 0, Math.max(2, P(3)), 0, 0); liveBox.setBackground(lbl);
        numV = T(104, LG, tjX); numV.setGravity(Gravity.CENTER); numV.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        GradientDrawable ng = new GradientDrawable(GradientDrawable.Orientation.RIGHT_LEFT, new int[]{ (0x1A << 24) | (LG & 0xFFFFFF), 0 }); numV.setBackground(ng);
        liveBox.addView(numV, lpw(230, -1));
        liveBox.addView(barDiv(), barDivLp());
        LinearLayout chs = new LinearLayout(this); chs.setGravity(Gravity.CENTER_VERTICAL); chs.setPadding(P(34), 0, P(34), 0);
        logoBox = new FrameLayout(this);
        mono = T(34, IVORY, tjX); mono.setGravity(Gravity.CENTER); logoBox.addView(mono, new FrameLayout.LayoutParams(-1, -1));
        logo = new ImageView(this); logo.setScaleType(ImageView.ScaleType.FIT_CENTER); logo.setPadding(P(8), P(8), P(8), P(8));
        logoBox.addView(logo, new FrameLayout.LayoutParams(-1, -1));
        chs.addView(logoBox, lpw(104, 104));
        LinearLayout ncol = new LinearLayout(this); ncol.setOrientation(LinearLayout.VERTICAL); ncol.setPaddingRelative(P(26), 0, 0, 0);
        nameV = T(42, IVORY, tjX); nameV.setSingleLine(true); nameV.setEllipsize(android.text.TextUtils.TruncateAt.END);
        ncol.addView(nameV);
        LinearLayout chips = new LinearLayout(this);
        int gOl = Color.parseColor("#8C38BDF8");
        qualV = pill("FHD", 17, LG, rr(Color.TRANSPARENT, 6, gOl, 1.5f), 34, 10);
        audChip = pill("", 17, LG, rr(Color.TRANSPARENT, 6, gOl, 1.5f), 34, 10);
        epgChip = pill("EPG", 17, LG, rr(Color.TRANSPARENT, 6, gOl, 1.5f), 34, 10);
        chips.addView(qualV); for (TextView t : new TextView[]{ audChip, epgChip }) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.setMarginStart(P(10)); chips.addView(t, p); }
        subV = T(19, Color.parseColor("#94A3B8"), tjM); subV.setSingleLine(true); LinearLayout.LayoutParams svp = new LinearLayout.LayoutParams(-2, -2); svp.setMarginStart(P(12)); svp.gravity = Gravity.CENTER_VERTICAL; chips.addView(subV, svp);
        LinearLayout.LayoutParams cpp = new LinearLayout.LayoutParams(-2, -2); cpp.topMargin = P(16); ncol.addView(chips, cpp);
        chs.addView(ncol, new LinearLayout.LayoutParams(0, -2, 1f));
        liveBox.addView(chs, lpw(560, -2));
        liveBox.addView(barDiv(), barDivLp());
        LinearLayout now = new LinearLayout(this); now.setOrientation(LinearLayout.VERTICAL); now.setPadding(P(40), 0, P(40), 0);
        nowLbl = T(20, LG, tjB); nowLbl.setText("يُعرض الآن"); now.addView(nowLbl);
        nowV = T(38, IVORY, tjX); nowV.setSingleLine(true); nowV.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams nvp = new LinearLayout.LayoutParams(-1, -2); nvp.topMargin = P(10); now.addView(nowV, nvp);
        LinearLayout tr = new LinearLayout(this); tr.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); tr.setGravity(Gravity.CENTER_VERTICAL);
        startV = T(21, Color.parseColor("#94A3B8"), tjM); endV = T(21, Color.parseColor("#94A3B8"), tjM);
        nowTrack = track(LG, Color.parseColor("#24FFFFFF"), 4);
        tr.addView(startV); LinearLayout.LayoutParams ntp = new LinearLayout.LayoutParams(0, P(8), 1f); ntp.setMargins(P(16), 0, P(16), 0); tr.addView(nowTrack, ntp); tr.addView(endV);
        LinearLayout.LayoutParams trp = new LinearLayout.LayoutParams(-1, -2); trp.topMargin = P(22); now.addView(tr, trp);
        liveBox.addView(now, new LinearLayout.LayoutParams(0, -2, 1f));
        liveBox.addView(barDiv(), barDivLp());
        LinearLayout nx = new LinearLayout(this); nx.setOrientation(LinearLayout.VERTICAL); nx.setPadding(P(36), 0, P(36), 0);
        nextLbl = T(20, Color.parseColor("#64748B"), tjM); nextLbl.setText("التالي"); nx.addView(nextLbl);
        nextV = T(29, IVORY, tjB); nextV.setSingleLine(true); nextV.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams xvp = new LinearLayout.LayoutParams(-1, -2); xvp.topMargin = P(10); nx.addView(nextV, xvp);
        nextTimeV = T(22, Color.parseColor("#94A3B8"), tjM); LinearLayout.LayoutParams xtp = new LinearLayout.LayoutParams(-2, -2); xtp.topMargin = P(16); nx.addView(nextTimeV, xtp);
        liveBox.addView(nx, lpw(400, -2));
        liveBox.addView(barDiv(), barDivLp());
        // the clock at the left end of the bar
        LinearLayout ck = new LinearLayout(this); ck.setOrientation(LinearLayout.VERTICAL); ck.setGravity(Gravity.CENTER); ck.setBackgroundColor(Color.parseColor("#08FFFFFF"));
        barClock = T(46, IVORY, tjX); barClock.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); barClock.setGravity(Gravity.CENTER); ck.addView(barClock);
        barDay = T(19, Color.parseColor("#94A3B8"), tjM); barDay.setGravity(Gravity.CENTER); LinearLayout.LayoutParams bdp = new LinearLayout.LayoutParams(-2, -2); bdp.topMargin = P(8); ck.addView(barDay, bdp);
        liveBox.addView(ck, lpw(200, -1));
        LinearLayout.LayoutParams lbxp = lpw(-1, 206);
        panel.addView(liveBox, lbxp);

        // films / episodes: the seek bar (red, white knob), the times, then the controls
        vodBox = new LinearLayout(this); vodBox.setOrientation(LinearLayout.VERTICAL); vodBox.setPadding(P(30), 0, P(30), 0);
        FrameLayout sk = new FrameLayout(this); sk.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); sk.setClipChildren(false);
        seekTip = T(28, IVORY, tjB); seekTip.setGravity(Gravity.CENTER); seekTip.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); seekTip.setVisibility(View.INVISIBLE);
        FrameLayout.LayoutParams stp0 = new FrameLayout.LayoutParams(P(120), P(40), Gravity.LEFT | Gravity.TOP); sk.addView(seekTip, stp0);
        seekTrack = track(VRED, Color.parseColor("#4DFFFFFF"), 3);
        FrameLayout.LayoutParams stp = new FrameLayout.LayoutParams(-1, P(7), Gravity.LEFT | Gravity.TOP); stp.topMargin = P(66); sk.addView(seekTrack, stp);
        knob = new FrameLayout(this); GradientDrawable kn = new GradientDrawable(); kn.setShape(GradientDrawable.OVAL); kn.setColor(IVORY); kn.setStroke(P(5), Color.parseColor("#8038BDF8")); knob.setBackground(kn);
        FrameLayout.LayoutParams knp = new FrameLayout.LayoutParams(P(34), P(34), Gravity.LEFT | Gravity.TOP); knp.topMargin = P(53); sk.addView(knob, knp);
        vodBox.addView(sk, lpw(-1, 92));
        FrameLayout tms = new FrameLayout(this); tms.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        posV = T(24, IVORY, tjM); remV = T(24, IVORY, tjM);
        tms.addView(posV, new FrameLayout.LayoutParams(-2, -2, Gravity.LEFT)); tms.addView(remV, new FrameLayout.LayoutParams(-2, -2, Gravity.RIGHT));
        LinearLayout.LayoutParams tmp = new LinearLayout.LayoutParams(-1, -2); tmp.topMargin = P(20); vodBox.addView(tms, tmp);
        ctlRow = new LinearLayout(this); ctlRow.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); ctlRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams crp = lpw(-1, 132); crp.topMargin = P(22);
        vodBox.addView(ctlRow, crp);
        panel.addView(vodBox, new LinearLayout.LayoutParams(-1, -2));
        root.addView(panel, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));

        // the number being typed (gold, top right)
        numBox = T(80, TH_ON, tjX); numBox.setBackground(rr(LG, 18, 0, 0)); numBox.setPadding(P(34), P(14), P(34), P(8)); numBox.setVisibility(View.GONE);
        numBox.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        FrameLayout.LayoutParams nbp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.RIGHT); nbp.setMargins(0, P(140), P(60), 0);
        root.addView(numBox, nbp);

        // the «next episode» card (left, over the seek bar)
        nextCard = new LinearLayout(this); nextCard.setOrientation(LinearLayout.VERTICAL);
        nextCard.setBackground(rr(Color.parseColor("#F2111A2C"), 20, Color.parseColor("#661E293B"), 1.5f)); nextCard.setClipToOutline(true);
        FrameLayout ni = new FrameLayout(this); ni.setBackgroundColor(TH_BG);
        nextImg = new ImageView(this); nextImg.setScaleType(ImageView.ScaleType.CENTER_CROP); ni.addView(nextImg, new FrameLayout.LayoutParams(-1, -1));
        TextView ntag = pill("الحلقة التالية", 21, IVORY, rr(VRED, 8, 0, 0), 40, 12);
        FrameLayout.LayoutParams ntp2 = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.RIGHT); ntp2.setMargins(0, P(16), P(16), 0); ni.addView(ntag, ntp2);
        nextCard.addView(ni, lpw(-1, 200));
        nextBar = track(VRED, Color.parseColor("#4DFFFFFF"), 0); nextCard.addView(nextBar, lpw(-1, 5));
        nextT1 = T(28, IVORY, tjX); nextT1.setSingleLine(true); nextT1.setEllipsize(android.text.TextUtils.TruncateAt.END); nextT1.setPadding(P(22), P(26), P(22), 0);
        nextT2 = T(22, Color.parseColor("#94A3B8"), tjM); nextT2.setPadding(P(22), P(16), P(22), P(24));
        nextCard.addView(nextT1); nextCard.addView(nextT2);
        nextCard.setVisibility(View.GONE);
        FrameLayout.LayoutParams ncp = new FrameLayout.LayoutParams(P(430), -2, Gravity.BOTTOM | Gravity.LEFT); ncp.setMargins(P(80), 0, 0, P(300));
        root.addView(nextCard, ncp);

        // ================= the options sheet (mockup «الترجمة والصوت»): title, segmented tabs, round choices
        sheet = new LinearLayout(this); sheet.setOrientation(LinearLayout.VERTICAL); sheet.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        sheet.setPadding(P(26), P(30), P(26), P(26)); sheet.setElevation(P(20));
        LinearLayout sh = new LinearLayout(this); sh.setGravity(Gravity.CENTER_VERTICAL);
        sheetTitle = T(32, IVORY, tjX); sheetTitle.setSingleLine(true); sheetTitle.setEllipsize(android.text.TextUtils.TruncateAt.END);
        sh.addView(sheetTitle, new LinearLayout.LayoutParams(-2, -2));
        sheetIcon = new Icon(this, "cc", IVORY); LinearLayout.LayoutParams sip = lpw(30, 30); sip.setMarginStart(P(14)); sh.addView(sheetIcon, sip);
        LinearLayout.LayoutParams shp0 = new LinearLayout.LayoutParams(-1, -2); shp0.setMarginStart(P(8)); sheet.addView(sh, shp0);
        sheetScroll = new android.widget.HorizontalScrollView(this); sheetScroll.setHorizontalScrollBarEnabled(false);
        sheetScroll.setBackground(rr(Color.parseColor("#40000000"), 18, 0, 0)); sheetScroll.setPadding(P(6), P(6), P(6), P(6));
        sheetTabs = new LinearLayout(this); sheetScroll.addView(sheetTabs);
        LinearLayout.LayoutParams stl = new LinearLayout.LayoutParams(-1, -2); stl.topMargin = P(26); stl.bottomMargin = P(18); sheet.addView(sheetScroll, stl);
        sheetList = newList(); sheet.addView(sheetList, lpw(-1, 5 * 66 + 2));
        sheet.setVisibility(View.GONE);
        FrameLayout.LayoutParams shp = new FrameLayout.LayoutParams(P(520), -2, Gravity.TOP | Gravity.LEFT); shp.setMargins(P(60), P(252), 0, 0);
        root.addView(sheet, shp);
        sheetAd = new BaseAdapter() {
            public int getCount() { return optN.size(); }
            public Object getItem(int p) { return null; }
            public long getItemId(int p) { return p; }
            public View getView(int p, View v, ViewGroup g) {
                LinearLayout r;
                if (v == null) {
                    r = new LinearLayout(LiveActivity.this); r.setGravity(Gravity.CENTER_VERTICAL); r.setPadding(P(22), 0, P(20), 0);
                    r.setMinimumHeight(P(66));
                    TextView t = T(26, IVORY, tjM); t.setSingleLine(true); t.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    r.addView(t, new LinearLayout.LayoutParams(-2, -2));
                    TextView tg = T(19, Color.parseColor("#94A3B8"), tjR); LinearLayout.LayoutParams tgp = new LinearLayout.LayoutParams(-2, -2); tgp.setMarginStart(P(12)); r.addView(tg, tgp);
                    r.addView(new View(LiveActivity.this), new LinearLayout.LayoutParams(0, 1, 1f));
                    r.addView(new Icon(LiveActivity.this, "radio0", IVORY), lpw(34, 34));
                    r.setLayoutParams(new android.widget.AbsListView.LayoutParams(-1, P(66)));
                } else r = (LinearLayout) v;
                TextView t = (TextView) r.getChildAt(0), tg = (TextView) r.getChildAt(1); Icon rd = (Icon) r.getChildAt(3);
                boolean on = optOn.get(p), act = optDo.get(p) != null, foc = p == sheetSel;
                int acc = vod ? VCYAN : LG;
                t.setText(optN.get(p)); t.setTypeface(on ? tjB : tjM);
                t.setTextColor(foc ? TH_ON : on && !act ? acc : act || on ? IVORY : Color.parseColor("#CBD5E1"));
                String tag = optTag.get(p); tg.setText(tag); tg.setVisibility(tag.length() > 0 ? View.VISIBLE : View.GONE);
                tg.setTextColor(foc ? Color.parseColor("#475569") : Color.parseColor("#94A3B8"));
                rd.setVisibility(act ? View.VISIBLE : View.INVISIBLE);
                rd.set(on ? "radio1" : "radio0", on ? (foc ? Color.parseColor("#0284C7") : acc) : foc ? Color.parseColor("#64748B") : Color.parseColor("#99FFFFFF"));
                r.setBackground(foc ? rr(IVORY, 16, 0, 0) : null);
                return r;
            }
        };
        sheetList.setAdapter(sheetAd);
        h.post(clockTick);
    }

    private final Runnable clockTick = new Runnable() { public void run() {
        java.util.Calendar c = java.util.Calendar.getInstance();
        if (clockV != null) {
            clockV.setText(hm(c.getTimeInMillis()));
            if (barClock != null) { barClock.setText(hm(c.getTimeInMillis())); barDay.setText(new String[]{ "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت" }[c.get(java.util.Calendar.DAY_OF_WEEK) - 1]); }
            int hr = c.get(java.util.Calendar.HOUR_OF_DAY) % 12; if (hr == 0) hr = 12;
            vClock.setText(String.format(java.util.Locale.US, "%d:%02d %s", hr, c.get(java.util.Calendar.MINUTE), c.get(java.util.Calendar.HOUR_OF_DAY) < 12 ? "AM" : "PM"));
        }
        if (!vod && idx >= 0 && idx < urls.size()) showEpg(idx);
        h.postDelayed(this, 20000);
    } };

    private void showDetails(boolean on) {
        if (descV == null) return;
        String t = (vodMeta.length() > 0 ? vodMeta + "\n" : "") + vodDesc;
        descV.setText(t); descV.setVisibility(on && t.trim().length() > 0 ? View.VISIBLE : View.GONE);
    }

    /** the OSD shows what this item is; the live bar and the film bar are two faces of the same panel */
    private void fillOsd() {
        String n = names.get(idx);
        liveBox.setVisibility(vod ? View.GONE : View.VISIBLE); hintRow.setVisibility(vod ? View.GONE : View.VISIBLE);
        panel.setPadding(vod ? P(50) : 0, P(140), vod ? P(50) : 0, vod ? P(46) : 0);   /* live: the bar runs from edge to edge */
        vodBox.setVisibility(vod ? View.VISIBLE : View.GONE);
        liveTop.setVisibility(vod ? View.GONE : View.VISIBLE); vodTop.setVisibility(vod ? View.VISIBLE : View.GONE);
        if (vod) {
            String t1 = n, t2 = "";
            if (packTitle.length() > 0) {
                int k = packTitle.indexOf(" • ");
                if (k > 0) { t1 = packTitle.substring(0, k); t2 = packTitle.substring(k + 3) + "  •  " + n; }
                else if (!packTitle.equals(n)) { t1 = packTitle; t2 = n; }
            }
            titleV.setText(t1); title2V.setText(t2); title2V.setVisibility(t2.length() > 0 ? View.VISIBLE : View.GONE);
            vq.setVisibility(View.GONE); vhdr.setVisibility(View.GONE); vch.setVisibility(View.GONE);
            buildCtl(); updSeek(); nextCard.setVisibility(View.GONE); nextShown = -1; return;
        }
        qBadge.setText("…"); fpsBadge.setVisibility(View.GONE); aBadge.setVisibility(View.GONE); audChip.setVisibility(View.GONE);
        nameV.setText(n); qualV.setText("…");
        subV.setText(""); subV.setVisibility(View.GONE);
        epgChip.setVisibility(sids.get(idx).length() > 0 ? View.VISIBLE : View.GONE);
        int no = nos.get(idx);
        if (no <= 0) { int[] zo = fIdx.get(curFolder); int zp = posIn(zo, idx); no = zp < 0 ? 1 : zp + 1; }
        numV.setText(String.valueOf(no));
        mono.setText(abbr(n));
        logoBox.setBackground(rr(tintOf(n), 18, 0, 0));
        logo.setImageBitmap(null);
        final int forIdx = idx;
        Bitmap lg = logoOf(idx, new Runnable() { public void run() { if (idx == forIdx) { Bitmap b = logoCache.get(logos.get(forIdx)); if (b != null) { logo.setImageBitmap(b); logoBox.setBackground(rr(IVORY, 18, 0, 0)); mono.setText(""); } } } });
        if (lg != null) { logo.setImageBitmap(lg); logoBox.setBackground(rr(IVORY, 18, 0, 0)); mono.setText(""); }
        showEpg(idx); loadEpg(idx);
    }
    /** R1 / 24 / D+ / DOC as the mockup, or the first two letters of an Arabic name */
    static String abbr(String n) {
        n = n.replaceFirst("^ال", "").trim();
        Matcher m = Pattern.compile("\\d+").matcher(n); String dg = m.find() ? m.group() : "";
        String[] w = n.replaceAll("[\\d\\s+]+", " ").trim().split("\\s+");
        String w0 = w.length > 0 ? w[0] : "";
        if (w0.length() > 0 && w0.charAt(0) < 128) { String s = (w0.substring(0, Math.min(dg.length() > 0 ? 1 : 3, w0.length())) + dg).toUpperCase(java.util.Locale.US); return s.substring(0, Math.min(3, s.length())); }
        return dg.length() > 0 ? dg.substring(0, Math.min(3, dg.length())) : w0.substring(0, Math.min(2, w0.length()));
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
        nextLbl.setText("التالي");
        if (sid.length() == 0) { epgEmpty("لا يوجد دليل برامج لهذه القناة"); return; }
        List<Prog> l = epg.get(sid);
        if (l == null) { epgEmpty("جارٍ جلب دليل البرامج…"); return; }
        long now = System.currentTimeMillis();
        Prog cur = null, nx = null;
        for (Prog p : l) { if (p.e <= now) continue; if (p.s <= now && cur == null) cur = p; else if (p.s > now && nx == null) nx = p; }
        if (cur == null && nx == null) { epgEmpty("لا يوجد دليل برامج لهذه القناة"); return; }
        nowLbl.setVisibility(View.VISIBLE);
        if (cur != null) {
            nowV.setText(cur.t); startV.setText(hm(cur.s)); endV.setText(hm(cur.e));
            ((View) nowTrack.getParent()).setVisibility(View.VISIBLE); setBar(nowTrack, (now - cur.s) / (float) Math.max(1, cur.e - cur.s));
        } else { nowV.setText("لا يوجد برنامج معروف الآن"); ((View) nowTrack.getParent()).setVisibility(View.INVISIBLE); }
        if (nx != null) { nextV.setText(nx.t); nextTimeV.setText("⁦" + hm(nx.s) + " – " + hm(nx.e) + "⁩"); nextV.setVisibility(View.VISIBLE); nextTimeV.setVisibility(View.VISIBLE); }
        else { nextV.setText("—"); nextTimeV.setText(""); }
    }
    private void epgEmpty(String msg) {
        nowLbl.setVisibility(View.VISIBLE);
        nowV.setText(msg == null || msg.length() == 0 ? names.get(idx) : msg);
        ((View) nowTrack.getParent()).setVisibility(View.INVISIBLE);
        nextV.setText("—"); nextTimeV.setText("");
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
            boolean hdr = v.colorInfo != null && (v.colorInfo.colorTransfer == C.COLOR_TRANSFER_ST2084 || v.colorInfo.colorTransfer == C.COLOR_TRANSFER_HLG);
            qBadge.setText(qName(v.height)); qualV.setText(qName(v.height));
            if (v.frameRate > 0) { fpsBadge.setText(Math.round(v.frameRate) + "fps"); fpsBadge.setVisibility(View.VISIBLE); } else fpsBadge.setVisibility(View.GONE);
            vq.setText(qName(v.height)); vq.setVisibility(View.VISIBLE);
            vhdr.setText(v.colorInfo != null && v.colorInfo.colorTransfer == C.COLOR_TRANSFER_HLG ? "HLG" : "HDR10"); vhdr.setVisibility(hdr ? View.VISIBLE : View.GONE);
        }
        if (a != null) {
            String code = a.language == null || "und".equals(a.language) ? "" : a.language.length() > 2 ? a.language.substring(0, 2) : a.language;
            aBadge.setText(code.toUpperCase(java.util.Locale.US)); aBadge.setVisibility(code.length() > 0 ? View.VISIBLE : View.GONE);
            String ln = langName(a.language); audChip.setText(ln); audChip.setVisibility(ln.length() > 0 ? View.VISIBLE : View.GONE);
            vch.setText(a.channelCount >= 6 ? "5.1" : a.channelCount == 2 ? "2.0" : ""); vch.setVisibility(a.channelCount >= 2 ? View.VISIBLE : View.GONE);
        }
        if (vod) updCtl();
    }

    // ---------------------------------------------------------------- film controls (mockup «بيت الجدة»)
    /** ids from right to left, as the arrows move: ◄ goes to the next one */
    private void buildCtl() {
        ctlIds.clear(); ctlRow.removeAllViews(); ctlViews.clear();
        boolean many = urls.size() > 1;
        ctlIds.add("aud"); ctlIds.add("sub"); ctlIds.add("q");
        if (many) ctlIds.add("next");
        ctlIds.add("ff"); ctlIds.add("pp"); ctlIds.add("rw");
        if (many) ctlIds.add("prev");
        if (many) ctlIds.add("eps");
        ctlIds.add("spd"); ctlIds.add("asp");
        // the row is laid out left to right: aspect · speed · episodes | prev · -10 · pause · +10 · next | quality · subtitles · sound
        String[] order = { "asp", "spd", "eps", "|", "prev", "rw", "pp", "ff", "next", "|", "q", "sub", "aud" };
        for (String id : order) {
            if (id.equals("|")) { ctlRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f)); continue; }
            if (!ctlIds.contains(id)) continue;
            View v; LinearLayout.LayoutParams p;
            if (id.equals("pp")) {
                FrameLayout f = new FrameLayout(this);
                FrameLayout in = new FrameLayout(this);
                in.addView(new Icon(this, "pause", TH_ON), new FrameLayout.LayoutParams(P(46), P(46), Gravity.CENTER));
                f.addView(in, new FrameLayout.LayoutParams(P(108), P(108), Gravity.CENTER));
                v = f; p = lpw(128, 128); p.setMargins(P(18), 0, P(18), 0);
            } else if (id.equals("prev") || id.equals("next") || id.equals("rw") || id.equals("ff")) {
                FrameLayout f = new FrameLayout(this);
                f.addView(new Icon(this, id, IVORY), new FrameLayout.LayoutParams(P(id.equals("rw") || id.equals("ff") ? 38 : 30), P(id.equals("rw") || id.equals("ff") ? 38 : 30), Gravity.CENTER));
                v = f; p = lpw(76, 76); p.setMargins(P(9), 0, P(9), 0);
            } else if (id.equals("asp")) {
                FrameLayout f = new FrameLayout(this);
                f.addView(new Icon(this, "aspect", IVORY), new FrameLayout.LayoutParams(P(30), P(30), Gravity.CENTER));
                v = f; p = lpw(76, 64);
            } else {
                LinearLayout c = new LinearLayout(this); c.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); c.setGravity(Gravity.CENTER_VERTICAL);
                c.setPadding(P(24), 0, P(24), 0);
                boolean val = id.equals("aud") || id.equals("sub") || id.equals("q");
                TextView vt = T(25, VRED, tjB); if (val) c.addView(vt);
                TextView lt = T(25, IVORY, tjM); LinearLayout.LayoutParams lp0 = new LinearLayout.LayoutParams(-2, -2); if (val) lp0.leftMargin = P(12); c.addView(lt, lp0);
                String ic = id.equals("aud") ? "vol" : id.equals("sub") ? "cc" : id.equals("q") ? "hd" : id.equals("eps") ? "list" : "speed";
                LinearLayout.LayoutParams ip = lpw(28, 28); ip.leftMargin = P(14); c.addView(new Icon(this, ic, IVORY), ip);
                v = c; p = lpw(-2, 64); p.leftMargin = P(id.equals("asp") || id.equals("q") ? 0 : 18);
                if (id.equals("spd") || id.equals("eps")) p.leftMargin = P(18);
                if (id.equals("sub") || id.equals("aud")) p.leftMargin = P(18);
            }
            ctlRow.addView(v, p); ctlViews.put(id, v);
        }
        updCtl();
    }
    private String trackVal(int type) {
        if (player == null) return "";
        if (type == C.TRACK_TYPE_VIDEO) {
            boolean ovr = false;
            for (androidx.media3.common.TrackGroup tg : player.getTrackSelectionParameters().overrides.keySet()) if (tg.type == type) ovr = true;
            Format v = player.getVideoFormat();
            return ovr && v != null && v.height > 0 ? qName(v.height) : "تلقائي";
        }
        for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
            if (g.getType() != type) continue;
            for (int i = 0; i < g.length; i++) if (g.isTrackSelected(i)) { Format f = g.getTrackFormat(i); String l = langName(f.language); return l.length() > 0 ? l : f.label != null ? f.label : type == C.TRACK_TYPE_AUDIO ? "تلقائي" : "تشغيل"; }
        }
        return type == C.TRACK_TYPE_TEXT ? "إيقاف" : "تلقائي";
    }
    private void updCtl() {
        boolean pl = player != null && player.getPlayWhenReady();
        String focusId = ctl >= 0 && ctl < ctlIds.size() ? ctlIds.get(ctl) : "";
        int dark = TH_PAN, glass = Color.parseColor("#2EFFFFFF");
        for (String id : ctlIds) {
            View v = ctlViews.get(id); if (v == null) continue;
            boolean f = id.equals(focusId);
            if (id.equals("pp")) {
                FrameLayout fr = (FrameLayout) v; FrameLayout in = (FrameLayout) fr.getChildAt(0);
                GradientDrawable ring = new GradientDrawable(); ring.setShape(GradientDrawable.OVAL); ring.setColor(Color.TRANSPARENT); ring.setStroke(P(f ? 7 : 5), f ? VRED : Color.parseColor("#D9F0233C"));
                fr.setBackground(ring);
                GradientDrawable c = new GradientDrawable(); c.setShape(GradientDrawable.OVAL); c.setColor(IVORY); in.setBackground(c);
                ((Icon) in.getChildAt(0)).set(pl ? "pause" : "play", dark);
                continue;
            }
            if (v instanceof FrameLayout) {
                GradientDrawable b = new GradientDrawable(); if (!id.equals("asp")) b.setShape(GradientDrawable.OVAL); else b.setCornerRadius(P(14));
                b.setColor(f ? IVORY : glass); v.setBackground(b);
                ((Icon) ((FrameLayout) v).getChildAt(0)).color(f ? dark : IVORY);
                continue;
            }
            LinearLayout c = (LinearLayout) v;
            c.setBackground(rr(f ? IVORY : glass, 14, 0, 0));
            boolean val = id.equals("aud") || id.equals("sub") || id.equals("q");
            TextView lt = (TextView) c.getChildAt(val ? 1 : 0);
            lt.setText(id.equals("aud") ? "الصوت" : id.equals("sub") ? "الترجمة" : id.equals("q") ? "الجودة" : id.equals("eps") ? "الحلقات" : (speed == 1f ? "1.0" : String.valueOf(speed)) + "x");
            lt.setTextColor(f ? dark : IVORY);
            if (val) { TextView vt = (TextView) c.getChildAt(0); vt.setText(trackVal(id.equals("aud") ? C.TRACK_TYPE_AUDIO : id.equals("sub") ? C.TRACK_TYPE_TEXT : C.TRACK_TYPE_VIDEO)); vt.setTextColor(f ? Color.parseColor("#D0102A") : VRED); }
            ((Icon) c.getChildAt(c.getChildCount() - 1)).color(f ? dark : IVORY);
        }
    }
    private void updSeek() {
        if (player == null || posV == null) return;
        long dur = player.getDuration(), pos = seekPending ? seekTarget : player.getCurrentPosition();
        posV.setText(fmt(pos));
        remV.setText(dur > 0 ? "-" + fmt(dur - pos) : "--:--");
        seekTip.setText(fmt(pos)); seekTip.setVisibility(seekPending ? View.VISIBLE : View.INVISIBLE);
        setBar(seekTrack, dur > 0 ? pos / (float) dur : 0f);
    }
    private int nextShown = -1;
    private final Runnable vodTick = new Runnable() { public void run() {
        if (!vod || player == null) return;
        if (panel.getVisibility() == View.VISIBLE) updSeek();
        long dur = player.getDuration(), pos = player.getCurrentPosition();
        if (idx < urls.size() - 1 && dur > 60000 && dur - pos < 20000 && dur - pos > 0) {
            int nx = idx + 1;
            if (nextShown != nx) {
                nextShown = nx; nextT1.setText(names.get(nx)); nextImg.setImageBitmap(null);
                final String u = imgs.get(nx);
                if (u.startsWith("http")) { Bitmap b = logoCache.get(u); if (b != null) nextImg.setImageBitmap(b); else bmpOf(u, new Runnable() { public void run() { Bitmap b2 = logoCache.get(u); if (b2 != null && nextShown == idx + 1) nextImg.setImageBitmap(b2); } }); }
            }
            long left = Math.max(1, (dur - pos) / 1000);
            nextT2.setText("تبدأ خلال " + left + " " + (left <= 10 ? "ثوانٍ" : "ثانية") + "  •  OK للتشغيل الآن");
            setBar(nextBar, 1f - (dur - pos) / 20000f);
            nextCard.setVisibility(View.VISIBLE);
        } else { nextCard.setVisibility(View.GONE); nextShown = -1; }
        h.postDelayed(this, 500);
    } };
    /** a picture from an address, kept with the logos */
    private void bmpOf(final String u, final Runnable done) {
        if (logoBusy.contains(u)) return; logoBusy.add(u);
        pool.execute(new Runnable() { public void run() {
            Bitmap bm = null;
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                c.setConnectTimeout(8000); c.setReadTimeout(10000);
                try (InputStream in = c.getInputStream()) {
                    byte[] all = readAll(in, 4000000);
                    BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; BitmapFactory.decodeByteArray(all, 0, all.length, o);
                    int s = 1; while (o.outWidth / (s * 2) >= 480) s *= 2;
                    BitmapFactory.Options o2 = new BitmapFactory.Options(); o2.inSampleSize = s; bm = BitmapFactory.decodeByteArray(all, 0, all.length, o2);
                }
            } catch (Throwable ignored) { }
            final Bitmap fb = bm;
            h.post(new Runnable() { public void run() { if (fb != null) { logoCache.put(u, fb); done.run(); } } });
        } });
    }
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
    private static final java.util.List<String> AV = java.util.Arrays.asList("الترجمة", "الصوت", "حجم الخط");
    private void openSheet(String tab) {
        tabN.clear();
        if (!vod) tabN.add("القناة");
        tabN.add("الترجمة"); tabN.add("الصوت"); tabN.add("حجم الخط"); tabN.add("الجودة");
        if (vod) tabN.add("السرعة");
        tabN.add("الشاشة");
        if (vod && urls.size() > 1) tabN.add("الحلقات");
        sheetTab = Math.max(0, tabN.indexOf(tab));
        sheetOpen = true; sheetSel = 0;
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, vod ? new int[]{ Color.parseColor("#F2111A2C"), Color.parseColor("#F20B1220") } : new int[]{ Color.parseColor("#F2111A2C"), Color.parseColor("#F20B1220") });
        g.setCornerRadius(P(30)); g.setStroke(Math.max(1, P(1.5f)), vod ? Color.parseColor("#40FFFFFF") : Color.parseColor("#4D38BDF8"));
        sheet.setBackground(g);
        sheet.setVisibility(View.VISIBLE); sheet.setAlpha(0f); sheet.setTranslationX(-P(40));
        sheet.animate().alpha(1f).translationX(0f).setDuration(200).start();
        fillSheet(true);
    }
    private void closeSheet() { sheetOpen = false; sheet.setVisibility(View.GONE); }
    private void opt(String n, boolean on, Runnable r) { optN.add(n); optOn.add(on); optDo.add(r); optTag.add(""); }
    private void fillSheet(boolean jump) {
        optN.clear(); optOn.clear(); optDo.clear(); optTag.clear();
        String t = tabN.get(sheetTab);
        boolean av = AV.contains(t);
        sheetTitle.setText(av ? "الترجمة والصوت" : "القناة".equals(t) ? (nos.get(idx) > 0 ? nos.get(idx) + "  •  " : "") + names.get(idx) : "حجم الخط".equals(t) ? "الحجم" : t);
        sheetIcon.set("القناة".equals(t) ? "tv" : av ? "cc" : "الجودة".equals(t) ? "hd" : "السرعة".equals(t) ? "speed" : "الشاشة".equals(t) ? "aspect" : "list", IVORY);
        sheetTabs.removeAllViews();
        View cur = null;
        for (int i = 0; i < tabN.size(); i++) {
            boolean on = i == sheetTab;
            TextView c = T(24, on ? IVORY : Color.parseColor("#CBD5E1"), on ? tjB : tjM); c.setText("حجم الخط".equals(tabN.get(i)) ? "الحجم" : tabN.get(i)); c.setGravity(Gravity.CENTER);
            c.setBackground(on ? rr(vod ? Color.parseColor("#4DFFFFFF") : Color.parseColor("#4038BDF8"), 14, 0, 0) : null);
            sheetTabs.addView(c, lpw(150, 58)); if (on) cur = c;
        }
        if (cur != null) { final View cv = cur; sheetScroll.post(new Runnable() { public void run() { sheetScroll.smoothScrollTo(Math.max(0, cv.getLeft() - (sheetScroll.getWidth() - cv.getWidth()) / 2), 0); } }); }
        if ("القناة".equals(t)) {
            final int ch = idx;
            opt(favs.get(ch) ? "إزالتها من المفضلة" : "أضفها للمفضلة", favs.get(ch), new Runnable() { public void run() {
                boolean on = !favs.get(ch); favs.set(ch, on);
                MainActivity.js("window.__liveFav && window.__liveFav(" + JSONObject.quote(urls.get(ch)) + "," + JSONObject.quote(names.get(ch)) + ")");
                flash(on ? "⭐ أُضيفت إلى المفضلة" : "أُزيلت من المفضلة");
            } });
            if (idx2 < 0) opt("عرض قناتين", false, new Runnable() { public void run() { closeSheet(); pickSecond(); } });
            else {
                opt("بدّل القناتين (" + names.get(idx2) + ")", false, new Runnable() { public void run() { closeSheet(); swapPip(); } });
                opt("إغلاق عرض القناتين", false, new Runnable() { public void run() { closeSheet(); stopPip(); } });
            }
            String sid = sids.get(ch); List<Prog> l = sid.length() > 0 ? epg.get(sid) : null;
            if (sid.length() == 0) opt("لا يوجد دليل برامج لهذه القناة", false, null);
            else if (l == null) opt("جارٍ جلب دليل البرامج…", false, null);
            else if (l.isEmpty()) opt("لا يوجد دليل برامج لهذه القناة", false, null);
            else for (Prog p : l) { opt(p.t, p.s <= System.currentTimeMillis(), null); optTag.set(optTag.size() - 1, "⁦" + hm(p.s) + "⁩"); }
        } else if ("الصوت".equals(t) || "الترجمة".equals(t) || "الجودة".equals(t)) {
            final int type = "الصوت".equals(t) ? C.TRACK_TYPE_AUDIO : "الترجمة".equals(t) ? C.TRACK_TYPE_TEXT : C.TRACK_TYPE_VIDEO;
            List<Tracks.Group> gs = new ArrayList<>(); List<Integer> ix = new ArrayList<>(); boolean any = false;
            if (player != null) for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
                if (g.getType() != type) continue;
                for (int i = 0; i < g.length; i++) if (g.isTrackSupported(i)) { gs.add(g); ix.add(i); if (g.isTrackSelected(i)) any = true; }
            }
            boolean ovr = false;
            if (player != null) for (androidx.media3.common.TrackGroup tg : player.getTrackSelectionParameters().overrides.keySet()) if (tg.type == type) ovr = true;
            if (type == C.TRACK_TYPE_TEXT) opt("إيقاف", !any, new Runnable() { public void run() { pickAuto(type, true); } });
            if (type == C.TRACK_TYPE_VIDEO && gs.size() > 0) opt("تلقائي", !ovr, new Runnable() { public void run() { pickAuto(type, false); } });
            if (type == C.TRACK_TYPE_VIDEO && gs.size() > 0) optTag.set(optTag.size() - 1, "حسب سرعة النت");
            for (int k = 0; k < gs.size(); k++) {
                final Tracks.Group g = gs.get(k); final int i = ix.get(k); Format f = g.getTrackFormat(i);
                opt(label(type, f), g.isTrackSelected(i) && (type != C.TRACK_TYPE_VIDEO || ovr), new Runnable() { public void run() { pickTrack(type, g, i); } });
                String tag = type == C.TRACK_TYPE_TEXT ? (f.sampleMimeType != null && f.sampleMimeType.contains("subrip") ? "SRT" : f.sampleMimeType != null && f.sampleMimeType.contains("vtt") ? "VTT" : "") : "";
                if ((f.selectionFlags & C.SELECTION_FLAG_DEFAULT) != 0) tag = tag.length() > 0 ? tag + " · افتراضي" : "افتراضي";
                optTag.set(optTag.size() - 1, tag);
            }
            if (gs.isEmpty()) opt(type == C.TRACK_TYPE_TEXT ? "لا توجد ترجمة لهذا البث" : type == C.TRACK_TYPE_AUDIO ? "لهذا البث صوت واحد" : "لهذا البث جودة واحدة", false, null);
        } else if ("حجم الخط".equals(t)) {
            final float[] sz = { 0.8f, 1f, 1.3f, 1.65f }; String[] nm = { "صغير", "عادي", "كبير", "كبير جداً" };
            float cv = ccScale();
            for (int i = 0; i < sz.length; i++) { final float z = sz[i]; opt(nm[i], Math.abs(cv - z) < 0.01f, new Runnable() { public void run() { Media.prefs(LiveActivity.this).edit().putFloat("ccScale", z).apply(); applyQuietMode(); } }); }
        } else if ("السرعة".equals(t)) {
            final float[] sp = { 0.5f, 0.75f, 1f, 1.25f, 1.5f, 2f };
            for (final float z : sp) opt(z == 1f ? "عادية  1.0x" : z + "x", Math.abs(speed - z) < 0.01f, new Runnable() { public void run() { speed = z; if (player != null) player.setPlaybackParameters(new PlaybackParameters(z)); } });
        } else if ("الشاشة".equals(t)) {
            String[] nm = { "ملائمة (بدون قص)", "ملء الشاشة (مطّ)", "تكبير (قص الأطراف)", "16:9", "4:3" };
            for (int i = 0; i < nm.length; i++) { final int m = i; opt(nm[i], aspectMode == m, new Runnable() { public void run() { aspectMode = m; Media.prefs(LiveActivity.this).edit().putInt("aspect", m).apply(); applyAspect(); } }); }
        } else if ("الحلقات".equals(t)) {
            for (int i = 0; i < urls.size(); i++) { final int k = i; opt(names.get(i), i == idx, new Runnable() { public void run() { closeSheet(); play(k); } }); }
            if (jump) sheetSel = idx;
        }
        if (jump && !"الحلقات".equals(t)) { sheetSel = 0; for (int i = 0; i < optOn.size(); i++) if (optOn.get(i) && optDo.get(i) != null) { sheetSel = i; break; } }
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
        if (found < 0) { flash("لا توجد قناة برقم " + want); return; }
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
                if (src == null) { state.setText("تعذّر تشغيل رابط يوتيوب هذا داخل التطبيق"); showPanel(8000); return; }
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
        stopPip();
        if (yt != null) { try { yt.destroy(); } catch (Throwable ignored) { } yt = null; }
        h.removeCallbacksAndMessages(null);
        finish();
    }

    /* ---------------------------------------------------------------- two channels at once
       two tiles (the shapes of the approved picture: side by side · halves · slanted · main + small · side buttons · perspective),
       the shape is chosen in the settings of قنواتي (dl in the pack) · the sound comes from one tile at a time · works for free and IPTV channels */
    private static final String[] DL_N = { "متجاورتان", "نصفين كاملين", "مائلتان", "رئيسية وصغيرة", "أزرار جانبية", "منظور" };
    private int dl = 0, dFocus = 0, dBtn = -1, dAud = 0, pickTile = 1;
    private androidx.media3.exoplayer.ExoPlayer player2;
    private DefaultHttpDataSource.Factory http2;
    private FrameLayout dualWrap, tileA, tileB;
    private androidx.media3.ui.AspectRatioFrameLayout arfA, arfB;
    private android.view.TextureView tvA, tvB;
    private DualFrame frA, frB;
    private TextView dNameA, dNameB, dSubA, dSubB, dSndA, dSndB;
    private LinearLayout dBar;
    private final List<TextView> dBtns = new ArrayList<>();
    private int idx2 = -1;
    private boolean pickPip, dPaused;
    private float vA = 16f / 9f, vB = 16f / 9f;
    private long dOk;

    /** the border of a tile: a rounded rectangle, or a slanted one */
    private class DualFrame extends View {
        boolean on, slant;
        private final android.graphics.Paint pt = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        DualFrame(android.content.Context c) { super(c); pt.setStyle(android.graphics.Paint.Style.STROKE); }
        @Override protected void onDraw(android.graphics.Canvas c) {
            float w = getWidth(), hh = getHeight(), sw = P(on ? 5 : 2);
            pt.setStrokeWidth(sw); pt.setColor(on ? LG : Color.parseColor("#475569"));
            android.graphics.Path q = new android.graphics.Path(); float o = sw / 2f;
            if (slant) { float k = hh * 0.16f; q.moveTo(k + o, o); q.lineTo(w - o, o); q.lineTo(w - k - o, hh - o); q.lineTo(o, hh - o); q.close(); }
            else q.addRoundRect(new android.graphics.RectF(o, o, w - o, hh - o), P(16), P(16), android.graphics.Path.Direction.CW);
            c.drawPath(q, pt);
        }
    }

    private boolean dualOn() { return idx2 >= 0 && dualWrap != null && dualWrap.getVisibility() == View.VISIBLE; }
    private void pickSecond() {
        if (vod) return;
        pickPip = true; pickTile = 1; openChannels(); flash("اختر القناة الثانية واضغط OK");
    }
    private FrameLayout.LayoutParams fl(float x, float y, float w, float hh) {
        FrameLayout.LayoutParams q = new FrameLayout.LayoutParams(P(w), P(hh), Gravity.TOP | Gravity.LEFT); q.leftMargin = P(x); q.topMargin = P(y); return q;
    }
    private FrameLayout makeTile(final boolean first) {
        FrameLayout t = new FrameLayout(this);
        androidx.media3.ui.AspectRatioFrameLayout af = new androidx.media3.ui.AspectRatioFrameLayout(this);
        af.setResizeMode(androidx.media3.ui.AspectRatioFrameLayout.RESIZE_MODE_FIT);
        android.view.TextureView tv = new android.view.TextureView(this);
        af.addView(tv, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        t.addView(af, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        View shade = new View(this); shade.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] { Color.parseColor("#CC000000"), Color.TRANSPARENT }));
        t.addView(shade, new FrameLayout.LayoutParams(-1, P(150), Gravity.TOP));
        LinearLayout col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL); col.setPadding(P(26), P(18), P(26), 0);
        TextView nm = T(34, IVORY, tjB), sb = T(20, Color.parseColor("#CBD5E1"), tjM);
        nm.setSingleLine(true); nm.setEllipsize(android.text.TextUtils.TruncateAt.END); sb.setSingleLine(true); sb.setEllipsize(android.text.TextUtils.TruncateAt.END);
        col.addView(nm); col.addView(sb); t.addView(col, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        TextView live = pill("● مباشر", 17, IVORY, rr(Color.parseColor("#E11D2E"), 8, 0, 0), 30, 12);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.RIGHT); lp.setMargins(P(16), P(16), P(16), 0); t.addView(live, lp);
        TextView snd = pill("", 20, INK, rr(LG, 24, 0, 0), 42, 16);
        FrameLayout.LayoutParams sp = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.LEFT); sp.setMargins(P(18), 0, 0, P(16)); t.addView(snd, sp);
        DualFrame fr = new DualFrame(this); t.addView(fr, new FrameLayout.LayoutParams(-1, -1));
        if (first) { arfA = af; tvA = tv; dNameA = nm; dSubA = sb; dSndA = snd; frA = fr; } else { arfB = af; tvB = tv; dNameB = nm; dSubB = sb; dSndB = snd; frB = fr; }
        return t;
    }
    private void buildDual() {
        if (dualWrap != null) return;
        dualWrap = new FrameLayout(this); dualWrap.setBackgroundColor(Color.BLACK); dualWrap.setVisibility(View.GONE);
        dualWrap.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        tileA = makeTile(true); tileB = makeTile(false);
        dualWrap.addView(tileA); dualWrap.addView(tileB);
        dBar = new LinearLayout(this); dBar.setGravity(Gravity.CENTER); dBar.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        dualWrap.addView(dBar);
        root.addView(dualWrap, 1, new FrameLayout.LayoutParams(-1, -1));
    }
    private final String[] D_BTN = { "الصوت", "تبديل القناتين", "إيقاف مؤقت", "تغيير القناة", "شاشة كاملة", "المفضلة", "الشكل" };
    private void layoutDual() {
        boolean side = dl == 4;
        dBar.setOrientation(side ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
        dBar.removeAllViews(); dBtns.clear();
        for (int i = 0; i < D_BTN.length; i++) {
            TextView b = pill(D_BTN[i], 24, IVORY, rr(TH_PAN2, 14, 0, 0), 64, 22);
            LinearLayout.LayoutParams q = side ? new LinearLayout.LayoutParams(P(250), P(64)) : new LinearLayout.LayoutParams(-2, P(64));
            if (side) q.setMargins(0, 0, 0, P(12)); else q.setMargins(P(7), 0, P(7), 0);
            dBar.addView(b, q); dBtns.add(b);
        }
        float[][] r;   // A: x, y, w, h · B: x, y, w, h · bar: x, y, w, h
        switch (dl) {
            case 1: r = new float[][] { { 0, 0, 957, 1080 }, { 963, 0, 957, 1080 }, { 160, 930, 1600, 90 } }; break;
            case 2: r = new float[][] { { 40, 150, 1000, 560 }, { 880, 150, 1000, 560 }, { 160, 800, 1600, 90 } }; break;
            case 3: r = new float[][] { { 60, 130, 1290, 726 }, { 1380, 130, 480, 270 }, { 160, 920, 1600, 90 } }; break;
            case 4: r = new float[][] { { 50, 190, 760, 428 }, { 830, 190, 760, 428 }, { 1620, 150, 260, 780 } }; break;
            case 5: r = new float[][] { { 100, 200, 840, 473 }, { 980, 200, 840, 473 }, { 160, 800, 1600, 90 } }; break;
            default: r = new float[][] { { 60, 170, 888, 500 }, { 972, 170, 888, 500 }, { 160, 760, 1600, 90 } }; break;
        }
        tileA.setLayoutParams(fl(r[0][0], r[0][1], r[0][2], r[0][3])); tileB.setLayoutParams(fl(r[1][0], r[1][1], r[1][2], r[1][3]));
        dBar.setLayoutParams(fl(r[2][0], r[2][1], r[2][2], r[2][3]));
        boolean slant = dl == 2;
        frA.slant = slant; frB.slant = slant;
        for (FrameLayout t : new FrameLayout[] { tileA, tileB }) { t.setRotationY(0f); t.setClipToOutline(false); }
        if (dl == 5) { tileA.setCameraDistance(P(9000) * 1f); tileB.setCameraDistance(P(9000) * 1f); tileA.setRotationY(16f); tileB.setRotationY(-16f); }
        if (dl == 1) { frA.setVisibility(View.GONE); frB.setVisibility(View.GONE); } else { frA.setVisibility(View.VISIBLE); frB.setVisibility(View.VISIBLE); }
        applyTileAspect(true); applyTileAspect(false);
        dualPaint();
    }
    /** the picture of a slanted tile is sheared to the same slant */
    private void applyTileAspect(boolean first) {
        androidx.media3.ui.AspectRatioFrameLayout af = first ? arfA : arfB; android.view.TextureView tv = first ? tvA : tvB; float v = first ? vA : vB;
        if (af == null) return;
        af.setAspectRatio(v);
        final android.view.TextureView t2 = tv;
        t2.post(new Runnable() { public void run() {
            if (dl == 2 && t2.getWidth() > 0) { android.graphics.Matrix m = new android.graphics.Matrix(); m.postSkew(-0.16f, 0f, t2.getWidth() / 2f, t2.getHeight() / 2f); t2.setTransform(m); }
            else t2.setTransform(null);
        } });
    }
    private String dualSub(int i) {
        String sb = subs.get(i); String sid = sids.get(i); List<Prog> l = sid.length() > 0 ? epg.get(sid) : null;
        if (l != null) { long now = System.currentTimeMillis(); for (Prog pg : l) if (pg.s <= now && pg.e > now) { sb = pg.t + " · متبقي " + Math.max(1, (pg.e - now) / 60000) + " دقيقة"; break; } }
        return sb == null ? "" : sb;
    }
    private void dualPaint() {
        if (dualWrap == null || idx2 < 0) return;
        dNameA.setText((nos.get(idx) > 0 ? nos.get(idx) + "  •  " : "") + names.get(idx)); dSubA.setText(dualSub(idx));
        dNameB.setText((nos.get(idx2) > 0 ? nos.get(idx2) + "  •  " : "") + names.get(idx2)); dSubB.setText(dualSub(idx2));
        frA.on = dBtn < 0 && dFocus == 0; frB.on = dBtn < 0 && dFocus == 1; frA.invalidate(); frB.invalidate();
        dSndA.setText(dAud == 0 ? "🔊 الصوت من هذه القناة" : "🔇 صامتة"); dSndB.setText(dAud == 1 ? "🔊 الصوت من هذه القناة" : "🔇 صامتة");
        dSndA.setBackground(rr(dAud == 0 ? LG : Color.parseColor("#B3000000"), 24, dAud == 0 ? 0 : Color.parseColor("#475569"), 2)); dSndA.setTextColor(dAud == 0 ? INK : Color.parseColor("#94A3B8"));
        dSndB.setBackground(rr(dAud == 1 ? LG : Color.parseColor("#B3000000"), 24, dAud == 1 ? 0 : Color.parseColor("#475569"), 2)); dSndB.setTextColor(dAud == 1 ? INK : Color.parseColor("#94A3B8"));
        boolean small = dl == 3;
        dNameB.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, (small ? 24 : 34) * S); dSubB.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, (small ? 15 : 20) * S);
        for (int i = 0; i < dBtns.size(); i++) {
            TextView b = dBtns.get(i); boolean f = i == dBtn;
            b.setBackground(rr(f ? LG : TH_PAN2, 14, 0, 0)); b.setTextColor(f ? TH_ON : IVORY);
            if (i == 2) b.setText(dPaused ? "تشغيل" : "إيقاف مؤقت");
            if (i == 6) b.setText("الشكل: " + DL_N[dl]);
        }
        if (dBtn >= 0 && dBtn < dBtns.size()) dBtns.get(dBtn).setBackground(rr(LG, 14, 0, 0));
        dualVol();
    }
    /** the sound comes from one tile only: the other player is silent, whatever re-applies the volume */
    private void dualVol() {
        if (player != null) player.setVolume(dAud == 0 ? 1f : 0f);
        if (player2 != null) player2.setVolume(dAud == 1 ? 1f : 0f);
    }
    private void startPip(int i) {
        if (i < 0 || i >= urls.size() || yts.get(i)) { flash("لا تعمل هذه القناة في عرض القناتين"); return; }
        if (i == idx) { flash("هذه هي القناة المفتوحة نفسها"); return; }
        buildDual();
        boolean first = !dualOn();
        if (player2 == null) {
            http2 = new DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(12000).setReadTimeoutMs(12000);
            player2 = new ExoPlayer.Builder(this, new androidx.media3.exoplayer.DefaultRenderersFactory(this).setEnableDecoderFallback(true)).setMediaSourceFactory(new DefaultMediaSourceFactory(this).setDataSourceFactory(http2)).build();
            player2.setVideoTextureView(tvB);
            player2.setTrackSelectionParameters(player2.getTrackSelectionParameters().buildUpon().setMaxVideoSize(1280, 720).build());
            player2.addListener(new Player.Listener() {
                @Override public void onPlayerError(PlaybackException e) { flash("تعذّر تشغيل القناة الثانية"); stopPip(); }
                @Override public void onVideoSizeChanged(androidx.media3.common.VideoSize v) { if (v.height > 0) { vB = v.width * v.pixelWidthHeightRatio / v.height; applyTileAspect(false); } }
            });
        }
        idx2 = i;
        java.util.Map<String, String> hd = new java.util.HashMap<>();
        if (refs.get(i).length() > 0) hd.put("Referer", refs.get(i));
        http2.setDefaultRequestProperties(hd);
        http2.setUserAgent(uas.get(i).length() > 0 ? uas.get(i) : "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/120 Safari/537.36");
        player2.setMediaItem(MediaItem.fromUri(urls.get(i))); player2.prepare(); player2.setPlayWhenReady(!dPaused);
        loadEpg(i);
        if (first) {
            try { dl = Math.max(0, Math.min(DL_N.length - 1, Media.prefs(this).getInt("dualLayout", dl))); } catch (Throwable ignored) { }
            dFocus = 1; dBtn = -1; dAud = 0; dPaused = false;
            try { player.setVideoTextureView(tvA); } catch (Throwable ignored) { }
            if (player != null) { player.addListener(dualVs); player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setMaxVideoSize(1280, 720).build()); }
            arf.setVisibility(View.INVISIBLE); ccView.setVisibility(View.GONE);
            h.removeCallbacks(hide); hide.run(); panel.setVisibility(View.GONE); if (topBar != null) topBar.setVisibility(View.GONE);
            dualWrap.setVisibility(View.VISIBLE);
            layoutDual();
        } else dualPaint();
        dualPaint();
    }
    private final Player.Listener dualVs = new Player.Listener() {
        @Override public void onVideoSizeChanged(androidx.media3.common.VideoSize v) { if (v.height > 0) { vA = v.width * v.pixelWidthHeightRatio / v.height; applyTileAspect(true); } }
    };
    private void stopPip() {
        boolean was = idx2 >= 0; idx2 = -1; pickPip = false;
        if (player2 != null) { try { player2.release(); } catch (Throwable ignored) { } player2 = null; }
        if (was && player != null) {
            try { player.removeListener(dualVs); } catch (Throwable ignored) { }
            try { player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().clearVideoSizeConstraints().build()); } catch (Throwable ignored) { }
            try { player.setVideoSurfaceView(sv); } catch (Throwable ignored) { }
            player.setVolume(1f); applyQuietMode();
            if (dPaused) player.setPlayWhenReady(true);
        }
        dPaused = false;
        if (dualWrap != null) dualWrap.setVisibility(View.GONE);
        if (arf != null) arf.setVisibility(View.VISIBLE);
        if (ccView != null) ccView.setVisibility(View.VISIBLE);
    }
    /** the two channels trade places (the sound stays with the same channel) */
    private void swapPip() {
        if (idx2 < 0) return;
        int a = idx, b = idx2; failed = 0; dAud = 1 - dAud; dFocus = 1 - dFocus; play(b); startPip(a);
    }
    private void dualFav() {
        final int ch = dFocus == 0 ? idx : idx2; boolean on = !favs.get(ch); favs.set(ch, on);
        MainActivity.js("window.__liveFav && window.__liveFav(" + JSONObject.quote(urls.get(ch)) + "," + JSONObject.quote(names.get(ch)) + ")");
        flash(on ? "⭐ أُضيفت إلى المفضلة" : "أُزيلت من المفضلة");
    }
    private void dualAct(int b) {
        switch (b) {
            case 0: dAud = 1 - dAud; break;
            case 1: swapPip(); break;
            case 2: dPaused = !dPaused; if (player != null) player.setPlayWhenReady(!dPaused); if (player2 != null) player2.setPlayWhenReady(!dPaused); break;
            case 3: pickPip = true; pickTile = dFocus; openChannels(); break;
            case 4: if (dFocus == 1) { int t = idx2; failed = 0; stopPip(); play(t); } else stopPip(); return;
            case 5: dualFav(); break;
            case 6: dl = (dl + 1) % DL_N.length; try { Media.prefs(this).edit().putInt("dualLayout", dl).apply(); } catch (Throwable ignored) { }
                MainActivity.js("window.__dualLayout && window.__dualLayout(" + dl + ")"); layoutDual(); return;
            default: break;
        }
        dualPaint();
    }
    /** change the channel of one tile by one step inside the open folder */
    private void dualZap(int dir) {
        int[] cur = fIdx.get(curFolder); if (cur.length < 2) return;
        int at = dFocus == 0 ? idx : idx2, pos = posIn(cur, at);
        int nx = cur[((pos < 0 ? 0 : pos) + dir + cur.length) % cur.length];
        if (nx == idx || nx == idx2) nx = cur[((pos < 0 ? 0 : pos) + 2 * dir + cur.length) % cur.length];
        if (nx == idx || nx == idx2) return;
        if (dFocus == 0) { failed = 0; play(nx); } else startPip(nx);
    }
    private boolean dualKey(int code) {
        boolean side = dl == 4;
        switch (code) {
            case KeyEvent.KEYCODE_BACK:
                if (dBtn >= 0) { dBtn = -1; dualPaint(); } else stopPip();
                return true;
            case KeyEvent.KEYCODE_DPAD_LEFT:
                if (dBtn < 0) dFocus = 0; else if (side) dBtn = -1; else dBtn = Math.min(dBtns.size() - 1, dBtn + 1);
                dualPaint(); return true;
            case KeyEvent.KEYCODE_DPAD_RIGHT:
                if (dBtn < 0) dFocus = 1; else if (!side) dBtn = Math.max(0, dBtn - 1);
                dualPaint(); return true;
            case KeyEvent.KEYCODE_DPAD_DOWN:
                if (dBtn < 0) dBtn = 0; else if (side) dBtn = Math.min(dBtns.size() - 1, dBtn + 1);
                dualPaint(); return true;
            case KeyEvent.KEYCODE_DPAD_UP:
                if (dBtn > 0 && side) dBtn--; else if (dBtn >= 0) dBtn = -1; else dualZap(-1);
                dualPaint(); return true;
            case KeyEvent.KEYCODE_CHANNEL_UP: case KeyEvent.KEYCODE_PAGE_UP: dualZap(1); return true;
            case KeyEvent.KEYCODE_CHANNEL_DOWN: case KeyEvent.KEYCODE_PAGE_DOWN: dualZap(-1); return true;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
                if (dBtn >= 0) { dualAct(dBtn); return true; }
                if (System.currentTimeMillis() - dOk < 600) { dOk = 0; openSheet("القناة"); return true; }
                dOk = System.currentTimeMillis(); dAud = dFocus; dualPaint(); return true;
            default: return false;
        }
    }
}
