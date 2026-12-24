package com.cleantv.excelaty.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Turns what was measured and read into the finished table: sizes in points, bold, alignment and borders. */
public final class Style {
    private Style() {}

    /** points for one pixel of the flat picture: writing of normal size is 11 points, a normal row about 15 */
    private static double scale(Grid g, Look l) {
        List<Double> rows = new ArrayList<>(), em = new ArrayList<>(); for (int i = 0; i + 1 < g.ys.length; i++) rows.add((double) g.ys[i + 1] - g.ys[i]);
        for (Look.Cell c : l.cells) if (c.box != null && !c.text.isEmpty() && c.text.indexOf('\n') < 0 && c.text.matches("[0-9]+")) em.add((c.box[3] - c.box[1] - (g.photo ? 2.5 : .5)) / .66); double body = Px.median(rows), e = em.size() >= 3 ? Px.median(em) : 0;
        if (e < .2 * body || e > 1.1 * body) { List<Double> hs = new ArrayList<>(); for (Look.Cell c : l.cells) if (c.box != null && c.text.indexOf('\n') < 0 && c.text.length() > 3) hs.add((c.box[3] - c.box[1]) / 1.02); e = hs.isEmpty() ? .7 * body : Px.median(hs); }
        return e / body > .55 && e / body < .95 ? 15 / body : 11 / e;
    }

    /** how high the writing of a text is, for letters of size 1 */
    private static double tall(String t) {
        double up = 0, down = 0; for (char c : t.toCharArray()) { double u, d = 0; if (c >= '0' && c <= '9' || c >= 'A' && c <= 'Z' || "bdfhklt%/()".indexOf(c) >= 0) u = .66; else if (c >= 'a' && c <= 'z') u = .48; else if (c >= 0x660 && c <= 0x669) u = c == 0x660 ? .3 : .6; else if ("اأإآلكطظلا".indexOf(c) >= 0) u = c == 'أ' || c == 'آ' ? .85 : .7; else if (Arabic.letter(c)) u = "تثنخذزشضغفق".indexOf(c) >= 0 ? .55 : .4; else u = 0;
            if ("gjpqy".indexOf(c) >= 0) d = .2; else if ("جحخعغيىئ".indexOf(c) >= 0) d = .28; else if ("ورزمسشصضنقلإبؤ".indexOf(c) >= 0) d = .2; up = Math.max(up, u); down = Math.max(down, d); } return up + down;
    }

    /** how much ink each letter leaves in ordinary writing, measured in many typefaces: a letter, then its ink in hundredths of the square of the letter height, counted from '@' */
    private static final String INK = ",B.B/H0S1L2O3O4Q5P6R7L8U9R:FBTCJDPKKLIMTNQOPPMRPSNTKUPWTaObRcLdReOfJgQhOiHkOlHmUnNoOpQrIsLtKuNwRyN\u0621D\u0622M\u0623J\u0624Q\u0625L\u0626O\u0627G\u0628J\u0629J\u062AJ\u062BJ\u062CO\u062DN\u062EN\u062FH\u0630J\u0631G\u0632I\u0633R\u0634S\u0635S\u0636T\u0637T\u0638T\u0639N\u063AO\u0641P\u0642Q\u0643P\u0644K\u0645N\u0646J\u0647P\u0648N\u0649J\u064AK\u0660B\u0661G\u0662K\u0663N\u0664M\u0665M\u0666I\u0667M\u0668M\u0669M-D+H%V(H)HAQEPFMGRHSIHJJQTVNXQYMZOjIqQvLxMzL\u066CB\u066BB\u066AL\u060CB";
    private static double ink(String t) { double n = 0; for (char c : t.toCharArray()) if (c > ' ') { int i = 0; while (i < INK.length() && INK.charAt(i) != c) i += 2; n += i < INK.length() ? (INK.charAt(i + 1) - '@') / 100.0 : .12; } return n; }

