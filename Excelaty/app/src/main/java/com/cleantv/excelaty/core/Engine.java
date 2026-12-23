package com.cleantv.excelaty.core;

import java.io.IOException;
import java.io.OutputStream;

/** The whole way from a picture to a table, for the app. */
public final class Engine {
    private Engine() {}
    public interface Step { void at(String what, int done, int of); }
    /** the table and the straightened picture it was read from */
    public static final class Made { public Table table; public Im flat; }

    /** the four corners of the table in the picture (top left, top right, bottom right, bottom left), or null when none is seen */
    public static double[][] corners(Im im) { return Finder.corners(im); }

    /** how much memory the app may use, in megabytes: small phones get a somewhat smaller working picture */
    public static void memory(long mb) { Grid.room = mb >= 240 ? 3.0e6 : mb >= 180 ? 2.0e6 : 1.2e6; }

    /** @param auto the corners were found by {@link #corners}, not moved by hand */
    public static Made make(Im im, double[][] quad, boolean auto, Reader rd, Step s) throws Exception {
        s.at("lines", 0, 0); Grid g = Grid.build(im, quad, auto); if (g == null || g.xs.length < 2 || g.ys.length < 2) return null;
        s.at("colours", 0, 0); Look l = new Look(g); Page.read(g, l, rd, (d, n) -> s.at("text", d, n)); Made m = new Made(); m.table = Style.make(g, l); m.flat = g.flat; return m;
    }
    public static void save(Table t, boolean word, OutputStream o) throws IOException { if (word) Export.docx(t, o); else Export.xlsx(t, o); }
}
