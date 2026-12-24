package com.cleantv.excelaty.core;

import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** Writes the table as a real Excel sheet and as a real Word table. */
public final class Export {
    private Export() {}

    private static final String HEAD = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", PK = "http://schemas.openxmlformats.org/package/2006/", MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", OD = "application/vnd.openxmlformats-officedocument.";

    static String esc(String s) { StringBuilder b = new StringBuilder(); for (char c : s.toCharArray()) switch (c) { case '&': b.append("&amp;"); break; case '<': b.append("&lt;"); break; case '>': b.append("&gt;"); break; case '"': b.append("&quot;"); break; case '\n': b.append('\n'); break; default: if (c >= 32 && c != 0xFFFE && c != 0xFFFF && !Character.isSurrogate(c)) b.append(c); } return b.toString(); }
    private static String num(double v) { v = Math.round(v * 100) / 100.0; return v == Math.rint(v) ? String.valueOf((long) v) : String.valueOf(v); }
    private static void put(ZipOutputStream z, String name, String body) throws IOException { z.putNextEntry(new ZipEntry(name)); z.write((HEAD + body).getBytes("UTF-8")); z.closeEntry(); }

    // ==================== Excel ====================
    private static String letters(int c) { StringBuilder b = new StringBuilder(); for (c++; c > 0; c = (c - 1) / 26) b.insert(0, (char) ('A' + (c - 1) % 26)); return b.toString(); }
    private static final String[] THICK = {null, "thin", "medium", "thick"};
    private static int id(Map<String, Integer> m, String s) { Integer i = m.get(s); if (i == null) m.put(s, i = m.size()); return i; }

