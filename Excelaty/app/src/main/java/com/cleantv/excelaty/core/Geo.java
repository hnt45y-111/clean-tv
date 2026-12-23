package com.cleantv.excelaty.core;

import java.util.Random;

/** Straight lines, four-corner shapes and the perspective that maps one onto another. */
public final class Geo {
    private Geo() {}

    /** the 3x3 perspective that sends four points onto four others */
    static double[] persp(double[][] from, double[][] to) {
        double[][] a = new double[8][9];
        for (int i = 0; i < 4; i++) {
            double x = from[i][0], y = from[i][1], u = to[i][0], v = to[i][1];
            a[2 * i] = new double[]{x, y, 1, 0, 0, 0, -u * x, -u * y, u};
            a[2 * i + 1] = new double[]{0, 0, 0, x, y, 1, -v * x, -v * y, v};
        }
        for (int c = 0; c < 8; c++) {
            int b = c; for (int r = c + 1; r < 8; r++) if (Math.abs(a[r][c]) > Math.abs(a[b][c])) b = r;
            double[] t = a[c]; a[c] = a[b]; a[b] = t; double d = a[c][c]; if (Math.abs(d) < 1e-12) d = 1e-12;
            for (int k = c; k < 9; k++) a[c][k] /= d;
            for (int r = 0; r < 8; r++) if (r != c) { double m = a[r][c]; if (m != 0) for (int k = c; k < 9; k++) a[r][k] -= m * a[c][k]; }
        }
        double[] h = new double[9]; for (int i = 0; i < 8; i++) h[i] = a[i][8]; h[8] = 1;
        return h;
    }

    static void at(double[] h, double x, double y, double[] o) {
        double d = h[6] * x + h[7] * y + h[8];
        o[0] = (h[0] * x + h[1] * y + h[2]) / d; o[1] = (h[3] * x + h[4] * y + h[5]) / d;
    }

    static double dist(double[] a, double[] b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

    /** robust line q = m*p + b through mostly right points; returns {m, b, share of points on it} */
    static double[] fit(double[] p, double[] q, double tol) {
        int n = p.length; if (n == 0) return new double[]{0, 0, 0}; if (n == 1) return new double[]{0, q[0], 1};
        Random r = new Random(7); double bm = 0, bb = q[0]; int best = -1;
        for (int t = 0; t < 300; t++) {
            int i = r.nextInt(n), j = r.nextInt(n); if (p[i] == p[j]) continue;
            double m = (q[j] - q[i]) / (p[j] - p[i]), b = q[i] - m * p[i]; int c = 0;
            for (int k = 0; k < n; k++) if (Math.abs(q[k] - m * p[k] - b) < tol) c++;
            if (c > best) { best = c; bm = m; bb = b; }
        }
        double sp = 0, sq = 0, spp = 0, spq = 0; int c = 0;
        for (int k = 0; k < n; k++) if (Math.abs(q[k] - bm * p[k] - bb) < tol * 1.3) { sp += p[k]; sq += q[k]; spp += p[k] * p[k]; spq += p[k] * q[k]; c++; }
        double d = c * spp - sp * sp; if (c > 1 && Math.abs(d) > 1e-9) { bm = (c * spq - sp * sq) / d; bb = (sq - bm * sp) / c; }
        return new double[]{bm, bb, c / (double) n};
    }

    /** crossing of a level line y = m*x + b and an upright line x = k*y + c */
    static double[] cross(double[] lev, double[] up) {
        double y = (lev[0] * up[1] + lev[1]) / (1 - lev[0] * up[0]);
        return new double[]{up[0] * y + up[1], y};
    }

    static boolean convex(double[][] q) {
        double s = 0;
        for (int i = 0; i < 4; i++) {
            double[] a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; double z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
            if (z == 0 || s * z < 0) return false; s = z;
        }
        return true;
    }

    static double area(double[][] q) { double s = 0; for (int i = 0; i < 4; i++) { double[] a = q[i], b = q[(i + 1) % 4]; s += a[0] * b[1] - a[1] * b[0]; } return Math.abs(s) / 2; }
}
