package com.cleantv.excelaty.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/** Reads all cells of a table. */
public final class Page {
    public interface Step { void at(int done, int of); }

    private static final class Line { Look.Cell c; int y0, y1, x0, x1; List<Reader.Seen> seen = new ArrayList<>(); String text = ""; double sure; boolean foot; }

    private final Grid g; private final Look l; private final Reader rd; private final List<Line> all = new ArrayList<>();
    private Page(Grid g, Look l, Reader rd) { this.g = g; this.l = l; this.rd = rd; }

    public static void read(Grid g, Look l, Reader rd, Step s) throws Exception { Page p = new Page(g, l, rd); p.split(); p.look(s); p.settle(); }

    /** for the checks: a mistake in the code must show, instead of leaving one cell to the user */
    static boolean strict = Boolean.getBoolean("strict");

    // ---------- lines of writing inside a cell ----------
    private void split() {
        List<Double> hs = new ArrayList<>(); for (Look.Cell c : l.cells) if (c.box != null) hs.add((double) c.box[3] - c.box[1]); double one = Math.max(g.em, Px.median(hs));
        for (Look.Cell c : l.cells) {
            if (c.box == null) continue; int w = c.ix1 - c.ix0, a = c.box[1] - c.iy0, b = c.box[3] - c.iy0; List<int[]> t = new ArrayList<>(); part(c, w, a, b, one, t);
            for (int[] y : t) { int x0 = w, x1 = 0; for (int r = y[0]; r < y[1]; r++) for (int x = 0; x < w; x++) if (c.mask[r * w + x] == 1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); } if (x1 <= x0) continue; Line n = new Line(); n.c = c; n.x0 = c.ix0 + x0; n.x1 = c.ix0 + x1; n.y0 = c.iy0 + y[0]; n.y1 = c.iy0 + y[1]; all.add(n); }
        }
    }
    private void part(Look.Cell c, int w, int a, int b, double one, List<int[]> o) {
        int h = b - a; if (h < 1.65 * Math.min(one, 1.35 * g.em)) { o.add(new int[]{a, b}); return; } double[] n = new double[h]; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) n[y] += c.mask[(a + y) * w + x]; n = soft(n, Math.max(1, (int) (.08 * g.em))); double top = Px.pct(n, .9);
        int k = Math.max(2, (int) Math.round(h / (1.35 * Math.min(one, 1.2 * g.em)))), at = -1; double low = 1e9; for (int y = (int) (.5 * g.em); y < h - .5 * g.em; y++) { double m = y * k / (double) h, off = Math.abs(m - Math.round(m)), v = n[y] / Math.max(1, top) + .5 * off; if (Math.round(m) < 1 || Math.round(m) >= k) continue; if (v < low) { low = v; at = y; } }
        double up = 0, down = 0; for (int y = 0; y < h; y++) if (y < at) up = Math.max(up, n[y]); else down = Math.max(down, n[y]); if (at >= 0 && n[at] > .1 * Math.max(up, down) && Math.min(up, down) < .45 * Math.max(up, down)) at = -1;      // tails of the letters are not a second line
        if (at < 0 || low > .42) { o.add(new int[]{a, b}); return; } part(c, w, a, a + at, one, o); part(c, w, a + at, b, one, o);
    }
    private static double[] soft(double[] n, int r) { double[] o = new double[n.length]; for (int i = 0; i < n.length; i++) { double s = 0; int c = 0; for (int k = Math.max(0, i - r); k <= Math.min(n.length - 1, i + r); k++) { s += n[k]; c++; } o[i] = s / c; } return o; }

    // ---------- the reader ----------
    private static final double[][] SHOT = {{0, .15, 0}, {0, .3, 1}, {.7, .2, 0}}, PHOTO = {{1, .3, 0}, {1, .15, 1}, {1.8, .15, 0}, {0, .3, 1}, {2.6, .3, 0}, {2.6, .15, 1}};

    private void look(Step s) throws Exception {
        AtomicInteger done = new AtomicInteger(), next = new AtomicInteger(); final Throwable[] bad = new Throwable[1]; int n = all.size(); if (s != null) s.at(0, n); Thread[] t = new Thread[Math.max(1, Math.min(Px.cores, n))];
        for (int i = 0; i < t.length; i++) { t[i] = new Thread(() -> { for (int q; bad[0] == null && (q = next.getAndIncrement()) < n; ) try { one(all.get(q)); int d = done.incrementAndGet(); if (s != null) synchronized (done) { s.at(d, n); } } catch (Throwable e) { bad[0] = e; } }); t[i].start(); }
        for (Thread q : t) q.join(); if (bad[0] instanceof Error) throw (Error) bad[0]; if (bad[0] != null) throw (Exception) bad[0];
    }
    private void one(Line n) throws Exception {
        double[][] ways = g.photo ? PHOTO : SHOT; Look.Cell c = n.c; int h = n.y1 - n.y0;
        for (int i = 0; i < ways.length; i++) {
            double[] z = ways[i]; int p = (int) (z[1] * h) + 2; Reader.Strip s = Reader.Strip.cut(g.flat, c, n.x0 - p, Math.max(c.iy0, n.y0 - p), n.x1 + p, Math.min(c.iy1, n.y1 + p)).blur(z[0]); if (z[2] == 1) s = s.plain(c.bright, true); n.seen.add(rd.read(s));
            if (i == 1) { Reader.Seen a = n.seen.get(0), b = n.seen.get(1); if (a.text().equals(b.text()) && Math.min(a.least(), b.least()) > (g.photo ? .8 : .7)) break; }
        }
    }

    // ---------- choosing between the readings ----------
    /** one way to read a line: the letters as seen, how much speaks for them, and the reading they come from */
    private static final class Vote { String s; double w; Reader.Seen from; double best; boolean more; }
    private static final double MORE = Double.parseDouble(System.getProperty("more", "1.7"));
    /** the same letters with more gaps, and every word that comes out is a known one */
    private static boolean gaps(String a, String b) { if (a.length() <= b.length() || !a.replace(" ", "").equals(b.replace(" ", ""))) return false; for (String x : Arabic.typed(a).split(" ")) if (Arabic.any(x) && !Words.known(x)) return false; return true; }
    /** the same writing with one or two letters or digits more: the reader skips letters far more often than it makes some up */
    private static boolean full(String a, String b) {
        int n = a.length() - b.length(); if (n < 1 || n > 2 || b.isEmpty()) return false; int j = 0; for (int i = 0; i < a.length(); i++) if (j < b.length() && a.charAt(i) == b.charAt(j)) j++; else if (!Character.isLetterOrDigit(a.charAt(i)) || i - j >= n) return false; return j == b.length();
    }

    private void settle() throws Exception {
        Map<String, Integer> often = new HashMap<>(); List<List<Vote>> votes = new ArrayList<>();
        for (Line n : all) {
            Map<String, Vote> m = new HashMap<>(); double sum = 0; for (Reader.Seen s : n.seen) { String t = first(n, Arabic.norm(s.text())); double w = Math.max(.02, s.least()); sum += w; Vote v = m.get(t); if (v == null) { v = new Vote(); v.s = t; m.put(t, v); } v.w += w; if (w > v.best) { v.best = w; v.from = s; } }
            for (Vote v : m.values()) if (Arabic.any(v.s)) { String[] w = Arabic.norm(Arabic.typed(v.s)).split(" "); for (String x : w) if (Arabic.any(x) && !Words.known(x) && !(x.endsWith("ى") && Words.known(x.substring(0, x.length() - 1) + 'ي'))) v.w *= .6; }
            for (Vote v : m.values()) for (Vote u : m.values()) if (full(v.s, u.s) || gaps(v.s, u.s)) { v.more = true; break; } for (Vote v : m.values()) if (v.more) v.w *= MORE;
            List<Vote> o = new ArrayList<>(m.values()); Collections.sort(o, (a, b) -> Double.compare(b.w, a.w)); votes.add(o); if (o.isEmpty()) continue; Vote v = o.get(0); sum = 0; for (Vote q : o) sum += q.w; double share = v.w / Math.max(1e-6, sum), mean = 0; for (Reader.Seen q : n.seen) if (first(n, Arabic.norm(q.text())).equals(v.s)) mean += q.least() / count(n, v.s); n.sure = share * Math.min(1, mean); n.text = v.s; if (n.sure > .85) for (String w : Arabic.typed(v.s).split(" ")) often.merge(w, 1, Integer::sum);
        }
        int cols = g.xs.length - 1; boolean[] number = new boolean[cols], person = new boolean[cols];
        for (int k = 0; k < cols; k++) { int num = 0, txt = 0, per = 0, two = 0; for (Line n : all) if (n.c.c == k && n.c.cs == 1 && n.text.length() > 0) { int d = 0, e = 0; for (char q : n.text.toCharArray()) if (Arabic.digit(q)) d++; else if (Character.isLetter(q)) e++; if (d > 0 && e == 0) num++; else txt++; String[] w = Arabic.typed(n.text).split(" "); if (w.length >= 2 && Arabic.any(n.text)) { two++; for (String q : w) if (Words.name(q)) { per++; break; } } } number[k] = num >= 3 && num >= .75 * (num + txt); person[k] = two >= 3 && per >= .5 * two; }
        for (int i = 0; i < all.size(); i++) { Line n = all.get(i); if (votes.get(i).isEmpty()) continue; try { choose(n, votes.get(i), often, n.c.cs == 1 && number[n.c.c], n.c.cs == 1 && person[n.c.c]); } catch (RuntimeException e) { if (strict) throw e; n.text = Arabic.norm(Arabic.typed(votes.get(i).get(0).s)); n.sure = .3; } }
        for (Line n : all) n.text = lone(n.text); numbers(number); count(cols, votes); Map<Look.Cell, StringBuilder> t = new HashMap<>(); for (Line n : all) { StringBuilder b = t.get(n.c); if (b == null) { t.put(n.c, b = new StringBuilder()); n.c.sure = 1; } if (n.text.isEmpty()) continue; if (b.length() > 0) b.append('\n'); b.append(n.text); n.c.sure = Math.min(n.c.sure, n.sure); }
        for (Map.Entry<Look.Cell, StringBuilder> e : t.entrySet()) { Look.Cell c = e.getKey(); c.text = e.getValue().toString(); if (c.text.isEmpty()) c.sure = 0; c.doubt = c.sure < (g.photo ? .6 : .5); }
    }
    private int count(Line n, String t) { int k = 0; for (Reader.Seen s : n.seen) if (first(n, Arabic.norm(s.text())).equals(t)) k++; return k; }

    /** a number whose first 1 stands on the border: only its foot is left, which looks like an L */
    private String first(Line n, String t) {
        if (t.length() < 3 || FOOT.indexOf(t.charAt(0)) < 0 || !digits(t.substring(1)) || t.indexOf(' ') >= 0 || n.x0 > n.c.sx0 + .15 * g.em) return t; Look.Cell c = n.c; int w = c.ix1 - c.ix0, x = n.x0 - c.ix0, end = n.x1 - c.ix0; int[] a = {9999, -1}, b = {9999, -1}; boolean in = true, on = false;
        for (; x < end; x++) { boolean ink = false; for (int y = n.y0 - c.iy0; y < n.y1 - c.iy0; y++) if (c.mask[y * w + x] == 1) { ink = true; int[] q = in ? a : b; q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y); } if (ink) on = true; else if (on) in = false; }
        double h = b[1] - b[0]; if (a[1] < 0 || h <= 0 || Math.abs(a[1] - b[1]) > .15 * h || a[0] < b[0] - .15 * h) return t; n.foot = true; char d = t.charAt(1); return (d >= 0x660 && d <= 0x669 ? "\u0661" : "1") + t.substring(1);
    }

    private void choose(Line n, List<Vote> v, Map<String, Integer> often, boolean number, boolean person) {
        Vote top = v.get(0); if (number && !digits(top.s)) for (Vote q : v) if (digits(q.s) && q.w > .2 * top.w) { top = q; n.sure = Math.min(n.sure, .5); break; }
        String[] w = top.s.split(" "); Reader.Seen f = top.from; int at = 0; double low = 1; boolean same = plain(f).equals(top.s); StringBuilder b = new StringBuilder(); int pos = 0;
        for (int i = 0; i < w.length; i++) {
            if (i > 0) { b.append(' '); pos++; } String s = w[i]; if (!Arabic.any(s) || !same) { b.append(s); pos += s.length(); continue; } char[] c = s.toCharArray(); int len = c.length, start = pos; pos += len; int[] idx = new int[len]; for (int k = 0; k < len; k++) idx[k] = place(f, start + k);
            String typed = new StringBuilder(s).reverse().toString(), pick = typed;
            if (Arabic.letter(c[0])) {
                char e = c[0]; double pe = p(f, idx[0], e), pa = p(f, idx[0], 'ى'), py = p(f, idx[0], 'ي');
                if (e == 'ى' && !Words.maq(typed) && (pe < .93 || py > .03) || typed.equals("على") && person && (pe < .97 || py > .01)) pick = typed.substring(0, len - 1) + 'ي'; else if (e == 'ي' && Words.maq(typed.substring(0, len - 1) + 'ى') && !Words.known(typed) && (pe < .9 || pa > .05)) pick = typed.substring(0, len - 1) + 'ى';
            }
            if (!Words.known(pick) && len > 2) {                                    // a known word, or one read clearly elsewhere in this table, that the reader itself also thought of
                String[] best = {null}; double[] bs = {0}; char[] q = pick.toCharArray(); find(f, idx, q, pick.toCharArray(), 0, 1, 0, often, best, bs, new int[]{4000}); if (best[0] != null) { pick = best[0]; if (bs[0] < .3) n.sure = Math.min(n.sure, .7); else n.sure = Math.max(n.sure, .75); }
            }
            boolean ok = Words.known(pick) || often.getOrDefault(pick, 0) > 1; double least = 1; for (int k = 0; k < len; k++) { char x = pick.charAt(len - 1 - k); if (x == c[k] && !(k == 0 && (x == 'ي' || x == 'ى'))) least = Math.min(least, p(f, idx[k], x)); } if (!ok) low = Math.min(low, least);
            b.append(new StringBuilder(pick).reverse());
        }
        n.text = Arabic.norm(Arabic.typed(b.toString())); StringBuilder gaps = new StringBuilder(); for (String x : n.text.split(" ")) gaps.append(gaps.length() > 0 ? " " : "").append(Arabic.any(x) ? Words.apart(x) : x); if (gaps.length() > n.text.length()) { n.text = gaps.toString(); n.sure = Math.min(n.sure, .7); } if (low < .5) n.sure = Math.min(n.sure, low + .15);
    }
    private static final String ALEF = "\u0627\u0623\u0625\u0622";
    /** tries the reader's other ideas for its unsure letters until a known word comes out */
    private static void find(Reader.Seen f, int[] idx, char[] q, char[] was, int k, double z, int changed, Map<String, Integer> often, String[] best, double[] bs, int[] left) {
        int len = q.length; if (left[0]-- < 0 || z < .004) return; if (k == len) { if (changed == 0) return; String w = new String(q); int o = often.getOrDefault(w, 0); if ((Words.known(w) || o > 1) && z * (1 + Math.min(3, o)) > bs[0]) { bs[0] = z * (1 + Math.min(3, o)); best[0] = w; } return; }
        find(f, idx, q, was, k + 1, z, changed, often, best, bs, left); int i = idx[len - 1 - k]; if (i < 0 || changed > 2) return; double t = p(f, i, was[k]); boolean alef = ALEF.indexOf(was[k]) >= 0; if (t > (alef ? .985 : .93)) return;
        for (int e = 0; e < f.alt[i].length; e++) { int x = f.alt[i][e]; if (x == was[k] || x > 0xFFFF || !Arabic.letter(x) || f.altp[i][e] < (alef && ALEF.indexOf(x) >= 0 ? .004 : .012)) continue; String y = Arabic.norm(String.valueOf((char) x)); if (y.length() != 1) continue; q[k] = y.charAt(0); find(f, idx, q, was, k + 1, z * f.altp[i][e] / Math.max(.02, t), changed + 1, often, best, bs, left); q[k] = was[k]; }
    }
    /** an alef standing alone beside a word is no word but the number one, and a lone upright bar at either end is a piece of the border */
    private static String lone(String t) {
        if (t.indexOf(' ') < 0) return t; String[] w = t.split(" "); int a = 0, b = w.length; boolean latin = false; for (String x : w) if (x.length() > 1) for (char c : x.toCharArray()) latin |= c < 0x250 && Character.isLetter(c);
        while (b - a > 1 && bar(w[a], latin)) a++; while (b - a > 1 && bar(w[b - 1], latin)) b--; StringBuilder o = new StringBuilder(); for (int i = a; i < b; i++) o.append(i > a ? " " : "").append(b - a > 1 && w[i].equals("\u0627") ? "\u0661" : w[i]); return o.toString();
    }
    private static boolean bar(String x, boolean latin) { return x.length() == 1 && ("[]|".indexOf(x.charAt(0)) >= 0 || !latin && "Il!".indexOf(x.charAt(0)) >= 0); }
    private static boolean digits(String s) { boolean any = false; for (char c : s.toCharArray()) { if (Arabic.digit(c)) any = true; else if (Character.isLetter(c)) return false; } return any; }
    private static String plain(Reader.Seen s) { return s.text(); }
    private static int place(Reader.Seen s, int i) { return i < s.ch.length ? i : s.ch.length - 1; }
    private static double p(Reader.Seen s, int i, int c) { if (i < 0) return 0; for (int k = 0; k < s.alt[i].length; k++) if (s.alt[i][k] == c || c == 'ي' && s.alt[i][k] == 'ی') return s.altp[i][k]; return 0; }

    private static final String EAST = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669", FOOT = "L[|Il!", LIKE = "0123456789IlL|oOV.A^vrEPq'\"`!i, /-:%\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669\u066B\u066C";
    /** the digits of a table are nearly always of one kind: what looks like a number is read once more with only those digits in mind */
    private void numbers(boolean[] number) throws Exception {
        double east = 0, west = 0; for (Line n : all) for (char c : n.text.toCharArray()) if (c >= 0x660 && c <= 0x669) east += n.sure; else if (c >= '0' && c <= '9') west += n.sure; if (east + west == 0) return; boolean e = east > .8 * west; String only = (e ? EAST + "/-.:%\u066B\u066C, " : "0123456789/-.:%, ") + "+";
        for (Line n : all) {
            if (n.foot && digits(n.text)) { n.sure = Math.min(n.sure, .55); continue; } if (n.text.isEmpty()) continue; boolean like = true, pure = true; for (char c : n.text.toCharArray()) { like &= LIKE.indexOf(c) >= 0; pure &= only.indexOf(c) >= 0; } boolean col = n.c.cs == 1 && number[n.c.c]; if (!like || pure && n.sure > .9 || !e && !col && !pure) continue; if (e && !col && !pure && n.text.length() > 1 && n.sure > .9) continue;
            Look.Cell c = n.c; int h = n.y1 - n.y0; Map<String, Double> v = new HashMap<>(); double sum = 0; for (double[] z : g.photo ? new double[][]{{1, .3, 0}, {1, .15, 1}, {1.8, .3, 0}} : new double[][]{{0, .15, 0}, {0, .3, 1}, {.7, .2, 0}}) { int p = (int) (z[1] * h) + 2; Reader.Strip s = Reader.Strip.cut(g.flat, c, n.x0 - p, Math.max(c.iy0, n.y0 - p), n.x1 + p, Math.min(c.iy1, n.y1 + p)).blur(z[0]); if (z[2] == 1) s = s.plain(c.bright, true); Reader.Seen r = rd.read(s, only); String t = Arabic.norm(r.text()); double w = Math.max(.02, r.least()); sum += w; v.merge(t, w, Double::sum); }
            String best = ""; double b = 0; for (Map.Entry<String, Double> q : v.entrySet()) if (q.getValue() > b) { b = q.getValue(); best = q.getKey(); } if (best.isEmpty()) continue; if (e) { StringBuilder t = new StringBuilder(best); if (t.length() > 1) for (int i = 0; i < t.length(); i++) if (t.charAt(i) == '.' && (i == t.length() - 1 || i == 0)) t.setCharAt(i, '\u0660'); if (t.length() > 1 && t.charAt(0) == '/') t.setCharAt(0, '\u0661'); best = t.toString(); } double sure = b / sum * Math.min(1, b / 2); if (!best.equals(n.text)) { n.text = best; n.sure = Math.min(.9, sure); } else n.sure = Math.max(n.sure, sure);
        }
    }

    /** a column that counts 1, 2, 3 … tells what its unclear numbers must be, and it is headed by the usual «ت» */
    private void count(int cols, List<List<Vote>> votes) {
        for (int k = 0; k < cols; k++) {
            List<Integer> id = new ArrayList<>(); for (int i = 0; i < all.size(); i++) if (all.get(i).c.c == k && all.get(i).c.cs == 1 && all.get(i).c.rs == 1) id.add(i); if (id.size() < 4) continue; Map<Integer, Integer> off = new HashMap<>(); for (int i : id) { Integer v = value(all.get(i).text); if (v != null) off.merge(v - all.get(i).c.r, 1, Integer::sum); }
            int o = 0, n = 0; for (Map.Entry<Integer, Integer> e : off.entrySet()) if (e.getValue() > n) { n = e.getValue(); o = e.getKey(); } if (n < 3 || n < .7 * (id.size() - 1)) continue; boolean east = false; for (int i : id) for (char c : all.get(i).text.toCharArray()) if (c >= 0x660 && c <= 0x669) east = true;
            for (int i : id) { Line q = all.get(i); Integer v = value(q.text); int want = q.c.r + o; if (v != null && v == want) { q.sure = Math.max(q.sure, .95); continue; } String t = String.valueOf(want); if (east) { StringBuilder b = new StringBuilder(); for (char c : t.toCharArray()) b.append((char) (c - '0' + 0x660)); t = b.toString(); }
                if (want > 0 && q.sure < .8 && (v != null || q.text.length() <= t.length() + 1) && want >= 1 && !(want == 0)) { boolean near = false; for (Vote z : votes.get(i)) near |= z.s.equals(t); if (near || v != null && q.text.length() == t.length()) { q.text = t; q.sure = near ? .9 : .6; } }
                else if (q.text.length() == 1 && !Arabic.digit(q.text.charAt(0)) && q.sure < .97) { boolean ta = q.text.equals("ت") || q.text.equals("U") || q.text.equals("ب") || q.text.equals("ث") || q.text.equals("ن"); for (Vote z : votes.get(i)) ta |= z.s.equals("ت"); if (ta && want <= 0) { q.text = "ت"; q.sure = Math.max(q.sure, .85); } } }
        }
    }
    private static Integer value(String s) { if (s.isEmpty() || s.length() > 5) return null; int v = 0; for (char c : s.toCharArray()) { if (!Arabic.digit(c)) return null; v = v * 10 + (c >= 0x660 ? c - 0x660 : c - '0'); } return v; }
}
