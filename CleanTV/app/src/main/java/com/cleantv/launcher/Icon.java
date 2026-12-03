package com.cleantv.launcher;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.view.View;

/** The player's line icons (drawn, not fonts or emoji, so they look the same on every TV): a 24 × 24 grid scaled to the view. */
final class Icon extends View {
    private String kind;
    private int color;
    private final Paint st = new Paint(Paint.ANTI_ALIAS_FLAG), fi = new Paint(Paint.ANTI_ALIAS_FLAG), tx = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path p = new Path();

    Icon(Context c, String kind, int color) {
        super(c);
        this.kind = kind; this.color = color;
        st.setStyle(Paint.Style.STROKE); st.setStrokeCap(Paint.Cap.ROUND); st.setStrokeJoin(Paint.Join.ROUND); st.setStrokeWidth(2f);
        fi.setStyle(Paint.Style.FILL);
        tx.setTypeface(Typeface.DEFAULT_BOLD); tx.setTextAlign(Paint.Align.CENTER);
    }
    void set(String k, int c) { if (!k.equals(kind) || c != color) { kind = k; color = c; invalidate(); } }
    void color(int c) { if (c != color) { color = c; invalidate(); } }

    @Override protected void onDraw(Canvas cv) {
        float s = Math.min(getWidth(), getHeight()) / 24f;
        cv.save();
        cv.translate((getWidth() - 24 * s) / 2f, (getHeight() - 24 * s) / 2f);
        cv.scale(s, s);
        st.setColor(color); fi.setColor(color); tx.setColor(color);
        p.reset();
        switch (kind) {
            case "play": p.moveTo(7, 4.5f); p.lineTo(7, 19.5f); p.lineTo(19.5f, 12); p.close(); cv.drawPath(p, fi); break;
            case "pause": cv.drawRoundRect(new RectF(6, 4.5f, 10, 19.5f), 1.2f, 1.2f, fi); cv.drawRoundRect(new RectF(14, 4.5f, 18, 19.5f), 1.2f, 1.2f, fi); break;
            case "prev": cv.drawRoundRect(new RectF(5, 5.5f, 7.4f, 18.5f), 1, 1, fi); p.moveTo(19, 5.5f); p.lineTo(19, 18.5f); p.lineTo(8.5f, 12); p.close(); cv.drawPath(p, fi); break;
            case "next": cv.drawRoundRect(new RectF(16.6f, 5.5f, 19, 18.5f), 1, 1, fi); p.moveTo(5, 5.5f); p.lineTo(5, 18.5f); p.lineTo(15.5f, 12); p.close(); cv.drawPath(p, fi); break;
            case "rw": case "ff": {
                boolean f = kind.equals("ff");
                cv.save(); if (f) cv.scale(-1, 1, 12, 12);
                cv.drawArc(new RectF(4, 4, 20, 20), 200, 290, false, st);
                p.moveTo(3.2f, 4.6f); p.lineTo(4.4f, 9.2f); p.lineTo(8.8f, 7.6f); cv.drawPath(p, st);
                cv.restore();
                tx.setTextSize(6.6f); cv.drawText("10", 12, 14.4f, tx); break;
            }
            case "list": for (int i = 0; i < 3; i++) { float y = 7 + i * 5; cv.drawCircle(5, y, 1.1f, fi); cv.drawLine(9, y, 20, y, st); } break;
            case "speed": cv.drawArc(new RectF(3.5f, 4.5f, 20.5f, 21.5f), 160, 220, false, st); cv.drawLine(12, 13, 16, 9, st); cv.drawCircle(12, 13, 1.3f, fi); break;
            case "aspect": cv.drawRoundRect(new RectF(3, 6, 21, 18), 2.5f, 2.5f, st); p.moveTo(7, 12.5f); p.lineTo(7, 9.5f); p.lineTo(10, 9.5f); p.moveTo(17, 11.5f); p.lineTo(17, 14.5f); p.lineTo(14, 14.5f); cv.drawPath(p, st); break;
            case "vol": p.moveTo(4, 9.5f); p.lineTo(7.5f, 9.5f); p.lineTo(12, 5.5f); p.lineTo(12, 18.5f); p.lineTo(7.5f, 14.5f); p.lineTo(4, 14.5f); p.close(); cv.drawPath(p, st);
                cv.drawArc(new RectF(11, 8.5f, 18, 15.5f), -55, 110, false, st); cv.drawArc(new RectF(11, 5, 22, 19), -55, 110, false, st); break;
            case "cc": case "hd": cv.drawRoundRect(new RectF(2.5f, 5.5f, 21.5f, 18.5f), 3, 3, st); tx.setTextSize(7.6f); cv.drawText(kind.equals("cc") ? "CC" : "HD", 12, 14.8f, tx); break;
            case "back": p.moveTo(10, 6); p.lineTo(16, 12); p.lineTo(10, 18); cv.drawPath(p, st); break;
            case "cal": cv.drawRoundRect(new RectF(4, 5.5f, 20, 20), 2, 2, st); cv.drawLine(4, 10, 20, 10, st); cv.drawLine(9, 3.5f, 9, 7, st); cv.drawLine(15, 3.5f, 15, 7, st); cv.drawLine(8, 14, 11, 14, st); cv.drawLine(8, 17, 14, 17, st); break;
            case "star": p.moveTo(12, 3); p.lineTo(14.7f, 8.7f); p.lineTo(21, 9.4f); p.lineTo(16.3f, 13.7f); p.lineTo(17.6f, 20); p.lineTo(12, 16.8f); p.lineTo(6.4f, 20); p.lineTo(7.7f, 13.7f); p.lineTo(3, 9.4f); p.lineTo(9.3f, 8.7f); p.close(); cv.drawPath(p, fi); break;
            case "updown": p.moveTo(7, 10); p.lineTo(12, 5); p.lineTo(17, 10); p.moveTo(7, 14); p.lineTo(12, 19); p.lineTo(17, 14); cv.drawPath(p, st); break;
            case "menu": for (int i = 0; i < 3; i++) { float y = 6.5f + i * 5.5f; cv.drawLine(9, y, 20, y, st); cv.drawCircle(4.8f, y, 1.2f, fi); } break;
            case "tv": cv.drawRoundRect(new RectF(3, 7, 21, 20), 2, 2, st); p.moveTo(8, 3); p.lineTo(12, 7); p.lineTo(16, 3); cv.drawPath(p, st); break;
            case "radio0": cv.drawCircle(12, 12, 9, st); break;
            case "radio1": cv.drawCircle(12, 12, 9, st); cv.drawCircle(12, 12, 5, fi); break;
            default: break;
        }
        cv.restore();
    }
}
