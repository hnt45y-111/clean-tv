package com.cleantv.excelaty.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/** The table laid out flat: straightened picture, rows, columns and merged cells. */
public final class Grid {
    public static final int PAD = 14;

    public static final class Box { public int r, c, rs = 1, cs = 1; }

    public final Im src;
    public Px.Map2 map;               // flat picture -> source picture
    public Im flat;                   // the straightened table with PAD pixels around it
    public int[] xs, ys;              // line positions in the flat picture
    public List<Box> boxes = new ArrayList<>();
    public Lines lines;               // line evidence of the flat picture
    public float thr;                 // how strong the table's own lines are
    boolean faint;                    // the table has no dark lines, only pale ones or fills
    float use = .3f;                  // the usual contrast of this table's borders

    private int W, H, mx, my;         // table size and margins on the working canvas
    private Im canvas;
    private Lines e;

    private Grid(Im src) { this.src = src; }

    // ==================== building ====================
    /** @param auto corners come from the program: it may also pull in a title or header row that has a fill but no lines */
    public static Grid build(Im src, double[][] q, boolean auto) {
        Grid g = new Grid(src); g.straighten(q, auto); g.level();
        g.lattice(); if (auto) g.extend(); g.finish();
        return g;
    }

    /** the same picture with lines chosen by hand (positions in the flat picture) */
    public static Grid manual(Grid old, int[] xs, int[] ys) {
        Grid g = new Grid(old.src); g.map = old.map; g.flat = old.flat; g.lines = old.lines; g.thr = old.thr; g.faint = old.faint; g.use = old.use; g.xs = xs.clone(); g.ys = ys.clone(); Arrays.sort(g.xs); Arrays.sort(g.ys);
        g.canvas = old.flat; g.e = old.lines; g.merge(); return g;
    }

    private void straighten(double[][] q, boolean auto) {
        double w = (Geo.dist(q[0], q[1]) + Geo.dist(q[3], q[2])) / 2, h = (Geo.dist(q[0], q[3]) + Geo.dist(q[1], q[2])) / 2, s = Math.min(2.4, 1700 / w); s = Math.min(s, Math.sqrt(3.0e6 / (w * h)));
        W = Math.max(60, (int) (w * s)); H = Math.max(40, (int) (h * s));
        mx = auto ? (int) Math.min(Math.max(.2 * W, 60), 320) : 26; my = auto ? (int) Math.min(Math.max(.3 * H, 150), 380) : 26;
        final double[] m = Geo.persp(new double[][]{{mx, my}, {mx + W, my}, {mx + W, my + H}, {mx, my + H}}, q);
        map = (x, y, o) -> Geo.at(m, x, y, o);
        canvas = Px.warp(src, map, W + 2 * mx, H + 2 * my); look();
    }

    private void look() { e = new Lines(canvas, Math.max(15, Math.min(W, H) / 40) | 1); }

    /** chooses how strong a line must be, from very dark down to barely visible, and whether pale lines and fill steps count */
    private void strength() {
        double best = -1; float bt = .12f; boolean bf = false;
        for (int full = 0; full < 2; full++) for (float t : new float[]{.42f, .25f, .12f}) {
            if (full == 1 && t < .2f) continue;
            byte[] a = Px.runsH(full == 0 ? e.dark : e.lev, canvas.w, canvas.h, t, Math.max(30, W / 24), 1), b = Px.runsV(full == 0 ? e.dark : e.upr, canvas.w, canvas.h, t, Math.max(24, Math.min(60, H / 14)), 1);
            int nr = count(a, true), nc = count(b, false); double sc = Math.min(nr, 40) * (double) Math.min(nc, 30);
            if (nr >= 3 && nc >= 3) { thr = t; faint = full == 1; return; }
            if (sc > best) { best = sc; bt = t; bf = full == 1; }
        }
        thr = bt; faint = bf;
    }

    /** lines seen in most strips of the table */
    private int count(byte[] m, boolean level) {
        double[] n = new double[8];
        for (int s = 0; s < 8; s++) {
            int a = (level ? mx + W * s / 8 : my + H * s / 8), b = (level ? mx + W * (s + 1) / 8 : my + H * (s + 1) / 8), len = level ? H : W, o = level ? my : mx; float[] v = new float[len + 12];
            for (int i = 0; i < v.length; i++) { int q = o - 6 + i, c = 0; for (int k = a; k < b; k++) c += m[level ? q * canvas.w + k : k * canvas.w + q]; v[i] = c / (float) (b - a); }
            n[s] = peaks(v, .55f, 10).size();
        }
        return (int) Px.median(n);
    }

