package com.cleantv.launcher;

import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Small banners drawn above other apps (adhan, match alerts, live score). */
public class Overlay {
    /** v26: the alerts take the colours of the interface chosen on the screen (the page writes them), «شاشة ٥٦» by default */
    static int skin(Context c, String key, String def) {
        try { return Color.parseColor(Media.prefs(c).getString(key, def)); } catch (Throwable t) { return Color.parseColor(def); }
    }
    static int skinA(Context c, String key, String def, int alpha) { int x = skin(c, key, def); return Color.argb(alpha, Color.red(x), Color.green(x), Color.blue(x)); }

    private static final Handler H = new Handler(Looper.getMainLooper());
    private static View banner, corner;
    private static TextView cornerText;

    static boolean allowed(Context c) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c);
    }

    private static int dp(Context c, float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics());
    }

    private static WindowManager.LayoutParams params(int gravity, int y) {
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT);
        p.gravity = gravity;
        p.y = y;
        return p;
    }

    private static TextView text(Context c, String s, float sp, int color, boolean bold) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);
        return t;
    }

    static void showBanner(final Context ctx, final String title, final String sub, final long ms) {
        final Context c = ctx.getApplicationContext();
        if (!allowed(c)) return;
        H.post(new Runnable() {
            @Override
            public void run() {
                try {
                    hideBannerNow(c);
                    LinearLayout box = new LinearLayout(c);
                    box.setOrientation(LinearLayout.VERTICAL);
                    box.setGravity(Gravity.CENTER);
                    int pad = dp(c, 14);
                    box.setPadding(pad * 2, pad, pad * 2, pad);
                    GradientDrawable bg = new GradientDrawable();
                    bg.setColor(skinA(c, "nxDk", "#3B2416", 240));
                    bg.setCornerRadius(dp(c, 18));
                    bg.setStroke(dp(c, 3), skin(c, "nxAcc", "#E07A2E"));
                    box.setBackground(bg);
                    box.addView(text(c, title, 22, skin(c, "nxAcc2", "#E3B23C"), true));
                    if (sub != null && sub.length() > 0) box.addView(text(c, sub, 15, Color.argb(220, 255, 255, 255), false));
                    WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
                    wm.addView(box, params(Gravity.TOP | Gravity.CENTER_HORIZONTAL, dp(c, 24)));
                    banner = box;
                    H.postDelayed(new Runnable() { @Override public void run() { hideBannerNow(c); } }, ms);
                } catch (Throwable ignored) { }
            }
        });
    }

    static void hideBanner(final Context ctx) {
        H.post(new Runnable() { @Override public void run() { hideBannerNow(ctx.getApplicationContext()); } });
    }

    private static void hideBannerNow(Context c) {
        if (banner == null) return;
        try { ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).removeView(banner); } catch (Throwable ignored) { }
        banner = null;
    }

    static void showCorner(final Context ctx, final String s) {
        final Context c = ctx.getApplicationContext();
        if (!allowed(c)) return;
        H.post(new Runnable() {
            @Override
            public void run() {
                try {
                    if (corner != null && cornerText != null) { cornerText.setText(s); return; }
                    TextView t = text(c, s, 15, Color.WHITE, true);
                    int pad = dp(c, 8);
                    t.setPadding(pad * 2, pad, pad * 2, pad);
                    GradientDrawable bg = new GradientDrawable();
                    bg.setColor(Color.argb(200, 10, 12, 18));
                    bg.setCornerRadius(dp(c, 12));
                    t.setBackground(bg);
                    WindowManager.LayoutParams p = params(Gravity.BOTTOM | Gravity.LEFT, dp(c, 20));
                    p.x = dp(c, 20);
                    ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).addView(t, p);
                    corner = t;
                    cornerText = t;
                } catch (Throwable ignored) { }
            }
        });
    }

    static void hideCorner(final Context ctx) {
        final Context c = ctx.getApplicationContext();
        H.post(new Runnable() {
            @Override
            public void run() {
                if (corner == null) return;
                try { ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).removeView(corner); } catch (Throwable ignored) { }
                corner = null;
                cornerText = null;
            }
        });
    }

    // ---------- scores strip above other apps (optional, chosen in the app) ----------
    private static View strip;
    private static TextView stripBadge, stripText;
    private static String[] stripPages = new String[0];
    private static String stripBadgeTxt = "";
    private static boolean stripOn = false;
    private static int stripIdx = 0, stripTick = 0;
    private static boolean stripLoop = false;

    /** The page tells us what the strip should say; it is drawn only while another app is in front. */
    static void setStrip(final Context ctx, final boolean on, final String badge, final String[] pages) {
        final Context c = ctx.getApplicationContext();
        H.post(new Runnable() {
            @Override
            public void run() {
                stripOn = on && pages != null && pages.length > 0;
                stripPages = pages == null ? new String[0] : pages;
                stripBadgeTxt = badge == null ? "" : badge;
                if (stripIdx >= stripPages.length) stripIdx = 0;
                if (stripOn && !stripLoop) { stripLoop = true; H.post(new Runnable() { @Override public void run() { stripStep(c); } }); }
                else if (!stripOn) hideStrip(c);
                else paintStrip();
            }
        });
    }

    private static void stripStep(Context c) {
        if (!stripOn) { stripLoop = false; hideStrip(c); return; }
        boolean want = !MainActivity.foreground && allowed(c);
        if (want) {
            if (strip == null) showStrip(c);
            if (++stripTick >= 5) { stripTick = 0; stripIdx = (stripIdx + 1) % stripPages.length; }
            paintStrip();
        } else hideStrip(c);
        final Context cc = c;
        H.postDelayed(new Runnable() { @Override public void run() { stripStep(cc); } }, 1500);
    }

    private static void paintStrip() {
        if (strip == null || stripPages.length == 0) return;
        String pg = stripPages[Math.min(stripIdx, stripPages.length - 1)];
        int tab = pg.indexOf('\t');
        stripBadge.setText(tab > 0 ? pg.substring(0, tab) : stripBadgeTxt);
        stripText.setText(tab >= 0 ? pg.substring(tab + 1) : pg);
    }

    private static void showStrip(Context c) {
        try {
            LinearLayout row = new LinearLayout(c);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
            row.setBackgroundColor(skinA(c, "nxDk", "#3B2416", 240));
            TextView b = text(c, "", 17, Color.WHITE, true);
            b.setBackgroundColor(skin(c, "nxAcc", "#E07A2E"));
            b.setPadding(dp(c, 18), dp(c, 8), dp(c, 18), dp(c, 8));
            TextView t = text(c, "", 19, Color.rgb(239, 231, 212), true);
            t.setSingleLine(true);
            t.setPadding(dp(c, 16), dp(c, 8), dp(c, 16), dp(c, 8));
            row.addView(b);
            row.addView(t, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            WindowManager.LayoutParams p = params(Gravity.BOTTOM, 0);
            p.width = WindowManager.LayoutParams.MATCH_PARENT;
            ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).addView(row, p);
            strip = row; stripBadge = b; stripText = t;
        } catch (Throwable ignored) { strip = null; }
    }

    private static void hideStrip(Context c) {
        if (strip == null) return;
        try { ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).removeView(strip); } catch (Throwable ignored) { }
        strip = null; stripBadge = null; stripText = null;
    }

    /* v26: the update's progress line, along the top edge, above any app */
    private static View prog; private static TextView progText; private static android.widget.ProgressBar progBar;
    static void showProgress(final Context ctx, final int pct, final String label) {
        final Context c = ctx.getApplicationContext();
        if (!allowed(c)) return;
        H.post(new Runnable() {
            @Override
            public void run() {
                try {
                    if (prog != null) { progText.setText(label); progBar.setProgress(pct); return; }
                    LinearLayout box = new LinearLayout(c);
                    box.setOrientation(LinearLayout.VERTICAL);
                    box.setBackgroundColor(Color.argb(225, 10, 12, 18));
                    progBar = new android.widget.ProgressBar(c, null, android.R.attr.progressBarStyleHorizontal);
                    progBar.setMax(100); progBar.setProgress(pct);
                    try { progBar.setProgressTintList(android.content.res.ColorStateList.valueOf(skin(c, "nxAcc", "#E07A2E"))); } catch (Throwable ignored) { }
                    box.addView(progBar, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(c, 8)));
                    progText = text(c, label, 15, Color.WHITE, true);
                    int pad = dp(c, 4);
                    progText.setPadding(pad, pad, pad, pad);
                    box.addView(progText);
                    WindowManager.LayoutParams p = params(Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0);
                    p.width = WindowManager.LayoutParams.MATCH_PARENT;
                    ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).addView(box, p);
                    prog = box;
                } catch (Throwable ignored) { }
            }
        });
    }

    static void hideProgress(final Context ctx) {
        final Context c = ctx.getApplicationContext();
        H.post(new Runnable() {
            @Override
            public void run() {
                if (prog == null) return;
                try { ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).removeView(prog); } catch (Throwable ignored) { }
                prog = null; progText = null; progBar = null;
            }
        });
    }
}
