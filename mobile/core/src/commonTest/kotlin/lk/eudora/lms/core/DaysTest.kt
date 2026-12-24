package lk.eudora.lms.core

import lk.eudora.lms.core.model.Days
import kotlin.test.Test
import kotlin.test.assertEquals

class DaysTest {
    @Test
    fun formatsEpochDays() {
        assertEquals("1970-01-01", Days.format(0))
        assertEquals("2000-02-29", Days.format(11_016))
        assertEquals("2026-12-12", Days.format(20_799))
        assertEquals("1969-12-31", Days.format(-1))
    }

    @Test
    fun mondayOfTheWeek() {
        // 2026-12-12 is a Saturday; its week starts on Monday 2026-12-07; a Monday maps to itself.
        assertEquals("2026-12-07", Days.format(Days.monday(20_799)))
        assertEquals("2026-12-07", Days.format(Days.monday(20_794)))
        assertEquals("1969-12-29", Days.format(Days.monday(0)))
    }
}
