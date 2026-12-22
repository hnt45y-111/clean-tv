package com.familya.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PlacesTest {
    private fun at(min: Int, lat: Double, lon: Double, acc: Float? = 20f) = Spot(min * 60_000L, lat, lon, acc)

    @Test fun readingsNearEachOtherAreOneVisit() {
        val v = visits(listOf(at(0, 33.3128, 44.3615), at(30, 33.3130, 44.3617, 8f), at(60, 33.3127, 44.3614), at(90, 33.3300, 44.3800), at(120, 33.3128, 44.3615)))
        assertEquals(listOf(0L to 60L, 90L to 90L, 120L to 120L), v.map { it.from / 60_000 to it.to / 60_000 })
        assertEquals("the most exact reading stands for the visit", 8f, v[0].spot.acc)
    }

    @Test fun metresBetweenTwoPlaces() {
        assertEquals(1112.0, metres(at(0, 33.0, 44.0), at(0, 33.01, 44.0)), 2.0)
        assertEquals(0.0, metres(at(0, 33.0, 44.0), at(0, 33.0, 44.0)), 0.0)
    }

    @Test fun siteNames() {
        assertEquals("example.com", site(" https://www.Example.com/a?b "))
        assertEquals("sub.example.co.uk", site("sub.example.co.uk:8080"))
        assertEquals("xn--mgbh0fb.xn--mgberp4a5d4ar", site("مثال.السعودية"))
        for (bad in listOf("", "example", "a b.com", "http://", "-")) assertNull(bad, site(bad))
    }
}
