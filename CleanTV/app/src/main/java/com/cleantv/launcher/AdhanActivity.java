package com.cleantv.launcher;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.LinearInterpolator;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * The adhan card, above any app: a small glass card in the corner instead of a box in the middle of the picture.
 * A ring around the mosque shows what is left: while the adhan plays it turns slowly, once it is silent (no sound, or
 * «كتم الصوت») it empties over 20 seconds and the card leaves by itself. Two buttons only: «إغلاق» and «كتم الصوت».
 * Colours come from the interface that is on (nxDk / nxAcc / nxAcc2, written by the web side).
 */
public class AdhanActivity extends Activity {
    private static final long SILENT_MS = 20000;
    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean withSound, playing;
    private Ring ring;
    private TextView mode;
    private Button mute;
    private Typeface bold, reg;

    private int dp(float v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private GradientDrawable round(int color, float r, int stroke, int strokeColor) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(r));
        if (stroke != 0) g.setStroke(dp(stroke) / 2 + 1, strokeColor);
        return g;
    }

    private Typeface font(String name, int style) {
        try { return Typeface.createFromAsset(getAssets(), "fonts/" + name); } catch (Throwable e) { return Typeface.create(Typeface.DEFAULT, style); }
    }

    /** the ring: a track and an arc; spins while the adhan is heard, empties while the card counts down */
    private class Ring extends View {
        final Paint track = new Paint(Paint.ANTI_ALIAS_FLAG), arc = new Paint(Paint.ANTI_ALIAS_FLAG), glow = new Paint(Paint.ANTI_ALIAS_FLAG);
        final RectF box = new RectF();
        float left = 1f, spin = 0f;
        boolean spinning;
        long t0, dur;
        ValueAnimator anim;
        Ring(Context c, int acc) {
            super(c);
            track.setStyle(Paint.Style.STROKE); track.setStrokeWidth(dp(3)); track.setColor(Color.argb(46, 255, 255, 255));
            arc.setStyle(Paint.Style.STROKE); arc.setStrokeWidth(dp(3.5f)); arc.setStrokeCap(Paint.Cap.ROUND); arc.setColor(acc);
            glow.setStyle(Paint.Style.FILL); glow.setColor(Color.argb(38, Color.red(acc), Color.green(acc), Color.blue(acc)));
        }
        void spin() {
            stop(); spinning = true;
            anim = ValueAnimator.ofFloat(0f, 360f); anim.setDuration(2600); anim.setRepeatCount(ValueAnimator.INFINITE); anim.setInterpolator(new LinearInterpolator());
            anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() { @Override public void onAnimationUpdate(ValueAnimator a) { spin = (Float) a.getAnimatedValue(); invalidate(); } });
            anim.start();
        }
        void countdown(long ms) {
            stop(); spinning = false; t0 = SystemClock.uptimeMillis(); dur = ms;
            anim = ValueAnimator.ofFloat(1f, 0f); anim.setDuration(ms); anim.setInterpolator(new LinearInterpolator());
            anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() { @Override public void onAnimationUpdate(ValueAnimator a) { left = (Float) a.getAnimatedValue(); invalidate(); } });
            anim.start();
        }
        void stop() { if (anim != null) { anim.cancel(); anim = null; } }
        @Override protected void onDraw(Canvas c) {
            float p = dp(4), w = getWidth(), hh = getHeight();
            box.set(p, p, w - p, hh - p);
            c.drawCircle(w / 2f, hh / 2f, w / 2f - dp(9), glow);
            c.drawOval(box, track);
            if (spinning) c.drawArc(box, spin - 90, 110, false, arc);
            else c.drawArc(box, -90, 360f * left, false, arc);
        }
    }

    private Button button(String text, boolean primary, int acc, int ink) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setTypeface(bold);
        b.setTextColor(ink);
        b.setMinHeight(0); b.setMinimumHeight(0); b.setMinWidth(0); b.setMinimumWidth(0);
        b.setPadding(dp(22), dp(9), dp(22), dp(9));
        StateListDrawable sl = new StateListDrawable();
        sl.addState(new int[]{android.R.attr.state_focused}, round(primary ? acc : Color.WHITE, 22, 0, 0));
        sl.addState(new int[]{}, round(Color.argb(28, 255, 255, 255), 22, 2, Color.argb(60, 255, 255, 255)));
        b.setBackground(sl);
        final int onAcc = Color.luminance(acc) > 0.55f ? Color.rgb(20, 16, 10) : Color.WHITE;
        b.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            @Override public void onFocusChange(View v, boolean f) {
                ((Button) v).setTextColor(f ? (v.getTag() != null ? onAcc : Color.rgb(17, 17, 17)) : Color.WHITE);
                v.animate().scaleX(f ? 1.06f : 1f).scaleY(f ? 1.06f : 1f).setDuration(140).start();
            }
        });
        if (primary) b.setTag("p");
        return b;
    }

    private TextView text(String s, float sp, Typeface tf, int color) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); t.setTypeface(tf); t.setTextColor(color);
        t.setGravity(Gravity.RIGHT); t.setIncludeFontPadding(false);
        return t;
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        String title = getIntent().getStringExtra("title");
        String sub = getIntent().getStringExtra("sub");
        withSound = getIntent().getBooleanExtra("sound", true);
        bold = font("Tajawal-Bold.ttf", Typeface.BOLD);
        reg = font("Tajawal-Medium.ttf", Typeface.NORMAL);

        int acc = Overlay.skin(this, "nxAcc", "#E0913C"), acc2 = Overlay.skin(this, "nxAcc2", "#E8B45E");
        int dk = Overlay.skin(this, "nxDk", "#15181B");

        /* the prayer's name in big letters, the words around it small: «حان الآن موعد أذان المغرب» → «أذان المغرب» */
        String t = title == null ? "حان الآن موعد الأذان" : title, name = t, label = "حان الآن موعد";
        int i = t.indexOf("أذان");
        if (i > 0) { name = t.substring(i).trim(); label = t.substring(0, i).trim(); }
        else if (i < 0) label = "";

        FrameLayout root = new FrameLayout(this);
        /* a soft shade only behind the card's corner: the picture stays visible */
        View shade = new View(this);
        shade.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.argb(150, 0, 0, 0), Color.argb(0, 0, 0, 0)}));
        root.addView(shade, new FrameLayout.LayoutParams(dp(760), dp(420), Gravity.TOP | Gravity.LEFT));

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        card.setPadding(dp(22), dp(20), dp(26), dp(20));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{Color.argb(238, Math.min(255, Color.red(dk) + 22), Math.min(255, Color.green(dk) + 22), Math.min(255, Color.blue(dk) + 22)), Color.argb(242, Color.red(dk), Color.green(dk), Color.blue(dk))});
        bg.setCornerRadius(dp(30));
        bg.setStroke(dp(1), Color.argb(70, 255, 255, 255));
        card.setBackground(bg);
        card.setElevation(dp(18));

        /* the medallion: the ring and the mosque in it */
        FrameLayout medal = new FrameLayout(this);
        ring = new Ring(this, acc);
        medal.addView(ring, new FrameLayout.LayoutParams(dp(96), dp(96)));
        TextView mosque = text("🕌", 36, reg, Color.WHITE);
        mosque.setGravity(Gravity.CENTER);
        medal.addView(mosque, new FrameLayout.LayoutParams(dp(96), dp(96)));
        card.addView(medal, new LinearLayout.LayoutParams(dp(96), dp(96)));

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.RIGHT);
        col.setPadding(dp(20), 0, dp(4), 0);
        if (label.length() > 0) { TextView l = text(label, 14, reg, acc2); col.addView(l); }
        TextView big = text(name, 30, bold, Color.WHITE);
        big.setPadding(0, dp(6), 0, dp(4));
        big.getPaint().setShader(new LinearGradient(0, 0, 0, dp(34), Color.WHITE, Color.argb(255, Math.min(255, Color.red(acc2) + 40), Math.min(255, Color.green(acc2) + 40), Math.min(255, Color.blue(acc2) + 40)), Shader.TileMode.CLAMP));
        col.addView(big);
        if (sub != null && sub.length() > 0) col.addView(text(sub, 15, reg, Color.argb(190, 255, 255, 255)));
        mode = text(withSound ? "🔊  الأذان بالصوت" : "🔕  تنبيه بدون صوت", 12, reg, Color.argb(150, 255, 255, 255));
        mode.setPadding(0, dp(8), 0, dp(12));
        col.addView(mode);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        Button close = button("إغلاق", true, acc, Color.WHITE);
        close.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { finishNow(); } });
        row.addView(close);
        if (withSound) {
            mute = button("كتم الصوت", false, acc, Color.WHITE);
            mute.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { silence(); } });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lp.setMarginStart(dp(12));
            row.addView(mute, lp);
        }
        col.addView(row);
        card.addView(col, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        FrameLayout.LayoutParams cp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.LEFT);
        cp.setMargins(dp(40), dp(36), 0, 0);
        root.addView(card, cp);
        setContentView(root);
        (withSound ? mute : close).requestFocus();

        /* it slides in from above */
        card.setAlpha(0f); card.setTranslationY(-dp(30));
        card.animate().alpha(1f).translationY(0).setDuration(480).setInterpolator(new DecelerateInterpolator(2f)).start();
        shade.setAlpha(0f); shade.animate().alpha(1f).setDuration(600).start();

        Overlay.hideBanner(this);
        if (withSound) {
            playing = true;
            ring.spin();
            Media.onAdhanEnd = new Runnable() {
                @Override public void run() { h.post(new Runnable() { @Override public void run() { playing = false; startCountdown(6000); } }); }
            };
            Media.playAdhan(this);
            h.postDelayed(new Runnable() { @Override public void run() { finishNow(); } }, 6 * 60000);
        } else {
            startCountdown(SILENT_MS);
        }
    }

    /** «كتم الصوت»: the adhan stops, the card stays a little and leaves by itself */
    private void silence() {
        if (!playing) return;
        playing = false;
        Media.onAdhanEnd = null;
        Media.stopAdhan(this);
        mode.setText("🔕  الصوت مكتوم");
        if (mute != null) { mute.setEnabled(false); mute.setAlpha(0.45f); mute.setFocusable(false); }
        startCountdown(SILENT_MS);
        focusClose();
    }

    private void focusClose() {
        View root = findViewById(android.R.id.content);
        if (root == null) return;
        java.util.ArrayList<View> all = root.getFocusables(View.FOCUS_FORWARD);
        for (View v : all) if (v instanceof Button && v != mute) { v.requestFocus(); return; }
    }

    private void startCountdown(long ms) {
        ring.countdown(ms);
        h.removeCallbacksAndMessages("auto");
        h.postAtTime(new Runnable() { @Override public void run() { finishNow(); } }, "auto", SystemClock.uptimeMillis() + ms);
    }

    private void finishNow() {
        Media.onAdhanEnd = null;
        Media.stopAdhan(this);
        if (ring != null) ring.stop();
        if (!isFinishing()) finish();
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK || keyCode == KeyEvent.KEYCODE_HOME) { finishNow(); return true; }
        if (keyCode == KeyEvent.KEYCODE_VOLUME_MUTE && playing) { silence(); return true; }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onDestroy() {
        h.removeCallbacksAndMessages(null);
        if (ring != null) ring.stop();
        super.onDestroy();
    }
}
