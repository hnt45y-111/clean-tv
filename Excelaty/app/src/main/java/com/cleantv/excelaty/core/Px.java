package com.cleantv.excelaty.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Pixel tools: blur, thin-line filters, runs, connected blobs, warping. */
public final class Px {
    private Px() {}

    // ---------- work shared between the processor's cores ----------
    public static int cores = Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors()));
    private static ExecutorService pool;
    private static final ThreadLocal<Boolean> inside = new ThreadLocal<>();

    public interface Rows { void run(int from, int to); }

    private static synchronized ExecutorService pool() {
        if (pool == null) pool = Executors.newFixedThreadPool(cores, r -> { Thread t = new Thread(r, "excelaty-px"); t.setDaemon(true); return t; });
        return pool;
    }

    public static void rows(int n, Rows r) {
        if (cores < 2 || n < 64 || Boolean.TRUE.equals(inside.get())) { r.run(0, n); return; }
        List<Future<?>> f = new ArrayList<>();
        int step = (n + cores - 1) / cores;
        for (int a = 0; a < n; a += step) {
            final int x = a, y = Math.min(n, a + step);
            f.add(pool().submit(() -> { inside.set(true); try { r.run(x, y); } finally { inside.set(false); } }));
        }
        try { for (Future<?> q : f) q.get(); }
        catch (java.util.concurrent.ExecutionException e) { Throwable c = e.getCause(); if (c instanceof Error) throw (Error) c; throw c instanceof RuntimeException ? (RuntimeException) c : new RuntimeException(c); }
        catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new RuntimeException(e); }
    }

    // ---------- colour ----------
    static final float[] LIN = new float[256];
    static { for (int i = 0; i < 256; i++) { double c = i / 255.0; LIN[i] = (float) (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4)); } }

    static double lin(double c) { c = Math.max(0, c); return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }
    static double gam(double c) { c = Math.max(0, c); return c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055; }
    static int rgb(float r, float g, float b) { return 0xFF000000 | clip(r) << 16 | clip(g) << 8 | clip(b); }
    static int clip(float v) { return v <= 0 ? 0 : v >= 255 ? 255 : (int) (v + .5f); }

    // ---------- blur ----------
    static float[] kernel(double s) {
        int r = Math.max(1, (int) Math.ceil(3 * s)); float[] k = new float[2 * r + 1]; float t = 0;
        for (int i = -r; i <= r; i++) t += k[i + r] = (float) Math.exp(-i * i / (2 * s * s));
        for (int i = 0; i < k.length; i++) k[i] /= t;
        return k;
    }

    static float[] blur(float[] a, int w, int h, double s) {
        if (s < .2) return a;
        float[] k = kernel(s), t = new float[a.length], o = new float[a.length]; int r = k.length / 2;
        rows(h, (y0, y1) -> {
            for (int y = y0; y < y1; y++) for (int x = 0, q = y * w; x < w; x++) {
                float v = 0;
                if (x >= r && x < w - r) for (int i = 0, z = q + x - r; i < k.length; i++) v += k[i] * a[z + i];
                else for (int i = -r; i <= r; i++) v += k[i + r] * a[q + Math.max(0, Math.min(w - 1, x + i))];
                t[q + x] = v;
            }
        });
        rows(h, (y0, y1) -> {
            for (int y = y0; y < y1; y++) for (int i = -r; i <= r; i++) {
                float c = k[i + r]; int s0 = Math.max(0, Math.min(h - 1, y + i)) * w, d = y * w;
                for (int x = 0; x < w; x++) o[d + x] += c * t[s0 + x];
            }
        });
        return o;
    }

    static float[] boxMean(float[] a, int w, int h, int k) {
        int r = k / 2; float[] t = new float[a.length], o = new float[a.length];
        rows(h, (y0, y1) -> { for (int y = y0; y < y1; y++) { double s = 0; int q = y * w; for (int x = -r; x <= r; x++) s += a[q + Math.max(0, Math.min(w - 1, x))];
            for (int x = 0; x < w; x++) { t[q + x] = (float) (s / (2 * r + 1)); s += a[q + Math.min(w - 1, x + r + 1)] - a[q + Math.max(0, x - r)]; } } });
        rows(w, (x0, x1) -> { for (int x = x0; x < x1; x++) { double s = 0; for (int y = -r; y <= r; y++) s += t[Math.max(0, Math.min(h - 1, y)) * w + x];
            for (int y = 0; y < h; y++) { o[y * w + x] = (float) (s / (2 * r + 1)); s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } } });
        return o;
    }

    // ---------- running maximum / minimum over a k-wide window ----------
    /** level windows; {@code sign} +1 = maximum, -1 = minimum */
    static float[] extH(float[] a, int w, int h, int k, int sign) {
        int r = k / 2; float[] o = new float[a.length];
        rows(h, (y0, y1) -> {
            int n = w + 2 * r; float[] e = new float[n], g = new float[n], f = new float[n];
            for (int y = y0; y < y1; y++) {
                int q = y * w;
                for (int i = 0; i < n; i++) e[i] = sign * a[q + Math.max(0, Math.min(w - 1, i - r))];
                herk(e, g, f, n, k);
                for (int x = 0; x < w; x++) o[q + x] = sign * Math.max(f[x], g[x + k - 1]);
            }
        });
        return o;
    }

    static float[] extV(float[] a, int w, int h, int k, int sign) {
        int r = k / 2, n = h + 2 * r; float[] g = new float[w * n], o = new float[a.length];
        rows(w, (x0, x1) -> {                                            // whole rows at a time: the memory likes it far more than columns
            float[] f = new float[w];
            for (int i = 0; i < n; i++) { int s = Math.max(0, Math.min(h - 1, i - r)) * w, d = i * w; if (i % k == 0) for (int x = x0; x < x1; x++) g[d + x] = sign * a[s + x]; else for (int x = x0; x < x1; x++) { float v = sign * a[s + x], u = g[d - w + x]; g[d + x] = v > u ? v : u; } }
            for (int i = n - 1; i >= 0; i--) {
                int s = Math.max(0, Math.min(h - 1, i - r)) * w; if (i == n - 1 || (i + 1) % k == 0) for (int x = x0; x < x1; x++) f[x] = sign * a[s + x]; else for (int x = x0; x < x1; x++) { float v = sign * a[s + x]; if (v > f[x]) f[x] = v; }
                if (i < h) { int e = (i + k - 1) * w, d = i * w; for (int x = x0; x < x1; x++) { float u = g[e + x]; o[d + x] = sign * (u > f[x] ? u : f[x]); } }
            }
        });
        return o;
    }

    /** half size, keeping the brightest (or darkest) of every four pixels */
    static float[] half(float[] a, int w, int h, int sign) {
        int W = (w + 1) / 2, H = (h + 1) / 2; float[] o = new float[W * H];
        rows(H, (y0, y1) -> { for (int y = y0; y < y1; y++) { int p = 2 * y * w, q = Math.min(h - 1, 2 * y + 1) * w; for (int x = 0; x < W; x++) { int i = 2 * x, j = Math.min(w - 1, i + 1); o[y * W + x] = sign > 0 ? Math.max(Math.max(a[p + i], a[p + j]), Math.max(a[q + i], a[q + j])) : Math.min(Math.min(a[p + i], a[p + j]), Math.min(a[q + i], a[q + j])); } } });
        return o;
    }

    /** a light 3 x 3 blur (about one pixel wide), quick */
    static float[] soft(float[] a, int w, int h) {
        float[] t = new float[a.length], o = new float[a.length];
        rows(h, (y0, y1) -> { for (int y = y0; y < y1; y++) { int q = y * w; t[q] = a[q]; t[q + w - 1] = a[q + w - 1]; for (int x = 1; x < w - 1; x++) t[q + x] = .27f * (a[q + x - 1] + a[q + x + 1]) + .46f * a[q + x]; } });
        rows(h, (y0, y1) -> { for (int y = y0; y < y1; y++) { int q = y * w, u = Math.max(0, y - 1) * w, d = Math.min(h - 1, y + 1) * w; for (int x = 0; x < w; x++) o[q + x] = .27f * (t[u + x] + t[d + x]) + .46f * t[q + x]; } });
        return o;
    }

    private static void herk(float[] e, float[] g, float[] f, int n, int k) {
        for (int i = 0; i < n; i++) g[i] = i % k == 0 ? e[i] : Math.max(g[i - 1], e[i]);
        for (int i = n - 1; i >= 0; i--) f[i] = i == n - 1 || (i + 1) % k == 0 ? e[i] : Math.max(f[i + 1], e[i]);
    }

    /** fills everything dark that is thinner than k */
    static float[] close(float[] a, int w, int h, int k) { return extV(extH(extV(extH(a, w, h, k, 1), w, h, k, 1), w, h, k, -1), w, h, k, -1); }
    /** removes everything bright that is thinner than k */
    static float[] open(float[] a, int w, int h, int k) { return extV(extH(extV(extH(a, w, h, k, -1), w, h, k, -1), w, h, k, 1), w, h, k, 1); }

    // ---------- yes/no masks ----------
    /** keeps level runs of at least L; the mask is first thickened by one pixel up and down so a slightly tilted line stays whole */
    static byte[] runsH(float[] e, int w, int h, float thr, int L, int thick) {
        byte[] m = new byte[w * h], o = new byte[w * h];
        rows(h, (y0, y1) -> {
            for (int y = y0; y < y1; y++) {
                int q = y * w, run = 0;
                for (int x = 0; x < w; x++) {
                    boolean on = false;
                    for (int d = -thick; d <= thick && !on; d++) { int yy = y + d; if (yy >= 0 && yy < h) on = e[yy * w + x] > thr; }
                    if (on) m[q + x] = 1;
                }
                for (int x = 0; x <= w; x++) {
                    if (x < w && m[q + x] == 1) run++;
                    else { if (run >= L) Arrays.fill(o, q + x - run, q + x, (byte) 1); run = 0; }
                }
            }
        });
        return o;
    }

    static byte[] runsV(float[] e, int w, int h, float thr, int L, int thick) {
        byte[] o = new byte[w * h];
        rows(w, (x0, x1) -> {
            int[] run = new int[x1 - x0];
            for (int y = 0; y <= h; y++) for (int x = x0, q = y * w; x < x1; x++) {
                boolean on = false; if (y < h) for (int d = Math.max(0, x - thick), e1 = Math.min(w - 1, x + thick); d <= e1; d++) if (e[q + d] > thr) { on = true; break; }
                if (on) run[x - x0]++; else { int n = run[x - x0]; if (n >= L) for (int i = y - n; i < y; i++) o[i * w + x] = 1; run[x - x0] = 0; }
            }
        });
        return o;
    }

    static byte[] grow(byte[] m, int w, int h, int r) {
        byte[] t = new byte[m.length], o = new byte[m.length];
        for (int y = 0; y < h; y++) for (int x = 0, last = -1 << 20, q = y * w; x < w + r; x++) { if (x < w && m[q + x] != 0) last = x; int z = x - r; if (z >= 0 && last >= z - r) t[q + z] = 1; }
        for (int x = 0; x < w; x++) for (int y = 0, last = -1 << 20; y < h + r; y++) { if (y < h && t[y * w + x] != 0) last = y; int z = y - r; if (z >= 0 && last >= z - r) o[z * w + x] = 1; }
        return o;
    }

    static byte[] shrinkMask(byte[] m, int w, int h, int r) {
        byte[] n = new byte[m.length]; for (int i = 0; i < n.length; i++) n[i] = (byte) (m[i] == 0 ? 1 : 0);
        n = grow(n, w, h, r); for (int i = 0; i < n.length; i++) n[i] = (byte) (n[i] == 0 ? 1 : 0);
        return n;
    }

    /** connected blobs (8 neighbours) */
    static final class Blobs {
        int n; int[] id, x0, y0, x1, y1, area;   // blob numbers start at 1; x1,y1 are one past the end
    }

    static Blobs blobs(byte[] m, int w, int h) {
        int[] id = new int[w * h]; int[] up = new int[256]; int n = 1;
        for (int y = 0; y < h; y++) for (int x = 0, q = y * w; x < w; x++) {
            if (m[q + x] == 0) continue;
            int b = 0;
            if (x > 0) b = id[q + x - 1];
            if (y > 0) for (int d = -1; d <= 1; d++) if (x + d >= 0 && x + d < w && id[q - w + x + d] > 0) { int c = id[q - w + x + d]; if (b == 0) b = c; else if (b != c) join(up, b, c); }
            if (b == 0) { if (n == up.length) up = Arrays.copyOf(up, n * 2); up[n] = n; b = n++; }
            id[q + x] = b;
        }
        int[] nw = new int[n]; int k = 0;
        for (int i = 1; i < n; i++) if (root(up, i) == i) nw[i] = ++k;
        Blobs o = new Blobs(); o.n = k; o.id = id; o.x0 = new int[k + 1]; o.y0 = new int[k + 1]; o.x1 = new int[k + 1]; o.y1 = new int[k + 1]; o.area = new int[k + 1];
        Arrays.fill(o.x0, w); Arrays.fill(o.y0, h);
        for (int y = 0; y < h; y++) for (int x = 0, q = y * w; x < w; x++) {
            int i = id[q + x]; if (i == 0) continue;
            i = nw[root(up, i)]; id[q + x] = i; o.area[i]++;
            if (x < o.x0[i]) o.x0[i] = x; if (x >= o.x1[i]) o.x1[i] = x + 1; if (y < o.y0[i]) o.y0[i] = y; if (y >= o.y1[i]) o.y1[i] = y + 1;
        }
        return o;
    }
    private static int root(int[] up, int a) { while (up[a] != a) { up[a] = up[up[a]]; a = up[a]; } return a; }
    private static void join(int[] up, int a, int b) { a = root(up, a); b = root(up, b); if (a < b) up[b] = a; else up[a] = b; }

    // ---------- small statistics ----------
    static double median(double[] v) { if (v.length == 0) return 0; double[] a = v.clone(); Arrays.sort(a); int n = a.length; return n % 2 == 1 ? a[n / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; }
    static double median(List<Double> v) { double[] a = new double[v.size()]; for (int i = 0; i < a.length; i++) a[i] = v.get(i); return median(a); }
    static double pct(double[] v, double q) { if (v.length == 0) return 0; double[] a = v.clone(); Arrays.sort(a); return a[(int) Math.max(0, Math.min(a.length - 1, Math.round(q * (a.length - 1))))]; }

    // ---------- warping ----------
    /** where a point of the result comes from in the source picture */
    public interface Map2 { void at(double x, double y, double[] out); }

    /** draws a W x H result by looking every pixel up in the source: smooth cubic when enlarging, averaged when shrinking */
    static Im warp(Im s, Map2 f, int W, int H) {
        Im o = new Im(W, H); final int G = 16; int gw = W / G + 2, gh = H / G + 2; float[] mx = new float[gw * gh], my = new float[gw * gh]; double[] t = new double[2];
        for (int j = 0; j < gh; j++) for (int i = 0; i < gw; i++) { f.at(i * G, j * G, t); mx[j * gw + i] = (float) t[0]; my[j * gw + i] = (float) t[1]; }
        int c = (gh / 2) * gw + gw / 2; if (gw < 3 || gh < 3) c = 0;
        double sx = Math.hypot(mx[c + 1] - mx[c], my[c + 1] - my[c]) / G, sy = Math.hypot(mx[c + gw] - mx[c], my[c + gw] - my[c]) / G;
        final int nx = (int) Math.max(1, Math.min(4, Math.ceil(sx - .35))), ny = (int) Math.max(1, Math.min(4, Math.ceil(sy - .35))); final boolean cubic = nx == 1 && ny == 1;
        rows(H, (y0, y1) -> {
            float[] v = new float[3];
            for (int y = y0; y < y1; y++) for (int x = 0; x < W; x++) {
                float r = 0, g = 0, b = 0;
                for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) {
                    float px = x + (nx == 1 ? 0 : (i + .5f) / nx - .5f), py = y + (ny == 1 ? 0 : (j + .5f) / ny - .5f); if (px < 0) px = 0; if (py < 0) py = 0;
                    int a = (int) (px / G), q = (int) (py / G); float u = px / G - a, z = py / G - q; int k = q * gw + a;
                    float X = (mx[k] * (1 - u) + mx[k + 1] * u) * (1 - z) + (mx[k + gw] * (1 - u) + mx[k + gw + 1] * u) * z, Y = (my[k] * (1 - u) + my[k + 1] * u) * (1 - z) + (my[k + gw] * (1 - u) + my[k + gw + 1] * u) * z;
                    if (cubic) cubic(s, X, Y, v); else linear(s, X, Y, v);
                    r += v[0]; g += v[1]; b += v[2];
                }
                float n = nx * ny; o.p[y * W + x] = rgb(r / n, g / n, b / n);
            }
        });
        return o;
    }

    static void linear(Im s, float X, float Y, float[] v) {
        X = Math.max(0, Math.min(s.w - 1.001f, X)); Y = Math.max(0, Math.min(s.h - 1.001f, Y)); int x = (int) X, y = (int) Y; float u = X - x, z = Y - y; int q = y * s.w + x, r = s.w > 1 ? 1 : 0, d = s.h > 1 ? s.w : 0;
        int a = s.p[q], b = s.p[q + r], c = s.p[q + d], e = s.p[q + d + r]; float k0 = (1 - u) * (1 - z), k1 = u * (1 - z), k2 = (1 - u) * z, k3 = u * z;
        v[0] = k0 * ((a >> 16) & 255) + k1 * ((b >> 16) & 255) + k2 * ((c >> 16) & 255) + k3 * ((e >> 16) & 255);
        v[1] = k0 * ((a >> 8) & 255) + k1 * ((b >> 8) & 255) + k2 * ((c >> 8) & 255) + k3 * ((e >> 8) & 255);
        v[2] = k0 * (a & 255) + k1 * (b & 255) + k2 * (c & 255) + k3 * (e & 255);
    }

    private static float w0(float t) { return ((-.5f * t + 1) * t - .5f) * t; }
    private static float w1(float t) { return (1.5f * t - 2.5f) * t * t + 1; }

    static void cubic(Im s, float X, float Y, float[] v) {
        int x = (int) Math.floor(X), y = (int) Math.floor(Y);
        if (x < 1 || y < 1 || x >= s.w - 2 || y >= s.h - 2) { linear(s, X, Y, v); return; }
        float u = X - x, z = Y - y, a0 = w0(u), a1 = w1(u), a2 = w1(1 - u), a3 = w0(1 - u); float r = 0, g = 0, b = 0;
        for (int j = -1; j <= 2; j++) {
            float k = j == -1 ? w0(z) : j == 0 ? w1(z) : j == 1 ? w1(1 - z) : w0(1 - z); int q = (y + j) * s.w + x, p0 = s.p[q - 1], p1 = s.p[q], p2 = s.p[q + 1], p3 = s.p[q + 2];
            r += k * (a0 * ((p0 >> 16) & 255) + a1 * ((p1 >> 16) & 255) + a2 * ((p2 >> 16) & 255) + a3 * ((p3 >> 16) & 255));
            g += k * (a0 * ((p0 >> 8) & 255) + a1 * ((p1 >> 8) & 255) + a2 * ((p2 >> 8) & 255) + a3 * ((p3 >> 8) & 255));
            b += k * (a0 * (p0 & 255) + a1 * (p1 & 255) + a2 * (p2 & 255) + a3 * (p3 & 255));
        }
        v[0] = r; v[1] = g; v[2] = b;
    }
}
