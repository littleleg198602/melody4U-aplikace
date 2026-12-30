package com.melody4u.calendar

import java.util.Calendar

// The stored year is the first occurrence. Skip non-leap years, never silently move to March.
object ReminderClock {
    fun at(y:Int, m:Int, d:Int, lead:Int, time:String): Long? {
        val c = Calendar.getInstance()
        c.clear()
        c.set(y, m-1, d, 12, 0)
        if (c.get(Calendar.MONTH) != m-1 || c.get(Calendar.DAY_OF_MONTH) != d) return null
        c.add(Calendar.DATE, -lead)
        c.set(Calendar.HOUR_OF_DAY, time.substringBefore(':').toInt())
        c.set(Calendar.MINUTE, time.substringAfter(':').toInt())
        return c.timeInMillis
    }
}