    public static Table make(Grid g, Look l) {
        int rows = g.ys.length - 1, cols = g.xs.length - 1; double k = scale(g, l); Table t = new Table(); t.w = new double[cols]; t.h = new double[rows]; for (int i = 0; i < cols; i++) t.w[i] = (g.xs[i + 1] - g.xs[i]) * k; for (int i = 0; i < rows; i++) t.h[i] = (g.ys[i + 1] - g.ys[i]) * k;
        List<Look.Cell> in = l.cells; int n = in.size(), ar = 0, all = 0; for (Look.Cell c : in) if (!c.text.isEmpty()) { all++; if (Arabic.any(c.text)) ar++; } t.rtl = ar > .3 * all;
        double[] size = new double[n], fat = new double[n]; List<Double> body = new ArrayList<>(); for (int i = 0; i < n; i++) { Look.Cell c = in.get(i); size[i] = 11; if (c.box == null || c.text.isEmpty()) continue; int ln = c.text.split("\n").length; double q = 0; for (String s : c.text.split("\n")) q = Math.max(q, tall(s)); double h = (c.box[3] - c.box[1] - (g.photo ? 2.5 : .5)); size[i] = q < .3 ? 0 : h / (q + (ln - 1) * 1.25); if (size[i] > 0 && c.text.length() > 1) body.add(size[i]); }
        double one = Px.median(body); if (one <= 0) one = 11 / k; for (int i = 0; i < n; i++) size[i] = in.get(i).text.isEmpty() || size[i] <= 0 ? 1 : size[i] / one; double[] own = size.clone();
        for (int i = 0; i < n; i++) { Look.Cell c = in.get(i); if (c.text.isEmpty()) continue; List<Double> v = new ArrayList<>(); for (int j = 0; j < n; j++) { Look.Cell d = in.get(j); if (!d.text.isEmpty() && d.r == c.r && d.rs == c.rs && d.fill == c.fill && d.cs == c.cs) v.add(own[j]); } double m = v.size() >= 3 ? Px.median(v) : own[i]; size[i] = m > .8 && m < 1.24 ? 1 : m; }
        // ----- bold: strokes thicker than the usual ones of this table
        boolean[] num = new boolean[n], bold = new boolean[n]; double[] wide = new double[n]; List<Double> dw = new ArrayList<>(), dn = new ArrayList<>(), dark = new ArrayList<>();
        for (int i = 0; i < n; i++) { Look.Cell c = in.get(i); if (c.box == null || c.text.isEmpty()) continue; num[i] = t.rtl ? !Arabic.any(c.text) : !c.text.matches("(?s).*\\p{L}.*"); double m = c.bright && g.photo && c.mass2 > 0 ? Math.sqrt(c.mass * c.mass2) : c.mass; wide[i] = c.len < 8 ? 0 : 2 * m / c.len / size[i]; double full = m / Math.max(.02, ink(c.text)) / (g.em * g.em * size[i] * size[i]); fat[i] = Math.pow(wide[i], .65) * Math.pow(full, .35);      // broad strokes, and much ink for these letters
            if (c.bright && g.photo) fat[i] /= .77 + Math.min(l.lift, .045) / .045 * .28; if (!c.bright) { (num[i] ? dn : dw).add(fat[i]); if (!num[i]) dark.add(wide[i]); } }
        double rw = thin(dw), rn = thin(dn), mid = dn.isEmpty() ? 0 : Px.median(dn); if (rn < .82 * rw && mid > 1.15 * rn && mid < 1.15 * rw) rn = mid; double ref = rw > 0 ? rw : rn; if (rw > 0 && rn > 0) { if (rn > 1.75 * rw) rn = 1.2 * rw; else if (rw > 1.5 * rn && dn.size() > 3) rw = rn; } if (rn == 0) rn = rw * 1.05; if (rw == 0) rw = rn; double pen = thin(dark); if (pen == 0) for (int i = 0; i < n; i++) if (num[i] && wide[i] > 0 && !in.get(i).bright) dark.add(wide[i]); if (pen == 0) pen = thin(dark);      // figures and words have strokes of their own; the English words of an Arabic table are drawn like its figures. A few pale figures (red ones, say) must not make all the others bold
        java.util.Map<Integer, Integer> hits = new java.util.HashMap<>(); int main = 0xFFFFFF; for (Look.Cell c : in) if (c.box != null && !c.bright) hits.merge(c.fill, 1, Integer::sum); for (java.util.Map.Entry<Integer, Integer> e : hits.entrySet()) if (e.getValue() > hits.getOrDefault(main, 0)) main = e.getKey();
        // white letters on a dark fill look thinner than they are, English ones among Arabic writing thicker
        double[] score = new double[n]; for (int i = 0; i < n; i++) if (fat[i] > 0) score[i] = ref > 0 ? fat[i] / (num[i] ? rn : rw) : 0;
        for (int i = 0; i < n; i++) if (fat[i] > 0) { Look.Cell c = in.get(i); double r = like(in, score, num, i, true), q = like(in, score, num, i, false), s = score[i], v = r == 0 ? q : q == 0 ? r : Math.abs(Math.log(r / 1.22)) > Math.abs(Math.log(q / 1.22)) ? r : q; if (v == 0) v = c.text.length() < 3 ? s * .93 : s; else if (Math.abs(Math.log(s / v)) > (c.text.length() < 3 ? .42 : g.photo ? .3 : .2)) v = s; bold[i] = v > 1.22 * (c.bright ? .93 : num[i] && c.text.matches("(?s).*\\p{L}.*") ? 1.12 : 1) * (1 + (c.fill == main ? .4 : .95) * (1 - l.clip)); if (ref == 0) bold[i] = c.bright || wide[i] / one > .17; }
        // ----- alignment
        String[] al = align(g, l, t.rtl);
        // ----- borders
        boolean pale = g.sheet; double[] heavy = heavy(g); double base = heavy[0];
        for (int i = 0; i < n; i++) {
            Look.Cell c = in.get(i); Table.Cell o = new Table.Cell(); o.r = c.r; o.c = c.c; o.rs = c.rs; o.cs = c.cs; o.text = c.text; o.right = c.right; o.fill = c.fill; o.ink = c.box == null ? 0 : c.ink; o.bold = bold[i]; o.size = Math.round(11 * size[i] * 2) / 2.0; if (o.size > 11 && o.size < 12) o.size = 12; o.al = al[i]; o.val = 'm'; o.doubt = c.doubt; o.wide = c.box == null ? 0 : (c.box[2] - c.box[0]) * k; o.box = new int[]{c.x0, c.y0, c.x1, c.y1}; o.ph = 'c';
            if (c.box != null) { double top = c.box[1] - c.y0, bot = c.y1 - c.box[3], h = c.y1 - c.y0, th = c.box[3] - c.box[1]; if (h > 2.1 * th && Math.abs(top - bot) > .35 * h) o.val = top < bot ? 't' : 'b'; }
            for (int s = 0; s < 4; s++) o.line[s] = pale ? 0 : 1; t.cells.add(o);
        }
        t.sheet = pale; if (!pale) edges(g, t, base, pen); return t;
    }

