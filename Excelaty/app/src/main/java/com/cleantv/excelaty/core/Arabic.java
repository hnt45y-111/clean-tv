package com.cleantv.excelaty.core;

import java.text.Bidi;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The reader gives letters from left to right as the eye meets them; typing needs them in the order they are written. */
public final class Arabic {
    private Arabic() {}

    static boolean letter(int c) { return c >= 0x621 && c <= 0x64A || c == 0x670 || c >= 0x671 && c <= 0x6D3 || c >= 0xFB50 && c <= 0xFDFF || c >= 0xFE70 && c <= 0xFEFC; }
    static boolean mark(int c) { return c >= 0x64B && c <= 0x652 || c == 0x640; }
    static boolean digit(int c) { return c >= '0' && c <= '9' || c >= 0x660 && c <= 0x669; }
    public static boolean any(String s) { for (int i = 0; i < s.length(); i++) if (letter(s.charAt(i))) return true; return false; }

    /** one spelling for signs that look the same */
    public static String norm(String s) {
        s = Normalizer.normalize(s, Normalizer.Form.NFKC); StringBuilder b = new StringBuilder(); for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i); if (c >= 0x200E && c <= 0x200F || c >= 0x202A && c <= 0x202E || c >= 0x2066 && c <= 0x2069 || c == 0xFEFF || c == 0x640) continue; if (c == 0x2014 || c == 0x2013 || c == 0x2010 || c == 0x2011 || c == 0x2212) c = '-'; if (c >= 0x6F0 && c <= 0x6F3 || c >= 0x6F7 && c <= 0x6F9) c = (char) (c - 0x6F0 + 0x660); if (c == 0x6CC) c = 0x64A; if (c == 0x6A9 || c == 0x6AA) c = 0x643; if (c == 0x6C1 || c == 0x6D5) c = 0x647;
            if (Character.isWhitespace(c) || c == 0xA0) { if (b.length() > 0 && b.charAt(b.length() - 1) != ' ') b.append(' '); } else b.append(c);
        }
        int n = b.length(); if (n > 0 && b.charAt(n - 1) == ' ') b.setLength(n - 1); return b.toString();
    }

    private static final String PAIR = "()[]{}<>\u00AB\u00BB";
    private static char mirror(char c) { int i = PAIR.indexOf(c); return i < 0 ? c : PAIR.charAt(i ^ 1); }

    /** how a typed text looks, from left to right */
    static String seen(String typed) {
        if (!any(typed)) return typed; int n = typed.length(); Bidi b = new Bidi(typed, Bidi.DIRECTION_RIGHT_TO_LEFT); byte[] lv = new byte[n]; Character[] c = new Character[n];
        for (int i = 0; i < n; i++) { lv[i] = (byte) b.getLevelAt(i); char a = typed.charAt(i); c[i] = (lv[i] & 1) == 1 ? mirror(a) : a; } Bidi.reorderVisually(lv, 0, c, 0, n); StringBuilder o = new StringBuilder(n); for (Character a : c) o.append(a.charValue()); return o.toString();
    }

    private static final String LTR = "[A-Za-z0-9\u0660-\u0669]+(?:[ .,:/\\\\\\-+*@_&'#\u066B\u066C]+[A-Za-z0-9\u0660-\u0669]+)*", NUM = "[A-Za-z0-9\u0660-\u0669]+(?:[.,:/\u066B\u066C][A-Za-z0-9\u0660-\u0669]+)*";
    private static final Pattern[] RUN = {Pattern.compile("[%$]?" + LTR + "[%$]?|.", Pattern.DOTALL), Pattern.compile(LTR + "|.", Pattern.DOTALL), Pattern.compile("[+\\-]?[%$]?" + NUM + "[%$]?|.", Pattern.DOTALL), Pattern.compile(NUM + "|.", Pattern.DOTALL)};

    /** the typed order of a text seen from left to right */
    static String typed(String seen) {
        if (!any(seen)) return seen; String first = null; for (Pattern p : RUN) {
            List<String> t = new ArrayList<>(); Matcher m = p.matcher(seen); while (m.find()) t.add(m.group()); StringBuilder b = new StringBuilder(); for (int i = t.size() - 1; i >= 0; i--) { String s = t.get(i); b.append(s.length() == 1 ? String.valueOf(mirror(s.charAt(0))) : s); }
            String o = b.toString(); if (first == null) first = o; if (seen(o).equals(seen)) return o;
        } return first;
    }
}
