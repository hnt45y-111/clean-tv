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
    boolean open;                     // no upright lines at all: the columns come from the gaps between the words
    public boolean sheet;             // the lines are Excel's own pale grid, not borders somebody drew
    float use = .3f;                  // the usual contrast of this table's borders
    double thin = 1;                  // ink in a border, in letter heights: about .02 for Excel's own grid, .05 and more for drawn borders
    double em = 20;                   // height of a line of writing in the flat picture

    private int W, H, mx, my;         // table size and margins on the working canvas
    private Im canvas;
    private Lines e, p;               // evidence for lines of the working canvas · for pale lines, made only when needed

    public final boolean photo;       // taken by a camera, not a screenshot
    /** the straightened table has at most about this many pixels; less on phones with little memory */
    public static volatile double room = 3.0e6;

    private Grid(Im src, boolean photo) { this.src = src; this.photo = photo; }

    // ==================== building ====================
    /** @param auto corners come from the program: it may also pull in a title or header row that has a fill but no lines */
    public static Grid build(Im src, double[][] q, boolean auto) {
        Grid g = new Grid(src, Lines.photo(src) && !(level(q) && Lines.noise(src) < 1.3)); g.straighten(q, auto); g.level();
        g.lattice(); g.words(); g.weigh(); if (!(auto && g.trim()) && auto) g.extend(); g.finish();
        return g;
    }

    /** corners exactly level and upright, as only a screenshot has */
    private static boolean level(double[][] q) { return Math.abs(q[0][1] - q[1][1]) < 1.2 && Math.abs(q[3][1] - q[2][1]) < 1.2 && Math.abs(q[0][0] - q[3][0]) < 1.2 && Math.abs(q[1][0] - q[2][0]) < 1.2; }

    /** the same picture with lines chosen by hand (positions in the flat picture) */
    public static Grid manual(Grid old, int[] xs, int[] ys) {
        Grid g = new Grid(old.src, old.photo); g.map = old.map; g.flat = old.flat; g.lines = old.lines; g.thr = old.thr; g.faint = old.faint; g.use = old.use; g.open = old.open; g.sheet = old.sheet; g.em = old.em; g.thin = old.thin; g.xs = xs.clone(); g.ys = ys.clone(); Arrays.sort(g.xs); Arrays.sort(g.ys);
        g.canvas = old.flat; g.e = old.lines; g.merge(); return g;
    }

    private void straighten(double[][] q, boolean auto) {
        double w = (Geo.dist(q[0], q[1]) + Geo.dist(q[3], q[2])) / 2, h = (Geo.dist(q[0], q[3]) + Geo.dist(q[1], q[2])) / 2, s = Math.min(2.4, 1700 / w); s = Math.min(s, Math.sqrt(room / (w * h)));
        W = Math.max(60, (int) (w * s)); H = Math.max(40, (int) (h * s));
        mx = auto ? (int) Math.min(Math.max(.2 * W, 60), 320) : 26; my = auto ? (int) Math.min(Math.max(.3 * H, 150), 380) : 26;
        final double[] m = Geo.persp(new double[][]{{mx, my}, {mx + W, my}, {mx + W, my + H}, {mx, my + H}}, q);
        map = (x, y, o) -> Geo.at(m, x, y, o);
        canvas = Px.warp(src, map, W + 2 * mx, H + 2 * my); look();
    }

    private void look() { e = p = null; e = new Lines(canvas, Math.max(15, Math.min(W, H) / 40) | 1); }
    private Lines pale() { if (p == null) p = Lines.pale(canvas, 7); return p; }
    private float[] lev() { return faint ? pale().lev : e.dark; }
    private float[] upr() { return faint ? pale().upr : e.dark; }
    private float least() { return faint ? .014f : .045f; }          // a border weaker than this is only noise

    /** chooses how strong a line must be, from very dark down to barely visible */
    private void strength() {
        double best = -1; float bt = .1f; boolean bf = false; float[] tries = {.42f, .25f, .1f, .04f};
        for (int k = 0; k < tries.length; k++) {
            faint = k > 1; byte[] a = Px.runsH(lev(), canvas.w, canvas.h, tries[k], Math.max(30, W / 24), 1), b = Px.runsV(upr(), canvas.w, canvas.h, tries[k], Math.max(24, Math.min(60, H / 14)), 1);
            int nr = count(a, true), nc = count(b, false); double sc = Math.min(nr, 40) * (double) Math.min(nc, 30);
            if (nr >= 3 && nc >= 3) { thr = tries[k]; return; }
            if (sc > 1.2 * best) { best = sc; bt = tries[k]; bf = faint; }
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
        byte[] a = Px.runsH(lev(), canvas.w, canvas.h, thr, Math.max(30, W / 30), 1), b = Px.runsV(upr(), canvas.w, canvas.h, thr, Math.max(24, Math.min(70, H / 12)), 1);
        final double[][] dy = follow(a, true), dx = follow(b, false); double big = 0; for (double[][] d : new double[][][]{dy, dx}) for (double[] v : d) big = Math.max(big, Math.abs(v[0]) + Math.abs(v[1]));
        if (big < 1.3) return;
        final Px.Map2 was = map; final int mx = this.mx, my = this.my, W = this.W, H = this.H;
        map = (x, y, o) -> {
            double tx = (x - mx - W / 2.0) / (W / 2.0), ty = (y - my - H / 2.0) / (H / 2.0); double[] v = mix(dy, (x - mx) / W), u = mix(dx, (y - my) / H); tx = Math.max(-1.3, Math.min(1.3, tx)); ty = Math.max(-1.3, Math.min(1.3, ty));
            was.at(x + u[0] + u[1] * tx, y + v[0] + v[1] * ty, o);
        };
        canvas = null; e = p = null; canvas = Px.warp(src, map, W + 2 * mx, H + 2 * my); look();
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
        ys = new int[]{edge(true, my), edge(true, my + H)}; xs = new int[]{edge(false, mx), edge(false, mx + W)};
        final float[] v = cover(Px.runsH(lev(), canvas.w, canvas.h, thr, Math.max(26, W / 14), 1), true); List<Integer> full = inside(peaks(v, .5f, 12), ys); int[] t = with(ys, full, 8);
        int[] two = ys; ys = t; use = usual(); ys = two;
        for (int y : inside(peaks(cover(Px.runsH(lev(), canvas.w, canvas.h, .4f * thr, Math.max(26, W / 14), 1), true), .3f, 12), ys)) { boolean near = false; for (int q : full) near |= Math.abs(q - y) < 9; if (!near && solid(y) > .93) full.add(y); }     // lines weaker than the frame, but unbroken from side to side
        t = with(ys, full, 8); double rh = t.length > 3 ? typical(t) : (ys[1] - ys[0]) / 3.0;
        Collections.sort(full, (a, b) -> Float.compare(v[b], v[a])); for (int y : full) if (solid(y) > .4) ys = with(ys, Collections.singletonList(y), .4 * rh);     // of two lines too close to be both right, the fuller one stays
        ys = with(ys, inside(fills(true, rh), ys), .4 * rh); columns(); parts(); prune(); margins();
        if (xs.length < 3) { open = true; if (ys.length < 3) byText(); else gaps(); }
    }

    private List<Integer> inside(List<Integer> v, int[] lim) { List<Integer> o = new ArrayList<>(); for (int q : v) if (q > lim[0] && q < lim[lim.length - 1]) o.add(q); return o; }

    /** share of the table's width covered by long even stretches of a line at this level; a row of words has a gap after every word */
    private double solid(int y) {
        int x0 = xs[0] + 3, x1 = xs[xs.length - 1] - 3, K = Math.max(24, (x1 - x0) / 5), N = 2 * SIDE + 11; float need = Math.max(least(), .28f * use); float[] s = strip(true, even(x0, x1, K), y - N / 2, N), f = new float[K], v = new float[K]; int m = 0;
        for (int k = 0; k < K; k++) { for (int d = -4; d <= 4; d++) f[k] = Math.max(f[k], piece(s, K, N, N / 2 + d, k)); if (f[k] >= need) v[m++] = f[k]; } if (m == 0) return 0; Arrays.sort(v, 0, m); float lim = Math.max(need, .3f * v[m / 2]); int sum = 0;
        for (int k = 0, r = 0; k <= K; k++) if (k < K && (f[k] >= lim || (r > 0 && k + 1 < K && f[k + 1] >= lim && f[k - 1] >= lim))) r++; else { if (r >= Math.min(.15 * K, 34)) sum += r; r = 0; }      // a crossing line hides one piece
        return sum / (double) K;
    }

    /** strength of a line that is there in every small piece from one end to the other; 0 when it is broken, as writing always is */
    private static float whole(float[] s, int K, int N, int q, float need) {
        float[] f = new float[K]; for (int k = 0; k < K; k++) f[k] = Math.max(piece(s, K, N, q, k), Math.max(piece(s, K, N, q - 1, k), piece(s, K, N, q + 1, k)));
        float[] v = f.clone(); Arrays.sort(v); float lim = Math.max(need, .3f * v[K / 2]); if (f[0] < lim || f[K - 1] < lim) return 0; int miss = 0; for (float a : f) if (a < lim) miss++; return miss > .06 * K ? 0 : v[K / 2];
    }

    /** where a column's own part of a row line begins and ends; at the outside a thick frame may cover the first pixels */
    private int left(int c) { return xs[c] + (c == 0 ? Math.min(12, (xs[1] - xs[0]) / 6) : 3); }
    private int right(int c) { return xs[c + 1] - (c == xs.length - 2 ? Math.min(12, (xs[c + 1] - xs[c]) / 6) : 3); }

    /** row lines that cross only some of the columns (beside or under a merged cell): there the line reaches from one column line to the next */
    private void parts() {
        if (xs.length < 3) return; double rh = typical(ys); float need = Math.max(least(), (faint ? .5f : .28f) * use); List<Integer> add = new ArrayList<>();
        for (int r = 0; r + 1 < ys.length; r++) {
            int a = ys[r] + (int) Math.max(8, .3 * rh), b = ys[r + 1] - (int) Math.max(8, .3 * rh), N = b - a + 1; if (N < 3) continue; float[] v = new float[N];
            boolean[] up = new boolean[xs.length]; for (int i = 0; i < up.length; i++) up[i] = border(false, xs[i], ys[r], ys[r + 1], 3) > need;
            for (int c = 0; c + 1 < xs.length; c++) {
                if (!up[c] && !up[c + 1]) continue;                          // a title runs across these columns: its letters may fill them from end to end
                int K = Math.max(6, (right(c) - left(c)) / 5), M = N + 2 * SIDE + 4; float[] s = strip(true, even(left(c), right(c), K), a - SIDE - 2, M), f = new float[N]; for (int i = 0; i < N; i++) { f[i] = whole(s, K, M, i + SIDE + 2, need); if (f[i] > 0 && stems(c, a + i) > .1) f[i] = 0; }
                for (int i = 0; i < N; i++) { float m = 0; for (int d = -2; d <= 2; d++) if (i + d >= 0 && i + d < N) m = Math.max(m, f[i + d]); if (m > need) v[i] += (xs[c + 1] - xs[c]) * (1 + .1f * Math.min(1, f[i])); }
            }
            for (int guard = 0; guard < 12; guard++) { int k = 0; for (int i = 1; i < N; i++) if (v[i] > v[k]) k = i; if (v[k] < .07 * W) break; int e = k; while (e + 1 < N && v[e + 1] == v[k]) e++; int q = (k + e) / 2; add.add(a + q); for (int i = Math.max(0, q - (int) (.4 * rh)); i <= Math.min(N - 1, q + (int) (.4 * rh)); i++) v[i] = 0; }
        }
        if (add.isEmpty()) return; ys = with(ys, add, .3 * rh); columns();
    }

    /**
     * Share of a column's width where a stroke goes on upwards or downwards from this level: a long word that fills its cell stands on such strokes, a border does not.
     * A thin line without a single hole is a border, even when the writing touches it here and there.
     */
    private double stems(int c, int y) {
        int n = 0, dark = 0, light = 0, a = left(c), b = right(c), cw = canvas.w; if (y < 9 || y >= canvas.h - 9) return 0;
        for (int x = a; x < b; x++) {
            boolean up = true, down = true; for (int d = 2; d <= 7 && (up || down); d++) { int i = (y - d) * cw + x, k = (y + d) * cw + x; up &= Math.max(e.dark[i], e.light[i]) > .2f; down &= Math.max(e.dark[k], e.light[k]) > .2f; } if (up || down) n++;
            float m = 0, l = 0; for (int d = -2; d <= 2; d++) { int i = (y + d) * cw + x; m = Math.max(m, e.dark[i]); l = Math.max(l, e.light[i]); } int i = (y - 8) * cw + x, k = (y + 8) * cw + x; if (m > .2f && Math.min(e.dark[i], e.dark[k]) <= .2f) dark++; if (l > .2f && Math.min(e.light[i], e.light[k]) <= .2f) light++;
        }
        return Math.max(dark, light) >= .985 * (b - a) && n < .5 * (b - a) ? 0 : n / (double) Math.max(1, b - a);
    }

    /** a first guess at the height of the writing, before the rows are known: the usual height of its blobs */
    private double height() {
        int f = 2, w = W / f, h = H / f, cw = canvas.w; if (w < 8 || h < 8) return 20; byte[] m = new byte[w * h]; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { int i = (my + y * f) * cw + mx + x * f; if (Math.max(e.dark[i], e.light[i]) > .25f) m[y * w + x] = 1; }
        Px.Blobs b = Px.blobs(m, w, h); List<Double> v = new ArrayList<>(); for (int i = 1; i <= b.n; i++) { int bh = b.y1[i] - b.y0[i], bw = b.x1[i] - b.x0[i]; if (bh >= 4 && bh < h / 2 && bw < 12 * bh && bh < 6 * bw && b.area[i] > 10) v.add((double) bh * f); } return v.isEmpty() ? 20 : Math.max(10, Px.median(v));
    }

    /** the exact place of an outer border: the strongest line near where the corners put it */
    private int edge(boolean level, int at) {
        int cw = canvas.w, best = at; double top = -1; float[] v = level ? lev() : upr();
        for (int d = -9; d <= 9; d++) {
            int q = at + d; if (q < 1 || q >= (level ? canvas.h : cw) - 1) continue; double s = 0; int n = 0;
            for (int k = level ? mx + 4 : my + 4, end = level ? mx + W - 4 : my + H - 4; k < end; k += 2) { s += Math.min(.6f, v[level ? q * cw + k : k * cw + q]); n++; }
            s = s / Math.max(1, n) - .004 * Math.abs(d); if (s > top) { top = s; best = q; }
        }
        return top > (faint ? .03 : .1) ? best : at;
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
        int kb = Math.max(3, (int) (.14 * rh)) | 1, d = Math.max(3, (int) (.17 * rh)), far = Math.max(d + 2, (int) (.36 * rh)); float[] v = new float[n], on = new float[n];
        for (int s = 0; s < S; s++) { for (int c = 0; c < 3; c++) m[s][c] = box(m[s][c], kb);
            for (int q = far; q < n - far; q++) {
                float df = 0, tp = 0, un = 0; for (int c = 0; c < 3; c++) { float[] z = m[s][c]; df = Math.max(df, Math.abs(z[q + d] - z[q - d])); un = Math.max(un, Math.max(Math.abs(z[q + d] - z[q + far]), Math.abs(z[q - d] - z[q - far]))); tp = Math.max(tp, Math.max(z[q + d], z[q - d])); }
                if (df / (tp + 12) > .1f) { v[q] += 1f / S; if (un < .45f * df) on[q] += 1f / S; }                       // the new fill goes on; a row of heavy letters does not
            }
        }
        List<Integer> o = new ArrayList<>(); float[] g = level ? e.lev : e.upr;
        for (int q = 0; q < n; q++) if (v[q] < .84f) on[q] = 0;
        for (int p : peaks(on, .5f, .35 * rh)) {                         // slide to the sharpest place nearby; thick writing in a header may cover the fill in some places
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
                float top = 100, d = -9; for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; top = Math.max(top, 12 + Math.max(s[z - SIDE], s[z + SIDE])); }
                for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; float l = s[z - SIDE], r = s[z + SIDE], m = s[z]; if (kind < 2) { float a = s[z - Math.min(q, SIDE + 3)], b = s[z + Math.min(N - 1 - q, SIDE + 3)], a2 = s[z - SIDE + 2], b2 = s[z + SIDE - 2]; if (kind == 0) d = Math.max(d, Math.min(Math.max(l, Math.max(a, a2)), Math.max(r, Math.max(b, b2))) - m); else d = Math.max(d, m - Math.max(Math.min(l, Math.min(a, a2)), Math.min(r, Math.min(b, b2)))); }      // writing may stand right beside the line: its ground shows a little nearer or further away
                    else if ((kind - 2) / 2 == c) { float l2 = s[z - Math.min(q, SIDE + 6)], r2 = s[z + Math.min(N - 1 - q, SIDE + 6)], u = kind % 2 == 0 ? 1 : -1; d = .7f * Math.min(u * (r - l), 2 * Math.min(u * (r2 - l), u * (r - l2))); } }      // a fill goes on behind its edge, a line beside this place does not

                v[k] = d / top;
            }
            float low = 9; if (K == 6) { float[] m = {v[1], v[2], v[3], v[4]}; Arrays.sort(m); float end = Math.min(v[0], v[5]); if (end < .38f * (m[1] + m[2]) / 2) continue; low = Math.min(end, m[1]); } else for (float a : v) low = Math.min(low, a);
            if (low <= best) continue;
            best = low;
        }
        return best;
    }

    /** the border between two crossing lines, looked for a few pixels to each side of where it should be */
    private float border(boolean level, int at, int from, int to, int slack) {
        int w = 2 * (SIDE + slack + 7) + 1; float[] s = strip(level, pieces(from, to), at - w / 2, w);
        float best = 0; for (int d = -slack; d <= slack; d++) best = Math.max(best, force(s, 6, w, w / 2 + d)); if (best > least()) return best;
        int[] o = level ? xs : ys; boolean a = from == o[0], b = to == o[o.length - 1]; if (!a && !b) return best;                                  // a thick frame around the table may cover the line's end
        int in = Math.min(8, (to - from) / 6); s = strip(level, pieces(from + (a ? in : 0), to - (b ? in : 0)), at - w / 2, w); for (int d = -slack; d <= slack; d++) best = Math.max(best, force(s, 6, w, w / 2 + d)); return best;
    }

    /** the usual strength of this table's borders */
    private float usual() {
        List<Double> v = new ArrayList<>(); int m = 8;
        for (int i = 0; i < ys.length; i++) for (int c = 0; c < m; c++) { double f = border(true, ys[i], xs[0] + (xs[xs.length - 1] - xs[0]) * c / m, xs[0] + (xs[xs.length - 1] - xs[0]) * (c + 1) / m, 2); if (f > (faint ? .012 : .04)) v.add(f); }
        return v.isEmpty() ? (faint ? .04f : .1f) : (float) Math.min(.5, Px.median(v));          // thick black ones must not hide the others
    }

    /** a column line has to run all the way from one row line to the next; the tallest letters never touch both */
    private void columns() {
        int n = ys.length - 1, x0 = xs[0], x1 = xs[xs.length - 1], cw = canvas.w; double rh = typical(ys); float[] sup = new float[cw]; int[] cross = new int[cw]; use = usual(); float need = Math.max(least(), (faint ? .42f : .28f) * use); float[][] all = new float[n][];
        for (int r = 0; r < n; r++) { float[] s = strip(false, pieces(ys[r], ys[r + 1]), 0, cw), f = new float[cw]; for (int x = x0; x <= x1; x++) f[x] = force(s, 6, cw, x); all[r] = f; }
        for (int r = 0; r < n; r++) { float w = (ys[r + 1] - ys[r]) / rh > 2.2 ? 2 : 1; for (int x = x0 + 2; x <= x1 - 2; x++) if (Math.max(all[r][x], Math.max(all[r][x - 1], all[r][x + 1])) > need) sup[x] += w; }
        for (int x = 0; x < cw; x++) if (x < x0 + .42 * rh || x > x1 - .42 * rh) sup[x] = 0;          // the table's own sides are known already and must not hide a line close to them
        float want = n <= 3 ? 1 : faint ? Math.max(2, .42f * n) : 2; List<Integer> ok = new ArrayList<>();
        for (int x : top(sup, all, want - .1f, Math.max(9, .45 * rh), faint ? 1.3f * use : .8f)) {
            if (x < x0 + .3 * rh || x > x1 - .3 * rh) continue; if (faint) { List<Double> f = new ArrayList<>(); for (float[] a : all) { float t = Math.max(a[x], Math.max(a[x - 1], a[x + 1])); if (t > need) f.add((double) t); } if (Px.median(f) > 5 * use && !filled(x)) continue; }
            int bad = 0; for (int r = 0; r < n; r++) { boolean here = all[r][x] > need; if (!here && all[r][x] < need * .6f && inked(x, ys[r], ys[r + 1], -6, 6)) bad++; else if (here && sup[x] < .5 * n && (inked(x, ys[r], ys[r + 1], 0, 8) || inked(x, ys[r], ys[r + 1], -8, 0))) bad += 2; }
            if (sup[x] > bad) ok.add(x);
        }
        xs = with(new int[]{x0, x1}, ok, .3 * rh);
    }

    /** does another fill begin here in most of the rows, always with the same change? */
    private boolean filled(int x) {
        int n = ys.length - 1; int[] on = new int[6]; if (x < 14 || x > canvas.w - 15) return false; for (int r = 0; r < n; r++) { int g = Math.max(2, (ys[r + 1] - ys[r]) / 10); double[] a = mid(canvas.crop(x - 11, ys[r] + g, x - 5, ys[r + 1] - g), null), b = mid(canvas.crop(x + 5, ys[r] + g, x + 11, ys[r + 1] - g), null); for (int c = 0; c < 3; c++) { double d = (b[c] - a[c]) / (12 + Math.max(a[c], b[c])); if (d > .15) on[2 * c]++; else if (d < -.15) on[2 * c + 1]++; } } int m = 0; for (int k : on) m = Math.max(m, k); return m > .7 * n;
    }

    /** one place for each group of neighbouring columns of pixels that agree: where the line is sharpest. most: more than this counts for nothing, so upright letters standing one above the other do not beat a pale line that is there in every row */
    private static List<Integer> top(float[] sup, float[][] all, float need, double gap, float most) {
        List<Integer> o = new ArrayList<>(); List<Float> val = new ArrayList<>();
        for (int i = 0; i < sup.length; i++) {
            if (sup[i] < need) continue; int j = i; while (j + 1 < sup.length && sup[j + 1] >= need) j++;
            int b = i; float bv = -1; for (int x = i; x <= j; x++) { float t = 0; for (float[] a : all) t += Math.min(a[x], most); if (t > bv) { bv = t; b = x; } }
            int k = o.size() - 1; if (k >= 0 && b - o.get(k) < gap) { if (bv > val.get(k)) { o.set(k, b); val.set(k, bv); } } else { o.add(b); val.add(bv); }
            i = j;
        }
        return o;
    }

    /** writing runs through (or touches) this place: a dark stroke from d0 to d1 pixels beside it */
    private boolean inked(int x, int y0, int y1, int d0, int d1) { int n = 0, g = Math.max(4, (y1 - y0) / 9); for (int y = y0 + g; y < y1 - g; y++) { boolean on = true; for (int d = d0; d <= d1 && on; d++) { int q = x + d; on = q >= 0 && q < canvas.w && e.dark[y * canvas.w + q] > .2f; } if (on) n++; } return n >= 2; }

    /** throws away row lines that no column agrees with */
    private void prune() {
        float need = Math.max(least(), .28f * use); List<Integer> keep = new ArrayList<>(); keep.add(ys[0]); double rh = typical(ys);
        for (int i = 1; i < ys.length - 1; i++) {
            int n = 0, wide = 0; for (int c = 0; c + 1 < xs.length; c++) if (border(true, ys[i], xs[c], xs[c + 1], 2) > need) { n++; wide += xs[c + 1] - xs[c]; }
            if (n >= 1 && (n >= 2 || xs.length < 4 || wide > .12 * W)) { keep.add(ys[i]); continue; }
            int at = beside(i, need, rh); if (at > keep.get(keep.size() - 1)) keep.add(at);
        }
        keep.add(ys[ys.length - 1]); ys = arr(keep);
    }

    /** between the writing of a dark header and its lower edge lies a dark strip that looks like a thick line: the border is its edge. 0 when there is none nearby */
    private int beside(int i, float need, double rh) {
        int best = 0; double most = .6 * W; for (int q = (int) (ys[i] - .22 * rh); q <= ys[i] + .22 * rh; q++) {
            if (q - ys[i - 1] < .45 * rh || ys[i + 1] - q < .45 * rh) continue; double wide = 0, sum = 0; for (int c = 0; c + 1 < xs.length; c++) { float b = border(true, q, xs[c], xs[c + 1], 1); if (b > need) { wide += xs[c + 1] - xs[c]; sum += b; } } if (wide > .6 * W && wide + sum > most) { most = wide + sum; best = q; }
        } return best;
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

    /** an empty strip along the outside that no line runs into is the paper's (or the screen's) own margin */
    private void margins() {
        double rh = typical(ys); float need = Math.max(least(), .28f * use); mark();
        for (int side = 0; side < 4; side++) for (int guard = 0; guard < 2; guard++) {
            boolean level = side < 2; int[] me = level ? ys : xs, o = level ? xs : ys; if (me.length < 3) break; int i = side % 2 == 0 ? 0 : me.length - 2, a = me[i], b = me[i + 1], x0 = level ? o[0] : a, x1 = level ? o[o.length - 1] : b, y0 = level ? a : o[0], y1 = level ? b : o[o.length - 1];
            if (b - a > 7 * rh) break; int n = 0, in = 0, all = 0, next = 0, i2 = side % 2 == 0 ? i + 1 : i - 1; for (int y = y0 + 4; y < y1 - 4; y++) for (int x = x0 + 4; x < x1 - 4; x++) if (ink(y * canvas.w + x)) n++;
            for (int k = 1; k < o.length - 1; k++) { all++; if (border(!level, o[k], a, b, 3) > need) in++; if (border(!level, o[k], me[i2], me[i2 + 1], 3) > need) next++; }
            if ((n > (b - a > 1.6 * rh ? .01 : .03) * rh * rh && (b - a < .8 * rh || written(level, a, b, o[0], o[o.length - 1]))) || in > .3 * all || (b - a > (level ? .5 : 1.2) * rh && next < 1 && !(level && all == 0 && Math.abs(b - a - rh) > .1 * rh)) || (b - a > 1.6 * rh && (in > 0 || next < .5 * all))) break;
            int[] z = side % 2 == 0 ? Arrays.copyOfRange(me, 1, me.length) : Arrays.copyOf(me, me.length - 1); if (level) { if (side == 0) { my += b - a; } H -= b - a; ys = z; } else { if (side == 2) { mx += b - a; } W -= b - a; xs = z; }
        }
    }

    // ==================== writing ====================
    /** marks the writing of every row: dark strokes on a light fill, bright strokes on a dark one */
    private void mark() {
        int cw = canvas.w, x0 = xs[0], x1 = xs[xs.length - 1]; double rh = typical(ys); int bw = Math.max(8, (int) (.3 * rh)), nb = Math.max(1, (x1 - x0 + bw - 1) / bw); byte[] o = new byte[cw * canvas.h];
        for (int r = 0; r + 1 < ys.length; r++) {
            int g = Math.max(3, (ys[r + 1] - ys[r]) / 10); int[][] h = new int[nb][256];
            for (int y = ys[r] + g; y < ys[r + 1] - g; y++) for (int x = x0; x < x1; x++) { int c = canvas.p[y * cw + x]; h[(x - x0) / bw][lum(c)]++; }
            for (int b = 0; b < nb; b++) {
                int[] t = new int[256]; int n = 0; for (int k = Math.max(0, b - 4); k <= Math.min(nb - 1, b + 4); k++) for (int v = 0; v < 256; v++) { t[v] += h[k][v]; n += h[k][v]; }
                float[] e1 = bright(t, n) ? e.light : e.dark;
                for (int y = ys[r]; y < ys[r + 1]; y++) for (int x = x0 + b * bw, end = Math.min(x1, x + bw), q = y * cw; x < end; x++) if (e1[q + x] > .22f) o[q + x] = 1;
            }
        }
        ink = o;
    }
    private byte[] ink;
    static int lum(int c) { return (77 * ((c >> 16) & 255) + 150 * ((c >> 8) & 255) + 29 * (c & 255)) >> 8; }

    /** is the writing brighter than its fill? {@code t} counts the n pixels of a stretch by brightness */
    static boolean bright(int[] t, int n) {
        int lo = -1, md = -1, hi = -1, s = 0; for (int v = 0; v < 256; v++) { s += t[v]; if (lo < 0 && s >= .06 * n) lo = v; if (md < 0 && s >= .5 * n) md = v; if (hi < 0 && s >= .94 * n) hi = v; }
        return Math.max(hi - md, md - lo) < 18 ? md < 110 : hi - md > 1.5 * (md - lo);
    }
    private boolean ink(int i) { return ink[i] == 1; }

    /** this column of pixels is dark from top to bottom: part of a thick border, not of a letter */
    private boolean upright(int x, int y0, int y1) { int n = 0; for (int y = y0; y < y1; y++) if (ink(y * canvas.w + x)) n++; return y1 - y0 > 9 && n > .85 * (y1 - y0); }

    /** the lines of writing inside a box, as {top, bottom} */
    private List<int[]> lines(int x0, int x1, int y0, int y1) {
        int g = Math.max(4, (y1 - y0) / 12), a = x0 + 6, b = x1 - 6, cw = canvas.w; float[] n = new float[Math.max(0, y1 - y0 - 2 * g)];
        boolean[] line = new boolean[Math.max(0, b - a)]; for (int x = a; x < b; x++) line[x - a] = upright(x, y0 + g, y0 + g + n.length);
        for (int y = 0; y < n.length; y++) for (int x = a, q = (y0 + g + y) * cw; x < b; x++) if (ink(q + x) && !line[x - a]) n[y]++;
        List<int[]> o = bands(n, 1.5f, 1, 6); for (int[] v : o) { v[0] += y0 + g; v[1] += y0 + g; } return o;
    }

    /** measures the height of a line of writing: a little above the middle one of all lines in all cells */
    private void words() {
        mark();
        List<Double> v = new ArrayList<>(); for (int r = 0; r + 1 < ys.length; r++) for (int c = 0; c + 1 < xs.length; c++) for (int[] b : lines(xs[c], xs[c + 1], ys[r], ys[r + 1])) v.add((double) (b[1] - b[0]));
        double[] d = new double[v.size()]; for (int i = 0; i < d.length; i++) d[i] = v.get(i); em = d.length == 0 ? .5 * typical(ys) : Math.max(8, Px.pct(d, .6));
    }

    /** stretches of writing across a row, as {left, right}; words closer than {@code join} letter heights are one stretch */
    private List<int[]> runs(int r, double join) {
        int g = Math.max(4, (ys[r + 1] - ys[r]) / 10), cw = canvas.w, x0 = xs[0] + 6, x1 = xs[xs.length - 1] - 6; float[] v = new float[Math.max(1, x1 - x0)];
        for (int y = ys[r] + g; y < ys[r + 1] - g; y++) for (int x = x0, q = y * cw; x < x1; x++) if (ink(q + x)) v[x - x0]++;
        for (int i = 0; i < v.length; i++) if (v[i] > .85 * (ys[r + 1] - ys[r] - 2 * g)) v[i] = 0;                    // a thick border, not a letter
        double tall = em; for (int[] l : lines(xs[0], xs[xs.length - 1], ys[r], ys[r + 1])) tall = Math.max(tall, Math.min(3 * em, l[1] - l[0]));
        List<int[]> o = bands(v, (float) Math.max(1, .04 * em), (int) (join * tall), 3); for (int[] b : o) { b[0] += x0; b[1] += x0; } return o;
    }

    /** rows but no upright lines: the columns lie between the gaps that stay empty in (nearly) every row */
    private void gaps() {
        words(); int n = ys.length - 1, x0 = xs[0], w = xs[xs.length - 1] - x0; float[] v = new float[w]; List<Integer> at = new ArrayList<>(); float loose = n >= 4 ? Math.max(1, .1f * n) : 0;
        for (int r = 0; r < n; r++) for (int[] b : runs(r, .3)) for (int x = b[0]; x < b[1]; x++) v[x - x0]++;
        for (int i = 0; i < w; i++) {
            if (v[i] > loose) continue; int j = i; while (j < w && v[j] <= loose) j++;
            if (i > 0 && j < w && j - i > (n >= 4 ? .3 : .5) * em) {                 // the boundary goes through the emptiest stretch of the gap
                float low = 99; for (int k = i; k < j; k++) low = Math.min(low, v[k]); int a = i, l = 0; for (int k = i, s = -1; k <= j; k++) { if (k < j && v[k] == low) { if (s < 0) s = k; } else if (s >= 0) { if (k - s > l) { l = k - s; a = s; } s = -1; } }
                at.add(x0 + a + l / 2);
            }
            i = j;
        }
        xs = with(xs, at, .3 * em);
    }

    // ==================== Excel's own sheet ====================
    /** how much ink a border holds: its darkness (in light, not in screen numbers) times its thickness, in pixels */
    private double weight(boolean level, int at, int from, int to) {
        int R = 9, N = 2 * R + 1, cw = canvas.w, lim = level ? canvas.h : cw, end = level ? cw : canvas.h, K = 5; int[] z = even(from + Math.max(3, (to - from) / 10), to - Math.max(3, (to - from) / 10), K); double[] all = new double[K];
        for (int k = 0; k < K; k++) {
            double[] v = new double[N]; int a = Math.max(0, z[k]), b = Math.min(end, Math.max(a + 1, z[k + 1])); double best = 0;
            for (int i = 0; i < N; i++) { int q = Math.max(0, Math.min(lim - 1, at - R + i)); double t = 0; for (int x = a; x < b; x++) { int c = canvas.p[level ? q * cw + x : x * cw + q]; t += .3 * Px.LIN[(c >> 16) & 255] + .59 * Px.LIN[(c >> 8) & 255] + .11 * Px.LIN[c & 255]; } v[i] = t / Math.max(1, b - a); }
            for (int m = R - 3; m <= R + 3; m++) { double l = (v[Math.max(0, m - 6)] + v[Math.max(0, m - 5)]) / 2, r = (v[Math.min(N - 1, m + 5)] + v[Math.min(N - 1, m + 6)]) / 2, t = 0; for (int i = m - 4; i <= m + 4; i++) t += 1 - v[i] / Math.max(.003, i < m ? l : i > m ? r : Math.min(l, r)); best = Math.max(best, t); }
            all[k] = best;
        }
        return Px.median(all);
    }

    /** one side of a cell */
    static final class Edge { boolean there; double weight; int tone; }

    /** how much ink runs along a whole line of the table */
    double heavy(boolean level, int i) { int[] o = level ? xs : ys; List<Double> v = new ArrayList<>(); for (int k = 0; k + 1 < o.length; k++) if (border(level, level ? ys[i] : xs[i], o[k], o[k + 1], 4) >= limit()) v.add(weight(level, level ? ys[i] : xs[i], o[k], o[k + 1])); return v.isEmpty() ? 0 : Px.median(v); }

    /** @param side 0 above, 1 right, 2 below, 3 left */
    Edge edge(int r, int c, int rs, int cs, int side) {
        boolean level = side == 0 || side == 2; int at = side == 0 ? ys[r] : side == 1 ? xs[c + cs] : side == 2 ? ys[r + rs] : xs[c], from = level ? xs[c] : ys[r], to = level ? xs[c + cs] : ys[r + rs]; Edge e = new Edge(); e.there = border(level, at, from, to, 4) >= limit() || seen(level, at, from, to); if (!e.there) return e; e.weight = weight(level, at, from, to);
        int cw = canvas.w, lim = level ? canvas.h : cw, end = level ? cw : canvas.h, a = Math.max(0, from + (to - from) / 6), b = Math.min(end, to - (to - from) / 6), n = 0; double[][] v = new double[3][Math.max(1, b - a)];
        for (int x = a; x < b; x++) { int best = 0, bl = 999; for (int d = -3; d <= 3; d++) { int q = at + d; if (q < 0 || q >= lim) continue; int p = canvas.p[level ? q * cw + x : x * cw + q], u = lum(p); if (u < bl) { bl = u; best = p; } } v[0][n] = (best >> 16) & 255; v[1][n] = (best >> 8) & 255; v[2][n++] = best & 255; }
        if (n > 0) e.tone = (int) Px.pct(java.util.Arrays.copyOf(v[0], n), .4) << 16 | (int) Px.pct(java.util.Arrays.copyOf(v[1], n), .4) << 8 | (int) Px.pct(java.util.Arrays.copyOf(v[2], n), .4); return e;
    }

    private void weigh() {
        int n = ys.length - 1, m = xs.length - 1; List<Double> v = new ArrayList<>(); float need = Math.max(least(), .3f * use);
        for (int r = 1; r < n; r++) for (int c = 0; c < m; c++) if (border(true, ys[r], xs[c], xs[c + 1], 3) > need) v.add(weight(true, ys[r], xs[c], xs[c + 1])); thin = v.size() < 3 ? 1 : Px.median(v) / em;
    }

    /**
     * Pale lines may be the sheet's own grid: then Excel's letters (A B C) on top, its row numbers at the side and the empty cells around the used part go away,
     * and what is left is drawn again at full size. Returns false when the lines are real borders, or there is nothing to take away.
     */
    private boolean trim() {
        if (!faint || open || thin > .07) return false;
        int n = ys.length - 1, m = xs.length - 1, r0 = 0, r1 = n - 1, c0 = 0, c1 = m - 1; float need = Math.max(least(), .3f * use);
        boolean[][] on = new boolean[n][m], some = new boolean[n][m]; double[][] wide = new double[n][m], shade = new double[n][m];
        for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) {
            int g = Math.max(4, (ys[r + 1] - ys[r]) / 8), h = Math.max(2, Math.min(6, (xs[c + 1] - xs[c]) / 8)), cnt = 0, all = 0, a = 1 << 20, b = -1; for (int y = ys[r] + g; y < ys[r + 1] - g; y++) for (int x = xs[c] + h; x < xs[c + 1] - h; x++) { int i = y * canvas.w + x; if (ink(i)) cnt++; if (ink(i) || e.dark[i] > .12f) { all++; a = Math.min(a, x); b = Math.max(b, x); } }
            on[r][c] = cnt > .03 * em * em; some[r][c] = all > .02 * em * em; wide[r][c] = (b - a) / em; shade[r][c] = gray(r, c);
        }
        boolean top = false, edge = false;
        for (int r = 0; r <= n / 2; r++) { int k = 0, s = 0, grey = 0; for (int c = 0; c < m; c++) if (some[r][c]) { k++; if (wide[r][c] < 1.8) s++; if (r + 1 < n && shade[r][c] < .985 * shade[r + 1][c]) grey++; } if (k >= 3 && k >= .7 * m && s >= .8 * k && grey >= .6 * k) { top = true; r0 = r + 1; } }
        if (r0 > r1) return false;
        for (int side = 0; side < 2; side++) for (int d = 0; d < Math.min(2, m - 1); d++) {
            int c = side == 0 ? d : m - 1 - d, in = side == 0 ? c + 1 : c - 1, k = 0, s = 0, grey = 0, alone = 0, t = 0;
            for (int r = r0; r <= r1; r++) { t++; if (!some[r][c]) continue; k++; if (wide[r][c] < 2.4) s++; if (shade[r][c] < .985 * shade[r][in]) grey++; boolean other = false; for (int x = 0; x < m; x++) other |= x != c && on[r][x]; if (!other) alone++; }
            if (k >= 3 && k >= .8 * t && s >= .85 * k && (top || alone > 0) && grey >= .6 * k) { edge = true; if (side == 0) c0 = c + 1; else c1 = c - 1; break; }
        }
        for (; r1 > r0; r1--) {                                               // the bar with the sheets' names under the grid: no upright lines, hardly any words
            int up = 0, k = 0; for (int c = c0; c <= c1; c++) { if (on[r1][c]) k++; if (c < c1 && border(false, xs[c + 1], ys[r1], ys[r1 + 1], 3) > Math.max(need, .5f * use)) up++; } if (k > 2 || up > .2 * (c1 - c0) || k == 0) break; int e = r1 - 1; while (e > r0 && !any(on, e, c0, c1)) e--; if (e == r1 - 1 && shade[r1][c0] > .985 * shade[e][c0]) break;
        }
        int a = r1 + 1, b = r0 - 1, l = c1 + 1, q = c0 - 1; for (int r = r0; r <= r1; r++) for (int c = c0; c <= c1; c++) if (on[r][c]) { a = Math.min(a, r); b = Math.max(b, r); l = Math.min(l, c); q = Math.max(q, c); }
        if (b < a || (a == 0 && b == n - 1 && l == 0 && q == m - 1) || (!top && !edge && (thin > .037 || (thin > .026 && n - (b - a + 1) + m - (q - l + 1) < 3)))) return false;
        sheet = !drawn(new int[]{r0, r1, c0, c1}, new int[]{a, b, l, q}); zoom(a, b, l, q); return true;
    }

    /** borders that somebody drew around the used part of a sheet are much stronger than the grid around it. Rows and columns from .. to: of the sheet, and of the used part */
    private boolean drawn(int[] all, int[] used) {
        List<Double> in = new ArrayList<>(), out = new ArrayList<>();
        for (int r = all[0]; r <= all[1]; r++) for (int c = all[2]; c <= all[3]; c++) {
            boolean here = r >= used[0] && r <= used[1] && c >= used[2] && c <= used[3];
            if (r < all[1]) { boolean next = r + 1 >= used[0] && r + 1 <= used[1] && c >= used[2] && c <= used[3]; if (here == next) (here ? in : out).add((double) border(true, ys[r + 1], xs[c], xs[c + 1], 4)); }
            if (c < all[3]) { boolean next = c + 1 >= used[2] && c + 1 <= used[3] && r >= used[0] && r <= used[1]; if (here == next) (here ? in : out).add((double) border(false, xs[c + 1], ys[r], ys[r + 1], 4)); }
        }
        return in.size() > 3 && out.size() > 3 && Px.median(in) > 2 * Px.median(out);
    }

    private static boolean any(boolean[][] on, int r, int c0, int c1) { for (int c = c0; c <= c1; c++) if (on[r][c]) return true; return false; }

    /** the middle brightness of a cell */
    private double gray(int r, int c) { double[] v = mid(canvas.crop(xs[c] + 5, ys[r] + 5, xs[c + 1] - 5, ys[r + 1] - 5), null); return .3 * v[0] + .59 * v[1] + .11 * v[2]; }

    /** keeps only some rows and columns and draws them again, larger, straight from the source picture */
    private void zoom(int r0, int r1, int c0, int c1) {
        final double x0 = xs[c0], y0 = ys[r0], w = xs[c1 + 1] - x0, h = ys[r1 + 1] - y0; double[] a = new double[2], b = new double[2]; map.at(x0, y0 + h / 2, a); map.at(x0 + w, y0 + h / 2, b);
        double real = Geo.dist(a, b) / w, k = Math.min(Math.min(2.4 * real, 1700 / w), Math.sqrt(room / (w * h))); if (k < 1.1) k = 1; final double z = k; final int M = 26; final Px.Map2 was = map;
        map = (x, y, o) -> was.at(x0 + (x - M) / z, y0 + (y - M) / z, o); mx = my = M; W = (int) Math.round(w * z); H = (int) Math.round(h * z);
        int[] nx = new int[c1 - c0 + 2], ny = new int[r1 - r0 + 2]; for (int i = 0; i < nx.length; i++) nx[i] = M + (int) Math.round((xs[c0 + i] - x0) * z); for (int i = 0; i < ny.length; i++) ny[i] = M + (int) Math.round((ys[r0 + i] - y0) * z);
        canvas = null; e = p = null; canvas = Px.warp(src, map, W + 2 * M, H + 2 * M); look(); xs = nx; ys = ny; settle(true, (int) Math.ceil(1.5 * z)); settle(false, (int) Math.ceil(1.5 * z)); words();
    }

    /** moves every line to the sharpest place a few pixels around it */
    private void settle(boolean level, int slack) {
        float most = faint ? Math.min(.3f, 1.5f * use) : .3f;
        int[] me = level ? ys : xs, o = level ? xs : ys; int K = 16, lim = level ? canvas.h : canvas.w; float[] s = strip(level, even(o[0] + 3, o[o.length - 1] - 3, K), 0, lim);
        for (int i = 0; i < me.length; i++) { int best = me[i]; double top = -1; for (int d = -slack; d <= slack; d++) { double t = 0; for (int k = 0; k < K; k++) t += Math.min(most, piece(s, K, lim, me[i] + d, k)); t -= .01 * Math.abs(d); if (t > top) { top = t; best = me[i] + d; } } me[i] = best; }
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
        float top = 100, d = 0; for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; top = Math.max(top, 12 + Math.max(s[z - SIDE], s[z + SIDE])); }
        for (int c = 0; c < 3; c++) { int z = (c * K + k) * N + q; float l = s[z - SIDE], r = s[z + SIDE], v = s[z]; d = Math.max(d, Math.max((Math.min(l, r) - v) / top, Math.max((v - Math.max(l, r)) / top, .7f * Math.abs(r - l) / top))); }
        return d;
    }

    /** is there writing, or a fill of its own, between two lines? Looked at slightly out of focus, so screen dots do not count */
    private boolean used(boolean level, int p0, int p1, int a, int b, int out) {
        if (written(level, p0, p1, a, b)) return true; Im z = strip(level, p0, p1, a, b); if (z == null) return false;
        double[] c0 = mid(z, null), c1; int lim = level ? canvas.h : canvas.w, edge = out > p1 ? p1 : p0; out = Math.max(3, Math.min(lim - 4, out)); if (Math.abs(out - edge) < 6) return false; Im f = level ? canvas.crop(a, out - 2, b, out + 3) : canvas.crop(out - 2, a, out + 3, b); c1 = mid(f, null);
        double df = 0, tp = 12; for (int c = 0; c < 3; c++) { df = Math.max(df, Math.abs(c0[c] - c1[c])); tp = Math.max(tp, 12 + Math.max(c0[c], c1[c])); } return df / tp > .12;
    }

    /** the inside of a strip between two lines, without the lines themselves */
    private Im strip(boolean level, int p0, int p1, int a, int b) {
        int g = Math.max(5, (p1 - p0) / 7), x0 = level ? a + 8 : p0 + g, x1 = level ? b - 8 : p1 - g, y0 = level ? p0 + g : a + 8, y1 = level ? p1 - g : b - 8; return x1 - x0 < 8 || y1 - y0 < 6 ? null : canvas.crop(x0, y0, x1, y1);
    }

    private boolean written(boolean level, int p0, int p1, int a, int b) {
        Im z = strip(level, p0, p1, a, b); if (z == null) return false; double rh = typical(ys); float[] q = Px.blur(z.gray(), z.w, z.h, Math.max(1.4, rh / 26)), bg = Px.close(q, z.w, z.h, (int) (.45 * rh) | 1); byte[] m = new byte[q.length];
        for (int i = 0; i < m.length; i++) if (Math.abs(bg[i] - q[i]) / (bg[i] + 12) > .22f) m[i] = 1;
        Px.Blobs l = Px.blobs(m, z.w, z.h); double ink = 0; for (int i = 1; i <= l.n; i++) if (l.area[i] > .012 * rh * rh && l.x1[i] - l.x0[i] < 12 * rh) ink += l.area[i]; return ink > .05 * rh * rh;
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
        map = (x, y, o) -> was.at(x + dx, y + dy, o); flat = canvas.crop(dx, dy, dx + w, dy + h); canvas = flat; p = null; lines = e.take(dx, dy, w, h); for (int i = 0; i < xs.length; i++) xs[i] -= dx; for (int i = 0; i < ys.length; i++) ys[i] -= dy;
        e = lines;
    }

    /** neighbours with no border between them are one merged cell; where a border could not be seen anyway, the writing decides */
    private void merge() {
        mark(); int n = ys.length - 1, m = xs.length - 1; int[] up = new int[n * m]; for (int i = 0; i < up.length; i++) up[i] = i;
        double[][] f = new double[n * m][]; for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) f[r * m + c] = mid(canvas.crop(xs[c] + 5, ys[r] + 5, xs[c + 1] - 5, ys[r + 1] - 5), null);
        double[] all = new double[n * m]; for (int i = 0; i < all.length; i++) all[i] = Math.max(f[i][0], Math.max(f[i][1], f[i][2])); light = Math.max(60, Px.pct(all, .85)); double[] tone = tone(f, n, m);
        for (int r = 0; r < n; r++) {
            List<int[]> t = null, tight = null; int blind = 0, none = 0, cross = 0;
            for (int c = 0; c + 1 < m; c++) {
                int i = r * m + c; if (border(false, xs[c + 1], ys[r], ys[r + 1], 4) >= limit(f[i], f[i + 1]) || seen(false, xs[c + 1], ys[r], ys[r + 1])) continue; none++;
                if (!open && !blind(f, n, m, i, i + 1, tone)) { join(up, i, i + 1); continue; }
                blind++; if (t == null) { t = runs(r, .36); tight = runs(r, .05); } for (int[] b : t) if (b[0] < xs[c + 1] - 3 && b[1] > xs[c + 1] + 3 && !apart(tight, c)) { join(up, i, i + 1); cross++; }
            }
            if (none == m - 1 && m > 1 && t != null && title(t, cross > 0 || blind < none)) for (int c = 0; c + 1 < m; c++) join(up, r * m + c, r * m + c + 1);
        }
        for (int r = 0; r + 1 < n; r++) for (int c = 0; c < m; c++) {
            int i = r * m + c; if (border(true, ys[r + 1], xs[c], xs[c + 1], 4) >= limit(f[i], f[i + m]) && (through(r, c) < .15 * em || unbroken(r, c)) || seen(true, ys[r + 1], xs[c], xs[c + 1])) continue;
            if (!open && !blind(f, n, m, i, i + m, tone)) { join(up, i, i + m); continue; }
            if (through(r, c) > .15 * em) join(up, i, i + m);
        }
        boxes = rects(up, n, m); ys = needed(ys, true); xs = needed(xs, false);
    }
    /** a line that every cell runs across is no line of the table */
    private int[] needed(int[] v, boolean level) {
        boolean[] on = new boolean[v.length]; for (Box b : boxes) { int a = level ? b.r : b.c; on[a] = true; on[a + (level ? b.rs : b.cs)] = true; } int[] to = new int[v.length]; int n = 0; for (int i = 0; i < v.length; i++) { to[i] = n; if (on[i]) n++; } if (n == v.length) return v;
        int[] o = new int[n]; for (int i = 0; i < v.length; i++) if (on[i]) o[to[i]] = v[i]; for (Box b : boxes) if (level) { int a = to[b.r]; b.rs = to[b.r + b.rs] - a; b.r = a; } else { int a = to[b.c]; b.cs = to[b.c + b.cs] - a; b.c = a; } return o;
    }

    /** two words close together, each in a cell of its own, and not one text whose gap happens to lie on the column line: that one would lean on the line from both sides */
    private boolean apart(List<int[]> t, int c) {
        int x = xs[c + 1], a0 = 1 << 30, a1 = -1, b0 = 1 << 30, b1 = -1; for (int[] b : t) {
            if (b[0] < x - 1 && b[1] > x + 1 || c > 0 && b[0] < xs[c] - 1 && b[1] > xs[c] + 1 || c + 3 < xs.length && b[0] < xs[c + 2] - 1 && b[1] > xs[c + 2] + 1) return false;
            int m = (b[0] + b[1]) / 2; if (m > xs[c] && m < x) { a0 = Math.min(a0, b[0]); a1 = Math.max(a1, b[1]); } else if (m > x && m < xs[c + 2]) { b0 = Math.min(b0, b[0]); b1 = Math.max(b1, b[1]); }
        }
        if (a1 < 0 || b1 < 0) return true; double far = Math.max(1, a0 - xs[c]), near = x - a1, near2 = b0 - x, far2 = Math.max(1, xs[c + 2] - b1); return !(near < .5 * far && far > .4 * em && near2 < .5 * far2 && far2 > .4 * em);
    }

    /**
     * How much writing runs through the border under a cell, in pixels of its length: strokes that go on for a while on one side at least, so that the border itself, seen as a thin bright or dark line, is not taken for writing.
     * What is taller than any letter is a piece of the fill.
     */
    private int through(int r, int c) {
        int on = 0, y = ys[r + 1], cw = canvas.w, far = Math.max(4, (int) (.25 * em)), tall = (int) (1.7 * em);
        for (int x = xs[c] + 6; x < xs[c + 1] - 6; x++) { int a = 0, b = 0; while (a <= tall && y - 1 - a >= 0 && ink((y - 1 - a) * cw + x)) a++; while (b <= tall && y + 1 + b < canvas.h && ink((y + 1 + b) * cw + x)) b++; if (a + b <= tall && Math.min(a, b) >= 2 && Math.max(a, b) >= far) on++; } return on;
    }

    /** letters may cover part of a pale border: it still counts when nearly every stretch that no letter touches shows it */
    private boolean seen(boolean level, int at, int from, int to) {
        int g = Math.max(4, (to - from) / 12), K = Math.max(4, (to - from - 2 * g) / 8), N = 2 * SIDE + 7, cw = canvas.w, on = 0, all = 0; int[] z = even(from + g, to - g, K); float[] s = strip(level, z, at - N / 2, N); float need = Math.max(limit(), .4f * use);
        for (int k = 0; k < K; k++) {
            int dark = 0; for (int i = z[k]; i < z[k + 1]; i++) for (int d = SIDE - 2; d <= SIDE + 1; d++) { int a = at - d, b = at + d; if (a > 0 && ink(level ? a * cw + i : i * cw + a)) dark++; if (b < (level ? canvas.h : cw) && ink(level ? b * cw + i : i * cw + b)) dark++; } if (dark > 1) continue;
            float t = 0; for (int d = -2; d <= 2; d++) t = Math.max(t, piece(s, K, N, N / 2 + d, k)); all++; if (t > need) on++;
        }
        return all >= 4 && all > .3 * K && on > .8 * all || fine(level, at, from, to);
    }

    /** the same in single dots: writing close to the line on both sides leaves only a few of them free, but there the line has to be, from one end to the other */
    private boolean fine(boolean level, int at, int from, int to) {
        int cw = canvas.w, g = Math.max(3, (to - from) / 12), a = from + g, n = to - g - a, N = 19, lim = level ? canvas.h : cw; if (n < 12) return false; float need = Math.max(limit(), .4f * use); float[][] v = new float[n][N]; boolean[][] w = new boolean[n][N];
        for (int i = 0; i < n; i++) for (int d = 0; d < N; d++) { float s = 0; int q = Math.max(0, Math.min(lim - 1, at - N / 2 + d)); for (int k = -2; k <= 2; k++) { int y = Math.max(from, Math.min(to - 1, a + i + k)); s += lum(canvas.p[level ? q * cw + y : y * cw + q]); } v[i][d] = s / 5; w[i][d] = ink(level ? q * cw + a + i : (a + i) * cw + q); }
        for (int c = N / 2 - 2; c <= N / 2 + 2; c++) {
            int all = 0, on = 0, run = 0, worst = 0; for (int i = 0; i < n; i++) {
                float l = 0, l2 = 0, r = 0, r2 = 0; int hl = 0, hr = 0; for (int d = 3; d <= 6; d++) { float x = v[i][c - d], y = v[i][c + d]; if (x > l) { l2 = l; l = x; } else l2 = Math.max(l2, x); if (y > r) { r2 = r; r = y; } else r2 = Math.max(r2, y); if (w[i][c - d]) hl++; if (w[i][c + d]) hr++; }
                if (hl > 2 || hr > 2) { run = 0; continue; } all++; float m = Math.min(l + l2, r + r2) / 2, t = (m - v[i][c]) / (12 + Math.max(l, r)); if (t > need) { on++; run = 0; } else worst = Math.max(worst, ++run);
            } if (all > .4 * n && on > .88 * all && worst < .12 * n) return true;
        } return false;
    }

    /** the border under a cell is a real line, not a long word in the middle of a merged cell */
    private boolean unbroken(int r, int c) {
        int a = left(c), b = right(c), K = Math.max(6, (b - a) / 5), N = 2 * SIDE + 13; float[] s = strip(true, even(a, b, K), ys[r + 1] - N / 2, N); for (int d = -4; d <= 4; d++) if (whole(s, K, N, N / 2 + d, limit()) > 0) return true; return false;
    }

    /** one line of writing in the middle of a row, with nothing at the ends: a title over the whole table */
    private boolean title(List<int[]> t, boolean crossing) {
        if (t.isEmpty()) return false; int m = xs.length - 1, a = t.get(0)[0], b = t.get(t.size() - 1)[1]; if (Math.abs((a + b) / 2.0 - (xs[0] + xs[m]) / 2.0) > .04 * (xs[m] - xs[0])) return false;
        if (t.size() == 1) return true; for (int i = 1; i < t.size(); i++) if (t.get(i)[0] - t.get(i - 1)[1] > 1.3 * em) return false; return crossing && (a > (xs[0] + xs[1]) / 2 || b < (xs[m - 1] + xs[m]) / 2);
    }

    /** the colour of the lines, seen on light cells of a screenshot; null in a photo, where thin lines lose their colour */
    private double[] tone(double[][] f, int n, int m) {
        if (photo) return null; List<List<Double>> v = new ArrayList<>(); for (int c = 0; c < 3; c++) v.add(new ArrayList<>());
        for (int r = 1; r < n; r++) for (int c = 0; c < m; c++) {
            double[] p = f[(r - 1) * m + c], q = f[r * m + c]; if (Math.min(Math.min(p[0], p[1]), Math.min(p[2], Math.min(q[0], Math.min(q[1], q[2])))) < 215 || border(true, ys[r], xs[c], xs[c + 1], 4) < limit()) continue;
            double[] best = null; for (int y = ys[r] - 3; y <= ys[r] + 3; y++) { double[] t = mid(canvas.crop(xs[c] + 6, y, xs[c + 1] - 6, y + 1), null); if (best == null || t[0] + t[1] + t[2] < best[0] + best[1] + best[2]) best = t; } for (int k = 0; k < 3; k++) v.get(k).add(best[k]);
        }
        return v.get(0).size() < 3 ? null : new double[]{Px.median(v.get(0)), Px.median(v.get(1)), Px.median(v.get(2))};
    }

    /** on a darker fill a border shows less */
    private float limit(double[] p, double[] q) { double t = Math.max(Math.max(Math.max(p[0], p[1]), p[2]), Math.max(Math.max(q[0], q[1]), q[2])); return (float) Math.max(faint ? .014 : .04, limit() * Math.max(.4, Math.min(1, 1.1 * t / light))); }
    private double light = 255;       // the brightest fill of the table

    private float limit() { return faint ? Math.max(.014f, .35f * use) : Math.max(.04f, Math.min(.12f, .2f * use)); }

    /** a border between these two cells would not show: the fill is as dark as the lines, or close to their colour, or it covers the sheet's own pale grid */
    private boolean blind(double[][] f, int n, int m, int a, int b, double[] tone) {
        double[] p = f[a], q = f[b]; double top = 0; int r = a / m, c = a % m; List<Double> v = new ArrayList<>();
        for (int y = Math.max(0, r - 3); y <= Math.min(n - 1, r + 3); y++) for (int x = Math.max(0, c - 3); x <= Math.min(m - 1, c + 3); x++) for (double t : f[y * m + x]) v.add(t); double[] z = new double[v.size()]; for (int i = 0; i < z.length; i++) z[i] = v.get(i); top = Px.pct(z, .85);
        double hi = Math.min(Math.max(p[0], Math.max(p[1], p[2])), Math.max(q[0], Math.max(q[1], q[2]))), lo = Math.max(Math.min(p[0], Math.min(p[1], p[2])), Math.min(q[0], Math.min(q[1], q[2])));
        if (tone != null) { double on = 0, white = 0; for (int k = 0; k < 3; k++) { on = Math.max(on, Math.min(Math.abs(p[k] - tone[k]), Math.abs(q[k] - tone[k]))); white = Math.max(white, 255 - tone[k]); } if (on < 70 && on < .5 * white) return true; }
        if (faint && photo && Math.min(.3 * p[0] + .59 * p[1] + .11 * p[2], .3 * q[0] + .59 * q[1] + .11 * q[2]) < .42 * top) return true;
        return hi < .27 * top || (faint && (sheet || thin < .037) && lo < .94 * top);
    }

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
