package com.cleantv.excelaty.core;

/** Colours as people see them, and the colours Excel offers in its own menus. */
final class Tone {
    private Tone() {}

    /** the menus of Excel: standard colours, then the themes of 2013, 2007 and 2023 with their lighter and darker steps */
    private static final String MAIN = "C00000 FF0000 FFC000 FFFF00 92D050 00B050 00B0F0 0070C0 002060 7030A0 FFFFFF F2F2F2 D9D9D9 BFBFBF A6A6A6 808080 595959 404040 000000 4472C4 ED7D31 A5A5A5 5B9BD5 70AD47 44546A E7E6E6 "
        + "D9E1F2 FCE4D6 EDEDED FFF2CC DDEBF7 E2EFDA B4C6E7 F8CBAD FFE699 BDD7EE C6E0B4 8EA9DB F4B084 FFD966 9BC2E6 A9D08E 305496 C65911 BF8F00 2F75B5 548235 203764 833C0C 806000 1F4E78 375623 0000FF";
    private static final String MORE = "DBDBDB C9C9C9 7B7B7B 525252 D0CECE ACB9CA D6DCE4 8497B0 333F4F 1F497D 4F81BD C0504D 9BBB59 8064A2 4BACC6 F79646 EEECE1 DCE6F1 F2DCDB EBF1DE E4DFEC DAEEF3 FDE9D9 B8CCE4 E6B8B7 D8E4BC CCC0DA B7DEE8 FCD5B4 95B3D7 DA9694 C4D79B B1A0C7 92CDDC FABF8F 366092 963634 76933C 60497A 31869B E26B0A C5D9F1 8DB4E2 FFC7CE C6EFCE FFEB9C FFCC99 FFFFCC "
        + "0E2841 156082 E97132 196B24 0F9ED5 A02B93 4EA72E E8E8E8 C0E6F5 FBE2D5 C1F0C8 CAEDFB F2CEEF DAF2D0 00FF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 FF9900 FFCC00 FFFF99 CCFFCC CCFFFF 99CCFF";
    static final int[] PAL; static final double[][] LAB; static final int MAINS;
    static {
        String[] a = MAIN.split(" "), b = MORE.split(" "); MAINS = a.length; PAL = new int[a.length + b.length]; LAB = new double[PAL.length][];
        for (int i = 0; i < PAL.length; i++) { PAL[i] = Integer.parseInt(i < MAINS ? a[i] : b[i - MAINS], 16); LAB[i] = lab(PAL[i]); }
    }

    static double[] light(int c) { return new double[]{Px.LIN[(c >> 16) & 255], Px.LIN[(c >> 8) & 255], Px.LIN[c & 255]}; }
    static int rgb(double[] l) { return Px.clip((float) (255 * Px.gam(l[0]))) << 16 | Px.clip((float) (255 * Px.gam(l[1]))) << 8 | Px.clip((float) (255 * Px.gam(l[2]))); }
    static double[] lab(int c) { return lab(light(c)); }

    /** @param l red, green and blue as amounts of light, 1 = white */
    static double[] lab(double[] l) {
        double r = Math.max(0, l[0]), g = Math.max(0, l[1]), b = Math.max(0, l[2]);
        double x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089); return new double[]{116 * y - 16, 500 * (x - y), 200 * (y - z)};
    }
    private static double f(double t) { return t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116.0; }

    /** @param k how much a difference in brightness counts next to one in colour */
    static double far(double[] a, double[] b, double k) { double l = k * (a[0] - b[0]), p = a[1] - b[1], q = a[2] - b[2]; return Math.sqrt(l * l + p * p + q * q); }

    /**
     * The menu colour a photo most likely shows. A camera changes strong colours more than pale ones, and how strong they are more than which colour they are;
     * a few colours are used far more than the others, and the menus of older and newer versions only win when they are clearly closer.
     * @param o gets how badly the colour fits, or null
     */
    static int pick(double[] l, double[] o) {
        double[] v = lab(l); double cv = Math.hypot(v[1], v[2]); int b = 0; double best = 1e9; for (int i = 0; i < PAL.length; i++) {
            double[] p = LAB[i]; double cp = Math.hypot(p[1], p[2]), c = Math.sqrt(cv * cp), dl = v[0] - p[0], dc = cv - cp, dh = Math.sqrt(Math.max(0, (v[1] - p[1]) * (v[1] - p[1]) + (v[2] - p[2]) * (v[2] - p[2]) - dc * dc)), x = dl / (3 + .06 * c), y = dc / (2 + .16 * c), z = dh / (1.6 + .085 * c), e = .5 * (x * x + y * y + z * z);
            if (i >= MAINS) e += 1.8; else if (PAL[i] == 0xFFFF00 || PAL[i] == 0xFFFFFF || PAL[i] == 0 || PAL[i] == 0xFF0000) e -= .7; else if (PAL[i] == 0x404040 || PAL[i] == 0x595959) e += 2; if (e < best) { best = e; b = i; }
        }
        if (o != null) o[0] = Math.min(best, 14); return best < 14 ? PAL[b] : rgb(l);
    }

    /** a colour from a squeezed picture is off by a few steps: take the menu colour if it looks the same */
    static int near(int c, double tol) { double[] v = lab(c); int b = c; double bd = tol; for (int i = 0; i < PAL.length; i++) { double d = far(v, LAB[i], 1) + (i < MAINS ? 0 : 1); if (d < bd) { bd = d; b = PAL[i]; } } return b; }
}
