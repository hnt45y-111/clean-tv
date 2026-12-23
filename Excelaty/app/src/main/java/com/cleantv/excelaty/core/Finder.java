package com.cleantv.excelaty.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Finds the four corners of the table in a picture. */
public final class Finder {
    private Finder() {}

    /** corners in picture pixels: top-left, top-right, bottom-right, bottom-left; null when there is no table with lines */
    public static double[][] corners(Im src) {
        double f = Math.min(1, 1600.0 / Math.max(src.w, src.h));
        Im d = f < 1 ? src.shrink((int) Math.round(src.w * f), (int) Math.round(src.h * f)) : src;
        double[] ang = tilt(d); double[][] q; double c = f < 1 ? (double) src.w / d.w : 1;
        if (Math.abs(ang[0]) < .03 && Math.abs(ang[1]) < .03) q = level(d);
        else {                                                          // turned by hand: put it level first, then look again
            final double ux = Math.cos(ang[0]), uy = Math.sin(ang[0]), vx = -Math.sin(ang[1]), vy = Math.cos(ang[1]), cx = d.w / 2.0, cy = d.h / 2.0;
            int W = (int) (d.w * 1.12), H = (int) (d.h * 1.12); Px.Map2 m = (x, y, o) -> { double a = x - W / 2.0, b = y - H / 2.0; o[0] = cx + a * ux + b * vx; o[1] = cy + a * uy + b * vy; };
            Im t = new Im(W, H); Px.rows(H, (y0, y1) -> { double[] o = new double[2]; float[] v = new float[3]; for (int y = y0; y < y1; y++) for (int x = 0; x < W; x++) { m.at(x, y, o); Px.linear(d, (float) o[0], (float) o[1], v); t.p[y * W + x] = Px.rgb(v[0], v[1], v[2]); } });
            q = level(t); if (q == null) q = level(d); else for (double[] p : q) { double[] o = new double[2]; m.at(p[0], p[1], o); p[0] = o[0]; p[1] = o[1]; }
        }
        if (q == null || !Geo.convex(q) || Geo.area(q) < .01 * d.w * d.h) return null;
        for (double[] p : q) { p[0] = Math.max(-.03 * d.w, Math.min(1.03 * d.w, p[0])) * c; p[1] = Math.max(-.03 * d.h, Math.min(1.03 * d.h, p[1])) * c; }
        return q;
    }

    /** by how much the level and the upright lines lean (radians): the lean that piles the dark pixels into the sharpest rows */
    static double[] tilt(Im d) {
        double f = Math.min(1, 900.0 / Math.max(d.w, d.h)); Im s = f < 1 ? d.shrink((int) (d.w * f), (int) (d.h * f)) : d; int w = s.w, h = s.h;
        float[] g = s.gray(), cl = Px.close(g, w, h, 11); int[] xs = new int[w * h], ys = new int[w * h]; int n = 0;
        for (int y = 2; y < h - 2; y++) for (int x = 2; x < w - 2; x++) { int i = y * w + x; if ((cl[i] - g[i]) / (cl[i] + 12) > .22f) { xs[n] = x; ys[n++] = y; } }
        if (n < 200) return new double[]{0, 0};
        double[] out = new double[2]; int step = Math.max(1, n / 60000);
        for (int dir = 0; dir < 2; dir++) {
            double best = 0, at = 0, zero = 0; int len = dir == 0 ? h : w, wid = dir == 0 ? w : h; int off = (int) (wid * .5) + 2; int[] bins = new int[len + 2 * off];
            for (int a = -54; a <= 54; a++) {
                double t = Math.tan(Math.toRadians(a * .5)); Arrays.fill(bins, 0);
                for (int i = 0; i < n; i += step) { double p = dir == 0 ? ys[i] - (xs[i] - w / 2.0) * t : xs[i] + (ys[i] - h / 2.0) * t; int b = (int) (p + off); if (b >= 0 && b < bins.length) bins[b]++; }
                double e = 0; for (int b : bins) e += (double) b * b;
                e *= Math.cos(Math.toRadians(a * .5)); if (a == 0) zero = e; if (e > best) { best = e; at = Math.toRadians(a * .5); }
            }
            out[dir] = best > 1.12 * zero ? at : 0;
        }
        return out;
    }

