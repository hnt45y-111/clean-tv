package com.mishha.scan.pdf

/**
 * Converts logical Arabic text to its joined presentation forms (U+FExx / U+FBxx), because PDF
 * fonts draw glyphs as given. Covers Arabic, Persian/Urdu common letters and lam-alef ligatures.
 */
object ArabicShaper {
    // forms: isolated, final, initial, medial (0 = form does not exist; right-joining letters have only 2)
    private val forms = HashMap<Char, IntArray>().apply {
        fun r(c: Int, iso: Int) = put(c.toChar(), intArrayOf(iso, iso + 1))
        fun d(c: Int, iso: Int) = put(c.toChar(), intArrayOf(iso, iso + 1, iso + 2, iso + 3))
        put('ء', intArrayOf(0xFE80))
        r(0x622, 0xFE81); r(0x623, 0xFE83); r(0x624, 0xFE85); r(0x625, 0xFE87); d(0x626, 0xFE89)
        r(0x627, 0xFE8D); d(0x628, 0xFE8F); r(0x629, 0xFE93); d(0x62A, 0xFE95); d(0x62B, 0xFE99)
        d(0x62C, 0xFE9D); d(0x62D, 0xFEA1); d(0x62E, 0xFEA5); r(0x62F, 0xFEA9); r(0x630, 0xFEAB)
        r(0x631, 0xFEAD); r(0x632, 0xFEAF); d(0x633, 0xFEB1); d(0x634, 0xFEB5); d(0x635, 0xFEB9)
        d(0x636, 0xFEBD); d(0x637, 0xFEC1); d(0x638, 0xFEC5); d(0x639, 0xFEC9); d(0x63A, 0xFECD)
        d(0x641, 0xFED1); d(0x642, 0xFED5); d(0x643, 0xFED9); d(0x644, 0xFEDD); d(0x645, 0xFEE1)
        d(0x646, 0xFEE5); d(0x647, 0xFEE9); r(0x648, 0xFEED); r(0x649, 0xFEEF); d(0x64A, 0xFEF1)
        d(0x67E, 0xFB56); d(0x686, 0xFB7A); r(0x698, 0xFB8A); d(0x6A9, 0xFB8E); d(0x6AF, 0xFB92); d(0x6CC, 0xFBFC)
    }
    private const val TATWEEL = 'ـ'
    private val lamAlef = mapOf('آ' to 0xFEF5, 'أ' to 0xFEF7, 'إ' to 0xFEF9, 'ا' to 0xFEFB)

    private fun transparent(c: Char) = c in 'ً'..'ٟ' || c == 'ٰ' || c in 'ۖ'..'ۭ'
    private fun dual(c: Char) = c == TATWEEL || (forms[c]?.size == 4)
    private fun joins(c: Char) = c == TATWEEL || (forms[c]?.size ?: 0) >= 2

    fun shape(s: String): String {
        val out = StringBuilder(s.length)
        var i = 0
        while (i < s.length) {
            val c = s[i]
            if (!joins(c)) { out.append(c); i++; continue }
            var p = i - 1; while (p >= 0 && transparent(s[p])) p--
            val prevJoins = p >= 0 && dual(s[p]) && !(s[p] == 'ل' && lamAlef.containsKey(c) && p == i - 1)
            var n = i + 1; while (n < s.length && transparent(s[n])) n++
            val next = if (n < s.length) s[n] else null
            if (c == 'ل' && n == i + 1 && next != null && lamAlef.containsKey(next)) {
                out.append((lamAlef.getValue(next) + if (prevJoins) 1 else 0).toChar()); i += 2; continue
            }
            if (c == TATWEEL) { out.append(c); i++; continue }
            val f = forms.getValue(c)
            val nextJoins = f.size == 4 && next != null && joins(next)
            val idx = when { prevJoins && nextJoins -> 3; nextJoins -> 2; prevJoins -> 1; else -> 0 }
            out.append(f[idx].toChar()); i++
        }
        return out.toString()
    }
}