    // ==================== bent paper ====================
    /** follows the lines from strip to strip and straightens what the four corners could not */
    private void level() {
        strength();
        byte[] a = Px.runsH(faint ? e.lev : e.dark, canvas.w, canvas.h, thr, Math.max(30, W / 30), 1), b = Px.runsV(faint ? e.upr : e.dark, canvas.w, canvas.h, thr, Math.max(24, Math.min(70, H / 12)), 1);
        final double[][] dy = follow(a, true), dx = follow(b, false); double big = 0; for (double[][] d : new double[][][]{dy, dx}) for (double[] v : d) big = Math.max(big, Math.abs(v[0]) + Math.abs(v[1]));
        if (big < 1.3) return;
        final Px.Map2 was = map; final int mx = this.mx, my = this.my, W = this.W, H = this.H;
        map = (x, y, o) -> {
            double tx = (x - mx - W / 2.0) / (W / 2.0), ty = (y - my - H / 2.0) / (H / 2.0); double[] v = mix(dy, (x - mx) / W), u = mix(dx, (y - my) / H); tx = Math.max(-1.3, Math.min(1.3, tx)); ty = Math.max(-1.3, Math.min(1.3, ty));
            was.at(x + u[0] + u[1] * tx, y + v[0] + v[1] * ty, o);
        };
        canvas = Px.warp(src, map, W + 2 * mx, H + 2 * my); look();
    }

    private static double[] mix(double[][] d, double t) {
        double p = t * d.length - .5; if (p <= 0) return d[0]; if (p >= d.length - 1) return d[d.length - 1];
        int i = (int) p; double u = p - i; return new double[]{d[i][0] * (1 - u) + d[i + 1][0] * u, d[i][1] * (1 - u) + d[i + 1][1] * u};
    }

    /** for every strip: how far its lines sit from the middle strip's, as {shift, stretch} */
    private double[][] follow(byte[] m, boolean level) {
        final int S = 24, len = level ? H : W, o = level ? my : mx, ext = 24, n = len + 2 * ext; float[][] p = new float[S][n]; int cw = canvas.w;
        for (int s = 0; s < S; s++) {
            int a = level ? mx + W * s / S : my + H * s / S, b = level ? mx + W * (s + 1) / S : my + H * (s + 1) / S; float[] v = new float[n];
            for (int i = 0; i < n; i++) { int q = o - ext + i; if (q < 0 || q >= (level ? canvas.h : canvas.w)) continue; int c = 0; for (int k = a; k < b; k++) c += m[level ? q * cw + k : k * cw + q]; v[i] = c / (float) Math.max(1, b - a); }
            for (int i = 2; i < n - 2; i++) p[s][i] = (v[i - 2] + 2 * v[i - 1] + 3 * v[i] + 2 * v[i + 1] + v[i + 2]) / 9;
        }
        double[][] d = new double[S][2]; double[] ref = new double[n]; int mid = S / 2; for (int i = 0; i < n; i++) ref[i] = p[mid][i];
        for (int dir = -1; dir <= 1; dir += 2) for (int s = mid + dir; s >= 0 && s < S; s += dir) {
            double[] was = d[s - dir]; double best = -1, a0 = was[0], b0 = was[1], stay = 0;
            for (double a = -4; a <= 4; a += 1) for (double b = -3; b <= 3; b += 1) { double v = same(ref, p[s], was[0] + a, was[1] + b, n) * (1 - .012 * (Math.abs(a) + Math.abs(b))); if (a == 0 && b == 0) stay = v; if (v > best) { best = v; a0 = was[0] + a; b0 = was[1] + b; } }
            if (best < stay * 1.03 + 1e-6) { a0 = was[0]; b0 = was[1]; best = stay; }
            double a1 = a0, b1 = b0; for (double a = -.5; a <= .5; a += .5) for (double b = -.5; b <= .5; b += .5) { double v = same(ref, p[s], a1 + a, b1 + b, n); if (v > best * 1.01) { best = v; a0 = a1 + a; b0 = b1 + b; } }
            d[s][0] = a0; d[s][1] = b0;
            for (int i = 0; i < n; i++) ref[i] += .5 * at(p[s], i + a0 + b0 * ((i - n / 2.0) / (len / 2.0)));
        }
        double[][] z = new double[S][2];
        for (int s = 0; s < S; s++) for (int k = 0; k < 2; k++) { double l = d[Math.max(0, s - 1)][k], c = d[s][k], r = d[Math.min(S - 1, s + 1)][k]; double md = Math.max(Math.min(l, c), Math.min(Math.max(l, c), r)); z[s][k] = md; }
        for (int k = 0; k < 2; k++) { double pv = z[0][k]; for (int s = 1; s < S - 1; s++) { double c = z[s][k]; z[s][k] = (pv + 2 * c + z[s + 1][k]) / 4; pv = c; } }
        return z;
    }
    private static double same(double[] ref, float[] p, double a, double b, int n) { double s = 0, c = n / 2.0; for (int i = 0; i < n; i += 1) if (ref[i] > .05) s += ref[i] * at(p, i + a + b * ((i - c) / c)); return s; }
    private static double at(float[] p, double x) { int i = (int) Math.floor(x); if (i < 0 || i >= p.length - 1) return 0; double u = x - i; return p[i] * (1 - u) + p[i + 1] * u; }

