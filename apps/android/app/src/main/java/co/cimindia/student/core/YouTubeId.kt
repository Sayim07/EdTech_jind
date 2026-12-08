package co.cimindia.student.core

/** The 11-character video id from a bare id or any common YouTube link; null if it is neither. */
object YouTubeId {
    private val id = Regex("[A-Za-z0-9_-]{11}")
    private val link = Regex(
        """^(?:https?://)?(?:www\.|m\.)?(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|embed/|shorts/|live/|v/))([A-Za-z0-9_-]{11})(?:[?&#/].*)?$""",
    )

    fun from(input: String): String? {
        val text = input.trim()
        if (id.matches(text)) return text
        return link.find(text)?.groupValues?.get(1)
    }
}
