package com.cleantv.excelaty.core;

/** How much every pixel looks like part of a table line. */
final class Lines {
    final int w, h;
    float[] dark, light;              // thin dark strokes · thin bright strokes (white writing on a dark fill)
    float[] lev, upr;                 // anything line-like and level (dark, bright or a change of fill) · the same, upright

    private Lines(int w, int h) { this.w = w; this.h = h; }

    /** @param k strokes are thinner than this */
    Lines(Im im, int k) {
        this(im.w, im.h); int n = w * h; dark = new float[n]; light = new float[n]; lev = new float[n]; upr = new float[n];
        float[] g = im.gray(); final float[] q = noise(im) > 1.2 ? Px.blur(g, w, h, 1) : g; int hw = (w + 1) / 2, hh = (h + 1) / 2, hk = (k / 2) | 1;
        final float[] cl = Px.close(Px.half(q, w, h, 1), hw, hh, hk), op = Px.open(Px.half(q, w, h, -1), hw, hh, hk);
        final float[][] f = new float[3][]; for (int c = 0; c < 3; c++) f[c] = Px.soft(im.ch(c), w, h);
        Px.rows(h, (a, b) -> {
            for (int y = a; y < b; y++) for (int x = 0; x < w; x++) {
                int i = y * w + x, j = (y >> 1) * hw + (x >> 1); float sy = 0, sx = 0, z = cl[j] + 12, d = Math.max(0, (cl[j] - q[i]) / Math.max(70, z)), p = Math.max(0, (q[i] - op[j]) / Math.max(100, z)), top = 12;   // in black areas a little noise is not writing
                for (int c = 0; c < 3; c++) {
                    float[] t = f[c]; if (y > 1 && y < h - 2) { float u = t[i - 2 * w], v = t[i + 2 * w]; sy = Math.max(sy, Math.abs(v - u)); top = Math.max(top, 12 + Math.max(u, v)); }
                    if (x > 1 && x < w - 2) { float u = t[i - 2], v = t[i + 2]; sx = Math.max(sx, Math.abs(v - u)); top = Math.max(top, 12 + Math.max(u, v)); }
                }
                dark[i] = d; light[i] = p; float m = Math.max(d, p); lev[i] = Math.max(m, sy / top); upr[i] = Math.max(m, sx / top);
            }
        });
    }

    /**
     * Faint lines: every pixel is first averaged with its neighbours along the line, so the grain of a photo fades and a pale straight line stays.
     * Only lev and upr are filled in.
     */
    static Lines pale(Im im, int along) { Lines o = new Lines(im.w, im.h); o.lev = faint(im, along, false); o.upr = faint(im, along, true); return o; }

    private static float[] faint(Im im, int along, boolean turned) {
        final int w = turned ? im.h : im.w, h = turned ? im.w : im.h, iw = im.w, K = 9; final float[][] c = new float[3][w * h]; final float[] q = new float[w * h], e = new float[w * h];
        Px.rows(h, (a, b) -> {
            float[] s = new float[w + 1];
            for (int y = a; y < b; y++) {
                int d = y * w;
                for (int k = 0; k < 3; k++) {
                    int sh = 16 - 8 * k; s[0] = 0; for (int x = 0; x < w; x++) s[x + 1] = s[x] + ((im.p[turned ? x * iw + y : d + x] >> sh) & 255);
                    float[] t = c[k]; for (int x = 0; x < w; x++) { int l = Math.max(0, x - along), r = Math.min(w, x + along + 1); t[d + x] = (s[r] - s[l]) / (r - l); }
                }
                for (int x = d; x < d + w; x++) q[x] = .299f * c[0][x] + .587f * c[1][x] + .114f * c[2][x];
            }
        });
        final float[] cl = Px.extV(Px.extV(q, w, h, K, 1), w, h, K, -1), op = Px.extV(Px.extV(q, w, h, K, -1), w, h, K, 1);
        Px.rows(h, (a, b) -> {
            for (int y = a; y < b; y++) for (int x = 0; x < w; x++) {
                int i = y * w + x; float z = cl[i] + 12, v = Math.max((cl[i] - q[i]) / z, (q[i] - op[i]) / z);
                if (y > 3 && y < h - 4) for (int k = 0; k < 3; k++) {
                    float[] t = c[k]; float u2 = t[i - 2 * w], u4 = t[i - 4 * w], d2 = t[i + 2 * w], d4 = t[i + 4 * w], st = Math.abs(d2 + d4 - u2 - u4) / 2;
                    if (Math.max(Math.abs(d2 - d4), Math.abs(u2 - u4)) < .5f * st) v = Math.max(v, st / (12 + Math.max(Math.max(d2, d4), Math.max(u2, u4))));
                }
                e[i] = v;
            }
        });
        if (!turned) return e;
        final float[] o = q; Px.rows(iw, (a, b) -> { for (int x = a; x < b; x++) for (int y = 0; y < w; y++) o[y * iw + x] = e[x * w + y]; }); return o;
    }

    Lines crop(int x0, int y0, int nw, int nh) {
        Lines o = new Lines(nw, nh); o.dark = cut(dark, x0, y0, nw, nh); o.light = cut(light, x0, y0, nw, nh); o.lev = cut(lev, x0, y0, nw, nh); o.upr = cut(upr, x0, y0, nw, nh); return o;
    }
    private float[] cut(float[] s, int x0, int y0, int nw, int nh) {
        if (s == null) return null; float[] o = new float[nw * nh];
        for (int y = 0; y < nh; y++) { int sy = Math.max(0, Math.min(h - 1, y0 + y)), sx = Math.max(0, x0), dx = sx - x0, n = Math.min(nw - dx, w - sx); if (n > 0) System.arraycopy(s, sy * w + sx, o, y * nw + dx, n); }
        return o;
    }

    /** a photo has noise and uneven light; in a screenshot, even one squeezed by a chat app, a large part of the picture is exactly one colour */
    static boolean photo(Im m) {
        int[] c = new int[260]; int n = 0; for (int i = 0; i < m.p.length; i += 7) { c[2 + ((m.p[i] >> 8) & 255)]++; n++; }
        double flat = 0, z = noise(m); for (int v = 2; v < 258; v++) flat = Math.max(flat, (c[v - 2] + c[v - 1] + c[v] + c[v + 1] + c[v + 2]) / (double) n); return flat < .33 || (flat < .5 && z > .45) || z > 2;
    }

    /** the usual difference between neighbouring pixels: nothing in a screenshot, a few steps in a photo */
    static double noise(Im m) {
        int[] c = new int[64]; int n = 0; for (int y = 1; y < m.h - 1; y += 3) for (int x = 1; x < m.w - 1; x += 3) { int a = (m.p[y * m.w + x] >> 8) & 255, b = (m.p[y * m.w + x + 1] >> 8) & 255; c[Math.min(63, Math.abs(a - b))]++; n++; }
        double t = 0; for (int i = 0; i < 64; i++) { if (t + c[i] >= n / 2.0) return i + (n / 2.0 - t) / Math.max(1, c[i]) - .5; t += c[i]; } return 63;
    }
}