    // ==================== rows and columns ====================
    static List<Integer> peaks(float[] v, float need, double gap) {
        List<Integer> o = new ArrayList<>(); List<Float> top = new ArrayList<>(); int i = 0;
        while (i < v.length) {
            if (v[i] < need) { i++; continue; }
            int j = i; double s = 0, sw = 0; float t = 0; while (j < v.length && (v[j] >= need || (j + 1 < v.length && v[j + 1] >= need))) { s += j * v[j]; sw += v[j]; t = Math.max(t, v[j]); j++; }
            int c = (int) Math.round(s / sw);
            if (!o.isEmpty() && c - o.get(o.size() - 1) < gap) { int k = o.size() - 1; if (t > top.get(k)) { o.set(k, c); top.set(k, t); } }
            else { o.add(c); top.add(t); }
            i = j;
        }
        return o;
    }

    static double typical(int[] v) { double[] d = new double[Math.max(1, v.length - 1)]; for (int i = 0; i + 1 < v.length; i++) d[i] = v[i + 1] - v[i]; return Px.median(d); }
    private static int[] arr(List<Integer> l) { int[] a = new int[l.size()]; for (int i = 0; i < a.length; i++) a[i] = l.get(i); return a; }

    /** adds the lines that are not right next to one we already have; the table's own two edges always stay */
    private static int[] with(int[] have, List<Integer> more, double gap) {
        List<Integer> o = new ArrayList<>(); for (int x : have) o.add(x);
        for (int p : more) { boolean near = false; for (int q : o) if (Math.abs(p - q) <= gap) { near = true; break; } if (!near) o.add(p); }
        Collections.sort(o); return arr(o);
    }

    private void lattice() {
        int cw = canvas.w, ch = canvas.h; float[] lv = faint ? e.lev : e.dark;
        ys = new int[]{edge(true, my), edge(true, my + H)}; xs = new int[]{edge(false, mx), edge(false, mx + W)};
        List<Integer> r1 = peaks(cover(Px.runsH(lv, cw, ch, thr, Math.max(26, W / 14), 1), true), .5f, 12); int[] t = with(ys, inside(r1, ys), 8);
        double rh = t.length > 3 ? typical(t) : (ys[1] - ys[0]) / 3.0; int[] two = ys; ys = t; use = usual(); ys = two;
        List<Integer> all = new ArrayList<>(r1); all.addAll(peaks(cover(Px.runsH(lv, cw, ch, thr, (int) Math.max(26, 1.3 * rh), 1), true), .2f, .3 * rh)); all.addAll(fills(true, rh));
        ys = best(inside(all, ys), ys, .4 * rh);
        columns(); prune();
        if (ys.length < 3 && xs.length < 3) byText();
    }

    private List<Integer> inside(List<Integer> v, int[] lim) { List<Integer> o = new ArrayList<>(); for (int q : v) if (q > lim[0] && q < lim[lim.length - 1]) o.add(q); return o; }

    /** when two row lines are too close to be both right, the one that crosses more of the table wins; the underside of a line of writing is not a border */
    private int[] best(List<Integer> c, int[] have, double gap) {
        int K = 16, x0 = xs[0] + 3, x1 = xs[xs.length - 1] - 3; float[] s = strip(true, even(x0, x1, K), 0, canvas.h); float need = Math.max(.05f, .28f * use); List<double[]> v = new ArrayList<>();
        for (int y : c) {
            int n = 0, bad = 0; float t = 0; for (int k = 0; k < K; k++) { float f = piece(s, K, canvas.h, y, k); if (f < need) continue; n++; t += f; if (stems(y, x0 + (x1 - x0) * k / K, x0 + (x1 - x0) * (k + 1) / K)) bad++; }
            if (n == 0 || (n < .7 * K && bad * 2 > n)) continue; v.add(new double[]{n + .2 * t / n, y});
        }
        Collections.sort(v, (a, b) -> Double.compare(b[0], a[0])); List<Integer> o = new ArrayList<>(); for (int y : have) o.add(y);
        for (double[] q : v) { boolean near = false; for (int y : o) if (Math.abs(y - q[1]) <= gap) { near = true; break; } if (!near) o.add((int) q[1]); }
        Collections.sort(o); return arr(o);
    }