    public static void xlsx(Table t, OutputStream out) throws IOException {
        int rows = t.h.length, cols = t.w.length; Map<String, Integer> fonts = new LinkedHashMap<>(), fills = new LinkedHashMap<>(), edges = new LinkedHashMap<>(), styles = new LinkedHashMap<>(), forms = new LinkedHashMap<>();
        id(fonts, "<font><sz val=\"11\"/><color rgb=\"FF000000\"/><name val=\"Calibri\"/><family val=\"2\"/></font>"); id(fills, "<fill><patternFill patternType=\"none\"/></fill>"); id(fills, "<fill><patternFill patternType=\"gray125\"/></fill>"); id(edges, "<border><left/><right/><top/><bottom/><diagonal/></border>"); id(styles, "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>");
        int[][] style = new int[rows][cols]; Table.Cell[][] at = new Table.Cell[rows][cols]; StringBuilder merges = new StringBuilder(); int merged = 0;
        for (Table.Cell c : t.cells) {
            String[] number = Table.value(c.text); boolean lines = c.text.indexOf('\n') >= 0; int fmt = number == null || number[1].isEmpty() ? 0 : 164 + id(forms, number[1]); int font = id(fonts, "<font>" + (c.bold ? "<b/>" : "") + "<sz val=\"" + num(c.size) + "\"/><color rgb=\"FF" + Table.hex(c.ink) + "\"/><name val=\"Calibri\"/><family val=\"2\"/></font>"), fill = c.fill == 0xFFFFFF ? 0 : id(fills, "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FF" + Table.hex(c.fill) + "\"/><bgColor indexed=\"64\"/></patternFill></fill>");
            for (int r = c.r; r < c.r + c.rs && r < rows; r++) for (int k = c.c; k < c.c + c.cs && k < cols; k++) {
                StringBuilder b = new StringBuilder("<border>"); int[] side = {3, 1, 0, 2}; String[] nm = {"left", "right", "top", "bottom"}; boolean[] on = {k == c.c, k == c.c + c.cs - 1, r == c.r, r == c.r + c.rs - 1}; for (int s = 0; s < 4; s++) { int real = t.rtl && s < 2 ? side[1 - s] : side[s]; boolean edge = t.rtl && s < 2 ? on[1 - s] : on[s]; int w = edge ? c.line[real] : 0; b.append(w == 0 ? "<" + nm[s] + "/>" : "<" + nm[s] + " style=\"" + THICK[w] + "\"><color rgb=\"FF" + Table.hex(c.tone[real]) + "\"/></" + nm[s] + ">"); }
                int border = id(edges, b.append("<diagonal/></border>").toString()); String al = "<alignment horizontal=\"" + c.al + "\" vertical=\"" + (c.val == 't' ? "top" : c.val == 'b' ? "bottom" : "center") + "\"" + (lines ? " wrapText=\"1\"" : c.text.length() > 12 ? " shrinkToFit=\"1\"" : "") + (c.text.isEmpty() ? "" : c.right ? " readingOrder=\"2\"" : " readingOrder=\"1\"") + "/>";
                style[r][k] = id(styles, "<xf numFmtId=\"" + fmt + "\" fontId=\"" + font + "\" fillId=\"" + fill + "\" borderId=\"" + border + "\" xfId=\"0\"" + (fmt > 0 ? " applyNumberFormat=\"1\"" : "") + " applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\">" + al + "</xf>");
            }
            if (c.r < rows && c.c < cols) at[c.r][c.c] = c; if (c.rs * c.cs > 1) { int a = t.rtl ? cols - c.c - c.cs : c.c; merges.append("<mergeCell ref=\"").append(letters(a)).append(c.r + 1).append(':').append(letters(a + c.cs - 1)).append(c.r + c.rs).append("\"/>"); merged++; }
        }
        StringBuilder s = new StringBuilder("<worksheet xmlns=\"" + MAIN + "\"><sheetPr><pageSetUpPr fitToPage=\"1\"/></sheetPr><dimension ref=\"A1:" + letters(cols - 1) + rows + "\"/><sheetViews><sheetView" + (t.rtl ? " rightToLeft=\"1\"" : "") + " workbookViewId=\"0\"/></sheetViews><sheetFormatPr defaultRowHeight=\"15\"/><cols>");
        for (int k = 0; k < cols; k++) { double w = t.w[t.rtl ? cols - 1 - k : k]; s.append("<col min=\"").append(k + 1).append("\" max=\"").append(k + 1).append("\" width=\"").append(num(Math.min(250, Math.max(1.5, (w * 96 / 72 - 5) / 7) + .71))).append("\" customWidth=\"1\"/>"); } s.append("</cols><sheetData>");
        for (int r = 0; r < rows; r++) {
            s.append("<row r=\"").append(r + 1).append("\" ht=\"").append(num(Math.min(409, Math.round(t.h[r] * 4 / 3) * .75))).append("\" customHeight=\"1\">");
            for (int k = 0; k < cols; k++) { int q = t.rtl ? cols - 1 - k : k; Table.Cell c = null; for (Table.Cell z : t.cells) if (r >= z.r && r < z.r + z.rs && q >= z.c && q < z.c + z.cs) { c = z; break; } if (c == null) continue; int first = t.rtl ? cols - c.c - c.cs : c.c; String ref = letters(k) + (r + 1); s.append("<c r=\"").append(ref).append("\" s=\"").append(style[r][q]).append('"'); if (r != c.r || k != first || c.text.isEmpty()) { s.append("/>"); continue; } String[] number = Table.value(c.text); if (number != null) s.append("><v>").append(number[0]).append("</v></c>"); else s.append(" t=\"inlineStr\"><is><t xml:space=\"preserve\">").append(esc(c.text)).append("</t></is></c>"); }
            s.append("</row>");
        }
        s.append("</sheetData>"); if (merged > 0) s.append("<mergeCells count=\"").append(merged).append("\">").append(merges).append("</mergeCells>"); double W = 0; for (double w : t.w) W += w;
        s.append("<printOptions horizontalCentered=\"1\"/><pageMargins left=\"0.4\" right=\"0.4\" top=\"0.5\" bottom=\"0.5\" header=\"0.3\" footer=\"0.3\"/><pageSetup paperSize=\"9\" orientation=\"").append(W > 510 ? "landscape" : "portrait").append("\" fitToHeight=\"0\"/><ignoredErrors><ignoredError sqref=\"A1:").append(letters(cols - 1)).append(rows).append("\" numberStoredAsText=\"1\"/></ignoredErrors></worksheet>");      // no green corners on phone numbers
        StringBuilder y = new StringBuilder("<styleSheet xmlns=\"" + MAIN + "\">"); if (!forms.isEmpty()) { y.append("<numFmts count=\"").append(forms.size()).append("\">"); for (Map.Entry<String, Integer> e : forms.entrySet()) y.append("<numFmt numFmtId=\"").append(164 + e.getValue()).append("\" formatCode=\"").append(esc(e.getKey())).append("\"/>"); y.append("</numFmts>"); } group(y, "fonts", fonts); group(y, "fills", fills); group(y, "borders", edges); y.append("<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"); group(y, "cellXfs", styles); y.append("<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>");
        ZipOutputStream z = new ZipOutputStream(out);
        put(z, "[Content_Types].xml", "<Types xmlns=\"" + PK + "content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"" + OD + "spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"" + OD + "spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"" + OD + "spreadsheetml.styles+xml\"/></Types>");
        put(z, "_rels/.rels", "<Relationships xmlns=\"" + PK + "relationships\"><Relationship Id=\"rId1\" Type=\"" + REL + "/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");
        put(z, "xl/workbook.xml", "<workbook xmlns=\"" + MAIN + "\" xmlns:r=\"" + REL + "\"><bookViews><workbookView xWindow=\"0\" yWindow=\"0\" windowWidth=\"24000\" windowHeight=\"12000\"/></bookViews><sheets><sheet name=\"" + (t.rtl ? "\u0648\u0631\u0642\u06291" : "Sheet1") + "\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>");
        put(z, "xl/_rels/workbook.xml.rels", "<Relationships xmlns=\"" + PK + "relationships\"><Relationship Id=\"rId1\" Type=\"" + REL + "/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"" + REL + "/styles\" Target=\"styles.xml\"/></Relationships>");
        put(z, "xl/styles.xml", y.toString()); put(z, "xl/worksheets/sheet1.xml", s.toString()); z.finish(); z.flush();
    }
    private static void group(StringBuilder y, String tag, Map<String, Integer> m) { y.append('<').append(tag).append(" count=\"").append(m.size()).append("\">"); for (String s : m.keySet()) y.append(s); y.append("</").append(tag).append('>'); }