    /** from very dark lines down to barely visible ones: the first set that looks like a table wins */
    static double[][] level(Im d) {
        int w = d.w, h = d.h, m = Math.min(w, h), L = Math.max(22, m / 45); Lines e = new Lines(d, Math.max(15, m / 50) | 1), p = null; Best best = null; float[] tries = {.42f, .25f, .1f, .04f};
        for (int k = 0; k < tries.length; k++) {
            if (k == 2) p = Lines.pale(d, 6);
            float[] lev = k < 2 ? e.dark : p.lev, upr = k < 2 ? e.dark : p.upr; Best b = pick(lev, upr, w, h, tries[k], k < 2 ? L : Math.max(36, m / 28)); if (b == null) continue;
            b.lev = lev; b.upr = upr; b.good = table(b, w, h); if (best == null || (b.good && !best.good) || (b.good == best.good && b.n > 1.5 * best.n)) best = b;
            if (best.good && best.n >= 12) break;
        }
        if (best == null) return null;
        Best b = pick(best.lev, best.upr, w, h, (float) Math.max(best.lev == e.dark ? .1 : .035, .5 * strength(best, best.lev, best.upr, w, h)), L);
        if (b != null && b.n >= best.n && b.x0 <= best.x0 + 9 && b.x1 >= best.x1 - 9 && b.y0 <= best.y0 + 9 && b.y1 >= best.y1 - 9) best = b;      // its own weaker stretches, but never the sheet's pale grid
        return sides(best, w, h);
    }

    /** a table has at least three long level lines, two upright ones, and mostly empty space between them; a dark title with white writing does not */
    private static boolean table(Best b, int w, int h) {
        int[] n = new int[2]; int on = 0; for (int y = b.y0; y < b.y1; y++) for (int x = b.x0; x < b.x1; x++) on += b.mask[y * w + x]; if (on > .5 * (b.x1 - b.x0) * (b.y1 - b.y0)) return false;
        for (int k = 0; k < 2; k++) {
            boolean level = k == 0; Px.Blobs s = Px.blobs(join(level ? b.H : b.V, w, h, level), w, h); double span = level ? b.x1 - b.x0 : b.y1 - b.y0; List<Double> at = new ArrayList<>();
            for (int i = 1; i <= s.n; i++) if ((level ? s.x1[i] - s.x0[i] : s.y1[i] - s.y0[i]) > .5 * span) { double c = level ? (s.y0[i] + s.y1[i]) / 2.0 : (s.x0[i] + s.x1[i]) / 2.0; boolean near = false; for (double q : at) near |= Math.abs(q - c) < 9; if (!near) at.add(c); }
            n[k] = at.size();
        }
        return n[0] >= 3 && n[1] >= 2;
    }

    /** the usual darkness of the lines that were found */
    private static double strength(Best b, float[] lev, float[] upr, int w, int h) {
        int[] c = new int[101]; int n = 0;
        for (int y = Math.max(1, b.y0); y < Math.min(h - 1, b.y1); y++) for (int x = Math.max(1, b.x0); x < Math.min(w - 1, b.x1); x++) {
            int i = y * w + x; if (b.H[i] == 1) { c[(int) (100 * Math.min(1, Math.max(lev[i], Math.max(lev[i - w], lev[i + w]))))]++; n++; } if (b.V[i] == 1) { c[(int) (100 * Math.min(1, Math.max(upr[i], Math.max(upr[i - 1], upr[i + 1]))))]++; n++; }
        }
        int t = 0; for (int i = 0; i <= 100; i++) if ((t += c[i]) * 2 >= n) return i / 100.0; return .3;
    }

    static final class Best { int n, x0, y0, x1, y1; byte[] mask, H, V; float[] lev, upr; boolean good; }

