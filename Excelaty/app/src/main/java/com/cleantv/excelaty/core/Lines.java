package com.cleantv.excelaty.core;

/** How much every pixel looks like part of a table line. */
final class Lines {
    final int w, h;
    final float[] dark, lev, upr;     // thin dark lines · anything line-like and level (dark, bright or a change of fill) · the same, upright

    private Lines(int w, int h, float[] d, float[] l, float[] u) { this.w = w; this.h = h; dark = d; lev = l; upr = u; }

    /** @param k lines are thinner than this */
    Lines(Im im, int k) {
        w = im.w; h = im.h; int n = w * h; dark = new float[n]; lev = new float[n]; upr = new float[n];
        float[] g = im.gray(); final float[] q = noise(im) > 1.2 ? Px.blur(g, w, h, 1) : g; int hw = (w + 1) / 2, hh = (h + 1) / 2, hk = (k / 2) | 1;
        final float[] cl = Px.close(Px.half(q, w, h, 1), hw, hh, hk), op = Px.open(Px.half(q, w, h, -1), hw, hh, hk);
        final float[][] f = new float[3][]; for (int c = 0; c < 3; c++) f[c] = Px.soft(im.ch(c), w, h);
        Px.rows(h, (a, b) -> {
            for (int y = a; y < b; y++) for (int x = 0; x < w; x++) {
                int i = y * w + x, j = (y >> 1) * hw + (x >> 1); float sy = 0, sx = 0, z = cl[j] + 12, d = Math.max(0, (cl[j] - q[i]) / z), p = Math.max(0, (q[i] - op[j]) / z), top = 12;
                for (int c = 0; c < 3; c++) {
                    float[] t = f[c]; if (y > 1 && y < h - 2) { float u = t[i - 2 * w], v = t[i + 2 * w]; sy = Math.max(sy, Math.abs(v - u)); top = Math.max(top, 12 + Math.max(u, v)); }
                    if (x > 1 && x < w - 2) { float u = t[i - 2], v = t[i + 2]; sx = Math.max(sx, Math.abs(v - u)); top = Math.max(top, 12 + Math.max(u, v)); }
                }
                dark[i] = d; float m = Math.max(d, p); lev[i] = Math.max(m, sy / top); upr[i] = Math.max(m, sx / top);
            }
        });
    }

    Lines crop(int x0, int y0, int nw, int nh) {
        float[][] o = new float[3][nw * nh], s = {dark, lev, upr};
        for (int k = 0; k < 3; k++) for (int y = 0; y < nh; y++) { int sy = Math.max(0, Math.min(h - 1, y0 + y)), sx = Math.max(0, x0), dx = sx - x0, n = Math.min(nw - dx, w - sx); if (n > 0) System.arraycopy(s[k], sy * w + sx, o[k], y * nw + dx, n); }
        return new Lines(nw, nh, o[0], o[1], o[2]);
    }

    /** the usual difference between neighbouring pixels: nothing in a screenshot, a few steps in a photo */
    static double noise(Im m) {
        int[] c = new int[64]; int n = 0; for (int y = 1; y < m.h - 1; y += 3) for (int x = 1; x < m.w - 1; x += 3) { int a = (m.p[y * m.w + x] >> 8) & 255, b = (m.p[y * m.w + x + 1] >> 8) & 255; c[Math.min(63, Math.abs(a - b))]++; n++; }
        double t = 0; for (int i = 0; i < 64; i++) { if (t + c[i] >= n / 2.0) return i + (n / 2.0 - t) / Math.max(1, c[i]) - .5; t += c[i]; } return 63;
    }
}