    /** the usual stroke of a table: the thinner of two clear groups, or all of them; 0 when nothing was written in dark */
    private static double thin(List<Double> v) {
        int n = v.size(); if (n == 0) return 0; double[] a = new double[n]; for (int i = 0; i < n; i++) a[i] = v.get(i); Arrays.sort(a); if (n < 4) return Px.median(a); double best = 0; int at = -1; for (int i = Math.max(n < 8 ? 1 : 2, n / 8); i < n - Math.max(0, n / 20); i++) { double lo = Px.median(Arrays.copyOf(a, i)), hi = Px.median(Arrays.copyOfRange(a, i, n)); double sl = 0; for (int q = 0; q < i; q++) sl += Math.abs(Math.log(a[q] / lo)); double sh = 0; for (int q = i; q < n; q++) sh += Math.abs(Math.log(a[q] / hi)); double d = Math.log(hi / lo) / (.05 + (sl + sh) / n); if (d > best) { best = d; at = i; } }
        return at > 0 && Px.median(Arrays.copyOfRange(a, at, n)) > 1.27 * Px.median(Arrays.copyOf(a, at)) ? Px.median(Arrays.copyOf(a, at)) : Px.median(a);
    }
    /** the middle score of cells that look alike in the same row or column */
    private static double like(List<Look.Cell> in, double[] s, boolean[] num, int i, boolean row) { Look.Cell c = in.get(i); List<Double> v = new ArrayList<>(); for (int j = 0; j < in.size(); j++) { Look.Cell d = in.get(j); if (s[j] > 0 && num[j] == num[i] && (row ? d.r == c.r && d.rs == c.rs : d.c == c.c && d.cs == c.cs) && d.fill == c.fill && d.ink == c.ink) v.add(s[j]); } return v.size() < 3 ? 0 : Px.median(v); }