    /** strokes of letters stand on this line or hang from it */
    private boolean stems(int y, int x0, int x1) {
        int cw = canvas.w, n = 0; if (y < 10 || y > canvas.h - 11) return false;
        for (int x = x0; x < x1; x++) { boolean u = true, d = true; for (int k = 1; k <= 8; k++) { u &= e.dark[(y - k) * cw + x] > .2f; d &= e.dark[(y + k) * cw + x] > .2f; } if (u || d) n++; }
        return n >= 3;
    }

    /** the exact place of an outer border: the strongest line near where the corners put it */
    private int edge(boolean level, int at) {
        int cw = canvas.w, best = at; double top = -1; float[] v = faint ? (level ? e.lev : e.upr) : e.dark;
        for (int d = -9; d <= 9; d++) {
            int q = at + d; if (q < 1 || q >= (level ? canvas.h : cw) - 1) continue; double s = 0; int n = 0;
            for (int k = level ? mx + 4 : my + 4, end = level ? mx + W - 4 : my + H - 4; k < end; k += 2) { s += Math.min(.6f, v[level ? q * cw + k : k * cw + q]); n++; }
            s = s / Math.max(1, n) - .004 * Math.abs(d); if (s > top) { top = s; best = q; }
        }
        return top > .1 ? best : at;
    }

    /** share of the table's width (or height) covered by the mask, for every row (or column) of pixels */
    private float[] cover(byte[] m, boolean level) {
        int cw = canvas.w, n = level ? canvas.h : cw; float[] v = new float[n];
        for (int q = 0; q < n; q++) { int c = 0, a = level ? xs[0] : ys[0], b = level ? xs[xs.length - 1] : ys[ys.length - 1]; for (int k = a; k < b; k++) c += m[level ? q * cw + k : k * cw + q]; v[q] = c / (float) Math.max(1, b - a); }
        return v;
    }

    /** borders without a line: the fill changes right across the table */
    private List<Integer> fills(boolean level, double rh) {
        int cw = canvas.w, a = level ? xs[0] : ys[0], b = level ? xs[xs.length - 1] : ys[ys.length - 1], n = level ? canvas.h : cw, S = 14; float[][][] m = new float[S][3][n];
        Px.rows(n < 64 ? 64 : n, (q0, q1) -> {
            int[] hist = new int[256];
            for (int q = q0; q < Math.min(n, q1); q++) for (int s = 0; s < S; s++) for (int c = 0; c < 3; c++) {
                Arrays.fill(hist, 0); int k0 = a + (b - a) * s / S, k1 = a + (b - a) * (s + 1) / S, sh = 16 - 8 * c, t = 0; for (int k = k0; k < k1; k++) hist[(canvas.p[level ? q * cw + k : k * cw + q] >> sh) & 255]++;
                int z = 0; while (z < 255 && (t += hist[z]) * 2 < k1 - k0) z++; m[s][c][q] = z;
            }
        });
        int kb = Math.max(3, (int) (.14 * rh)) | 1, d = Math.max(3, (int) (.17 * rh)); float[] v = new float[n];
        for (int s = 0; s < S; s++) { for (int c = 0; c < 3; c++) m[s][c] = box(m[s][c], kb);
            for (int q = d; q < n - d; q++) { float df = 0, tp = 0; for (int c = 0; c < 3; c++) { df = Math.max(df, Math.abs(m[s][c][q + d] - m[s][c][q - d])); tp = Math.max(tp, Math.max(m[s][c][q + d], m[s][c][q - d])); } if (df / (tp + 12) > .1f) v[q] += 1f / S; } }
        List<Integer> o = new ArrayList<>(); float[] g = level ? e.lev : e.upr;
        for (int p : peaks(v, .84f, .35 * rh)) {                         // slide to the sharpest place nearby
            int best = p, w = Math.max(3, (int) (.2 * rh)); double top = -1;
            for (int q = Math.max(1, p - w); q <= Math.min(n - 2, p + w); q++) { double t = 0; for (int k = a; k < b; k += 2) t += Math.min(.5f, g[level ? q * cw + k : k * cw + q]); if (t > top) { top = t; best = q; } }
            o.add(best);
        }
        return o;
    }
    private static float[] box(float[] a, int k) { float[] o = new float[a.length]; int r = k / 2; for (int i = 0; i < a.length; i++) { float s = 0; int c = 0; for (int j = Math.max(0, i - r); j <= Math.min(a.length - 1, i + r); j++) { s += a[j]; c++; } o[i] = s / c; } return o; }

