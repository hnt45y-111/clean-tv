package com.cleantv.excelaty.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** What every cell looks like: its fill, and the colour, weight and place of its writing. */
public final class Look {
    public static final class Cell {
        public int r, c, rs = 1, cs = 1;          // place in the table, counted from the top left of the picture
        public int x0, y0, x1, y1;                // from border to border in the flat picture
        public int fill = 0xFFFFFF, ink = 0;      // red, green, blue
        public int[] box;                         // {x0, y0, x1, y1} around the writing in the flat picture; null in an empty cell

        int ix0, iy0, ix1, iy1;                   // the inside, without the borders; it reaches further where a letter stands right beside a border
        int sx0, sy0, sx1, sy1;                   // the inside that no border touches: the place to look at colours
        boolean bright;                           // the writing is brighter than its fill
        byte[] mask;                              // the pixels of the writing, for the inside
        double[][] bg = new double[3][];          // the fill in light, as {middle, slope across, slope down}
        double[] rel = {1, 1, 1};                 // the fill compared with white, in light
        double[] sum = new double[3];             // how far the writing goes to the end of each colour, summed over its pixels
        public String text = ""; double sure = 1; public boolean doubt, right;   // what is written, and whether the reader is unsure
        double[] core;                            // squeezed screenshot: the middle colour of the strokes
        double mass, len, mass2;                  // ink in pixels · length of its outline
        int free;                                 // pixels of plain fill
        double even;                              // share of them that have exactly the same colour
        double at(int k, double x, double y) { double v = bg[k][0] + bg[k][1] * (x - (ix0 + ix1) / 2.0) + bg[k][2] * (y - (iy0 + iy1) / 2.0); return Math.max(v, .15 * Math.max(.002, bg[k][0])); }
        int area() { return (x1 - x0) * (y1 - y0); }
        /** stroke width in pixels */
        double stroke() { return len < 8 ? 0 : 2 * mass / len; }
    }

    public final Grid g;
    public final List<Cell> cells = new ArrayList<>();
    private final boolean photo;
    final double em, zoom;                // zoom: pixels of the flat picture for one of the source
    double clip = 1;                              // below 1 when the camera cut off the brightest light
    double lift;                                  // how light black looks in this photo
    private boolean exact;                        // a screenshot that no app has squeezed: its colours are right to the last digit

    public Look(Grid g) {
        this.g = g; photo = g.photo; em = g.em; double mx = (g.xs[0] + g.xs[g.xs.length - 1]) / 2.0, my = (g.ys[0] + g.ys[g.ys.length - 1]) / 2.0; double[] p = new double[2], q = new double[2]; g.map.at(mx - 50, my, p); g.map.at(mx + 50, my, q); zoom = 100 / Math.max(1, Math.hypot(p[0] - q[0], p[1] - q[1]));
        for (Grid.Box b : g.boxes) { Cell c = new Cell(); c.r = b.r; c.c = b.c; c.rs = b.rs; c.cs = b.cs; c.x0 = g.xs[b.c]; c.x1 = g.xs[b.c + b.cs]; c.y0 = g.ys[b.r]; c.y1 = g.ys[b.r + b.rs]; cells.add(c); }
        Px.rows(Math.max(64, cells.size()), (a, z) -> { for (int i = a; i < Math.min(z, cells.size()); i++) { Cell c = cells.get(i); inside(c); writing(c); fill(c); } });
        if (photo) { daylight(); fills(); } else { double[] e = new double[cells.size()]; for (int i = 0; i < e.length; i++) e[i] = cells.get(i).even; exact = Px.median(e) > .9; for (Cell c : cells) { c.fill = Tone.rgb(new double[]{c.bg[0][0], c.bg[1][0], c.bg[2][0]}); if (!exact) c.fill = Tone.near(c.fill, 3.6); } }
        for (Cell c : cells) measure(c); inks();
    }

    // ==================== one cell ====================
    /** how far the borders reach into the cell: until most of the pixels beside them look like the fill; in a photo the light often falls from one side, so it is the fill near that border */
    private void inside(Cell c) {
        int[] in = new int[4]; int w = c.x1 - c.x0, h = c.y1 - c.y0, base = photo ? 6 : 4, cw = g.flat.w; int[] p = g.flat.p;
        int all = usual(c, c.x0 + w / 6, c.x1 - w / 6);
        for (int s = 0; s < 4; s++) {
            boolean lev = s < 2; int mid = lev || !photo || w < 3 * h ? all : s == 2 ? usual(c, c.x0 + w / 10, c.x0 + w / 3) : usual(c, c.x1 - w / 3, c.x1 - w / 10), len = lev ? w : h, lim = Math.min((lev ? h : w) / 4, 14), a = (lev ? c.x0 : c.y0) + Math.max(4, len / 8), b = (lev ? c.x1 : c.y1) - Math.max(4, len / 8), d = Math.min(base, lim), at = s == 0 ? c.y0 : s == 1 ? c.y1 : s == 2 ? c.x0 : c.x1, dir = s % 2 == 0 ? 1 : -1; int gap = lev || b - a < 16 ? 0 : (b - a) / 2, z = a + (b - a - gap) / 2; double[] v = new double[Math.max(1, b - a - gap)];      // a letter right beside the left or the right border stands in the middle of it, so there only the ends count
            for (; d < lim; d++) { int q = at + dir * d, n1 = 0; for (int k = a; k < b; k++) if (k < z || k >= z + gap) v[n1++] = Grid.lum(p[lev ? q * cw + k : k * cw + q]); if (Math.abs(Px.median(v) - mid) < .06 * (mid + 40)) break; } in[s] = Math.min(d + 1, Math.max(2, (lev ? h : w) / 4));
        }
        c.iy0 = c.y0 + in[0]; c.iy1 = Math.max(c.iy0 + 2, c.y1 - in[1]); c.ix0 = c.x0 + in[2]; c.ix1 = Math.max(c.ix0 + 2, c.x1 - in[3]); c.sx0 = c.ix0; c.sy0 = c.iy0; c.sx1 = c.ix1; c.sy1 = c.iy1;
    }

    /** how bright the fill is between these two columns of a cell */
    private int usual(Cell c, int a, int b) {
        int h = c.y1 - c.y0, cw = g.flat.w, mid = 0; double[] m = new double[256]; for (int y = c.y0 + h / 6; y < c.y1 - h / 6; y += 2) for (int x = a; x < b; x += 2) m[Grid.lum(g.flat.p[y * cw + x])]++; double t = 0, n = 0; for (double v : m) n += v; while (mid < 255 && (t += m[mid]) * 2 < n) mid++; return mid;
    }

