package com.cleantv.excelaty.core;

import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtLoggingLevel;
import ai.onnxruntime.OrtSession;

/** Reads one line of writing. A small PP-OCRv5 model (PaddleOCR, Apache-2.0) runs on the phone itself; it knows Arabic, Latin and both kinds of digits. */
public final class Reader implements AutoCloseable {
    /** the letters of one line from left to right, as the eye sees them */
    public static final class Seen {
        int[] ch; float[] conf; int[] at;         // letter, how sure, and where (in steps of 4 pixels of a line 48 pixels high)
        int[][] alt; float[][] altp;              // the next best letters at the same place
        float[] p; int n; int[] at0;              // all chances, step by step, and the place of every letter in them; only kept until the line is weighed
        public String text() { StringBuilder b = new StringBuilder(); for (int c : ch) b.appendCodePoint(c); return b.toString(); }
        /** how likely exactly this writing is, over all the ways in which the steps can give it, as a logarithm; never less than -30 */
        double like(String s) {
            int L = s.codePointCount(0, s.length()), m = 2 * L + 1, T = p.length / n; int[] k = new int[m]; for (int i = 0, j = 0; i < s.length(); j++) { int c = s.codePointAt(i), q = c < at0.length ? at0[c] : 0; if (q == 0) return -30; k[2 * j + 1] = q; i += Character.charCount(c); }
            double[] a = new double[m], b = new double[m]; double log = 0; a[0] = p[0]; if (m > 1) a[1] = p[k[1]];
            for (int t = 1; t < T; t++) { double sum = 0; int r = t * n; for (int i = 0; i < m; i++) { double v = a[i]; if (i > 0) v += a[i - 1]; if (i > 1 && k[i] != 0 && k[i] != k[i - 2]) v += a[i - 2]; b[i] = v * Math.max(1e-7, p[r + k[i]]); sum += b[i]; } if (sum <= 0) return -30; for (int i = 0; i < m; i++) b[i] /= sum; log += Math.log(sum); double[] z = a; a = b; b = z; }
            return Math.max(-30, log + Math.log(Math.max(1e-300, a[m - 1] + (m > 1 ? a[m - 2] : 0))));
        }
        /** the least certain letter */
        public double least() { double m = ch.length == 0 ? 0 : 1; for (float c : conf) m = Math.min(m, c); return m; }
    }

    static final int H = 48, TOP = 6;
    /** a line is spread a little, so that thin signs (a dot, a slash, a gap) get a step of their own */
    static final double WIDE = 1.25;
    private final OrtEnvironment env; private final OrtSession ar; private final int[] arc, at0 = new int[0x10000], twin;
    /** how far a short line is filled up with blank */
    static int least = 160;

    /** the second reader, for numbers only; null when there is none */
    Digits digits;
    public Reader(byte[] model, String letters, byte[] numbers) throws Exception { this(model, letters); digits = new Digits(numbers); }
    public Reader(byte[] model, String letters) throws Exception {
        env = OrtEnvironment.getEnvironment(OrtLoggingLevel.ORT_LOGGING_LEVEL_ERROR);
        OrtSession.SessionOptions o = new OrtSession.SessionOptions(); o.setIntraOpNumThreads(1); o.setInterOpNumThreads(1); o.setSessionLogLevel(OrtLoggingLevel.ORT_LOGGING_LEVEL_ERROR); o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
        ar = env.createSession(model, o); arc = letters(letters); for (int i = 1; i < arc.length; i++) if (arc[i] < at0.length) at0[arc[i]] = i;
        twin = new int[arc.length]; for (int i = 1; i < arc.length; i++) { String t = Arabic.norm(new String(Character.toChars(arc[i]))); twin[i] = t.length() == 1 && t.charAt(0) != arc[i] ? at0[t.charAt(0)] : 0; }      // the same letter under two numbers, like the Persian and the Arabic yeh
    }
    private static int[] letters(String s) { int n = s.codePointCount(0, s.length()); int[] o = new int[n + 2]; for (int i = 0, k = 1; i < s.length(); k++) { o[k] = s.codePointAt(i); i += Character.charCount(o[k]); } o[n + 1] = ' '; return o; }
    @Override public void close() { try { ar.close(); } catch (Exception e) { /* nothing left to free */ } if (digits != null) digits.close(); }

