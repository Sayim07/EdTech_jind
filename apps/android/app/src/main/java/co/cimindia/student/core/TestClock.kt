package co.cimindia.student.core

/**
 * Time left in a test, counted from the server's clock and the phone's "time since start-up",
 * so changing the date or time on the phone does nothing.
 */
data class TestClock(val deadlineAt: Long, val serverNow: Long, val elapsedAtSync: Long) {
    fun remaining(elapsedNow: Long): Long = deadlineAt - (serverNow + (elapsedNow - elapsedAtSync))

    companion object {
        fun format(ms: Long): String {
            val s = if (ms <= 0) 0 else (ms + 999) / 1000
            val h = s / 3600
            val mm = ((s % 3600) / 60).toString().padStart(2, '0')
            val ss = (s % 60).toString().padStart(2, '0')
            return if (h > 0) "${h.toString().padStart(2, '0')}:$mm:$ss" else "$mm:$ss"
        }
    }
}