    /**
     * Is the writing brighter than its fill? Both answers find strokes: the letters, or the gaps between them. The gaps have the brightness of the
     * plain fill around them, the letters do not. The fill is taken as a slope, so a shadow across the cell does not matter.
     */
    private boolean bright(Cell c, int w, int h) {
        int cw = g.flat.w, step = Math.max(1, (int) Math.sqrt(w * h / 2500.0)); double cx = (w - 1) / 2.0, cy = (h - 1) / 2.0, lim = 1e9; double[] a = {0, 0, 0};
        for (int pass = 0; pass < 5; pass++) {
            double s1 = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, v0 = 0, vx = 0, vy = 0; double[] r = new double[(w / step + 1) * (h / step + 1)]; int k = 0;
            for (int y = 0; y < h; y += step) for (int x = 0; x < w; x += step) { double v = Grid.lum(g.flat.p[(c.iy0 + y) * cw + c.ix0 + x]), X = x - cx, Y = y - cy; if (pass > 0 && Math.abs(v - a[0] - a[1] * X - a[2] * Y) > lim) continue; s1++; sx += X; sy += Y; xx += X * X; yy += Y * Y; xy += X * Y; v0 += v; vx += v * X; vy += v * Y; }
            if (s1 < 6) break; a = solve(s1, sx, sy, xx + 1, yy + 1, xy, v0, vx, vy); for (int y = 0; y < h; y += step) for (int x = 0; x < w; x += step) r[k++] = Math.abs(Grid.lum(g.flat.p[(c.iy0 + y) * cw + c.ix0 + x]) - a[0] - a[1] * (x - cx) - a[2] * (y - cy)); lim = Math.max(3, 1.6 * Px.pct(Arrays.copyOf(r, k), .5));
        }
        double dn = 0, up = 0, t = photo ? .2 : .13; int nd = 0, nu = 0;
        for (int x = c.x0 + 1 - c.ix0; x < c.x1 - 1 - c.ix0; x++) {                                       // a lone number may stand so close to the border that nothing is left further in; the border itself runs on to the corners
            boolean side = x < 0 || x >= w; int kd = 0, ku = 0, ed = 0, eu = 0, end = Math.max(2, h / 6); double sd = 0, su = 0;
            for (int y = 0; y < h; y++) { int q = (c.iy0 + y) * cw + c.ix0 + x; boolean e = y < end || y >= h - end; double p = a[0] + a[1] * (x - cx) + a[2] * (y - cy), v = Grid.lum(g.flat.p[q]); if (g.lines.dark[q] > t) { sd += p - v; kd++; if (e) ed++; } if (g.lines.light[q] > t) { su += v - p; ku++; if (e) eu++; } }
            if (!side || ed < .5 * end) { dn += sd; nd += kd; } if (!side || eu < .5 * end) { up += su; nu += ku; }
        }
        return (nu == 0 ? 0 : up / nu) > (nd == 0 ? 0 : dn / nd);
    }

