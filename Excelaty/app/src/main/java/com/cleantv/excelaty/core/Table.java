package com.cleantv.excelaty.core;

import java.util.ArrayList;
import java.util.List;

/** The finished table, ready to be shown, corrected and saved. Columns are counted from left to right, as in the picture; sizes are in points. */
public final class Table implements java.io.Serializable {
    private static final long serialVersionUID = 1;
    public static final class Cell implements java.io.Serializable {
        private static final long serialVersionUID = 1;
        public int r, c, rs = 1, cs = 1; public String text = ""; public int fill = 0xFFFFFF, ink = 0; public boolean bold, doubt; public double size = 11, wide; public String al = "center"; public char val = 'm', ph = 'c';
        public boolean right;      // its writing runs from right to left
        /** top, right, bottom, left: 0 none, 1 thin, 2 medium, 3 thick */
        public final int[] line = new int[4], tone = new int[4]; public int[] box = new int[4];      // box: where the cell is in the straightened picture
    }
    public double[] w, h; public boolean rtl;
    /** no borders were drawn: the pale lines are the grid that Excel itself shows */
    public boolean sheet; public final List<Cell> cells = new ArrayList<>();

    public Cell at(int r, int c) { for (Cell q : cells) if (r >= q.r && r < q.r + q.rs && c >= q.c && c < q.c + q.cs) return q; return null; }

    static String hex(int c) { return String.format("%06X", c & 0xFFFFFF); }
    private static void str(StringBuilder b, String s) { b.append('"'); for (char c : s.toCharArray()) if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32 || c == 0x2028 || c == 0x2029) b.append(String.format("\\u%04x", (int) c)); else b.append(c); b.append('"'); }
    /** for the page of the app */
    public String json() {
        StringBuilder b = new StringBuilder("{\"rtl\":").append(rtl).append(",\"sheet\":").append(sheet).append(",\"w\":").append(list(w)).append(",\"h\":").append(list(h)).append(",\"cells\":["); for (int i = 0; i < cells.size(); i++) { Cell c = cells.get(i); if (i > 0) b.append(','); b.append("{\"r\":").append(c.r).append(",\"c\":").append(c.c).append(",\"rs\":").append(c.rs).append(",\"cs\":").append(c.cs).append(",\"t\":"); str(b, c.text); b.append(",\"f\":\"").append(hex(c.fill)).append("\",\"k\":\"").append(hex(c.ink)).append("\",\"b\":").append(c.bold ? 1 : 0).append(",\"d\":").append(c.doubt ? 1 : 0).append(",\"s\":").append(c.size).append(",\"a\":\"").append(c.al).append("\",\"o\":").append(c.right ? 1 : 0).append(",\"v\":\"").append(c.val).append("\",\"l\":[").append(c.line[0]).append(',').append(c.line[1]).append(',').append(c.line[2]).append(',').append(c.line[3]).append("],\"q\":[\"").append(hex(c.tone[0])).append("\",\"").append(hex(c.tone[1])).append("\",\"").append(hex(c.tone[2])).append("\",\"").append(hex(c.tone[3])).append("\"]}"); } return b.append("]}").toString();
    }
    private static String list(double[] v) { StringBuilder b = new StringBuilder("["); for (int i = 0; i < v.length; i++) { if (i > 0) b.append(','); b.append(Math.round(v[i] * 100) / 100.0); } return b.append(']').toString(); }

    private static final java.util.regex.Pattern PLAIN = java.util.regex.Pattern.compile("(%?)(-?)([0-9]{1,3}(?:,[0-9]{3})+|0|[1-9][0-9]{0,14})(\\.[0-9]+)?(%?)");
    /**
     * The number a text stands for, so that a spreadsheet can count with it, and the format in which it looks as in the picture again: 527,000 is 527000 shown as #,##0.
     * Null for everything else: a phone number that starts with 0, a date, a time.
     */
    static String[] value(String t) {
        boolean east = false, west = false; StringBuilder b = new StringBuilder(); for (char c : t.toCharArray()) { if (c >= 0x660 && c <= 0x669) { east = true; c = (char) (c - 0x660 + '0'); } else if (c >= '0' && c <= '9') west = true; b.append(c == '\u066C' || c == '\u060C' ? ',' : c == '\u066B' ? '.' : c == '\u066A' ? '%' : c); } if (east == west) return null;
        java.util.regex.Matcher m = PLAIN.matcher(b); if (!m.matches()) return null; String whole = m.group(3), part = m.group(4) == null ? "" : m.group(4); boolean before = !m.group(1).isEmpty(), after = !m.group(5).isEmpty(), groups = whole.indexOf(',') > 0; if (before && after || groups && whole.charAt(0) == '0') return null;
        String n = whole.replace(",", ""); if (n.length() + part.length() > 16) return null; java.math.BigDecimal v = new java.math.BigDecimal(m.group(2) + n + part); if (before || after) v = v.movePointLeft(2);
        StringBuilder f = new StringBuilder(groups ? "#,##0" : "0"); for (int i = 0; i < part.length(); i++) f.append(i == 0 ? '.' : '0'); if (before) f.insert(0, '%'); if (after) f.append('%'); if (east) f.insert(0, "[$-2000401]"); String o = f.toString(); return new String[]{v.toPlainString(), o.equals("0") ? "" : o};
    }
}