    // ---------- how strong a border is ----------
    /** a border is judged in pieces: a short one right next to each crossing line, and four in between; writing never fills all six */
    private static int[] pieces(int from, int to) {
        double h = to - from, g = Math.max(2, .06 * h), t = Math.max(3, .09 * h), m = (h - 2 * g - 2 * t) / 4; if (m < 1) { g = 0; t = h / 6; m = h / 6; }
        double[] z = {g, g + t, g + t + m, g + t + 2 * m, g + t + 3 * m, h - g - t, h - g}; int[] o = new int[7]; for (int i = 0; i < 7; i++) o[i] = from + (int) Math.round(z[i]); for (int i = 1; i < 7; i++) o[i] = Math.max(o[i], o[i - 1] + 1); return o;
    }
    private static int[] even(int from, int to, int K) { int[] o = new int[K + 1]; for (int i = 0; i <= K; i++) o[i] = from + (int) ((long) (to - from) * i / K); return o; }

    /** the picture averaged along each piece of a band (rows for upright lines, columns for level ones), at the positions z0..z0+N-1 across it */
    private float[] strip(boolean level, int[] z, int z0, int N) {
        int cw = canvas.w, lim = level ? canvas.h : cw, end = level ? cw : canvas.h, K = z.length - 1; float[] o = new float[3 * K * N], t = new float[N];
        for (int k = 0; k < K; k++) {
            int a = Math.max(0, Math.min(end - 1, z[k])), b = Math.max(a + 1, Math.min(end, z[k + 1])); float f = 1f / (b - a); int i0 = k * N, i1 = (K + k) * N, i2 = (2 * K + k) * N;
            if (level) for (int i = 0; i < N; i++) { int q = Math.max(0, Math.min(lim - 1, z0 + i)) * cw, r = 0, g = 0, l = 0; for (int x = a; x < b; x++) { int c = canvas.p[q + x]; r += (c >> 16) & 255; g += (c >> 8) & 255; l += c & 255; } o[i0 + i] = r * f; o[i1 + i] = g * f; o[i2 + i] = l * f; }
            else for (int y = a; y < b; y++) for (int i = 0, q = y * cw; i < N; i++) { int c = canvas.p[q + Math.max(0, Math.min(lim - 1, z0 + i))]; o[i0 + i] += f * ((c >> 16) & 255); o[i1 + i] += f * ((c >> 8) & 255); o[i2 + i] += f * (c & 255); }
        }
        for (int k = 0; k < 3 * K; k++) { int q = k * N; for (int i = 0; i < N; i++) t[i] = (o[q + Math.max(0, i - 2)] + 2 * o[q + Math.max(0, i - 1)] + 3 * o[q + i] + 2 * o[q + Math.min(N - 1, i + 1)] + o[q + Math.min(N - 1, i + 2)]) / 9; System.arraycopy(t, 0, o, q, N); }
        return o;
    }

