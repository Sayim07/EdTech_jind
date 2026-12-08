package co.cimindia.student.core

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object Format {
    private val india = Locale("en", "IN")

    fun date(ms: Long): String = if (ms <= 0) "–" else SimpleDateFormat("d MMM yyyy", india).format(Date(ms))
    fun dateTime(ms: Long): String = if (ms <= 0) "–" else SimpleDateFormat("d MMM, h:mm a", india).format(Date(ms))
    fun rupees(amount: Double): String = "₹" + NumberFormat.getNumberInstance(india).format(amount)

    /** 4.0 -> "4", 0.25 -> "0.25" */
    fun number(n: Double): String = if (n % 1.0 == 0.0) n.toLong().toString() else n.toString()
    fun duration(sec: Long?): String = if (sec == null) "–" else "${sec / 60}m ${sec % 60}s"
    fun plural(n: Int, word: String): String = "$n $word${if (n == 1) "" else "s"}"

    fun videoClock(seconds: Double): String {
        val t = seconds.toLong().coerceAtLeast(0)
        val h = t / 3600
        val m = (t % 3600) / 60
        val s = (t % 60).toString().padStart(2, '0')
        return if (h > 0) "$h:${m.toString().padStart(2, '0')}:$s" else "$m:$s"
    }
}