    // ==================== Word ====================
    private static final String W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"; private static final int[] EIGHTH = {0, 4, 12, 18};
    private static int tw(double pt) { return (int) Math.round(pt * 20); }

    public static void docx(Table t, OutputStream out) throws IOException {
        int rows = t.h.length, cols = t.w.length; double wide = 0; for (double w : t.w) wide += w; boolean land = wide > 510; double pw = land ? 841.9 : 595.3, ph = land ? 595.3 : 841.9, side = 42, f = Math.min(1, (pw - 2 * side) / wide), tf = Math.max(f, .6);
        StringBuilder b = new StringBuilder("<w:document xmlns:w=\"" + W + "\"><w:body><w:tbl><w:tblPr>" + (t.rtl ? "<w:bidiVisual/>" : "") + "<w:tblW w:w=\"" + tw(wide * f) + "\" w:type=\"dxa\"/><w:jc w:val=\"center\"/><w:tblLayout w:type=\"fixed\"/><w:tblCellMar><w:top w:w=\"0\" w:type=\"dxa\"/><w:left w:w=\"40\" w:type=\"dxa\"/><w:bottom w:w=\"0\" w:type=\"dxa\"/><w:right w:w=\"40\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr><w:tblGrid>");
        for (int k = 0; k < cols; k++) b.append("<w:gridCol w:w=\"").append(tw(t.w[t.rtl ? cols - 1 - k : k] * f)).append("\"/>"); b.append("</w:tblGrid>");
        for (int r = 0; r < rows; r++) {
            b.append("<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val=\"").append(tw(t.h[r] * f)).append("\" w:hRule=\"atLeast\"/></w:trPr>");
            for (int k = 0; k < cols; ) {
                int q = t.rtl ? cols - 1 - k : k; Table.Cell c = t.at(r, q); if (c == null) { b.append("<w:tc><w:tcPr><w:tcW w:w=\"").append(tw(t.w[q] * f)).append("\" w:type=\"dxa\"/></w:tcPr><w:p/></w:tc>"); k++; continue; }
                double w = 0; for (int i = c.c; i < c.c + c.cs; i++) w += t.w[i]; boolean first = r == c.r, last = r == c.r + c.rs - 1; b.append("<w:tc><w:tcPr><w:tcW w:w=\"").append(tw(w * f)).append("\" w:type=\"dxa\"/>"); if (c.cs > 1) b.append("<w:gridSpan w:val=\"").append(c.cs).append("\"/>"); if (c.rs > 1) b.append(first ? "<w:vMerge w:val=\"restart\"/>" : "<w:vMerge/>");
                b.append("<w:tcBorders>"); int[] l = c.line, o = c.tone; if (t.sheet) { l = new int[]{1, 1, 1, 1}; o = new int[]{0xD4D4D4, 0xD4D4D4, 0xD4D4D4, 0xD4D4D4}; } line(b, "top", first ? l[0] : 0, o[0]); line(b, "left", l[t.rtl ? 1 : 3], o[t.rtl ? 1 : 3]); line(b, "bottom", last ? l[2] : 0, o[2]); line(b, "right", l[t.rtl ? 3 : 1], o[t.rtl ? 3 : 1]); b.append("</w:tcBorders>");
                if (c.fill != 0xFFFFFF) b.append("<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"").append(Table.hex(c.fill)).append("\"/>"); b.append("<w:vAlign w:val=\"").append(c.val == 't' ? "top" : c.val == 'b' ? "bottom" : "center").append("\"/></w:tcPr>");
                boolean right = c.text.isEmpty() ? t.rtl : c.right; String al = c.al; if (right && !al.equals("center")) al = al.equals("left") ? "right" : "left"; String[] ln = first ? c.text.split("\n") : new String[]{""}; double sz = c.size * tf, room = .95 * (w * f - 4), need = (c.wide > 0 ? c.wide : longest(ln) * c.size * .45) * tf; if (c.text.length() > 3 && need > room) sz = Math.max(5, sz * room / need); String half = String.valueOf(Math.max(8, Math.round(sz * 2)));
                for (String x : ln) { b.append("<w:p><w:pPr>").append(right ? "<w:bidi/>" : "").append("<w:spacing w:before=\"0\" w:after=\"0\" w:line=\"240\" w:lineRule=\"auto\"/><w:jc w:val=\"").append(al).append("\"/>"); if (!x.isEmpty()) b.append("</w:pPr><w:r><w:rPr><w:rFonts w:ascii=\"Calibri\" w:hAnsi=\"Calibri\" w:cs=\"Arial\"/>").append(c.bold ? "<w:b/><w:bCs/>" : "").append("<w:color w:val=\"").append(Table.hex(c.ink)).append("\"/><w:sz w:val=\"").append(half).append("\"/><w:szCs w:val=\"").append(half).append("\"/>").append(right ? "<w:rtl/>" : "").append("</w:rPr><w:t xml:space=\"preserve\">").append(esc(x)).append("</w:t></w:r></w:p>"); else b.append("<w:rPr><w:sz w:val=\"8\"/><w:szCs w:val=\"8\"/></w:rPr></w:pPr></w:p>"); }
                b.append("</w:tc>"); k += c.cs;
            }
            b.append("</w:tr>");
        }
        b.append("</w:tbl><w:p><w:pPr><w:spacing w:before=\"0\" w:after=\"0\" w:line=\"20\" w:lineRule=\"exact\"/><w:rPr><w:sz w:val=\"2\"/></w:rPr></w:pPr></w:p><w:sectPr>").append(t.rtl ? "" : "").append("<w:pgSz w:w=\"").append(tw(pw)).append("\" w:h=\"").append(tw(ph)).append("\"").append(land ? " w:orient=\"landscape\"" : "").append("/><w:pgMar w:top=\"840\" w:right=\"840\" w:bottom=\"840\" w:left=\"840\" w:header=\"400\" w:footer=\"400\" w:gutter=\"0\"/>").append(t.rtl ? "<w:bidi/>" : "").append("</w:sectPr></w:body></w:document>");
        ZipOutputStream z = new ZipOutputStream(out);
        put(z, "[Content_Types].xml", "<Types xmlns=\"" + PK + "content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"" + OD + "wordprocessingml.document.main+xml\"/><Override PartName=\"/word/styles.xml\" ContentType=\"" + OD + "wordprocessingml.styles+xml\"/><Override PartName=\"/word/settings.xml\" ContentType=\"" + OD + "wordprocessingml.settings+xml\"/></Types>");
        put(z, "_rels/.rels", "<Relationships xmlns=\"" + PK + "relationships\"><Relationship Id=\"rId1\" Type=\"" + REL + "/officeDocument\" Target=\"word/document.xml\"/></Relationships>");
        put(z, "word/_rels/document.xml.rels", "<Relationships xmlns=\"" + PK + "relationships\"><Relationship Id=\"rId1\" Type=\"" + REL + "/styles\" Target=\"styles.xml\"/><Relationship Id=\"rId2\" Type=\"" + REL + "/settings\" Target=\"settings.xml\"/></Relationships>");
        put(z, "word/styles.xml", "<w:styles xmlns:w=\"" + W + "\"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii=\"Calibri\" w:hAnsi=\"Calibri\" w:cs=\"Arial\"/><w:sz w:val=\"22\"/><w:szCs w:val=\"22\"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/><w:qFormat/></w:style><w:style w:type=\"table\" w:default=\"1\" w:styleId=\"TableNormal\"><w:name w:val=\"Normal Table\"/><w:uiPriority w:val=\"99\"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w=\"0\" w:type=\"dxa\"/><w:tblCellMar><w:top w:w=\"0\" w:type=\"dxa\"/><w:left w:w=\"108\" w:type=\"dxa\"/><w:bottom w:w=\"0\" w:type=\"dxa\"/><w:right w:w=\"108\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr></w:style></w:styles>");
        put(z, "word/settings.xml", "<w:settings xmlns:w=\"" + W + "\"><w:zoom w:percent=\"100\"/><w:compat><w:compatSetting w:name=\"compatibilityMode\" w:uri=\"http://schemas.microsoft.com/office/word\" w:val=\"15\"/></w:compat></w:settings>");
        put(z, "word/document.xml", b.toString()); z.finish(); z.flush();
    }
    private static int longest(String[] s) { int n = 0; for (String x : s) n = Math.max(n, x.length()); return n; }
    private static void line(StringBuilder b, String side, int w, int tone) { if (w == 0) b.append("<w:").append(side).append(" w:val=\"nil\"/>"); else b.append("<w:").append(side).append(" w:val=\"single\" w:sz=\"").append(EIGHTH[w]).append("\" w:space=\"0\" w:color=\"").append(Table.hex(tone)).append("\"/>"); }
}