    /**
     * Finds the writing: strokes that stand out from the fill, without specks and leftovers of lines. Excel writes right up to the border, and a thin
     * upright letter there (an alef, a one) looks like a piece of it. A border runs from corner to corner, a letter stands only in the middle.
     */
    private void writing(Cell c) {
        int w = c.ix1 - c.ix0, h = c.iy1 - c.iy0, cw = g.flat.w; c.bright = bright(c, w, h); float[] e = c.bright ? g.lines.light : g.lines.dark; double[] v = new double[w * h]; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) v[y * w + x] = e[(c.iy0 + y) * cw + c.ix0 + x];
        double top = Px.pct(v, .997), lim = Math.max(photo ? Math.max(.08, Math.min(.2, 3.2 * Px.pct(v, .5))) : .13, .42 * top), all = 0, small = photo ? Math.max(9, .005 * em * em) : 2;      // thin letters on paper are pale: the limit follows the ink and the grain of this very cell
        int X0 = Math.max(0, Math.min(c.x0, c.ix0)), Y0 = Math.max(0, Math.min(c.y0, c.iy0)), W = Math.min(cw, Math.max(c.x1 + 1, c.ix1)) - X0, T = Math.min(g.flat.h, Math.max(c.y1 + 1, c.iy1)) - Y0, dx = c.ix0 - X0, dy = c.iy0 - Y0; byte[] m = new byte[W * T]; for (int y = 0; y < T; y++) for (int x = 0; x < W; x++) if (e[(Y0 + y) * cw + X0 + x] > lim) m[y * W + x] = 1;
        int more = Math.max(2, (int) (.15 * em)); int[] lf = rim(m, W, T, dy, h, dx, more, 0), rt = rim(m, W, T, dy, h, W - dx - w, more, 1), up = rim(m, W, T, dx, w, dy, more, 2), dn = rim(m, W, T, dx, w, T - dy - h, more, 3);      // the borders themselves; what reaches further than they do is writing
        for (int y = 0; y < T; y++) for (int x = 0; x < W; x++) if (x < lf[y] || x >= W - rt[y] || y < up[x] || y >= T - dn[x]) m[y * W + x] = 0;
        Px.Blobs b = Px.blobs(m, W, T); boolean[] ok = new boolean[b.n + 1]; double[] sum = new double[b.n + 1]; for (int i = 0; i < m.length; i++) if (b.id[i] > 0) sum[b.id[i]] += e[(Y0 + i / W) * cw + X0 + i % W]; int[] beside = new int[4], side = new int[b.n + 1], edge = new int[b.n + 1]; boolean[] thin = new boolean[b.n + 1]; int l0 = T, l1 = 0, band = Math.max(3, (int) (.12 * em)), near = photo ? band + 1 : 3; for (int i = 0; i < m.length; i++) if (b.id[i] > 0) { int x = i % W - dx, y = i / W - dy; if (x < band || x >= w - band || y < band || y >= h - band) edge[b.id[i]]++; }
        for (int i = 1; i <= b.n; i++) {
            int bw = b.x1[i] - b.x0[i], bh = b.y1[i] - b.y0[i]; side[i] = b.x1[i] <= dx + near ? 0 : b.x0[i] >= dx + w - near ? 1 : b.y1[i] <= dy + near - 1 ? 2 : b.y0[i] >= dy + h - near + 1 ? 3 : -1; if (b.area[i] < small || bh > .85 * T && bw < .2 * em || bw > .85 * W && bh < .2 * em || edge[i] > .8 * b.area[i] && (bw > 1.2 * em || bh > Math.max(1.2 * em, .7 * h) || Math.max(bw, bh) < .5 * em && corner(b, i, dx, dy, w, h, band))) continue;      // what is left of a thick or uneven border runs along it
            boolean slim = photo && b.area[i] < .05 * em * (bw + bh) && (b.x0[i] < dx + .25 * em || b.x1[i] > dx + w - .25 * em) && bh > 2 * bw;
            if (side[i] >= 0 && (sum[i] / b.area[i] < .5 * top || side[i] < 2 && bw < Math.max(2, .06 * em) || side[i] > 1 && bw > 5 * bh)) continue; ok[i] = true; thin[i] = slim; if (side[i] >= 0) beside[side[i]]++; if (!slim && side[i] < 0) { l0 = Math.min(l0, b.y0[i]); l1 = Math.max(l1, b.y1[i]); }
        }
        for (int i = 1; i <= b.n; i++) if (ok[i] && thin[i] && (Math.abs(b.y0[i] - l0) > .15 * (l1 - l0) || Math.abs(b.y1[i] - l1) > .15 * (l1 - l0))) ok[i] = false;      // thinner than any letter: a piece of the border, unless it stands in line with the writing, like a 1 half covered by it
        if (beside[0] + beside[1] > 0) next(c, b, ok, side, X0, Y0, W, T, dx, w);
        int x0 = W, y0 = T, x1 = 0, y1 = 0; for (int i = 1; i <= b.n; i++) { if (ok[i] && side[i] >= 0 && beside[side[i]] > (side[i] < 2 ? 3 : 12)) ok[i] = false; if (!ok[i]) continue; all += b.area[i]; x0 = Math.min(x0, b.x0[i]); y0 = Math.min(y0, b.y0[i]); x1 = Math.max(x1, b.x1[i]); y1 = Math.max(y1, b.y1[i]); }      // a dashed border is no writing
        if (all < (photo ? .022 : .008) * em * em) { c.mask = new byte[w * h]; return; }
        if (photo) {                                                                                      // Arabic zeros are small pale dots: those in line with the writing belong to it
            double low = Math.max(.55 * lim, 3 * Px.pct(v, .5)); byte[] z = new byte[W * T]; for (int y = 0; y < T; y++) for (int x = 0; x < W; x++) if (x >= lf[y] && x < W - rt[y] && y >= up[x] && y < T - dn[x] && e[(Y0 + y) * cw + X0 + x] > low) z[y * W + x] = 1; Px.Blobs d = Px.blobs(z, W, T); double[] t = new double[d.n + 1]; boolean[] old = new boolean[d.n + 1], in = new boolean[d.n + 1]; int hy = y1 - y0; boolean go = true, any = false;
            for (int i = 0; i < z.length; i++) if (d.id[i] > 0) { t[d.id[i]] += e[(Y0 + i / W) * cw + X0 + i % W]; if (ok[b.id[i]]) old[d.id[i]] = true; }
            for (int n = 0; go && n < 12; n++) { go = false; for (int i = 1; i <= d.n && !go; i++) {
                int bw = d.x1[i] - d.x0[i], bh = d.y1[i] - d.y0[i], gap = Math.max(d.x0[i] - x1, x0 - d.x1[i]); double my = (d.y0[i] + d.y1[i]) / 2.0; if (old[i] || in[i] || gap < 0 || gap > .8 * em || d.area[i] < small || Math.min(bw, bh) < .06 * em || Math.max(bw, bh) > .42 * em || bw > 2 * bh || bh > 2 * bw || d.area[i] < .55 * bw * bh || t[i] < 1.25 * low * d.area[i] || my < y0 + .15 * hy || my > y1 + .1 * hy) continue;
                in[i] = go = any = true; x0 = Math.min(x0, d.x0[i]); x1 = Math.max(x1, d.x1[i]); y1 = Math.max(y1, d.y1[i]); } }
            if (any) { int n = b.n; boolean[] yes = java.util.Arrays.copyOf(ok, n + 2); yes[n + 1] = true; for (int i = 0; i < z.length; i++) if (in[d.id[i]]) b.id[i] = n + 1; ok = yes; }
        }
        c.box = new int[]{X0 + x0, Y0 + y0, X0 + x1, Y0 + y1}; c.ix0 = Math.min(c.ix0, Math.max(X0, c.box[0] - 1)); c.iy0 = Math.min(c.iy0, Math.max(Y0, c.box[1] - 1)); c.ix1 = Math.max(c.ix1, Math.min(X0 + W, c.box[2] + 1)); c.iy1 = Math.max(c.iy1, Math.min(Y0 + T, c.box[3] + 1));
        int nw = c.ix1 - c.ix0, nh = c.iy1 - c.iy0; c.mask = new byte[nw * nh]; for (int y = 0; y < nh; y++) for (int x = 0; x < nw; x++) { int p = c.ix0 + x - X0, q = c.iy0 + y - Y0; if (p >= 0 && q >= 0 && p < W && q < T && ok[b.id[q * W + p]]) c.mask[y * nw + x] = 1; }
    }

    /** a strip beside the border that has the colour of the neighbour's fill, and not that of the writing, is the edge of the neighbour */
    private void next(Cell c, Px.Blobs b, boolean[] ok, int[] side, int X0, int Y0, int W, int T, int dx, int w) {
        int cw = g.flat.w; double[] ink = new double[3]; double[][] me = new double[b.n + 1][4]; int n = 0; for (int i = 0; i < b.id.length; i++) { int k = b.id[i]; if (k == 0 || !ok[k]) continue; int p = g.flat.p[(Y0 + i / W) * cw + X0 + i % W]; if (side[k] < 0) { n++; for (int q = 0; q < 3; q++) ink[q] += (p >> (16 - 8 * q)) & 255; } else { me[k][3]++; for (int q = 0; q < 3; q++) me[k][q] += (p >> (16 - 8 * q)) & 255; } }
        if (n < 12) return; double[] fill = new double[3]; int e = 0; for (int i = 0; i < b.id.length; i++) { int x = i % W - dx; if (b.id[i] > 0 || x < .3 * em || x > w - .3 * em) continue; int p = g.flat.p[(Y0 + i / W) * cw + X0 + i % W]; e++; for (int q = 0; q < 3; q++) fill[q] += (p >> (16 - 8 * q)) & 255; } if (e == 0) return; double deep = 0; for (int q = 0; q < 3; q++) { ink[q] /= n; fill[q] /= e; deep += (ink[q] - fill[q]) * (ink[q] - fill[q]); } int d0 = Math.max(3, (int) (.12 * em)), d1 = d0 + Math.max(3, (int) (.2 * em));
        for (int k = 1; k <= b.n; k++) {
            if (!ok[k] || side[k] != 0 && side[k] != 1) continue; double[] o = new double[3]; int a = side[k] == 0 ? X0 - d1 : X0 + W + d0, m = 0;
            for (int y = Y0 + b.y0[k]; y < Y0 + b.y1[k]; y++) for (int x = Math.max(0, a); x < Math.min(cw, a + d1 - d0); x++) { int p = g.flat.p[y * cw + x]; m++; for (int q = 0; q < 3; q++) o[q] += (p >> (16 - 8 * q)) & 255; } if (m == 0) continue;
            double near = 0, far = 0, own = 0; for (int q = 0; q < 3; q++) { own += (o[q] / m - fill[q]) * (o[q] / m - fill[q]); double v = me[k][q] / me[k][3]; near += (v - o[q] / m) * (v - o[q] / m); far += (v - ink[q]) * (v - ink[q]); } if (near < far && own > .16 * deep) ok[k] = false;
        }
    }
    private static boolean corner(Px.Blobs b, int i, int dx, int dy, int w, int h, int d) { return (b.x0[i] < dx + d || b.x1[i] > dx + w - d) && (b.y0[i] < dy + d || b.y1[i] > dy + h - d); }

    /**
     * How far a border reaches into the cell, for every row (or column) of it. It is looked at near the corners, where no letter stands, so a letter in the
     * middle does not count as border even if it touches it. safe: from there on nothing belongs to the border anyway, unless it is a thick one that is there
     * nearly all along the side; then it may be up to "more" pixels thicker
     */
    private static int[] rim(byte[] m, int W, int T, int from, int len, int safe, int more, int side) {
        int n = side < 2 ? T : W, zone = Math.max(3, (int) (side < 2 ? .18 * len : .3 * len)), far = 0; double q = side < 2 ? .4 : .3; double[] a = new double[Math.min(zone, len)], b = new double[a.length]; for (int i = 0; i < len; i++) if (run(m, W, T, from + i, safe + more, side) >= safe) far++; int cap = far > (side < 2 ? .8 : .65) * len ? safe + more : safe;
        for (int k = 0; k < a.length; k++) { a[k] = run(m, W, T, from + k, cap + 2, side); b[k] = run(m, W, T, from + len - 1 - k, cap + 2, side); } double u = Px.pct(a, q), v = Px.pct(b, q), p = from + (zone - 1) / 2.0, r = Math.max(p + 1, from + len - 1 - (zone - 1) / 2.0); int[] o = new int[n];
        for (int i = 0; i < n; i++) o[i] = Math.min(cap, (int) Math.ceil(u + (v - u) * (Math.max(p, Math.min(r, i)) - p) / (r - p)) + 1); return o;
    }
    private static int run(byte[] m, int W, int T, int i, int most, int side) {
        int k = 0; while (k < most && !at(m, W, T, i, k, side)) k++; if (k == most) return 0; while (k < most && at(m, W, T, i, k, side)) k++; return k;
    }
    private static boolean at(byte[] m, int W, int T, int i, int k, int side) { int x = side == 0 ? k : side == 1 ? W - 1 - k : i, y = side == 2 ? k : side == 3 ? T - 1 - k : i; return x >= 0 && y >= 0 && x < W && y < T && m[y * W + x] == 1; }

    /** the fill between the letters, as a plane so that shade across a cell does not matter */
    private void fill(Cell c) {
        int w = c.ix1 - c.ix0, h = c.iy1 - c.iy0, cw = g.flat.w; byte[] near = c.mask; int n = 0;
        for (int r : photo ? new int[]{9, 7, 5, 4, 2, 0} : new int[]{3, 1, 0}) { near = c.box == null || r == 0 ? c.mask : Px.grow(c.mask, w, h, r); near = safe(c, near, w, h); n = 0; for (byte b : near) if (b == 0) n++; if (n > Math.max(60, .16 * w * h)) break; }      // stay away from the blurred edges of the letters
        if (n < 12) { near = new byte[w * h]; n = near.length; } c.free = n;
        double cx = (w - 1) / 2.0, cy = (h - 1) / 2.0;
        for (int k = 0; k < 3; k++) {
            int sh = 16 - 8 * k; if (!photo) { int[] t = new int[256]; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (near[y * w + x] == 0) t[(g.flat.p[(c.iy0 + y) * cw + c.ix0 + x] >> sh) & 255]++; int s = 0, z = 0; while (z < 255 && (s += t[z]) * 2 < n) z++; c.bg[k] = new double[]{Px.LIN[z], 0, 0}; if (k == 1) c.even = t[z] / (double) n; continue; }
            int B = Math.max(4, Math.min(12, Math.min(w, h) / 4)), bw = (w + B - 1) / B, bh = (h + B - 1) / B; double[] sum = new double[bw * bh]; int[] cnt = new int[bw * bh]; double all = 0;   // small squares, so that the dots of a photographed screen or of a print melt together
            for (int y = 0; y < h; y++) { int q = (c.iy0 + y) * cw + c.ix0, o = y / B * bw; for (int x = 0; x < w; x++) if (near[y * w + x] == 0) { double v = Px.LIN[(g.flat.p[q + x] >> sh) & 255]; sum[o + x / B] += v; cnt[o + x / B]++; all += v; } }
            double[] a = {all / n, 0, 0}; double lim = 9; for (int pass = 0; pass < 4; pass++) {
                double s1 = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, v0 = 0, vx = 0, vy = 0, e2 = 0, u = 0; int m = 0;
                for (int q = 0; q < sum.length; q++) { if (cnt[q] < .5 * B * B) continue; double v = sum[q] / cnt[q], X = q % bw * B + (B - 1) / 2.0 - cx, Y = q / bw * B + (B - 1) / 2.0 - cy, d = v - a[0] - a[1] * X - a[2] * Y, t = cnt[q]; if (pass > 0 && Math.abs(d) > lim) continue; m++; s1 += t; sx += t * X; sy += t * Y; xx += t * X * X; yy += t * Y * Y; xy += t * X * Y; v0 += t * v; vx += t * v * X; vy += t * v * Y; }
                if (m < 6) break; xx += .02 * s1 * w * w / 12 + 1; yy += .02 * s1 * h * h / 12 + 1; a = solve(s1, sx, sy, xx, yy, xy, v0, vx, vy);
                for (int q = 0; q < sum.length; q++) { if (cnt[q] < .5 * B * B) continue; double d = sum[q] / cnt[q] - a[0] - a[1] * (q % bw * B + (B - 1) / 2.0 - cx) - a[2] * (q / bw * B + (B - 1) / 2.0 - cy); if (Math.abs(d) <= lim) { e2 += cnt[q] * d * d; u += cnt[q]; } } lim = 2.5 * Math.sqrt(e2 / Math.max(1, u)) + 1e-4;
            }
            c.bg[k] = a;
        }
    }

    /** the same pixels, and those beside a border as well */
    private static byte[] safe(Cell c, byte[] m, int w, int h) {
        if (c.ix0 == c.sx0 && c.iy0 == c.sy0 && c.ix1 == c.sx1 && c.iy1 == c.sy1) return m; byte[] o = m.clone(); for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (out(c, x, y)) o[y * w + x] = 1; return o;
    }

    private static double[] solve(double n, double sx, double sy, double xx, double yy, double xy, double v0, double vx, double vy) {
        double a = xx * yy - xy * xy, b = xy * sy - sx * yy, c = sx * xy - xx * sy, d = n * a + sx * b + sy * c; if (Math.abs(d) < 1e-12) return new double[]{v0 / n, 0, 0};
        return new double[]{(v0 * a + vx * b + vy * c) / d, (v0 * b + vx * (n * yy - sy * sy) + vy * (sx * sy - n * xy)) / d, (v0 * c + vx * (sx * sy - n * xy) + vy * (n * xx - sx * sx)) / d};
    }

    // ==================== light and shade ====================
    /**
     * A photo is brighter here and darker there. Right at a border both neighbours stand in the same light, so the step between them is the true
     * difference of their fills. All steps together give every fill compared with every other one, whatever shade lies over the table.
     */
    private void daylight() {
        int n = cells.size(), rows = g.ys.length - 1, cols = g.xs.length - 1; int[][] own = new int[rows][cols]; for (int i = 0; i < n; i++) { Cell c = cells.get(i); for (int r = 0; r < c.rs; r++) for (int k = 0; k < c.cs; k++) own[c.r + r][c.c + k] = i; }
        List<Cell> all = new ArrayList<>(cells); List<int[]> pair = new ArrayList<>(); List<double[]> step = new ArrayList<>(); double rh = Grid.typical(g.ys);
        for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) {
            if (c + 1 < cols && own[r][c] != own[r][c + 1]) link(all, pair, step, own[r][c], own[r][c + 1], g.xs[c + 1], (g.ys[r] + g.ys[r + 1]) / 2.0, g.ys[r + 1] - g.ys[r]);
            if (r + 1 < rows && own[r][c] != own[r + 1][c]) link(all, pair, step, own[r][c], own[r + 1][c], (g.xs[c] + g.xs[c + 1]) / 2.0, g.ys[r + 1], g.xs[c + 1] - g.xs[c]);
        }
        int[] last = {-1, -1, -1, -1}; for (int s = 0; s < 4; s++) for (int k = 0; k < (s < 2 ? cols : rows); k++) {                 // the paper around the table
            int in = s == 0 ? own[0][k] : s == 1 ? own[rows - 1][k] : s == 2 ? own[k][0] : own[k][cols - 1], a = s < 2 ? g.xs[k] : g.ys[k], b = s < 2 ? g.xs[k + 1] : g.ys[k + 1], at = s == 0 ? g.ys[0] : s == 1 ? g.ys[rows] : s == 2 ? g.xs[0] : g.xs[cols], d0 = 9, d1 = 9 + (int) Math.max(12, .5 * rh);
            Cell o = s == 0 ? outside(a, at - d1, b, at - d0) : s == 1 ? outside(a, at + d0, b, at + d1) : s == 2 ? outside(at - d1, a, at - d0, b) : outside(at + d0, a, at + d1, b); if (o == null) { last[s] = -1; continue; } int id = all.size(); all.add(o); double m = (a + b) / 2.0;
            link(all, pair, step, in, id, s < 2 ? m : at, s < 2 ? at : m, .6 * (b - a)); if (last[s] >= 0) link(all, pair, step, last[s], id, s < 2 ? a : (o.ix0 + o.ix1) / 2.0, s < 2 ? (o.iy0 + o.iy1) / 2.0 : a, rh); last[s] = id;
        }
        int m = all.size(); double[][] x = new double[m][3]; double[] w = new double[m]; for (int i = 0; i < pair.size(); i++) { w[pair.get(i)[0]] += step.get(i)[3]; w[pair.get(i)[1]] += step.get(i)[3]; }
        for (int it = 0; it < 600; it++) { double[][] y = new double[m][3]; for (int i = 0; i < pair.size(); i++) { int a = pair.get(i)[0], b = pair.get(i)[1]; double[] d = step.get(i); for (int k = 0; k < 3; k++) { y[a][k] += d[3] * (x[b][k] + d[k]); y[b][k] += d[3] * (x[a][k] - d[k]); } } double big = 0; for (int i = 0; i < m; i++) if (w[i] > 0) for (int k = 0; k < 3; k++) { double v = .25 * x[i][k] + .75 * y[i][k] / w[i]; big = Math.max(big, Math.abs(v - x[i][k])); x[i][k] = v; } if (big < 2e-5) break; }
        double[] white = white(all, x, n); for (int i = 0; i < m; i++) for (int k = 0; k < 3; k++) all.get(i).rel[k] = Math.exp(x[i][k] - white[k]);
    }

    private static void link(List<Cell> all, List<int[]> pair, List<double[]> step, int a, int b, double x, double y, double w) {
        Cell p = all.get(a), q = all.get(b); double[] d = new double[4]; for (int k = 0; k < 3; k++) d[k] = Math.log(p.at(k, x, y) + .002) - Math.log(q.at(k, x, y) + .002); d[3] = w; pair.add(new int[]{a, b}); step.add(d);
    }

    /** a strip beside the table, taken from the source picture; null where the picture ends */
    private Cell outside(int x0, int y0, int x1, int y1) {
        Cell c = new Cell(); c.x0 = c.ix0 = c.sx0 = x0; c.x1 = c.ix1 = c.sx1 = x1; c.y0 = c.iy0 = c.sy0 = y0; c.y1 = c.iy1 = c.sy1 = y1; int st = Math.max(1, Math.min(x1 - x0, y1 - y0) / 24), n = 0, all = 0; double[] o = new double[2]; List<double[]> v = new ArrayList<>();
        for (int y = y0; y < y1; y += st) for (int x = x0; x < x1; x += st) { all++; g.map.at(x, y, o); int sx = (int) Math.round(o[0]), sy = (int) Math.round(o[1]); if (sx < 0 || sy < 0 || sx >= g.src.w || sy >= g.src.h) continue; int p = g.src.p[sy * g.src.w + sx]; v.add(new double[]{Px.LIN[(p >> 16) & 255], Px.LIN[(p >> 8) & 255], Px.LIN[p & 255]}); n++; }
        if (n < .95 * all || n < 12) return null; for (int k = 0; k < 3; k++) { double[] t = new double[n]; for (int i = 0; i < n; i++) t[i] = v.get(i)[k]; Arrays.sort(t); double m = 0; int a = n / 12; for (int i = a; i < n - a; i++) m += t[i] / (n - 2 * a); c.bg[k] = new double[]{m, 0, 0}; } c.free = n; return c;
    }

    /** the step that stands for white: the brightest fill of the table, or the paper around it when that is brighter still */
    private double[] white(List<Cell> all, double[][] x, int n) {
        double[] sum = new double[n], area = new double[n]; double tot = 0; for (int i = 0; i < n; i++) { sum[i] = Math.log((Math.exp(x[i][0]) + Math.exp(x[i][1]) + Math.exp(x[i][2])) / 3); area[i] = all.get(i).area(); tot += area[i]; }
        Integer[] o = new Integer[n]; for (int i = 0; i < n; i++) o[i] = i; Arrays.sort(o, (a, b) -> Double.compare(sum[b], sum[a])); double[] top = null; double seen = 0;
        for (int i = 0; i < n && top == null; i++) {                       // the brightest group that is not just one odd cell
            List<double[]> v = new ArrayList<>(); double a = 0; for (int j = 0; j < n; j++) { double d = 0; for (int k = 0; k < 3; k++) d = Math.max(d, Math.abs(x[o[i]][k] - x[j][k])); if (d < .06) { v.add(x[j]); a += area[j]; } }
            if (a > .03 * tot || i > .25 * n) top = mid(v); seen += area[o[i]];
        }
        List<double[]> out = new ArrayList<>(); for (int i = n; i < x.length; i++) out.add(x[i]); if (out.size() < 3) return top; double[] p = mid(out); double up = 0, lo = 9, hi = -9; for (int k = 0; k < 3; k++) { double d = p[k] - top[k]; up += Math.exp(d) / 3; lo = Math.min(lo, d); hi = Math.max(hi, d); }
        return up > 1.1 && lo > -.05 && hi < 1.2 ? p : top;
    }
    private static double[] mid(List<double[]> v) { double[] o = new double[3]; for (int k = 0; k < 3; k++) { double[] t = new double[v.size()]; for (int i = 0; i < t.length; i++) t[i] = v.get(i)[k]; o[k] = Px.median(t); } return o; }

    // ==================== colour and weight of the writing ====================
    /**
     * Adds up how much of each colour the writing takes from (or adds to) its fill, as a share of the way to black (or white). In a photo this is done in
     * amounts of light: blur moves light around but does not change the sum. A screenshot is not blurred, and its letters were smoothed in screen numbers.
     */
    private void measure(Cell c) {
        if (c.box == null) return; int w = c.ix1 - c.ix0, h = c.iy1 - c.iy0, cw = g.flat.w; byte[] mask = part(c, w, h), z = safe(c, Px.grow(mask, w, h, photo ? 4 : 2), w, h, mask); double[] s = new double[3], base = new double[3];
        for (int k = 0; k < 3; k++) base[k] = photo ? Math.max(0, Math.min(1, c.rel[k])) : ((c.fill >> (16 - 8 * k)) & 255) / 255.0;
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { if (z[y * w + x] == 0) continue; int p = g.flat.p[(c.iy0 + y) * cw + c.ix0 + x]; for (int k = 0; k < 3; k++) { int v = (p >> (16 - 8 * k)) & 255; if (photo) { double b = c.at(k, c.ix0 + x, c.iy0 + y); s[k] += (Px.LIN[v] - b) / (b + .002) * c.rel[k]; } else s[k] += v / 255.0 - base[k]; } }
        if (photo) {                                                       // the same in screen numbers
            double[] e = new double[3], b2 = new double[3]; for (int k = 0; k < 3; k++) b2[k] = Px.gam(base[k]); for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { if (z[y * w + x] == 0) continue; int p = g.flat.p[(c.iy0 + y) * cw + c.ix0 + x]; for (int k = 0; k < 3; k++) { double b = Px.gam(Math.max(0, Math.min(1, c.at(k, c.ix0 + x, c.iy0 + y)))); e[k] += (((p >> (16 - 8 * k)) & 255) / 255.0 - b) / (b + .01) * b2[k]; } }
            c.mass2 = 0; for (int k = 0; k < 3; k++) { double lim = e[k] > 0 ? 1 - b2[k] : b2[k]; if (lim > .12) c.mass2 = Math.max(c.mass2, Math.abs(e[k]) / lim); }
        }
        c.mass = 0; for (int k = 0; k < 3; k++) { double lim = s[k] > 0 ? 1 - base[k] : base[k]; c.sum[k] = lim > .12 ? s[k] / lim : Double.NaN; if (lim > .12) c.mass = Math.max(c.mass, Math.abs(c.sum[k])); }
        if (!photo && !exact) {                                            // a chat app smears the colours over many pixels, but the brightness stays sharp: only the hearts of the strokes tell the colour
            double bl = .299 * base[0] + .587 * base[1] + .114 * base[2]; double[] v = new double[w * h]; int n = 0; for (int i = 0; i < mask.length; i++) if (mask[i] == 1) v[n++] = Math.abs(Grid.lum(g.flat.p[(c.iy0 + i / w) * cw + c.ix0 + i % w]) / 255.0 - bl);
            double lim = .75 * Px.pct(Arrays.copyOf(v, n), .95); c.core = new double[3]; int m = 0; for (int i = 0; i < mask.length; i++) if (mask[i] == 1) { int p = g.flat.p[(c.iy0 + i / w) * cw + c.ix0 + i % w]; if (Math.abs(Grid.lum(p) / 255.0 - bl) < lim) continue; for (int k = 0; k < 3; k++) c.core[k] += ((p >> (16 - 8 * k)) & 255) / 255.0; m++; } for (int k = 0; k < 3; k++) c.core[k] /= Math.max(1, m);
        }
        int a = 0, d = 0; for (int y = -1; y < h; y++) for (int x = -1; x < w; x++) { int p = on(mask, w, h, x, y), q = on(mask, w, h, x + 1, y), r = on(mask, w, h, x, y + 1), t = on(mask, w, h, x + 1, y + 1); if (p != q) a++; if (p != r) a++; if (p != t) d++; if (q != r) d++; } c.len = Math.PI / 8 * (a + d * .7071);
    }
    /** the part of the writing that no border touches, unless too little of it is left */
    private static byte[] part(Cell c, int w, int h) {
        if (c.ix0 == c.sx0 && c.iy0 == c.sy0 && c.ix1 == c.sx1 && c.iy1 == c.sy1) return c.mask; byte[] o = c.mask.clone(); int all = 0, in = 0; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { if (o[y * w + x] == 0) continue; all++; if (out(c, x, y)) o[y * w + x] = 0; else in++; } return in > .5 * all ? o : c.mask;
    }
    private static boolean out(Cell c, int x, int y) { return c.ix0 + x < c.sx0 || c.ix0 + x >= c.sx1 || c.iy0 + y < c.sy0 || c.iy0 + y >= c.sy1; }
    /** beside a border only the letters themselves count, not what lies around them */
    private static byte[] safe(Cell c, byte[] z, int w, int h, byte[] mask) {
        if (c.ix0 == c.sx0 && c.iy0 == c.sy0 && c.ix1 == c.sx1 && c.iy1 == c.sy1) return z; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (out(c, x, y)) z[y * w + x] = mask[y * w + x]; return z;
    }
    private static int on(byte[] m, int w, int h, int x, int y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x]; }

    // ==================== the same look for cells that belong together ====================
    /**
     * Every cell gets one of a few looks. A cell whose own colour is not certain goes with its row or its column, because that is how people colour tables;
     * a cell that is clearly different keeps its own.
     * @param own own[i][l] = how badly look l fits cell i
     */
    private int[] agree(double[][] own, double pull) {
        int n = cells.size(), L = 0; for (double[] t : own) if (t != null) L = t.length; int rows = g.ys.length - 1, cols = g.xs.length - 1; int[] o = new int[n]; for (int i = 0; i < n; i++) { o[i] = -1; if (own[i] == null) continue; o[i] = 0; for (int l = 1; l < L; l++) if (own[i][l] < own[i][o[i]]) o[i] = l; }
        for (int it = 0; it < 8; it++) {
            double[][] r = new double[rows][L], c = new double[cols][L]; double[] rn = new double[rows], cn = new double[cols]; for (int i = 0; i < n; i++) if (o[i] >= 0) { Cell t = cells.get(i); if (t.rs == 1) { r[t.r][o[i]]++; rn[t.r]++; } if (t.cs == 1) { c[t.c][o[i]]++; cn[t.c]++; } }
            int[] q = o.clone(); boolean same = true; for (int i = 0; i < n; i++) if (o[i] >= 0) { Cell t = cells.get(i); double best = 1e18; for (int l = 0; l < L; l++) { double me = o[i] == l ? 1 : 0, a = t.rs == 1 && rn[t.r] > 2 ? (r[t.r][l] - me) / (rn[t.r] - 1) : 0, b = t.cs == 1 && cn[t.c] > 2 ? (c[t.c][l] - me) / (cn[t.c] - 1) : 0, v = own[i][l] + pull * (1 - Math.max(a, b)); if (v < best - 1e-9) { best = v; q[i] = l; } } same &= q[i] == o[i]; }
            o = q; if (same) break;
        }
        return o;
    }

    private static double[] mean(List<double[]> v) { double[] o = new double[3]; for (double[] t : v) for (int k = 0; k < 3; k++) o[k] += t[k] / v.size(); return o; }

    /** which cells have the same fill; {@code mid} gets the colour of every group */
    private int[] group(double[][] v, List<double[]> mid, double least) {
        int n = cells.size(), rows = g.ys.length - 1, cols = g.xs.length - 1; mid.clear(); List<Double> wt = new ArrayList<>(); boolean[] done = new boolean[n];
        for (int side = 0; side < 2; side++) for (int q = 0; q < (side == 0 ? rows : cols); q++) {              // even rows and even columns show the colours most clearly
            List<double[]> t = new ArrayList<>(), in = new ArrayList<>(); List<Integer> id = new ArrayList<>(); for (int i = 0; i < n; i++) if (along(cells.get(i), side, q)) { t.add(v[i]); id.add(i); } if (t.size() < 3) continue;
            double[] m = mid(t), d = new double[t.size()]; for (int i = 0; i < d.length; i++) d[i] = Tone.far(t.get(i), m, .8); if (Px.median(d) > 2.2) continue; for (int i = 0; i < d.length; i++) if (d[i] < 5) { in.add(t.get(i)); done[id.get(i)] = true; } mid.add(mean(in)); wt.add((double) in.size());
        }
        for (int i = 0; i < n; i++) if (!done[i]) { mid.add(v[i]); wt.add(.5); }
        while (mid.size() > 1) {                                                                                 // the two closest groups become one until all are clearly apart
            int a = -1, b = -1; double bd = 1e9; for (int i = 0; i < mid.size(); i++) for (int j = i + 1; j < mid.size(); j++) { double d = Tone.far(mid.get(i), mid.get(j), .8); if (d < bd) { bd = d; a = i; b = j; } } if (bd >= least + .03 * (100 - Math.min(mid.get(a)[0], mid.get(b)[0]))) break;
            double p = wt.get(a), q = wt.get(b); double[] m = new double[3]; for (int k = 0; k < 3; k++) m[k] = (mid.get(a)[k] * p + mid.get(b)[k] * q) / (p + q); mid.set(a, m); wt.set(a, p + q); mid.remove(b); wt.remove(b);
        }
        int L = mid.size(); int[] id = new int[n]; for (int it = 0; it < 3; it++) {
            double[][] own = new double[n][L]; for (int i = 0; i < n; i++) for (int l = 0; l < L; l++) { double d = Tone.far(v[i], mid.get(l), .8) / (2.5 + .04 * (100 - mid.get(l)[0])); own[i][l] = .5 * d * d; } id = agree(own, 3);
            for (int l = 0; l < L; l++) { List<double[]> t = of(v, id, l); if (!t.isEmpty()) mid.set(l, mid(t)); }
        }
        return id;
    }
    private static boolean along(Cell c, int side, int q) { return side == 0 ? c.r == q && c.rs == 1 : c.c == q && c.cs == 1; }
    private static List<double[]> of(double[][] v, int[] id, int l) { List<double[]> t = new ArrayList<>(); for (int i = 0; i < id.length; i++) if (id[i] == l) t.add(v[i]); return t; }

    /** linear equations, the last column being the right side */
    private static double[] solve(double[][] a) {
        int m = a.length; for (int c = 0; c < m; c++) { int b = c; for (int r = c + 1; r < m; r++) if (Math.abs(a[r][c]) > Math.abs(a[b][c])) b = r; double[] t = a[c]; a[c] = a[b]; a[b] = t; if (Math.abs(a[c][c]) < 1e-12) continue; for (int r = 0; r < m; r++) if (r != c) { double q = a[r][c] / a[c][c]; if (q != 0) for (int k = c; k <= m; k++) a[r][k] -= q * a[c][k]; } }
        double[] z = new double[m]; for (int c = 0; c < m; c++) z[c] = Math.abs(a[c][c]) < 1e-12 ? 0 : a[c][m] / a[c][c]; return z;
    }

    /** cells of one colour must look the same: what still changes slowly over the table is daylight, and it is taken out */
    private void drift(int[] id, int L) {
        int n = cells.size(), m = L + 5; double wx = Math.max(1, (g.xs[g.xs.length - 1] - g.xs[0]) / 2.0), wy = Math.max(1, (g.ys[g.ys.length - 1] - g.ys[0]) / 2.0); double[][] f = new double[n][]; for (int i = 0; i < n; i++) { Cell c = cells.get(i); double x = ((c.x0 + c.x1) / 2.0 - g.xs[0]) / wx - 1, y = ((c.y0 + c.y1) / 2.0 - g.ys[0]) / wy - 1; f[i] = new double[]{x, y, x * x, y * y, x * y}; }
        for (int k = 0; k < 3; k++) {
            double[] t = new double[n], w = new double[n], z = new double[m]; for (int i = 0; i < n; i++) { double r = cells.get(i).rel[k]; t[i] = Math.log(Math.max(r, .01)); w[i] = r < .08 ? 0 : 1; }
            for (int it = 0; it < 4; it++) {
                double[][] a = new double[m][m + 1]; for (int l = 0; l < m; l++) a[l][l] = l < L ? 1e-6 : .02 * n + .5; for (int i = 0; i < n; i++) { if (w[i] == 0) continue; double u = w[i]; if (it > 0) { double e = t[i] - z[id[i]]; for (int q = 0; q < 5; q++) e -= z[L + q] * f[i][q]; u *= 1 / (1 + (e / .03) * (e / .03)); } int l = id[i]; a[l][l] += u; a[l][m] += u * t[i]; for (int q = 0; q < 5; q++) { a[l][L + q] += u * f[i][q]; a[L + q][l] += u * f[i][q]; a[L + q][m] += u * f[i][q] * t[i]; for (int e = 0; e < 5; e++) a[L + q][L + e] += u * f[i][q] * f[i][e]; } }
                z = solve(a);
            }
            for (int i = 0; i < n; i++) { double d = 0; for (int q = 0; q < 5; q++) d += z[L + q] * f[i][q]; cells.get(i).rel[k] *= Math.exp(-d); }
        }
    }

    /** how much the measured fills of one row differ in this photo */
    private double grain(double[][] v) {
        List<Double> o = new ArrayList<>(); for (int r = 0; r + 1 < g.ys.length; r++) { List<double[]> q = new ArrayList<>(); for (int i = 0; i < v.length; i++) if (along(cells.get(i), 0, r)) q.add(v[i]); if (q.size() < 3) continue; double[] m = mid(q), d = new double[q.size()]; for (int i = 0; i < d.length; i++) d[i] = Tone.far(q.get(i), m, .8); o.add(Px.pct(d, .7)); }
        return o.isEmpty() ? 1 : Px.median(o);
    }

    /** the fills of a photo: a few colours for the whole table, each taken from Excel's menus when one is near */
    private void fills() {
        int n = cells.size(), rows = g.ys.length - 1, cols = g.xs.length - 1; if (n == 0) return; double[][] v = new double[n][]; List<double[]> mid = new ArrayList<>(); int[] id = null; double[] paper = {100, 0, 0};
        double[][] first = new double[n][], keep0 = null; for (int i = 0; i < n; i++) first[i] = cells.get(i).rel.clone(); double top = 1e18;
        for (double start : new double[]{3.2, 5.5}) {                                                              // light stripes under changing daylight: seen as one colour first, or apart from the beginning; the simpler explanation wins
            List<double[]> m = new ArrayList<>(); double[][] u = new double[n][]; int[] q = null; for (int i = 0; i < n; i++) cells.get(i).rel = first[i].clone();
            for (int it = 0; it < 4; it++) { if (it > 0) drift(q, m.size()); for (int i = 0; i < n; i++) u[i] = Tone.lab(cells.get(i).rel); q = group(u, m, it == 0 ? start : Math.min(3.2, 1.2 + 1.4 * grain(u))); }
            double bad = 0, unit = Math.max(.8, grain(u)); boolean[] used = new boolean[m.size()]; for (int i = 0; i < n; i++) { double d = Tone.far(u[i], m.get(q[i]), .8) / unit; bad += .5 * Math.min(d * d, 16); used[q[i]] = true; } for (boolean t : used) if (t) bad += 6;
            if (bad < top) { top = bad; mid = m; v = u; id = q; keep0 = new double[n][]; for (int i = 0; i < n; i++) keep0[i] = cells.get(i).rel; }
        }
        for (int i = 0; i < n; i++) cells.get(i).rel = keep0[i];
        int L = mid.size(), near = 0; double grain = grain(v); for (int l = 1; l < L; l++) if (Tone.far(mid.get(l), paper, .8) < Tone.far(mid.get(near), paper, .8)) near = l;
        for (int l = 0; l < L; l++) {                                                                               // faint patches that follow neither a row nor a column are the photo's own (screen dots, stains, reflections)
            if (l == near || Tone.far(mid.get(l), mid.get(near), .8) > 5 * grain + 1) continue; boolean[] keep = new boolean[n]; List<double[]> t = of(v, id, near); boolean in = t.size() >= 12; for (int k = 0; k < 3 && in; k++) { double[] a = new double[t.size()]; for (int i = 0; i < a.length; i++) a[i] = t.get(i)[k]; in = mid.get(l)[k] > Px.pct(a, .05) - .5 && mid.get(l)[k] < Px.pct(a, .95) + .5; }
            if (!in) for (int side = 0; side < 2; side++) for (int q = 0; q < (side == 0 ? rows : cols); q++) { int all = 0, my = 0; for (int i = 0; i < n; i++) if (along(cells.get(i), side, q)) { all++; if (id[i] == l) my++; } if (all >= 3 && my >= .75 * all) for (int i = 0; i < n; i++) { Cell c = cells.get(i); if (side == 0 ? c.r == q : c.c == q) keep[i] = true; } }
            for (int i = 0; i < n; i++) if (id[i] == l && !keep[i]) id[i] = near;
        }
        double[][] rel = new double[n][], light = new double[L][]; for (int i = 0; i < n; i++) rel[i] = cells.get(i).rel; int w = -1; for (int l = 0; l < L; l++) { List<double[]> t = of(rel, id, l); if (t.isEmpty()) continue; light[l] = mid(t); if (w < 0 || Tone.far(mid.get(l), paper, .8) < Tone.far(mid.get(w), paper, .8)) w = l; }
        if (Tone.far(mid.get(w), paper, .8) > 7.5) w = -1; else { double[] t = light[w].clone(); for (double[] a : light) if (a != null) for (int k = 0; k < 3; k++) a[k] = Math.min(1, a[k] / t[k]); }   // the brightest cells are white even when the paper around the table looks a little brighter
        double best = 1e18; int[] out = new int[L];
        for (double lift : new double[]{0, .02, .045, .06}) {                                                    // printed black (and a screen in a bright room) is really a dark grey: it lifts every dark part of every colour
            double cost = lift * 8; int[] o = new int[L]; for (int l = 0; l < L; l++) { if (light[l] == null) continue; if (l == w) { o[l] = 0xFFFFFF; continue; } double[] t = new double[3]; for (int k = 0; k < 3; k++) t[k] = Math.max(0, (light[l][k] - lift) / (1 - lift)); double[] e = new double[1]; o[l] = Tone.pick(t, e); cost += e[0]; }
            if (cost < best) { best = cost; out = o; this.lift = lift; }
        }
        for (int i = 0; i < n; i++) cells.get(i).fill = out[id[i]];
    }

    // ---------- colour of the writing ----------
    private static final int[] INKS = {0x000000, 0xFFFFFF, 0xFF0000, 0xC00000, 0x0070C0, 0x002060, 0x00B050, 0x7030A0, 0x0000FF, 0x1F4E78, 0x4472C4, 0xED7D31, 0x375623, 0x833C0C, 0xFFC000, 0x00B0F0, 0x92D050, 0xFFFF00, 0x0563C1, 0x9C0006, 0x006100, 0x9C5700};

    /** what the sums of {@link #measure} would be for writing of this colour on this fill, the largest being 1 */
    private double[] expect(int ink, double[] base) {
        double[] a = new double[3]; double top = 0; for (int k = 0; k < 3; k++) {                            // NaN: no room to move that way
            double p = ((ink >> (16 - 8 * k)) & 255) / 255.0, b = photo ? Px.gam(base[k]) : base[k], t = 0; if (!photo) { double lim = p > b ? 1 - b : b; a[k] = lim > .12 ? (p - b) / lim : Double.NaN; }
            else { double lim = p > b ? 1 - base[k] : base[k]; for (int i = 1; i <= 8; i++) t += (Px.lin(b + (p - b) * i / 8.5) - base[k]) / 8; a[k] = lim > .12 ? (.5 * t + .5 * (Px.lin(p) - base[k])) / lim : Double.NaN; }   // half of a letter's pixels are its smoothed edge
            if (a[k] == a[k]) top = Math.max(top, Math.abs(a[k]));
        }
        for (int k = 0; k < 3; k++) a[k] /= Math.max(top, 1e-6); return a;
    }

    /**
     * How badly this ink explains the hearts of the strokes in a picture whose colours were smeared: brightness and colour are followed apart, as the chat app
     * does, and thin strokes keep less of their colour than thick ones.
     * @param wide width of the strokes in pixels of the picture
     */
    private static double squeezed(int ink, double[] base, double[] core, double wide) {
        double[] p = new double[3]; for (int k = 0; k < 3; k++) p[k] = ((ink >> (16 - 8 * k)) & 255) / 255.0; double yb = .299 * base[0] + .587 * base[1] + .114 * base[2], yp = .299 * p[0] + .587 * p[1] + .114 * p[2], my = .299 * core[0] + .587 * core[1] + .114 * core[2]; if (Math.abs(yp - yb) < .06 || (yp - yb) * (my - yb) <= 0) return 99;
        double f0 = 1 - Math.exp(-wide / 3.3), rb = base[0] - yb, bb = base[2] - yb, rp = p[0] - yp, bp = p[2] - yp, best = 99;
        for (double t = .5; t < 1.03; t += .04) for (double f = .08; f < 1.01; f += .04) {
            double y = yb + t * (yp - yb), r = rb + f * (rp - rb), u = bb + f * (bp - bb), g = y - (.299 * r + .114 * u) / .587, d = 0; double[] q = {y + r, g, y + u}; for (int k = 0; k < 3; k++) { double e = (Math.max(0, Math.min(1, q[k])) - core[k]) / .022; d += e * e; }
            double e = (f - f0) / (.045 + .1 * f0), v = .5 * d + .5 * e * e + 4 * Math.max(0, .7 - t); if (v < best) best = v;
        }
        return best;
    }

    private void inks() {
        int n = cells.size(); double[][] own = new double[n][]; double s = photo ? .06 : exact ? .04 : .09; double[] gain = {1, 1, 1};
        if (photo) {                                                       // a bright white is cut off by the camera, mostly in blue, and then even black writing looks coloured: the most neutral writing of the table shows how much
            List<double[]> t = new ArrayList<>(); for (Cell c : cells) { if (c.box == null || c.bright || c.mass < .02 * em * em) continue; double[] u = new double[4]; u[3] = 9; for (int k = 0; k < 3; k++) { u[k] = -c.sum[k] / c.mass; u[3] = Math.min(u[3], u[k]); } if (u[3] >= .55) t.add(u); }
            if (t.size() >= 4) { double[] a = new double[t.size()]; for (int i = 0; i < a.length; i++) a[i] = t.get(i)[3]; double lim = Px.pct(a, .9) - .15; List<double[]> q = new ArrayList<>(); for (double[] u : t) if (u[3] >= lim) q.add(u); for (int k = 0; k < 3; k++) { double[] z = new double[q.size()]; for (int i = 0; i < z.length; i++) z[i] = q.get(i)[k]; gain[k] = Math.max(.6, Math.min(1, Px.median(z))); } clip = Math.min(gain[0], Math.min(gain[1], gain[2])); s += .15 * (1 - clip); }
        }
        for (int i = 0; i < n; i++) {
            Cell c = cells.get(i); if (c.box == null || c.mass <= 0) continue; own[i] = new double[INKS.length]; double[] base = new double[3]; for (int k = 0; k < 3; k++) base[k] = photo ? Math.max(0, Math.min(1, c.rel[k])) : ((c.fill >> (16 - 8 * k)) & 255) / 255.0; double weak = 1 + 12 / Math.max(1, c.mass / (em * em) * 100);
            for (int l = 0; l < INKS.length; l++) { double prior = l < 2 ? 0 : l < 8 ? 1.2 : l < 12 ? 2.5 : 4; if (c.core != null) { own[i][l] = squeezed(INKS[l], base, c.core, c.stroke() / zoom) / weak + prior; continue; } double[] a = expect(INKS[l], base); double d = 0, top = 0; if (!c.bright) { for (int k = 0; k < 3; k++) if (a[k] == a[k]) { a[k] *= gain[k]; top = Math.max(top, Math.abs(a[k])); } for (int k = 0; k < 3; k++) a[k] /= Math.max(top, 1e-6); } for (int k = 0; k < 3; k++) if (a[k] == a[k] || c.sum[k] == c.sum[k]) { double e = ((c.sum[k] == c.sum[k] ? c.sum[k] / c.mass : 0) - (a[k] == a[k] ? a[k] : 0)) / s; d += Math.min(e * e, 60); } own[i][l] = .5 * d / weak + prior; }
        }
        int[] id = agree(own, 3); for (int i = 0; i < n; i++) if (id[i] >= 0) cells.get(i).ink = INKS[id[i]];
        if (exact) for (int l = 0; l < INKS.length; l++) {                  // here the hearts of thick strokes have the very colour that was typed
            java.util.HashMap<Integer, Integer> hits = new java.util.HashMap<>(); int all = 0, top = INKS[l], most = 0; for (int i = 0; i < n; i++) if (id[i] == l) { Cell c = cells.get(i); int w = c.ix1 - c.ix0; for (int k = 0; k < c.mask.length; k++) if (c.mask[k] == 1) { int p = g.flat.p[(c.iy0 + k / w) * g.flat.w + c.ix0 + k % w] & 0xFFFFFF; all++; hits.merge(p, 1, Integer::sum); } }
            for (java.util.Map.Entry<Integer, Integer> e : hits.entrySet()) if (e.getValue() > most) { most = e.getValue(); top = e.getKey(); } if (most < .12 * all || top == INKS[l] || Tone.far(Tone.lab(top), Tone.lab(INKS[l]), .8) > 25) continue; double far = 0, me = 0; for (int i = 0; i < n; i++) if (id[i] == l && me == 0) { double[] f = Tone.lab(cells.get(i).fill); me = Tone.far(f, Tone.lab(top), 1); for (java.util.Map.Entry<Integer, Integer> e : hits.entrySet()) if (e.getValue() > .03 * all) far = Math.max(far, Tone.far(f, Tone.lab(e.getKey()), 1)); }
            if (me > .93 * far) for (int i = 0; i < n; i++) if (id[i] == l) cells.get(i).ink = top;
        }
    }

}
