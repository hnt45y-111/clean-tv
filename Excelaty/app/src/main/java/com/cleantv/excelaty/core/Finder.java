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
            if (best.good && best.n >= 12 && ((best.x1 - best.x0) * (double) (best.y1 - best.y0) > .03 * w * h || !beside(best, e.dark, w, h))) break;      // a tiny piece with writing right beside it is only a part of the table
        }
        if (best == null) return null;
        Best b = pick(best.lev, best.upr, w, h, (float) Math.max(best.lev == e.dark ? .1 : .035, .5 * strength(best, best.lev, best.upr, w, h)), L);
        if (b != null && b.n >= best.n && b.x0 <= best.x0 + 9 && b.x1 >= best.x1 - 9 && b.y0 <= best.y0 + 9 && b.y1 >= best.y1 - 9) best = b;      // its own weaker stretches, but never the sheet's pale grid
        unite(best, d);
        for (int k = 1; k < tries.length && beside(best, e.dark, w, h); k++) {          // writing right beside what was found: perhaps the lines there are only weaker
            if (k == 2 && p == null) p = Lines.pale(d, 6); float[] lev = k < 2 ? e.dark : p.lev, upr = k < 2 ? e.dark : p.upr; Best z = pick(lev, upr, w, h, tries[k], k < 2 ? L : Math.max(36, m / 28)); if (z == null) continue; z = wider(best, z, e.dark, d); if (z != null) { z.lev = lev; z.upr = upr; best = z; }
        }
        return sides(best, w, h);
    }

    /** a table has at least three long level lines, two upright ones, and mostly empty space between them; a dark title with white writing does not */
    private static boolean table(Best b, int w, int h) {
        int on = 0; for (int y = b.y0; y < b.y1; y++) for (int x = b.x0; x < b.x1; x++) on += b.mask[y * w + x]; if (on > .5 * (b.x1 - b.x0) * (b.y1 - b.y0)) return false; int[] n = count(b, w, h);
        return n[0] >= 3 && n[1] >= 2;
    }

    /** how many long level and upright lines it has */
    private static int[] count(Best b, int w, int h) {
        int[] n = new int[2]; for (int k = 0; k < 2; k++) {
            boolean level = k == 0; Px.Blobs s = Px.blobs(join(level ? b.H : b.V, w, h, level), w, h); double span = level ? b.x1 - b.x0 : b.y1 - b.y0; List<Double> at = new ArrayList<>();
            for (int i = 1; i <= s.n; i++) if ((level ? s.x1[i] - s.x0[i] : s.y1[i] - s.y0[i]) > .5 * span) { double c = level ? (s.y0[i] + s.y1[i]) / 2.0 : (s.x0[i] + s.x1[i]) / 2.0; boolean near = false; for (double q : at) near |= Math.abs(q - c) < 9; if (!near) at.add(c); }
            n[k] = at.size();
        } return n;
    }

    /** the usual darkness of the lines that were found */
    private static double strength(Best b, float[] lev, float[] upr, int w, int h) {
        int[] c = new int[101]; int n = 0;
        for (int y = Math.max(1, b.y0); y < Math.min(h - 1, b.y1); y++) for (int x = Math.max(1, b.x0); x < Math.min(w - 1, b.x1); x++) {
            int i = y * w + x; if (b.H[i] == 1) { c[(int) (100 * Math.min(1, Math.max(lev[i], Math.max(lev[i - w], lev[i + w]))))]++; n++; } if (b.V[i] == 1) { c[(int) (100 * Math.min(1, Math.max(upr[i], Math.max(upr[i - 1], upr[i + 1]))))]++; n++; }
        }
        int t = 0; for (int i = 0; i <= 100; i++) if ((t += c[i]) * 2 >= n) return i / 100.0; return .3;
    }

    static final class Best { int n, x0, y0, x1, y1; byte[] mask, H, V; float[] lev, upr; boolean good; int[][] at; Px.Blobs all; byte[] allH, allV; }

    /** is there writing at the height of the table, but to the left or the right of it, or above or below? */
    private static boolean beside(Best b, float[] dark, int w, int h) {
        return ink(b, dark, w, 0, b.y0, b.x0 - 6, b.y1) || ink(b, dark, w, b.x1 + 6, b.y0, w, b.y1) || ink(b, dark, w, b.x0, 0, b.x1, b.y0 - 6) || ink(b, dark, w, b.x0, b.y1 + 6, b.x1, h);
    }
    private static boolean ink(Best b, float[] dark, int w, int x0, int y0, int x1, int y1) { int n = 0; for (int y = Math.max(0, y0); y < y1; y++) for (int x = Math.max(0, x0); x < x1; x++) if (dark[y * w + x] > .16f && b.mask[y * w + x] == 0) n++; return n > 60 + .006 * Math.max(0, x1 - x0) * Math.max(0, y1 - y0); }

    /** the same table with its weaker lines: as high as what we have but wider, or as wide but higher, and with writing in what is new. Never the sheet's own pale grid, which goes on in all directions or is empty */
    private static Best wider(Best b, Best o, float[] dark, Im d) {
        int w = d.w, h = d.h; if (Math.max(0, Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0)) * (double) Math.max(0, Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0)) < .7 * (b.x1 - b.x0) * (b.y1 - b.y0)) return null; unite(o, d); o.good = true;
        int l = b.x0 - o.x0, r = o.x1 - b.x1, t = b.y0 - o.y0, u = o.y1 - b.y1, W = b.x1 - b.x0, H = b.y1 - b.y0; double more = Math.max(0, l) + Math.max(0, r), up = Math.max(0, t) + Math.max(0, u); boolean high = Math.max(Math.abs(t), Math.abs(u)) < .035 * H + .06 * more + 4, wide = Math.max(Math.abs(l), Math.abs(r)) < .035 * W + .06 * up + 4;
        int[] n = count(b, w, h); int beside = 0, over = 0; for (int[] c : o.at) if (c != null && c[2] > 0 && o.mask[c[1] * w + c[0]] == 1 || c != null && c[2] > 0 && c[0] >= o.x0 && c[0] <= o.x1 && c[1] >= o.y0 && c[1] <= o.y1) { if (c[0] < b.x0 - 8 || c[0] > b.x1 + 8) beside++; if (c[1] < b.y0 - 8 || c[1] > b.y1 + 8) over++; }
        if (beside < Math.max(5, .5 * n[0])) high = false; if (over < Math.max(5, .5 * n[1])) wide = false;      // the edge of the paper crosses nothing: the table's own lines go on
        if (high && more > .04 * W && (l < 12 || ink(o, dark, w, o.x0, b.y0, b.x0, b.y1)) && (r < 12 || ink(o, dark, w, b.x1, b.y0, o.x1, b.y1))) return o;
        return wide && up > .04 * H && (t < 12 || ink(o, dark, w, b.x0, o.y0, b.x1, b.y0)) && (u < 12 || ink(o, dark, w, b.x0, b.y1, b.x1, o.y1)) ? o : null;
    }

    /** a column (or a row) with a fill as dark as the lines hides them and cuts the table in two: parts of the same height side by side belong together when the fill between them reaches from one to the other */
    private static void unite(Best b, Im d) {
        Px.Blobs a = b.all; int w = d.w, h = d.h; boolean[] in = new boolean[a.n + 1]; boolean more = true; int count = 0;
        for (int guard = 0; guard < 40 && more; guard++) {
            more = false; for (int i = 1; i <= a.n && !more; i++) for (int k = 0; k < 2 && !more; k++) {
                boolean side = k == 0; if (in[i] || a.x0[i] >= b.x0 && a.x1[i] <= b.x1 && a.y0[i] >= b.y0 && a.y1[i] <= b.y1) continue;
                int p0 = side ? b.y0 : b.x0, p1 = side ? b.y1 : b.x1, q0 = side ? a.y0[i] : a.x0[i], q1 = side ? a.y1[i] : a.x1[i], gap0 = side ? (a.x0[i] >= b.x1 ? b.x1 : a.x1[i]) : (a.y0[i] >= b.y1 ? b.y1 : a.y1[i]), gap1 = side ? (a.x0[i] >= b.x1 ? a.x0[i] : b.x0) : (a.y0[i] >= b.y1 ? a.y0[i] : b.y0), gap = gap1 - gap0, wide = side ? a.x1[i] - a.x0[i] : a.y1[i] - a.y0[i];
                if (gap < -.3 * Math.min(side ? b.x1 - b.x0 : b.y1 - b.y0, wide) || gap > .6 * ((side ? b.x1 - b.x0 : b.y1 - b.y0) + wide) + 40 || wide < 6) continue; double tol = .035 * (p1 - p0) + .06 * (Math.max(0, gap) + wide) + 4; if (Math.abs(p0 - q0) > tol || Math.abs(p1 - q1) > tol) continue;
                if (gap > 14 && !(closed(d, side, gap0, gap1, p0, q0, -1) && closed(d, side, gap0, gap1, p1, q1, 1))) continue;
                in[i] = more = true; count++; b.x0 = Math.min(b.x0, a.x0[i]); b.x1 = Math.max(b.x1, a.x1[i]); b.y0 = Math.min(b.y0, a.y0[i]); b.y1 = Math.max(b.y1, a.y1[i]);
            }
        }
        if (count == 0) return; for (int i = 0; i < b.mask.length; i++) if (in[a.id[i]]) { b.mask[i] = 1; b.H[i] = b.allH[i]; b.V[i] = b.allV[i]; }
    }
    /** does the fill between two parts end where they end? Looked at a few dots inside and outside of the edge from p to q */
    private static boolean closed(Im d, boolean side, int from, int to, int p, int q, int out) {
        int n = 0, on = 0; for (int k = 1; k < 12; k++) {
            int u = from + (to - from) * k / 12, e = p + (q - p) * k / 12; double[] a = patch(d, side, u, e - out * 9), b = patch(d, side, u, e + out * 9); if (a == null || b == null) continue; n++; double df = 0, top = 12; for (int c = 0; c < 3; c++) { df = Math.max(df, Math.abs(a[c] - b[c])); top = Math.max(top, 12 + Math.max(a[c], b[c])); } if (df / top > .16) on++;
        } return n >= 6 && on > .75 * n;
    }
    /** the middle colour of 5 x 5 dots */
    private static double[] patch(Im d, boolean side, int u, int v) { int x = side ? u : v, y = side ? v : u; return x < 3 || y < 3 || x >= d.w - 3 || y >= d.h - 3 ? null : Grid.mid(d.crop(x - 2, y - 2, x + 3, y + 3), null); }

    /** the connected set of lines with the most crossings */
    private static Best pick(float[] lev, float[] upr, int w, int h, float thr, int L) {
        byte[] H = Px.runsH(lev, w, h, thr, L, 1), V = Px.runsV(upr, w, h, thr, L, 1), u = new byte[w * h];
        for (int i = 0; i < u.length; i++) u[i] = (byte) (H[i] | V[i]);
        u = Px.shrinkMask(Px.grow(u, w, h, 2), w, h, 2); Px.Blobs a = Px.blobs(u, w, h); if (a.n == 0) return null;
        byte[] x = Px.grow(H, w, h, 2), y = Px.grow(V, w, h, 2); for (int i = 0; i < x.length; i++) x[i] &= y[i];
        Px.Blobs c = Px.blobs(x, w, h); int[] n = new int[a.n + 1]; int[][] at = new int[c.n + 1][]; at[0] = new int[3];
        for (int i = 1; i <= c.n; i++) {
            int cx = (c.x0[i] + c.x1[i]) / 2, cy = (c.y0[i] + c.y1[i]) / 2, id = 0;
            for (int r = 0; r < 5 && id == 0; r++) for (int dy = -r; dy <= r && id == 0; dy++) for (int dx = -r; dx <= r && id == 0; dx++) { int X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) id = a.id[Y * w + X]; }
            if (id > 0) n[id]++; at[i] = new int[]{cx, cy, id};
        }
        int b = 0; for (int i = 1; i <= a.n; i++) if ((a.x1[i] - a.x0[i]) * (double) (a.y1[i] - a.y0[i]) > .012 * w * h && n[i] > n[b]) b = i;
        if (b == 0) return null;
        Best o = new Best(); o.all = a; o.at = at; o.allH = H.clone(); o.allV = V.clone(); o.n = n[b]; o.x0 = a.x0[b]; o.y0 = a.y0[b]; o.x1 = a.x1[b]; o.y1 = a.y1[b]; o.mask = new byte[w * h]; o.H = H; o.V = V;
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
