package com.cleantv.excelaty.core;

import java.nio.FloatBuffer;
import java.util.Arrays;
import java.util.Collections;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtLoggingLevel;
import ai.onnxruntime.OrtSession;

/** Reads numbers and the signs between them: a tiny model of our own that learned both kinds of digits from invented tables in many fonts. */
public final class Digits implements AutoCloseable {
    static final int H = 32, WIDEST = 640;
    /** what it can see; the first stands for nothing, the last for letters of any kind */
    static final String SIGNS = "\u0000" + "0123456789\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669,./:-%()+\u00D7*= \u00A4"; static final char LETTERS = '\u00A4'; private static final int C = SIGNS.length();
    private final OrtEnvironment env; private final OrtSession net;

    public Digits(byte[] model) throws Exception {
        env = OrtEnvironment.getEnvironment(OrtLoggingLevel.ORT_LOGGING_LEVEL_ERROR); OrtSession.SessionOptions o = new OrtSession.SessionOptions(); o.setIntraOpNumThreads(1); o.setInterOpNumThreads(1); o.setSessionLogLevel(OrtLoggingLevel.ORT_LOGGING_LEVEL_ERROR); o.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT); net = env.createSession(model, o);
    }

    /** the chances of every sign at every step from left to right */
    static final class Seen {
        final float[] p; final int n; Seen(float[] p) { this.p = p; n = p.length / C; }
        /** @param west how likely digits like 1 2 3 are here at all, and east digits like \u0661 \u0662 \u0663; what both kinds share is not touched. Gives the signs from left to right */
        Text text(double west, double east) {
            double[] q = new double[p.length]; int[] best = new int[n]; for (int t = 0; t < n; t++) { double sum = 0; for (int k = 0; k < C; k++) { double v = p[t * C + k] * (k >= 1 && k <= 10 ? west : k >= 11 && k <= 20 ? east : 1); q[t * C + k] = v; sum += v; } for (int k = 0; k < C; k++) { q[t * C + k] /= sum; if (q[t * C + k] > q[t * C + best[t]]) best[t] = k; } }
            StringBuilder b = new StringBuilder(); int last = 0; for (int k : best) { if (k != 0 && k != last) b.append(SIGNS.charAt(k)); last = k; } Text o = new Text(); o.s = b.toString().trim(); o.sure = chance(q, b); return o;
        }
        /** the same for a text that may have letters: how likely it is, as a logarithm; never less than -30 */
        double like(String s) {
            StringBuilder b = new StringBuilder(); for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); int k = "\u066B\u066C\u060C'\u066A\u2212\u2013".indexOf(c); if (k >= 0) c = ",,,,%--".charAt(k); if (c == 0 || SIGNS.indexOf(c) < 0) c = LETTERS; if (c == LETTERS && b.length() > 0 && b.charAt(b.length() - 1) == c) continue; b.append(c); }
            double[] q = new double[p.length]; for (int i = 0; i < q.length; i++) q[i] = Math.max(1e-6, p[i]); return Math.max(-30, Math.log(Math.max(1e-300, chance(q, b))));
        }
        /** how likely exactly these signs are, over all the ways in which the steps can give them */
        private double chance(double[] q, CharSequence s) {
            int m = 2 * s.length() + 1; int[] k = new int[m]; for (int i = 0; i < s.length(); i++) k[2 * i + 1] = SIGNS.indexOf(s.charAt(i)); double[] a = new double[m]; double log = 0; if (n == 0) return 0; a[0] = q[0]; if (m > 1) a[1] = q[k[1]];
            for (int t = 1; t < n; t++) { double[] b = new double[m]; double sum = 0; for (int i = 0; i < m; i++) { double v = a[i] + (i > 0 ? a[i - 1] : 0) + (i > 1 && k[i] != 0 && k[i] != k[i - 2] ? a[i - 2] : 0); b[i] = v * q[t * C + k[i]]; sum += b[i]; } if (sum <= 0) return 0; for (int i = 0; i < m; i++) b[i] /= sum; log += Math.log(sum); a = b; }
            return Math.min(1, Math.exp(log) * (a[m - 1] + (m > 1 ? a[m - 2] : 0)));
        }
    }
    static final class Text { String s; double sure; }

    Seen read(Strip z) throws Exception {
        int w = Math.max(16, (z.w + 1) / 2 * 2); FloatBuffer b = FloatBuffer.allocate(H * w); for (int y = 0; y < H; y++) System.arraycopy(z.v, y * z.w, b.array(), y * w, z.w);
        try (OnnxTensor t = OnnxTensor.createTensor(env, b, new long[]{1, 1, H, w}); OrtSession.Result r = net.run(Collections.singletonMap("x", t))) { FloatBuffer f = ((OnnxTensor) r.get(0)).getFloatBuffer(); float[] p = new float[f.remaining()]; f.get(p); return new Seen(p); }
    }

    /** one line of writing: how much ink there is at every point of a strip 32 pixels high. The size compared with the rest of the table is kept, because a dot, a five and a comma differ mostly in size */
    static final class Strip { final int w; final float[] v; Strip(int w, float[] v) { this.w = w; this.v = v; } }

    /** @param x0 to y1: where the ink of the line is; c.ix0 to c.iy1: the inside of its cell; em: the usual height of the letters in the table */
    static Strip strip(Im m, Look.Cell c, int x0, int y0, int x1, int y1, double em) { return strip(m, c, x0, y0, x1, y1, em, c.iy0, c.iy1); }
    static Strip strip(Im m, Look.Cell c, int x0, int y0, int x1, int y1, double em, int lo, int hi) {
        return strip(new Ink(m, c, x0, y0, x1, y1, em, lo, hi));
    }
    static Strip strip(Ink k) {
        if (k.v == null) return new Strip(8, new float[8 * H]);
        int W = Math.max(8, Math.min(WIDEST, (int) Math.round(k.w * H / (double) k.h))); float[] o = Reader.size(k.v, k.w, k.h, W, H); if (o == k.v) o = k.v.clone(); for (int i = 0; i < o.length; i++) o[i] = Math.max(0, Math.min(1, o[i])); return new Strip(W, o);
    }

    /** how much ink there is at every point around a line, 0 to 1 and a little beyond, at the picture's own size; v is null where there is none */
    static final class Ink {
        final int left, top, w, h; float[] v;
        Ink(Im m, Look.Cell c, int x0, int y0, int x1, int y1, double em, int lo, int hi) {
            double high = Math.max(1.5 * em, 1.3 * (y1 - y0)), mid = (y0 + y1) / 2.0; int side = (int) Math.round(.3 * em), cw = c.ix1 - c.ix0; top = (int) Math.round(mid - high / 2); h = Math.max(4, (int) Math.round(high)); left = x0 - side; w = Math.max(4, x1 - x0 + 2 * side);
            int[][] t = new int[3][256]; int n = 0; int fx = Math.max(left, c.ix0), tx = Math.min(left + w, c.ix1), fy = Math.max(top, lo), ty = Math.min(top + h, hi);
            for (int pass = 0; pass < 2 && n < 12; pass++) for (int y = fy; y < ty; y++) for (int x = fx; x < tx; x++) { if (pass == 0 && near(c, cw, x - c.ix0, y - c.iy0)) continue; int p = m.p[y * m.w + x]; for (int k = 0; k < 3; k++) t[k][(p >> (16 - 8 * k)) & 255]++; n++; }
            double[] bg = new double[3], ink = new double[3]; for (int k = 0; k < 3; k++) { int s = 0, z = 0; while (z < 255 && (s += t[k][z]) * 2 < n) z++; bg[k] = z; }
            int in = 0; for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) if (c.mask[(y - c.iy0) * cw + x - c.ix0] == 1) in++; if (in == 0) return; double[] d = new double[in]; in = 0;
            for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) if (c.mask[(y - c.iy0) * cw + x - c.ix0] == 1) d[in++] = far(m.p[y * m.w + x], bg); double[] e = d.clone(); Arrays.sort(e); double lim = e[(int) (.7 * (in - 1))]; int s = 0; in = 0;
            for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) if (c.mask[(y - c.iy0) * cw + x - c.ix0] == 1 && d[in++] >= lim) { int p = m.p[y * m.w + x]; for (int k = 0; k < 3; k++) ink[k] += (p >> (16 - 8 * k)) & 255; s++; }
            double all = 0; for (int k = 0; k < 3; k++) { ink[k] = ink[k] / s - bg[k]; all += ink[k] * ink[k]; } all = Math.max(1, all); v = new float[w * h];
            for (int y = fy; y < ty; y++) for (int x = fx; x < tx; x++) { int p = m.p[y * m.w + x]; double q = 0; for (int k = 0; k < 3; k++) q += (((p >> (16 - 8 * k)) & 255) - bg[k]) * ink[k]; v[(y - top) * w + x - left] = (float) Math.max(-.2, Math.min(1.2, q / all)); }
        }
    }
    private static boolean near(Look.Cell c, int cw, int x, int y) { int ch = c.iy1 - c.iy0; for (int b = Math.max(0, y - 1); b <= Math.min(ch - 1, y + 1); b++) for (int a = Math.max(0, x - 1); a <= Math.min(cw - 1, x + 1); a++) if (c.mask[b * cw + a] == 1) return true; return false; }
    private static double far(int p, double[] bg) { double q = 0; for (int k = 0; k < 3; k++) { double e = ((p >> (16 - 8 * k)) & 255) - bg[k]; q += e * e; } return q; }

    @Override public void close() { try { net.close(); } catch (Exception e) { /* nothing left to free */ } }
}