    /** a piece of a picture as three layers: blue, green, red */
    static final class Strip {
        final int w, h; final float[][] c;
        Strip(int w, int h, float[][] c) { this.w = w; this.h = h; this.c = c; }
        /** @param c nothing outside its inside is taken: there the strip gets the colour of the fill, so that every letter has air around it */
        static Strip cut(Im m, Look.Cell c, int x0, int y0, int x1, int y1) { return cut(m, c, x0, y0, x1, y1, c.iy0, c.iy1); }
        /** @param lo and hi: from where to where this line reaches, when the cell has more than one */
        static Strip cut(Im m, Look.Cell c, int x0, int y0, int x1, int y1, int lo, int hi) {
            int w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0); float[][] o = new float[3][w * h]; double[] l = new double[3];
            for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { int X = x0 + x, Y = y0 + y, p, i = y * w + x; if (X >= c.ix0 && X < c.ix1 && Y >= lo && Y < hi) p = m.p[Y * m.w + X]; else { for (int k = 0; k < 3; k++) l[k] = c.at(k, Math.max(c.ix0, Math.min(c.ix1 - 1, X)), Math.max(c.iy0, Math.min(c.iy1 - 1, Y))); p = Tone.rgb(l); } o[0][i] = p & 255; o[1][i] = (p >> 8) & 255; o[2][i] = (p >> 16) & 255; } return new Strip(w, h, o);
        }
        Strip blur(double s) { if (s < .3) return this; float[][] o = new float[3][]; for (int k = 0; k < 3; k++) o[k] = Px.blur(c[k], w, h, s); return new Strip(w, h, o); }
        /** dark writing on white, stretched to the full range */
        Strip plain(boolean bright, boolean coloured) {
            float[] g = new float[w * h]; float lo = 1e9f, hi = -1e9f; for (int i = 0; i < g.length; i++) { float a = c[0][i], b = c[1][i], d = c[2][i], v = coloured ? bright ? Math.max(a, Math.max(b, d)) : Math.min(a, Math.min(b, d)) : .114f * a + .587f * b + .299f * d; g[i] = bright ? 255 - v : v; lo = Math.min(lo, g[i]); hi = Math.max(hi, g[i]); }
            float k = 255 / Math.max(1, hi - lo); for (int i = 0; i < g.length; i++) g[i] = (g[i] - lo) * k; return new Strip(w, h, new float[][]{g, g, g});
        }
    }

    /** the same layer in another size: smooth when it grows, averaged when it shrinks */
    static float[] size(float[] a, int w, int h, int W, int H) { return sizeV(sizeH(a, w, h, W), W, h, H); }
    private static float[] sizeH(float[] a, int w, int h, int W) {
        if (w == W) return a; float[] o = new float[W * h]; int[][] at = new int[W][]; float[][] k = weights(w, W, at); for (int y = 0; y < h; y++) for (int x = 0; x < W; x++) { float s = 0; int[] q = at[x]; float[] f = k[x]; for (int i = 0; i < f.length; i++) s += f[i] * a[y * w + q[i]]; o[y * W + x] = s; } return o;
    }
    private static float[] sizeV(float[] a, int w, int h, int H) {
        if (h == H) return a; float[] o = new float[w * H]; int[][] at = new int[H][]; float[][] k = weights(h, H, at); for (int y = 0; y < H; y++) { int[] q = at[y]; float[] f = k[y]; for (int i = 0; i < f.length; i++) { int r = q[i] * w; float v = f[i]; for (int x = 0; x < w; x++) o[y * w + x] += v * a[r + x]; } } return o;
    }
    private static float[][] weights(int n, int N, int[][] at) {
        float[][] o = new float[N][]; double r = n / (double) N; for (int i = 0; i < N; i++) {
            if (r > 1) { double a = i * r, b = Math.min(n, a + r); int p = (int) a, q = Math.max(p + 1, (int) Math.ceil(b - 1e-9)); o[i] = new float[q - p]; at[i] = new int[q - p]; for (int k = p; k < q; k++) { at[i][k - p] = k; o[i][k - p] = (float) ((Math.min(b, k + 1) - Math.max(a, k)) / (b - a)); } }
            else { double c = (i + .5) * r - .5; int p = (int) Math.floor(c); double t = c - p; o[i] = new float[4]; at[i] = new int[4]; for (int k = 0; k < 4; k++) { double d = Math.abs(t - (k - 1)); o[i][k] = (float) (d <= 1 ? 1.25 * d * d * d - 2.25 * d * d + 1 : d < 2 ? -.75 * d * d * d + 3.75 * d * d - 6 * d + 3 : 0); at[i][k] = Math.max(0, Math.min(n - 1, p + k - 1)); } }
        } return o;
    }

    Seen read(Strip s) throws Exception { return read(s, null); }
    /** @param only the letters that are possible here, or null for all */
    Seen read(Strip s, String only) throws Exception {
        int W = Math.max(8, (int) Math.ceil(H * WIDE * s.w / (double) s.h)), P = Math.max(least, (W + 31) / 32 * 32); FloatBuffer b = FloatBuffer.allocate(3 * H * P); float[] f = b.array();
        for (int k = 0; k < 3; k++) { if (k > 0 && s.c[k] == s.c[0]) { System.arraycopy(f, 0, f, k * H * P, H * P); continue; } float[] v = size(s.c[k], s.w, s.h, W, H); for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) f[(k * H + y) * P + x] = Math.max(0, Math.min(255, v[y * W + x])) / 127.5f - 1; }
        
        try (OnnxTensor t = OnnxTensor.createTensor(env, b, new long[]{1, 3, H, P}); OrtSession.Result r = ar.run(Collections.singletonMap(ar.getInputNames().iterator().next(), t))) { return letters(((OnnxTensor) r.get(0)).getFloatBuffer(), only); }
    }

    private Seen letters(FloatBuffer p, String only) {
        int[] c = arc; boolean[] ok = null; if (only != null) { ok = new boolean[c.length]; ok[0] = true; for (int i = 1; i < c.length; i++) ok[i] = only.indexOf(c[i]) >= 0; } int n = c.length, T = p.remaining() / n; float[] v = new float[n], all = new float[n * T]; List<int[]> alt = new ArrayList<>(); List<float[]> altp = new ArrayList<>(); List<Integer> at = new ArrayList<>(); int last = 0;
        for (int t = 0; t < T; t++) {
            p.get(v); for (int i = 1; i < n; i++) if (twin[i] > 0) { v[twin[i]] += v[i]; v[i] = 0; } System.arraycopy(v, 0, all, t * n, n); int[] q = new int[TOP]; float[] f = new float[TOP]; for (int i = 0; i < n; i++) { float e = v[i]; if (e <= f[TOP - 1] || ok != null && !ok[i]) continue; int k = TOP - 1; while (k > 0 && f[k - 1] < e) { f[k] = f[k - 1]; q[k] = q[k - 1]; k--; } f[k] = e; q[k] = i; }
            if (ok != null) { float sum = 1e-6f; for (float e : f) sum += e; for (int k = 0; k < TOP; k++) f[k] /= sum; } int m = q[0]; if (m != 0 && m != last) { alt.add(q); altp.add(f); at.add(t); } else if (m != 0 && f[0] > altp.get(altp.size() - 1)[0]) { altp.set(altp.size() - 1, f); alt.set(alt.size() - 1, q); } last = m;
        }
        Seen s = new Seen(); s.p = all; s.n = n; s.at0 = at0; int m = alt.size(); s.ch = new int[m]; s.conf = new float[m]; s.at = new int[m]; s.alt = new int[m][]; s.altp = new float[m][];
        for (int i = 0; i < m; i++) { int[] q = alt.get(i); s.ch[i] = c[q[0]]; s.conf[i] = altp.get(i)[0]; s.at[i] = at.get(i); s.altp[i] = altp.get(i); s.alt[i] = new int[TOP]; for (int k = 0; k < TOP; k++) s.alt[i][k] = c[q[k]]; } return s;
    }
}
