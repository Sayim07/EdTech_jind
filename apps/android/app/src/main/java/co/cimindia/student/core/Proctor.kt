package co.cimindia.student.core

/** The same limits as the website (components/Test/TestRunner.tsx and useProctorGuards.ts). */
object Proctor {
    const val SLOT_MS = 6 * 60_000L
    const val PHOTO_WIDTH = 480
    const val PHOTO_QUALITY = 70

    /** The server refuses a bigger photo */
    const val PHOTO_MAX_BYTES = 512 * 1024

    /**
     * When photo number [slot] is taken, in ms after the test screen opened: one just after the
     * start, then one at a random moment inside each following six-minute stretch.
     * [random] is between 0 and 1.
     */
    fun snapshotAt(slot: Int, random: Double): Long =
        if (slot == 0) 4_000L else (slot - 1) * SLOT_MS + 60_000L + (random * (SLOT_MS - 60_000L)).toLong()

    fun violationText(type: String): String = when (type) {
        "app_backgrounded" -> "You left the app"
        "window_blur" -> "You left the test window"
        "left_fullscreen" -> "You left full screen"
        "tab_hidden" -> "You switched to another tab"
        "copy_paste" -> "Copy and paste are not allowed"
        else -> "That action is not allowed during the test"
    }
}

/** One real action often fires several events: count it once. */
class ViolationDebounce(private val windowMs: Long = 1500) {
    private var last: Long? = null

    fun accept(now: Long): Boolean {
        val previous = last
        if (previous != null && now - previous < windowMs) return false
        last = now
        return true
    }
}