    private static final int SIDE = 6;
    /** contrast of a dark line, a pale line or a change of fill that is there in every piece, at both ends as well as in the middle */
    private static float force(float[] s, int K, int N, int q) {
        if (q < SIDE || q >= N - SIDE) return 0;
        float best = 0; float[] v = new float[K];
        for (int kind = 0; kind < 8; kind++) {                                 // 0 dark line, 1 pale line, 2-7 fill change of red/green/blue, up or down
            for (int k = 0; k < K; k++) {
                float top = 12, d = -9; for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; top = Math.max(top, 12 + Math.max(s[z - SIDE], s[z + SIDE])); }
                for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; float l = s[z - SIDE], r = s[z + SIDE], m = s[z]; if (kind == 0) d = Math.max(d, Math.min(l, r) - m); else if (kind == 1) d = Math.max(d, m - Math.max(l, r)); else if ((kind - 2) / 2 == c) d = .7f * (kind % 2 == 0 ? r - l : l - r); }
                v[k] = d / top;
            }
            float low = 9; for (float a : v) low = Math.min(low, a); if (low <= best) continue;
            if (K == 6) { float[] m = {v[1], v[2], v[3], v[4]}; Arrays.sort(m); if (Math.min(v[0], v[5]) < .38f * (m[1] + m[2]) / 2) continue; }
            best = low;
        }
        return best;
    }

    /** the border between two crossing lines, looked for a few pixels to each side of where it should be */
    private float border(boolean level, int at, int from, int to, int slack) {
        int w = 2 * (SIDE + slack + 3) + 1; float[] s = strip(level, pieces(from, to), at - w / 2, w);
        float best = 0; for (int d = -slack; d <= slack; d++) best = Math.max(best, force(s, 6, w, w / 2 + d)); return best;
    }

    /** the usual strength of this table's borders */
    private float usual() {
        List<Double> v = new ArrayList<>(); int m = 8;
        for (int i = 0; i < ys.length; i++) for (int c = 0; c < m; c++) { double f = border(true, ys[i], xs[0] + (xs[xs.length - 1] - xs[0]) * c / m, xs[0] + (xs[xs.length - 1] - xs[0]) * (c + 1) / m, 2); if (f > .04) v.add(f); }
        return v.isEmpty() ? .1f : (float) Px.median(v);
    }

    /** a column line has to run all the way from one row line to the next; the tallest letters never touch both */
    private void columns() {
        int n = ys.length - 1, x0 = xs[0], x1 = xs[xs.length - 1], cw = canvas.w; double rh = typical(ys); float[] sup = new float[cw]; int[] cross = new int[cw]; use = usual(); float need = Math.max(.045f, .28f * use); float[][] all = new float[n][];
        for (int r = 0; r < n; r++) { float[] s = strip(false, pieces(ys[r], ys[r + 1]), 0, cw), f = new float[cw]; for (int x = x0; x <= x1; x++) f[x] = force(s, 6, cw, x); all[r] = f; }
        for (int r = 0; r < n; r++) { float w = (ys[r + 1] - ys[r]) / rh > 2.2 ? 2 : 1; for (int x = x0 + 2; x <= x1 - 2; x++) if (Math.max(all[r][x], Math.max(all[r][x - 1], all[r][x + 1])) > need) sup[x] += w; }
        float want = n <= 3 ? 1 : 2; List<Integer> ok = new ArrayList<>();
        for (int x : top(sup, all, want - .1f, Math.max(9, .3 * rh))) {
            if (x < x0 + .3 * rh || x > x1 - .3 * rh) continue;
            int bad = 0; for (int r = 0; r < n; r++) { boolean here = all[r][x] > need; if (!here && all[r][x] < need * .6f && inked(x, ys[r], ys[r + 1], -6, 6)) bad++; else if (here && sup[x] < .5 * n && (inked(x, ys[r], ys[r + 1], 0, 8) || inked(x, ys[r], ys[r + 1], -8, 0))) bad += 2; }
            if (sup[x] > bad) ok.add(x);
        }
        xs = with(new int[]{x0, x1}, ok, .3 * rh);
    }

    /** one place for each group of neighbouring columns of pixels that agree: where the line is sharpest */
    private static List<Integer> top(float[] sup, float[][] all, float need, double gap) {
        List<Integer> o = new ArrayList<>(); List<Float> val = new ArrayList<>();
        for (int i = 0; i < sup.length; i++) {
            if (sup[i] < need) continue; int j = i; while (j + 1 < sup.length && sup[j + 1] >= need) j++;
            int b = i; float bv = -1; for (int x = i; x <= j; x++) { float t = 0; for (float[] a : all) t += Math.min(a[x], .8f); if (t > bv) { bv = t; b = x; } }
            int k = o.size() - 1; if (k >= 0 && b - o.get(k) < gap) { if (bv > val.get(k)) { o.set(k, b); val.set(k, bv); } } else { o.add(b); val.add(bv); }
            i = j;
        }
        return o;
    }

    /** writing runs through (or touches) this place: a dark stroke from d0 to d1 pixels beside it */
    private boolean inked(int x, int y0, int y1, int d0, int d1) { int n = 0, g = Math.max(4, (y1 - y0) / 9); for (int y = y0 + g; y < y1 - g; y++) { boolean on = true; for (int d = d0; d <= d1 && on; d++) { int q = x + d; on = q >= 0 && q < canvas.w && e.dark[y * canvas.w + q] > .2f; } if (on) n++; } return n >= 2; }

    /** throws away row lines that no column agrees with */
    private void prune() {
        float need = Math.max(.045f, .28f * use); List<Integer> keep = new ArrayList<>(); keep.add(ys[0]);
        for (int i = 1; i < ys.length - 1; i++) {
            int n = 0, wide = 0; for (int c = 0; c + 1 < xs.length; c++) if (border(true, ys[i], xs[c], xs[c + 1], 2) > need) { n++; wide += xs[c + 1] - xs[c]; }
            if (n >= 1 && (n >= 2 || xs.length < 4 || wide > .12 * W)) keep.add(ys[i]);
        }
        keep.add(ys[ys.length - 1]); ys = arr(keep);
    }

    /** no lines at all: rows and columns from the empty gaps between the words */
    private void byText() {
        int cw = canvas.w; float t = .3f; float[] rv = new float[H], cv = new float[W];
        for (int y = 0; y < H; y++) { int c = 0; for (int x = 0; x < W; x++) if (e.dark[(my + y) * cw + mx + x] > t) c++; rv[y] = c; }
        List<int[]> rows = bands(rv, Math.max(1, W * .002f), 4, 6); if (rows.size() < 2) return;
        double[] hs = new double[rows.size()]; for (int i = 0; i < hs.length; i++) hs[i] = rows.get(i)[1] - rows.get(i)[0]; double em = Px.median(hs);
        List<Integer> y = new ArrayList<>(); for (int i = 0; i + 1 < rows.size(); i++) if (rows.get(i + 1)[0] - rows.get(i)[1] > .12 * em) y.add(my + (rows.get(i)[1] + rows.get(i + 1)[0]) / 2);
        for (int x = 0; x < W; x++) { int c = 0; for (int[] b : rows) { boolean on = false; for (int q = b[0]; q < b[1] && !on; q++) on = e.dark[(my + q) * cw + mx + x] > t; if (on) c++; } cv[x] = c; }
        List<int[]> cols = bands(cv, Math.max(.9f, rows.size() * .08f), (int) (.55 * em), 3); List<Integer> x = new ArrayList<>(); for (int i = 0; i + 1 < cols.size(); i++) x.add(mx + (cols.get(i)[1] + cols.get(i + 1)[0]) / 2);
        ys = with(ys, inside(y, ys), 6); xs = with(xs, inside(x, xs), 6);
    }
    private static List<int[]> bands(float[] v, float need, int gap, int min) {
        List<int[]> o = new ArrayList<>(); int s = -1, last = -1;
        for (int i = 0; i <= v.length; i++) { boolean on = i < v.length && v[i] > need; if (on) { if (s < 0) s = i; last = i; } else if (s >= 0 && (i - last > gap || i == v.length)) { if (last - s >= min) o.add(new int[]{s, last + 1}); s = -1; } }
        return o;
    }

    // ==================== rows just outside the lines ====================
    /** a title or header with a fill, or more rows with paler lines, right above or below (or beside) what was found */
    private void extend() {
        for (int side = 0; side < 4; side++) for (int guard = 0; guard < 6; guard++) if (!step(side)) break;
    }

    private boolean step(int side) {
        boolean level = side < 2; int dir = side % 2 == 0 ? -1 : 1, cw = canvas.w, K = 12; int[] me = level ? ys : xs, other = level ? xs : ys; int from = dir < 0 ? me[0] : me[me.length - 1], a = other[0], b = other[other.length - 1], lim = level ? canvas.h : cw;
        double rh = typical(ys), lo = level ? .45 * rh : .5 * rh, hi = level ? 3.2 * rh : 9 * rh; float need = Math.max(.05f, Math.min(.12f, .3f * use)); float[] s = strip(level, even(a + 3, b - 3, K), 0, lim);
        for (int d = (int) lo; d < hi; d++) {
            int q = from + dir * d; if (q < SIDE + 1 || q >= lim - SIDE - 1) return false;
            if (across(s, K, lim, q) < need) continue;
            for (int k = 1; k < SIDE + 3; k++) { int z = from + dir * (d + k); if (z > SIDE && z < lim - SIDE && across(s, K, lim, z) > across(s, K, lim, q)) q = z; }
            int p0 = Math.min(q, from), p1 = Math.max(q, from); if (border(!level, a, p0, p1, 4) < need * .8f || border(!level, b, p0, p1, 4) < need * .8f) return false;
            if (!used(level, p0, p1, a, b, q + dir * (int) Math.max(8, .2 * rh))) return false;
            if (level) { ys = with(ys, Collections.singletonList(q), 3); if (dir < 0) { H += from - q; my = Math.min(my, q); } else H += q - from; }
            else { xs = with(xs, Collections.singletonList(q), 3); if (dir < 0) { W += from - q; mx = Math.min(mx, q); } else W += q - from; }
            return true;
        }
        return false;
    }

    /** strength of a line that crosses the whole table; two of its twelve pieces may be missing */
    private static float across(float[] s, int K, int N, int q) {
        float[] f = new float[K]; for (int k = 0; k < K; k++) f[k] = piece(s, K, N, q, k);
        Arrays.sort(f); return f[2];
    }
    private static float piece(float[] s, int K, int N, int q, int k) {
        if (q < SIDE || q >= N - SIDE) return 0;
        float top = 12, d = 0; for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; top = Math.max(top, 12 + Math.max(s[z - SIDE], s[z + SIDE])); }
        for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; float l = s[z - SIDE], r = s[z + SIDE], v = s[z]; d = Math.max(d, Math.max((Math.min(l, r) - v) / top, Math.max((v - Math.max(l, r)) / top, .7f * Math.abs(r - l) / top))); }
        return d;
    }

    /** is there writing, or a fill of its own, between two lines? Looked at slightly out of focus, so screen dots do not count */
    private boolean used(boolean level, int p0, int p1, int a, int b, int out) {
        int g = Math.max(5, (p1 - p0) / 7), x0 = level ? a + 8 : p0 + g, x1 = level ? b - 8 : p1 - g, y0 = level ? p0 + g : a + 8, y1 = level ? p1 - g : b - 8; if (x1 - x0 < 8 || y1 - y0 < 6) return false;
        double rh = typical(ys); Im z = canvas.crop(x0, y0, x1, y1); float[] q = Px.blur(z.gray(), z.w, z.h, Math.max(1.4, rh / 26)), bg = Px.close(q, z.w, z.h, (int) (.45 * rh) | 1); byte[] m = new byte[q.length];
        for (int i = 0; i < m.length; i++) if (Math.abs(bg[i] - q[i]) / (bg[i] + 12) > .22f) m[i] = 1;
        Px.Blobs l = Px.blobs(m, z.w, z.h); double ink = 0; for (int i = 1; i <= l.n; i++) if (l.area[i] > .012 * rh * rh && l.x1[i] - l.x0[i] < 12 * rh) ink += l.area[i]; if (ink > .05 * rh * rh) return true;
        double[] c0 = mid(z, null), c1; int lim = level ? canvas.h : canvas.w; if (out < 3 || out >= lim - 3) return false; Im f = level ? canvas.crop(a, out - 2, b, out + 3) : canvas.crop(out - 2, a, out + 3, b); c1 = mid(f, null);
        double df = 0, tp = 12; for (int c = 0; c < 3; c++) { df = Math.max(df, Math.abs(c0[c] - c1[c])); tp = Math.max(tp, 12 + Math.max(c0[c], c1[c])); } return df / tp > .12;
    }

    /** the middle colour of a patch (red, green, blue): writing covers less than half of a cell, so this is its fill */
    static double[] mid(Im z, byte[] skip) {
        double[] o = new double[3]; int[] h = new int[256];
        for (int c = 0; c < 3; c++) { Arrays.fill(h, 0); int n = 0, sh = 16 - 8 * c; for (int i = 0; i < z.p.length; i++) if (skip == null || skip[i] == 0) { h[(z.p[i] >> sh) & 255]++; n++; } int t = 0, k = 0; while (k < 255 && (t += h[k]) * 2 < n) k++; o[c] = k; }
        return o;
    }

    // ==================== the result ====================
    private void finish() {
        merge(); int dx = xs[0] - PAD, dy = ys[0] - PAD, w = xs[xs.length - 1] - xs[0] + 2 * PAD, h = ys[ys.length - 1] - ys[0] + 2 * PAD; final Px.Map2 was = map;
        map = (x, y, o) -> was.at(x + dx, y + dy, o); flat = canvas.crop(dx, dy, dx + w, dy + h); lines = e.crop(dx, dy, w, h); for (int i = 0; i < xs.length; i++) xs[i] -= dx; for (int i = 0; i < ys.length; i++) ys[i] -= dy;
        canvas = flat; e = lines;
    }

    /** neighbours with no border between them are one merged cell */
    private void merge() {
        int n = ys.length - 1, m = xs.length - 1; int[] up = new int[n * m]; for (int i = 0; i < up.length; i++) up[i] = i;
        for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) {
            if (c + 1 < m && open(false, xs[c + 1], ys[r], ys[r + 1])) join(up, r * m + c, r * m + c + 1);
            if (r + 1 < n && open(true, ys[r + 1], xs[c], xs[c + 1])) join(up, r * m + c, (r + 1) * m + c);
        }
        boxes = rects(up, n, m);
    }

    private boolean open(boolean level, int at, int a, int b) { return border(level, at, a, b, 4) < Math.max(.04f, Math.min(.12f, .2f * use)); }
    private static int root(int[] up, int a) { while (up[a] != a) a = up[a]; return a; }
    private static void join(int[] up, int a, int b) { a = root(up, a); b = root(up, b); if (a < b) up[b] = a; else up[a] = b; }

    /** groups that are not full rectangles were joined by mistake: they go back to single cells */
    private static List<Box> rects(int[] up, int n, int m) {
        List<Box> o = new ArrayList<>(); int[][] b = new int[n * m][]; int[] k = new int[n * m];
        for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) { int i = root(up, r * m + c); if (b[i] == null) b[i] = new int[]{r, c, r, c}; k[i]++; b[i][0] = Math.min(b[i][0], r); b[i][1] = Math.min(b[i][1], c); b[i][2] = Math.max(b[i][2], r); b[i][3] = Math.max(b[i][3], c); }
        for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) {
            int i = root(up, r * m + c); int[] q = b[i]; boolean full = k[i] == (q[2] - q[0] + 1) * (q[3] - q[1] + 1);
            if (!full) { Box x = new Box(); x.r = r; x.c = c; o.add(x); } else if (r == q[0] && c == q[1]) { Box x = new Box(); x.r = r; x.c = c; x.rs = q[2] - q[0] + 1; x.cs = q[3] - q[1] + 1; o.add(x); }
        }
        return o;
    }
}
