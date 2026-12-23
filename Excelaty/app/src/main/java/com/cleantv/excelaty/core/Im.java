package com.cleantv.excelaty.core;

/** A picture as plain RGB numbers. Nothing in this package touches Android, so the very same code is tested on a computer. */
public final class Im {
    public final int w, h;
    public final int[] p;

    public Im(int w, int h) { this(w, h, new int[w * h]); }
    public Im(int w, int h, int[] p) { this.w = w; this.h = h; this.p = p; }

    public Im crop(int x0, int y0, int x1, int y1) {
        x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1);
        Im o = new Im(Math.max(1, x1 - x0), Math.max(1, y1 - y0));
        for (int y = 0; y < o.h; y++) System.arraycopy(p, Math.min(h - 1, y0 + y) * w + Math.min(w - 1, x0), o.p, y * o.w, Math.min(o.w, w - Math.min(w - 1, x0)));
        return o;
    }

    /** quarter turns, clockwise */
    public Im turn(int q) {
        q = ((q % 4) + 4) % 4;
        if (q == 0) return this;
        if (q == 2) { Im o = new Im(w, h); for (int i = 0, n = w * h; i < n; i++) o.p[n - 1 - i] = p[i]; return o; }
        Im o = new Im(h, w);
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            if (q == 1) o.p[x * h + (h - 1 - y)] = p[y * w + x]; else o.p[(w - 1 - x) * h + y] = p[y * w + x];
        }
        return o;
    }

    /** one colour channel as floats: 0 red, 1 green, 2 blue */
    public float[] ch(int c) {
        int s = 16 - 8 * c; float[] o = new float[p.length];
        for (int i = 0; i < o.length; i++) o[i] = (p[i] >> s) & 255;
        return o;
    }

    public float[] gray() {
        float[] o = new float[p.length];
        Px.rows(h, (a, b) -> { for (int i = a * w; i < b * w; i++) { int v = p[i]; o[i] = .299f * ((v >> 16) & 255) + .587f * ((v >> 8) & 255) + .114f * (v & 255); } });
        return o;
    }

    /** smaller copy by averaging, so thin lines fade but never vanish */
    public Im shrink(int nw, int nh) {
        if (nw >= w && nh >= h) return this;
        Im o = new Im(nw, nh);
        Px.rows(nh, (a, b) -> {
            for (int y = a; y < b; y++) {
                float y0 = y * (float) h / nh, y1 = (y + 1) * (float) h / nh;
                for (int x = 0; x < nw; x++) {
                    float x0 = x * (float) w / nw, x1 = (x + 1) * (float) w / nw, r = 0, g = 0, bl = 0, n = 0;
                    for (int j = (int) y0; j < y1 && j < h; j++) {
                        float wy = Math.min(y1, j + 1) - Math.max(y0, j);
                        for (int i = (int) x0; i < x1 && i < w; i++) {
                            float k = wy * (Math.min(x1, i + 1) - Math.max(x0, i)); int v = p[j * w + i];
                            r += k * ((v >> 16) & 255); g += k * ((v >> 8) & 255); bl += k * (v & 255); n += k;
                        }
                    }
                    o.p[y * nw + x] = Px.rgb(r / n, g / n, bl / n);
                }
            }
        });
        return o;
    }
}