    /** the connected set of lines with the most crossings */
    private static Best pick(float[] lev, float[] upr, int w, int h, float thr, int L) {
        byte[] H = Px.runsH(lev, w, h, thr, L, 1), V = Px.runsV(upr, w, h, thr, L, 1), u = new byte[w * h];
        for (int i = 0; i < u.length; i++) u[i] = (byte) (H[i] | V[i]);
        u = Px.shrinkMask(Px.grow(u, w, h, 2), w, h, 2); Px.Blobs a = Px.blobs(u, w, h); if (a.n == 0) return null;
        byte[] x = Px.grow(H, w, h, 2), y = Px.grow(V, w, h, 2); for (int i = 0; i < x.length; i++) x[i] &= y[i];
        Px.Blobs c = Px.blobs(x, w, h); int[] n = new int[a.n + 1];
        for (int i = 1; i <= c.n; i++) {
            int cx = (c.x0[i] + c.x1[i]) / 2, cy = (c.y0[i] + c.y1[i]) / 2, id = 0;
            for (int r = 0; r < 5 && id == 0; r++) for (int dy = -r; dy <= r && id == 0; dy++) for (int dx = -r; dx <= r && id == 0; dx++) { int X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) id = a.id[Y * w + X]; }
            if (id > 0) n[id]++;
        }
        int b = 0; for (int i = 1; i <= a.n; i++) if ((a.x1[i] - a.x0[i]) * (double) (a.y1[i] - a.y0[i]) > .012 * w * h && n[i] > n[b]) b = i;
        if (b == 0) return null;
        Best o = new Best(); o.n = n[b]; o.x0 = a.x0[b]; o.y0 = a.y0[b]; o.x1 = a.x1[b]; o.y1 = a.y1[b]; o.mask = new byte[w * h]; o.H = H; o.V = V;
        for (int i = 0; i < o.mask.length; i++) if (a.id[i] == b) o.mask[i] = 1; else { H[i] = 0; V[i] = 0; }
        return o;
    }

    private static double[][] sides(Best b, int w, int h) {
        int bw = b.x1 - b.x0, bh = b.y1 - b.y0; List<double[]> t = new ArrayList<>(), o = new ArrayList<>(), l = new ArrayList<>(), r = new ArrayList<>();
        for (int x = b.x0 + bw / 25; x < b.x1 - bw / 25; x++) {
            int y0 = -1, y1 = -1; for (int y = b.y0; y < b.y1; y++) if (b.mask[y * w + x] == 1) { if (y0 < 0) y0 = y; y1 = y; }
            if (y0 >= 0) { t.add(new double[]{x, y0}); o.add(new double[]{x, y1}); }
        }
        for (int y = b.y0 + bh / 16; y < b.y1 - bh / 16; y++) {
            int x0 = -1, x1 = -1; for (int x = b.x0; x < b.x1; x++) if (b.mask[y * w + x] == 1) { if (x0 < 0) x0 = x; x1 = x; }
            if (x0 >= 0) { l.add(new double[]{y, x0}); r.add(new double[]{y, x1}); }
        }
        double[] T = fit(t, 2.5), O = fit(o, 2.5), LL = fit(l, 2.5), R = fit(r, 2.5);
        LL = stops(b, w, h, true, -1, LL); R = stops(b, w, h, true, 1, R); T = stops(b, w, h, false, -1, T); O = stops(b, w, h, false, 1, O);
        return new double[][]{Geo.cross(T, LL), Geo.cross(T, R), Geo.cross(O, R), Geo.cross(O, LL)};
    }

    private static double[] fit(List<double[]> p, double tol) { double[] a = new double[p.size()], b = new double[p.size()]; for (int i = 0; i < a.length; i++) { a[i] = p.get(i)[0]; b[i] = p.get(i)[1]; } return Geo.fit(a, b, tol); }

    /** a border that was never drawn: it is where the crossing lines stop, when most of them stop together beyond the last line we saw */
    private static double[] stops(Best b, int w, int h, boolean level, int side, double[] now) {
        byte[] m = level ? b.H : b.V; int span = level ? b.x1 - b.x0 : b.y1 - b.y0; Px.Blobs s = Px.blobs(join(m, w, h, level), w, h); List<double[]> p = new ArrayList<>();
        for (int i = 1; i <= s.n; i++) {
            int len = level ? s.x1[i] - s.x0[i] : s.y1[i] - s.y0[i]; if (len < .35 * span) continue;
            int e = level ? (side > 0 ? s.x1[i] - 1 : s.x0[i]) : (side > 0 ? s.y1[i] - 1 : s.y0[i]); List<Double> z = new ArrayList<>();
            for (int k = 0; k < 4; k++) { int a = e - side * k; if (a < 0 || a >= (level ? w : h)) continue; for (int q = level ? s.y0[i] : s.x0[i]; q < (level ? s.y1[i] : s.x1[i]); q++) if (s.id[level ? q * w + a : a * w + q] == i) z.add((double) q); }
            if (!z.isEmpty()) p.add(new double[]{Px.median(z), e});
        }
        if (p.size() < 3) return now;
        int far = 0; for (double[] q : p) if ((q[1] - now[0] * q[0] - now[1]) * side > .02 * span) far++;
        return far >= .6 * p.size() ? fit(p, Math.max(4, .004 * span)) : now;
    }

    /** closes small gaps along the lines */
    private static byte[] join(byte[] m, int w, int h, boolean level) {
        byte[] o = m.clone(); int gap = 15;
        if (level) for (int y = 0; y < h; y++) for (int x = 0, last = -99; x < w; x++) { if (m[y * w + x] == 1) { if (x - last > 1 && x - last <= gap) for (int i = last + 1; i < x; i++) o[y * w + i] = 1; last = x; } }
        else for (int x = 0; x < w; x++) for (int y = 0, last = -99; y < h; y++) { if (m[y * w + x] == 1) { if (y - last > 1 && y - last <= gap) for (int i = last + 1; i < y; i++) o[i * w + x] = 1; last = y; } }
        return o;
    }
}
