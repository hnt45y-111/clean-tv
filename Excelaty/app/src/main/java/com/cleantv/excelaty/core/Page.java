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

    private static final class Line { Look.Cell c; int y0, y1, x0, x1, lo, hi; List<Reader.Seen> seen = new ArrayList<>(); List<Idea> ideas = new ArrayList<>(); String text = ""; double sure; boolean right; Digits.Seen num; Digits.Text own; }
    /** one way to read a line: what is seen from left to right, how likely it is for the reader of letters (t) and for the reader of numbers (m), what speaks for it altogether (w), in how many of the readings it is there (q), and the reading its letters come from */
    private static final class Idea { String s; double t, m, w, q; Reader.Seen from; }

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
            for (int[] y : t) { int x0 = w, x1 = 0; for (int r = y[0]; r < y[1]; r++) for (int x = 0; x < w; x++) if (c.mask[r * w + x] == 1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); } if (x1 <= x0) continue; Line n = new Line(); n.c = c; n.x0 = c.ix0 + x0; n.x1 = c.ix0 + x1; n.y0 = c.iy0 + y[0]; n.y1 = c.iy0 + y[1]; n.lo = y == t.get(0) ? c.iy0 : n.y0; n.hi = y == t.get(t.size() - 1) ? c.iy1 : n.y1; all.add(n); }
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
    /** how a line is prepared: made softer by so much, and 1 for plain dark on white */
    private static final double[][] SHOT = {{0, 0}, {0, 1}, {.7, 0}}, PHOTO = {{1, 0}, {1, 1}, {1.8, 0}, {0, 1}, {2.6, 0}, {2.6, 1}};

    private void look(Step s) throws Exception {
        AtomicInteger done = new AtomicInteger(), next = new AtomicInteger(); final Throwable[] bad = new Throwable[1]; int n = all.size(); if (s != null) s.at(0, n); Thread[] t = new Thread[Math.max(1, Math.min(Px.cores, n))];
        for (int i = 0; i < t.length; i++) { t[i] = new Thread(() -> { for (int q; bad[0] == null && (q = next.getAndIncrement()) < n; ) try { one(all.get(q)); int d = done.incrementAndGet(); if (s != null) synchronized (done) { s.at(d, n); } } catch (Throwable e) { bad[0] = e; } }); t[i].start(); }
        for (Thread q : t) q.join(); if (bad[0] instanceof Error) throw (Error) bad[0]; if (bad[0] != null) throw (Exception) bad[0];
    }
    private void one(Line n) throws Exception {
        double[][] ways = g.photo ? PHOTO : SHOT; Look.Cell c = n.c; int h = n.y1 - n.y0;
        if (n.x1 - n.x0 < 14 * g.em && h < 2 * g.em) { n.num = rd.digits.read(Digits.strip(g.flat, c, n.x0, n.y0, n.x1, n.y1, g.em, n.lo, n.hi)); Digits.Text t = n.num.text(1, 1); if (t.sure > CLEAR && clear(t.s)) { think(n); return; } }      // a clear number needs no second look
        for (int i = 0; i < ways.length; i++) {
            n.seen.add(rd.read(piece(n, ways[i]))); if (i == 1) { Reader.Seen a = n.seen.get(0), b = n.seen.get(1); if (a.text().equals(b.text()) && Math.min(a.least(), b.least()) > (g.photo ? .8 : .7)) break; }
        }
        think(n); for (Reader.Seen s : n.seen) s.p = null;
    }

    /** collects every idea of both readers and weighs each of them against all readings of the line */
    private void think(Line n) {
        Map<String, Reader.Seen> m = new java.util.LinkedHashMap<>(); for (Reader.Seen s : n.seen) { String t = s.text().trim(); if (t.isEmpty()) continue; Reader.Seen o = m.get(t); if (o == null || s.least() > o.least()) m.put(t, s); }
        if (n.num != null) for (double[] k : KINDS) { Digits.Text t = n.num.text(k[0], k[1]); if (pure(t)) { if (!m.containsKey(t.s)) m.put(t.s, null); } else if (t.s.length() > 1) for (String x : new ArrayList<>(m.keySet())) { String y = mixed(x, t.s); if (y != null && !m.containsKey(y)) m.put(y, null); } }
        for (String t : new ArrayList<>(m.keySet())) for (String v : apart(t)) if (!m.containsKey(v)) m.put(v, null); for (String t : new ArrayList<>(m.keySet())) for (String v : twins(t)) if (!m.containsKey(v)) m.put(v, null);
        for (Map.Entry<String, Reader.Seen> e : m.entrySet()) n.ideas.add(weigh(n, e.getKey(), e.getValue())); if (n.ideas.isEmpty()) return;
        Idea top = n.ideas.get(0); for (Idea v : n.ideas) if (v.w > top.w) top = v; int left = 40;         // the beginning may be right in one reading and the end in another
        for (Idea v : new ArrayList<>(n.ideas)) { String[] x = v.s.split(" "); if (v == top || x.length < 2 || x.length != top.s.split(" ").length) continue; for (int i = 0; i < x.length && left > 0; i++) { String[] y = top.s.split(" "); if (y[i].equals(x[i])) continue; y[i] = x[i]; String z = String.join(" ", y); if (m.containsKey(z)) continue; left--; m.put(z, null); Idea q = weigh(n, z, null); n.ideas.add(q); if (q.w > top.w) top = q; } }
        words(n, m, top);
    }
    /** a word that nobody knows, although one letter more, less or other makes a known one: that one is weighed too */
    private void words(Line n, Map<String, Reader.Seen> m, Idea top) {
        if (n.seen.isEmpty()) return; int left = 160;
        for (int i = top.s.indexOf(' '); i > 0; i = top.s.indexOf(' ', i + 1)) {                             // a gap inside a word: «ار شيف»
            String z = top.s.substring(0, i) + top.s.substring(i + 1); if (odd(z) >= odd(top.s) || m.containsKey(z)) continue; m.put(z, null); Idea q = weigh(n, z, null); n.ideas.add(q); if (q.w - odd(z) > top.w - odd(top.s)) { top = q; i = Math.max(0, i - 1); }
        }
        double now = top.w - odd(top.s);
        for (int guard = 0, from = 0; guard < 8; guard++) {
            java.util.regex.Matcher w = WORD.matcher(top.s); if (!w.find(from)) return; from = w.end(); String was = new StringBuilder(w.group()).reverse().toString(); if (was.length() == 2 ? !Words.scrap(was) : Words.fine(was)) continue; Idea best = null; double most = now; List<String> all = new ArrayList<>(Words.halves(was)); all.addAll(Words.near(was));
            for (String k : all) { String z = top.s.substring(0, w.start()) + new StringBuilder(k).reverse() + top.s.substring(w.end()); if (m.containsKey(z) || left-- <= 0) continue; m.put(z, null); Idea q = weigh(n, z, null); if (q.w < top.w - 6) continue; n.ideas.add(q); if (q.w - odd(q.s) > most) { most = q.w - odd(q.s); best = q; } }
            if (best != null) { from += best.s.length() - top.s.length(); top = best; now = most; }
        }
    }
    private static final java.util.regex.Pattern WORD = java.util.regex.Pattern.compile("[\u0621-\u064A]{2,}");
    private static final double ODD = 2;
    /** what the unknown words of a text count against it */
    private static double odd(String s) { double w = 0; if (Arabic.any(s)) { java.util.regex.Matcher m = WORD.matcher(s); while (m.find()) { String x = new StringBuilder(m.group()).reverse().toString(); if (x.length() == 2) w += Words.scrap(x) ? 1 : 0; else if (!Words.fine(x)) w += ODD; } } return w; }

    /** a five and a heh, a one and an alef or a bar are the same stroke in many fonts: such a letter all alone among numbers is a number */
    private static List<String> twins(String s) {
        List<String> o = new ArrayList<>(); if (s.length() == 1) { if (BARS.indexOf(s.charAt(0)) >= 0) { o.add("1"); o.add("\u0661"); } if (HEH.indexOf(s.charAt(0)) >= 0) o.add("\u0665"); return o; }
        char[] c = s.toCharArray(); boolean any = false; for (int i = 0; i < c.length; i++) if (HEH.indexOf(c[i]) >= 0 && free(s, i)) { c[i] = '\u0665'; any = true; } if (any) o.add(new String(c));
        java.util.regex.Matcher m = ALONE.matcher(s); while (m.find() && o.size() < 12) { char x = m.group().charAt(0); String t = x == '\u0627' ? LATIN.matcher(s).find() ? "I" : "1\u0661" : x == '\u0648' ? "9\u0669" : x == '\u0645' ? "\u0662" : x == '9' || x == '\u0669' ? "\u0648" : ""; for (char k : t.toCharArray()) o.add(s.substring(0, m.start()) + k + s.substring(m.end())); }
        if (JOINED.matcher(s).find()) { o.add(JOINED.matcher(s).replaceAll("\u0644 1")); o.add(JOINED.matcher(s).replaceAll("\u0644 \u0661")); } if (TIGHT.matcher(s).find()) o.add(TIGHT.matcher(s).replaceAll("$1 $2")); if (UNIT.matcher(s).find() && BARE.matcher(s).find()) o.add(BARE.matcher(s).replaceAll("$1/$2")); if (FEE.matcher(s).find()) o.add(FEE.matcher(s).replaceAll("\u064A\u0641")); return o;
    }
    private static final String A = "[\u0621-\u064A]", ONE = "(?<!" + A + ")" + A + "(?!" + A + ")", D = "[0-9\u0660-\u0669]";
    /** a letter or a nine all alone beside a slash or a dot · Latin letters */
    private static final java.util.regex.Pattern ALONE = java.util.regex.Pattern.compile("(?<![0-9\u0660-\u0669\u0621-\u064A])[\u0627\u0648\u06459\u0669](?![0-9\u0660-\u0669\u0621-\u064A])(?:(?=[/.])|(?<=[/.].))"), LATIN = java.util.regex.Pattern.compile("[A-Za-z]");
    /** units as they are seen, written like «ف/١ ل/١٧»: the one and the letter after it taken for «ال» · the gap between them not seen · a letter, a slash and a number · the same without its slash · a letter and another letter · «في» without its last letter */
    private static final java.util.regex.Pattern JOINED = java.util.regex.Pattern.compile("(?<=/)\u0644\u0627(?=/)"), TIGHT = java.util.regex.Pattern.compile("(?<=/)(" + A + ")(" + D + "+)(?=/)"), UNIT = java.util.regex.Pattern.compile(D + "/" + ONE), BARE = java.util.regex.Pattern.compile("(" + D + ")(" + ONE + ")"), PAIR = java.util.regex.Pattern.compile(ONE + "/" + ONE), FEE = java.util.regex.Pattern.compile("(?<![^ ])\u0641(?![^ ])(?=.*" + A + "{3}|(?<=" + A + "{3} .))");
    /** beside a digit or a slash, and beside no letter */
    private static boolean free(String s, int i) { char a = i > 0 ? s.charAt(i - 1) : ' ', b = i + 1 < s.length() ? s.charAt(i + 1) : ' '; return !Character.isLetter(a) && !Character.isLetter(b) && (Arabic.digit(a) || Arabic.digit(b) || "/-:.".indexOf(a) >= 0 || "/-:.".indexOf(b) >= 0); }
    private static final String BARS = "Il|!\u0627", HEH = "\u0647\u0629";

    /** a dot, a comma and a colon between digits are only a few pixels: the same number with each of the others */
    private static List<String> apart(String s) {
        List<String> o = new ArrayList<>(); int n = 0, last = -1; char[] c = s.toCharArray(); for (int i = 1; i + 1 < c.length; i++) if (POINT.indexOf(c[i]) >= 0 && Arabic.digit(c[i - 1]) && Arabic.digit(c[i + 1])) { n++; last = i; } if (n == 0 || n > 4) return o;
        for (char k : new char[]{',', '.', ':'}) { char[] q = c.clone(); for (int i = 1; i + 1 < c.length; i++) if (POINT.indexOf(c[i]) >= 0 && Arabic.digit(c[i - 1]) && Arabic.digit(c[i + 1])) q[i] = k; o.add(new String(q)); if (n > 1 && k == ',') { q[last] = '.'; o.add(new String(q)); } } return o;
    }
    private static final String POINT = ".,:\u066B\u066C\u060C";
    private static final double[][] KINDS = {{1, 1}, {1, .01}, {.01, 1}}; 
    /** from here on a number is clear at first sight; and how little a reading may say at the most against an idea */
    private static final double CLEAR = .985, LOW = 12;
    private Idea weigh(Line n, String s, Reader.Seen from) {
        Idea o = new Idea(); o.from = from; for (Reader.Seen r : n.seen) { double l = r.like(s); o.t += Math.max(-LOW, l) / n.seen.size(); o.q += Math.exp(l) / n.seen.size(); } o.s = first(n, s); o.m = n.num == null ? 0 : Math.max(-LOW, n.num.like(o.s)); o.w = o.t + o.m; return o;
    }

    /** the picture of one line, always with the same room around it: so a dot, a slash and a gap keep their size compared with the letters */
    private Reader.Strip piece(Line n, double[] z) {
        double h = n.y1 - n.y0, high = Math.max(1.5 * g.em, 1.3 * h); int side = (int) Math.round(.3 * g.em), top = (int) Math.round((n.y0 + n.y1 - high) / 2); Reader.Strip s = Reader.Strip.cut(g.flat, n.c, n.x0 - side, top, n.x1 + side, top + Math.max(4, (int) Math.round(high)), n.lo, n.hi).blur(z[0]); return z[1] == 1 ? s.plain(n.c.bright, true) : s;
    }

    /** a number that could be nothing else: a lone 1, 0 or 5 looks like a letter too */
    private static boolean clear(String s) { int n = 0; for (char c : s.toCharArray()) { if (c == Digits.LETTERS) return false; if (Arabic.digit(c)) n++; } return n > 1 || n == 1 && s.length() == 1 && "234689\u0662\u0663\u0664\u0666\u0668".indexOf(s) >= 0; }

    /** nearly every table has one kind of digits, or at least every column: so a 9 or a 1, which look the same in both, and a zero that may be a five, are read as the kind that is usual there */
    private void kinds() {
        int cols = g.xs.length - 1; double[][] v = new double[cols + 1][2]; for (Line n : all) if (n.num != null) { Digits.Text t = n.num.text(1, 1); if (t.sure < .5 || t.s.indexOf(Digits.LETTERS) >= 0) continue; for (char c : t.s.toCharArray()) { int k = c >= '0' && c <= '9' ? 0 : c >= 0x660 && c <= 0x669 ? 1 : -1; if (k < 0) continue; double w = t.sure * ("19\u0661\u0669".indexOf(c) >= 0 ? .1 : 1); v[cols][k] += w; if (n.c.cs == 1) v[n.c.c][k] += w; } }
        double all2 = v[cols][0] + v[cols][1] + .01; usual = new double[cols + 1][2]; for (int i = 0; i <= cols; i++) { double w = v[i][0] + 2 * v[cols][0] / all2 + .02, e = v[i][1] + 2 * v[cols][1] / all2 + .02, m = Math.max(w, e); usual[i][0] = Math.max(.002, w / m); usual[i][1] = Math.max(.002, e / m); }
        for (Line n : all) if (n.num != null) { double[] u = usual[n.c.cs == 1 ? n.c.c : cols]; n.own = n.num.text(u[0], u[1]); }
    }
    private double[][] usual;
    /** what is known beforehand about an idea: digits of the kind that is not usual here, words that nobody knows and numbers that nobody writes that way speak against it */
    private double fits(Line n, String s) {
        double w = 0; boolean west = false, east = false; for (char c : s.toCharArray()) { west |= c >= '0' && c <= '9'; east |= c >= 0x660 && c <= 0x669; } double[] u = usual[n.c.cs == 1 ? n.c.c : usual.length - 1]; if (west) w += Math.log(u[0]); if (east) w += Math.log(u[1]);
        w -= odd(s); if (BOTH.matcher(s).find()) w -= 3; if (s.length() == 1 && BARS.indexOf(s.charAt(0)) >= 0) w -= 4; if (s.length() == 1 && TICKS.indexOf(s.charAt(0)) >= 0) w -= 2.5; if (s.length() > 1 && (s.charAt(0) == '/' || s.charAt(s.length() - 1) == '/')) w -= 1.5; if (FEE.matcher(s).find()) w -= 2; if (FIRST.matcher(s).find()) w -= 3; if (NINE.matcher(s).find()) w -= 1.5;
        if (UNIT.matcher(s).find()) { if (PAIR.matcher(s).find()) w -= 2.5; if (BARE.matcher(s).find()) w -= 2; } if (TIGHT.matcher(s).find()) w -= 1.5; if (JOINED.matcher(s).find()) w -= 3; if (THREE.matcher(s).matches()) w -= 3;
        for (int i = 0; i < s.length(); i++) if (s.length() > 1 && HEH.indexOf(s.charAt(i)) >= 0 && free(s, i)) w -= 3;
        if (west || east) { if (DOTS.matcher(s).matches()) w -= 2.5; else if (DOT.matcher(s).matches()) w -= 1; if (PART.matcher(s).matches()) w -= east ? .3 : 1; if (HOLE.matcher(s).find()) w -= 3; if (LOOSE.matcher(s).find()) w -= SINGLE.matcher(s).matches() ? 4 : 1.5; if (DASH.matcher(s).find()) w -= 1.5; java.util.regex.Matcher d = DATE.matcher(s); if (d.matches() && !date(d.group(1), d.group(3), d.group(4))) w -= 3; } return w;
    }
    private static final String TICKS = "\u2713\u2714\u221A\u2611\u2717\u2718";
    /** «ا.» at the head of a line is «١.» · «9.د» is «و.د» · three digits behind the decimal sign that nobody types: it was a comma */
    private static final java.util.regex.Pattern FIRST = java.util.regex.Pattern.compile("^\\.\u0627$|(?<= )\\.\u0627$"), NINE = java.util.regex.Pattern.compile("(?<!" + D + ")[9\u0669]\\." + ONE + "|" + ONE + "\\.[9\u0669](?!" + D + ")"), THREE = java.util.regex.Pattern.compile("[-+]?" + D + "{1,3}\u066B" + D + "{3}");
    /** a lone Arabic letter beside Latin ones, as if I/O began with an alef */
    private static final java.util.regex.Pattern BOTH = java.util.regex.Pattern.compile("(?<![\u0621-\u064A])[\u0621-\u064A][/.-]?[A-Za-z]|[A-Za-z][/.-]?[\u0621-\u064A](?![\u0621-\u064A])");
    /** 1.250.000 · 1.250 · 82,4 · 19, 250 · 7 1 */
    private static final java.util.regex.Pattern DOTS = java.util.regex.Pattern.compile("[-+]?" + D + "{1,3}(?:\\." + D + "{3}){2,}"), DOT = java.util.regex.Pattern.compile("[-+]?" + D + "{1,3}\\." + D + "{3}"), PART = java.util.regex.Pattern.compile("[-+]?" + D + "+," + D + "{1,2}"), HOLE = java.util.regex.Pattern.compile(D + "(?: [.,:]|[.,:] )" + D), LOOSE = java.util.regex.Pattern.compile("(?<!" + D + ")" + D + "{1,2} " + D + "|" + D + " " + D + "{1,2}(?!" + D + ")");
    /** 1 1 · 2015 - 06 - 03 · 17/12/2020 */
    private static final java.util.regex.Pattern SINGLE = java.util.regex.Pattern.compile(D + "(?: " + D + ")+"), DASH = java.util.regex.Pattern.compile(D + " [-/] " + D + "+ [-/] " + D), DATE = java.util.regex.Pattern.compile("(" + D + "{1,4})([/.-])(" + D + "{1,2})\\2(" + D + "{1,4})");
    /** can these three be a day, a month and a year, in any usual order? */
    private static boolean date(String a, String b, String c) { int x = Integer.parseInt(a), y = Integer.parseInt(b), z = Integer.parseInt(c); return day(x, y) && (c.length() == 4 && z >= 1300 && z < 2200 || c.length() == 2) || day(z, y) && (a.length() == 4 && x >= 1300 && x < 2200 || a.length() == 2); }
    private static boolean day(int d, int m) { return d >= 1 && m >= 1 && (d <= 31 && m <= 12 || d <= 12 && m <= 31); }
    /** the build of a text with digits: n for every run of digits, a for every run of letters, the signs as they are; how many thousands there are does not matter */
    private static String build(String s) {
        StringBuilder b = new StringBuilder(); boolean any = false; for (char c : s.toCharArray()) { char k = Arabic.digit(c) ? 'n' : Character.isLetter(c) ? 'a' : POINT.indexOf(c) > 2 ? ',' : c; any |= k == 'n'; if ((k == 'n' || k == 'a') && b.length() > 0 && b.charAt(b.length() - 1) == k) continue; b.append(k); } if (!any) return "a"; String o = b.toString(); while (o.contains(",n,n")) o = o.replace(",n,n", ",n"); return o;
    }
    /** the texts of one column are mostly built alike: 1,250 stands over 750 and 2,000, and 10/5 over 11/5 */
    private void alike() {
        int cols = g.xs.length - 1; List<Map<String, Double>> m = new ArrayList<>(); for (int i = 0; i < cols; i++) m.add(new HashMap<>()); Map<Line, Double> own = new HashMap<>();
        for (Line n : all) if (n.c.cs == 1 && !n.ideas.isEmpty() && n.sure > .4) { own.put(n, n.sure); m.get(n.c.c).merge(build(n.ideas.get(0).s), n.sure, Double::sum); }
        for (Line n : all) if (n.c.cs == 1 && n.ideas.size() > 1) { Map<String, Double> q = m.get(n.c.c); String me = build(n.ideas.get(0).s); double most = 0; for (Map.Entry<String, Double> e : q.entrySet()) most = Math.max(most, e.getValue() - (e.getKey().equals(me) ? own.getOrDefault(n, 0.) : 0)); if (most < 2) continue;
            for (Idea v : n.ideas) { String k = build(v.s); double c = q.getOrDefault(k, 0.) - (k.equals(me) ? own.getOrDefault(n, 0.) : 0); v.w += Math.log((c + 1) / (most + 1)); } }
    }
    private static boolean pure(Digits.Text t) { return t != null && t.s.indexOf(Digits.LETTERS) < 0 && digits(t.s); }

    // ---------- choosing between the readings ----------
    private void settle() throws Exception {
        kinds(); Map<String, Integer> often = new HashMap<>();
        for (Line n : all) { for (Idea v : n.ideas) v.w += fits(n, v.s); pick(n); } alike(); for (Line n : all) { pick(n); if (n.sure > .85) for (String w : Arabic.typed(n.text).split(" ")) often.merge(w, 1, Integer::sum); }
        int cols = g.xs.length - 1; boolean[] number = new boolean[cols], person = new boolean[cols];
        for (int k = 0; k < cols; k++) { int num = 0, txt = 0, per = 0, two = 0; for (Line n : all) if (n.c.c == k && n.c.cs == 1 && n.text.length() > 0) { int d = 0, e = 0; for (char q : n.text.toCharArray()) if (Arabic.digit(q)) d++; else if (Character.isLetter(q)) e++; if (d > 0 && e == 0) num++; else txt++; String[] w = Arabic.typed(n.text).split(" "); if (w.length >= 2 && Arabic.any(n.text)) { two++; for (String q : w) if (Words.name(q)) { per++; break; } } } number[k] = num >= 3 && num >= .75 * (num + txt); person[k] = two >= 3 && per >= .5 * two; }
        for (Line n : all) if (!n.ideas.isEmpty()) try { choose(n, often, n.c.cs == 1 && number[n.c.c], n.c.cs == 1 && person[n.c.c]); } catch (RuntimeException e) { if (strict) throw e; n.text = Arabic.norm(Arabic.typed(n.ideas.get(0).s)); n.sure = .3; }
        for (Line n : all) n.text = lone(n.text); order(); count(cols); Map<Look.Cell, StringBuilder> t = new HashMap<>(); for (Line n : all) { StringBuilder b = t.get(n.c); if (b == null) { t.put(n.c, b = new StringBuilder()); n.c.sure = 1; } if (n.text.isEmpty()) continue; if (b.length() > 0) b.append('\n'); b.append(n.text); n.c.right |= n.right; n.c.sure = Math.min(n.c.sure, n.sure); }
        for (Map.Entry<Look.Cell, StringBuilder> e : t.entrySet()) { Look.Cell c = e.getKey(); c.text = e.getValue().toString(); if (c.text.isEmpty()) c.sure = 0; c.doubt = c.sure < (g.photo ? .6 : .5); }
    }

    /** the idea that most speaks for, and how sure it is. Whether a sign between digits is a dot or a comma is weighed between the ideas, so it does not count again here */
    private static void pick(Line n) {
        if (n.ideas.isEmpty()) return; Collections.sort(n.ideas, (a, b) -> Double.compare(b.w, a.w)); Idea v = n.ideas.get(0); double sum = 0, t = 0, m = 0; boolean num = digits(v.s); String k = num ? points(v.s) : null; for (Idea q : n.ideas) { if (!q.s.equals(v.s)) sum += Math.exp(q.w - v.w); if (num && points(q.s).equals(k)) { t += q.q; m += Math.exp(q.m); } }
        n.text = v.s; n.sure = Math.sqrt(Math.min(1, n.seen.isEmpty() ? m : num ? Math.max(t, m) : v.q)) / (1 + sum);
    }
    private static String points(String s) { char[] c = s.toCharArray(); for (int i = 0; i < c.length; i++) if (POINT.indexOf(c[i]) >= 0) c[i] = '.'; return new String(c); }

    /** a number whose first 1 stands on the border: only its foot is left, which looks like an L */
    private String first(Line n, String t) {
        if (t.length() < 3 || FOOT.indexOf(t.charAt(0)) < 0 || !digits(t.substring(1)) || t.indexOf(' ') >= 0 || n.x0 > n.c.sx0 + .15 * g.em) return t; Look.Cell c = n.c; int w = c.ix1 - c.ix0, x = n.x0 - c.ix0, end = n.x1 - c.ix0; int[] a = {9999, -1}, b = {9999, -1}; boolean in = true, on = false;
        for (; x < end; x++) { boolean ink = false; for (int y = n.y0 - c.iy0; y < n.y1 - c.iy0; y++) if (c.mask[y * w + x] == 1) { ink = true; int[] q = in ? a : b; q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y); } if (ink) on = true; else if (on) in = false; }
        double h = b[1] - b[0]; if (a[1] < 0 || h <= 0 || Math.abs(a[1] - b[1]) > .15 * h || a[0] < b[0] - .15 * h) return t; char d = t.charAt(1); return (d >= 0x660 && d <= 0x669 ? "\u0661" : "1") + t.substring(1);
    }

    private void choose(Line n, Map<String, Integer> often, boolean number, boolean person) {
        Idea top = n.ideas.get(0); if (number && !digits(top.s)) for (Idea q : n.ideas) if (digits(q.s) && q.w > top.w - 1.6) { top = q; n.sure = Math.min(n.sure, .5); break; }
        if (!Arabic.any(top.s)) { n.text = same(Arabic.norm(top.s)); return; }
        String[] w = top.s.split(" "); Reader.Seen f = top.from; if (f == null) { if (n.seen.isEmpty()) { n.text = Arabic.norm(Arabic.typed(top.s)); return; } for (Reader.Seen q : n.seen) if (f == null || q.least() > f.least()) f = q; } double low = 1; boolean same = plain(f).equals(top.s); StringBuilder b = new StringBuilder(); int pos = 0;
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

    private static final String FOOT = "L[|Il!";
    /** what is seen becomes what is typed; the letters were turned already, numbers and signs are left */
    private void order() {
        int ar = 0, any = 0; for (Line n : all) if (n.text.length() > 0) { any++; if (Arabic.any(n.text)) ar++; } boolean rtl = ar > .3 * any, right[] = new boolean[1];
        for (Line n : all) if (Arabic.any(n.text)) n.right = true; else { n.text = Arabic.order(n.text, rtl, right); n.right = right[0]; }
    }

    /** a comma that no three digits follow is a decimal one: Arabic digits have a sign of their own for it */
    private static String same(String t) { int i = t.lastIndexOf(','); if (i < 0 || t.indexOf('.') >= 0 || i != t.indexOf(',') || t.length() - i == 4) return t; char c = t.charAt(t.length() - 1); return c >= 0x660 && c <= 0x669 ? t.substring(0, i) + '\u066B' + t.substring(i + 1) : t; }

    private static final java.util.regex.Pattern NUM = java.util.regex.Pattern.compile("[0-9\u0660-\u0669]+(?:[.,:/\u066B\u066C-][0-9\u0660-\u0669]+)*");
    /** letters and one number together, like 30 kg: the same with the number of the number reader, or null */
    private static String mixed(String o, String s) {
        java.util.regex.Matcher a = NUM.matcher(s), b = NUM.matcher(o); if (!a.find() || !b.find()) return null; String x = a.group(), y = b.group(); int at = b.start(), to = b.end(); return a.find() || b.find() || x.equals(y) ? null : o.substring(0, at) + x + o.substring(to);
    }

    /** a column that counts 1, 2, 3 … tells what its unclear numbers must be, and it is headed by the usual «ت» */
    private void count(int cols) {
        for (int k = 0; k < cols; k++) {
            List<Integer> id = new ArrayList<>(); for (int i = 0; i < all.size(); i++) if (all.get(i).c.c == k && all.get(i).c.cs == 1 && all.get(i).c.rs == 1) id.add(i); if (id.size() < 4) continue; Map<Integer, Integer> off = new HashMap<>(); for (int i : id) { Integer v = value(all.get(i).text); if (v != null) off.merge(v - all.get(i).c.r, 1, Integer::sum); }
            int o = 0, n = 0; for (Map.Entry<Integer, Integer> e : off.entrySet()) if (e.getValue() > n) { n = e.getValue(); o = e.getKey(); } if (n < 3 || n < .7 * (id.size() - 1)) continue; boolean east = false; for (int i : id) for (char c : all.get(i).text.toCharArray()) if (c >= 0x660 && c <= 0x669) east = true;
            for (int i : id) { Line q = all.get(i); Integer v = value(q.text); int want = q.c.r + o; if (v != null && v == want) { q.sure = Math.max(q.sure, .95); continue; } String t = String.valueOf(want); if (east) { StringBuilder b = new StringBuilder(); for (char c : t.toCharArray()) b.append((char) (c - '0' + 0x660)); t = b.toString(); }
                if (want > 0 && q.sure < .8 && (v != null || q.text.length() <= t.length() + 1) && want >= 1 && !(want == 0)) { boolean near = false; for (Idea z : q.ideas) near |= z.s.equals(t); if (near || v != null && q.text.length() == t.length()) { q.text = t; q.sure = near ? .9 : .6; } }
                else if (q.text.length() == 1 && !Arabic.digit(q.text.charAt(0)) && q.sure < .97) { boolean ta = q.text.equals("ت") || q.text.equals("U") || q.text.equals("ب") || q.text.equals("ث") || q.text.equals("ن"); for (Idea z : q.ideas) ta |= z.s.equals("ت"); if (ta && want <= 0) { q.text = "ت"; q.sure = Math.max(q.sure, .85); } } }
        }
    }
    private static Integer value(String s) { if (s.isEmpty() || s.length() > 5) return null; int v = 0; for (char c : s.toCharArray()) { if (!Arabic.digit(c)) return null; v = v * 10 + (c >= 0x660 ? c - 0x660 : c - '0'); } return v; }
}