    private static String[] align(Grid g, Look l, boolean rtl) {
        List<Look.Cell> in = l.cells; int n = in.size(), cols = g.xs.length - 1; String[] o = new String[n]; Arrays.fill(o, "center"); double[] a = new double[n], b = new double[n]; for (int i = 0; i < n; i++) { Look.Cell c = in.get(i); if (c.box == null) { a[i] = -1; continue; } a[i] = c.box[0] - c.x0; b[i] = c.x1 - c.box[2]; }
        for (int i = 0; i < n; i++) if (a[i] >= 0) { double w = in.get(i).x1 - in.get(i).x0, d = Math.abs(a[i] - b[i]); o[i] = d < Math.max(.12 * w, .35 * g.em) ? "center" : a[i] < b[i] ? "left" : "right"; }
        String[] r = o.clone(); for (int c = 0; c < cols; c++) for (int kind = 0; kind < 4; kind++) {          // one column, header and body apart, words and numbers apart: they share the edge that varies least
            List<Integer> id = new ArrayList<>(); int first = -1; for (int i = 0; i < n; i++) { Look.Cell q = in.get(i); if (q.c != c || q.cs != 1 || a[i] < 0) continue; if (first < 0) first = q.r; boolean head = q.r == first, num = q.text.matches("[-+0-9\u0660-\u0669.,/% :\u066B\u066C]+"); if ((head ? 2 : 0) + (num ? 1 : 0) == kind) id.add(i); } if (id.size() < 3) continue;
            double[] x = new double[id.size()], y = new double[x.length], z = new double[x.length], w = new double[x.length]; for (int i = 0; i < x.length; i++) { x[i] = a[id.get(i)]; y[i] = b[id.get(i)]; z[i] = (x[i] - y[i]) / 2; w[i] = in.get(id.get(i)).box[2] - in.get(id.get(i)).box[0]; }
            double sx = dev(x), sy = dev(y), sz = dev(z) + .02 * g.em, mz = Math.abs(Px.median(z)), wide = in.get(id.get(0)).x1 - in.get(id.get(0)).x0; String s; if (dev(w) < .12 * g.em) s = mz < Math.max(.08 * wide, .3 * g.em) ? "center" : Px.median(z) < 0 ? "left" : "right"; else if (sz <= Math.min(sx, sy) * 1.05 && mz < Math.max(.1 * wide, .5 * g.em)) s = "center"; else s = sx < sy ? "left" : "right"; for (int i : id) r[i] = s;
        }
        return r;
    }
    private static double dev(double[] v) { double m = Px.median(v); double[] d = new double[v.length]; for (int i = 0; i < d.length; i++) d[i] = Math.abs(v[i] - m); return Px.median(d); }

    // ---------- borders ----------
    private static double[] heavy(Grid g) { List<Double> v = new ArrayList<>(); for (int i = 0; i < g.xs.length; i++) v.add(g.heavy(false, i)); for (int i = 0; i < g.ys.length; i++) v.add(g.heavy(true, i)); List<Double> q = new ArrayList<>(); for (double d : v) if (d > 0) q.add(d); return new double[]{q.isEmpty() ? 0 : Px.median(q)}; }
    private static void edges(Grid g, Table t, double base, double stroke) {
        int rows = g.ys.length - 1, cols = g.xs.length - 1, all = !g.photo && base / g.em > .155 ? 2 : 1; double two = g.photo ? 0 : .155 * g.em, three = g.photo ? 0 : .245 * g.em;      // next to letters of this size a thin line never weighs that much
        int[] onH = new int[rows + 1], offH = new int[rows + 1], onV = new int[cols + 1], offV = new int[cols + 1];
        for (Table.Cell c : t.cells) for (int s = 0; s < 4; s++) {
            Grid.Edge e = g.edge(c.r, c.c, c.rs, c.cs, s); c.line[s] = !e.there ? 0 : base > 0 && e.weight > Math.max(2.6 * base, three) ? 3 : base > 0 && e.weight > Math.max(1.6 * base, two) ? Math.max(2, all) : all; c.tone[s] = g.photo ? grey(e.weight, stroke) : Tone.near(e.tone, g.photo ? 8 : 4); int at = s == 0 ? c.r : s == 1 ? c.c + c.cs : s == 2 ? c.r + c.rs : c.c; int[] n = e.there ? s % 2 == 0 ? onH : onV : s % 2 == 0 ? offH : offV; n[at]++;
        }
        if (g.photo) {                                                     // one missing piece in a full line is the photo's fault, and one table has one colour of lines
            List<Double> v = new ArrayList<>(); for (Table.Cell c : t.cells) for (int s = 0; s < 4; s++) if (c.line[s] > 0) v.add((double) (c.tone[s] & 255)); int tone = v.isEmpty() ? 0 : (int) Px.median(v); tone = tone < 0x50 ? 0 : tone < 0x98 ? 0x808080 : tone < 0xB4 ? 0xA6A6A6 : tone < 0xCC ? 0xBFBFBF : 0xD9D9D9;
            for (Table.Cell c : t.cells) for (int s = 0; s < 4; s++) { int at = s == 0 ? c.r : s == 1 ? c.c + c.cs : s == 2 ? c.r + c.rs : c.c, on = s % 2 == 0 ? onH[at] : onV[at], off = s % 2 == 0 ? offH[at] : offV[at]; if (c.line[s] == 0 && on > 4 * off) c.line[s] = 1; c.tone[s] = tone; }
        }
    }
    /** a black line one dot wide leaves about as much ink as a stroke of a letter; a paler one leaves less */
    private static int grey(double weight, double stroke) { if (stroke <= 0) return 0; double c = Math.min(1, weight / (.72 * stroke)); int v = c > .62 ? 0 : (int) Math.round(255 * Px.gam(1 - c)); return v << 16 | v << 8 | v; }
}
