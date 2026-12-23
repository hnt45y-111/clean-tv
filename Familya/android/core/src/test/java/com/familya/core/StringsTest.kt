package com.familya.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/** Arabic and English say the same: every text exists in both, with as many gaps to fill. */
class StringsTest {
    private fun read(f: File): Map<String, String> {
        val d = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(f).documentElement
        return (0 until d.childNodes.length).mapNotNull { d.childNodes.item(it) as? Element }.flatMap { e ->
            val items = e.getElementsByTagName("item")
            if (items.length == 0) listOf(e.getAttribute("name") to e.textContent) else listOf(e.getAttribute("name") + "/" + e.tagName to "")
        }.toMap()
    }
    private fun gaps(s: String) = Regex("%(\\d\\$)?[sd]").findAll(s).count() // a language may take "15 minutes" and the other one only "15"

    @Test fun bothLanguagesAreComplete() {
        for (m in listOf("core", "supervisor", "child")) {
            val dir = File("../$m/src/main/res")
            val (ar, en) = read(File(dir, "values/strings.xml")) to read(File(dir, "values-en/strings.xml"))
            assertTrue(m, ar.size > 5)
            assertEquals(m, ar.keys, en.keys)
            for (k in ar.keys) assertEquals("$m $k", gaps(ar.getValue(k)), gaps(en.getValue(k)))
            assertEquals("$m: nothing is empty", emptyList<String>(), (ar + en).filter { it.value.isBlank() && "/" !in it.key }.keys.toList())
        }
    }
}
