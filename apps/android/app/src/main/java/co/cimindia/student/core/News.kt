package co.cimindia.student.core

import co.cimindia.student.data.Feed
import co.cimindia.student.data.Rooms
import java.net.URLDecoder
import java.net.URLEncoder

/** The notification channels a student can switch on and off separately */
enum class Channel { Announcements, Account, Chat, Reminders }

data class Note(val key: String, val channel: Channel, val title: String, val text: String, val path: String)

/** The newest item of each kind already seen, in the server's time */
data class Seen(val announcements: Long, val notices: Long, val chat: Long)

object News {
    private const val AT_MOST = 5

    /**
     * What is new since [seen]. The very first check only remembers where things stand, so signing
     * in never brings a flood of old news. [rooms] is null when chat was not fetched this time.
     */
    fun diff(feed: Feed, rooms: Rooms?, seen: Seen?): Pair<List<Note>, Seen> {
        // Direct messages arrive as personal notices; group chats are only known from their rooms
        val groups = rooms?.rooms.orEmpty().filter { it.kind != "direct" }
        val next = Seen(
            maxOf(seen?.announcements ?: 0, feed.announcements.maxOfOrNull { it.at } ?: 0),
            maxOf(seen?.notices ?: 0, feed.notices.maxOfOrNull { it.at } ?: 0),
            maxOf(seen?.chat ?: 0, groups.maxOfOrNull { it.lastAt } ?: 0),
        )
        if (seen == null) return emptyList<Note>() to next

        val notes = mutableListOf<Note>()
        feed.announcements.filter { it.at > seen.announcements }.forEach {
            notes += Note("a${it.at}${it.title}", Channel.Announcements, it.title, it.body, "/student/library")
        }
        feed.notices.filter { it.at > seen.notices }.forEach {
            val chat = it.link.contains("/chat")
            notes += Note("n${it.at}${it.title}", if (chat) Channel.Chat else Channel.Account, it.title, it.body, it.link)
        }
        groups.filter { it.unread > 0 && it.lastAt > seen.chat }.forEach {
            val what = if (it.unread == 1) "1 new message" else "${it.unread} new messages"
            notes += Note("c${it.id}", Channel.Chat, it.title, what, "/student/chat?room=${encode(it.id)}")
        }
        return notes.take(AT_MOST) to next
    }

    fun encode(value: String): String = URLEncoder.encode(value, "UTF-8").replace("+", "%20")
}

/** Something with a start time: a live class, or a test that opens later */
data class Event(val id: String, val title: String, val startsAt: Long, val isTest: Boolean, val path: String)

data class Reminder(val key: String, val fireAt: Long, val startsAt: Long, val title: String, val text: String, val path: String)

object Reminders {
    const val LEAD_MS = 15 * 60_000L
    private const val AHEAD_MS = 7 * 24 * 60 * 60_000L

    /** A reminder shortly before each thing starting within a week. Moving it makes a new reminder. */
    fun plan(now: Long, events: List<Event>, time: (Long) -> String = Format::dateTime): List<Reminder> =
        events.filter { it.startsAt > now && it.startsAt - now <= AHEAD_MS }
            .sortedBy { it.startsAt }
            .take(30)
            .map {
                Reminder(
                    "${it.id}@${it.startsAt}", maxOf(now, it.startsAt - LEAD_MS), it.startsAt,
                    if (it.isTest) "Test opening soon" else "Class starting soon",
                    "${it.title} · ${time(it.startsAt)}", it.path,
                )
            }
}

/**
 * Turns a website address from a notification into a screen of this app. Only these screens can be
 * reached, whatever the text says.
 */
object DeepLink {
    private val id = Regex("[A-Za-z0-9_.:-]{1,160}")

    fun route(path: String?): String {
        val text = path.orEmpty().trim().replace(Regex("^https?://[^/]+"), "")
        val query = text.substringAfter('?', "")
        val parts = text.substringBefore('?').split('/').filter { it.isNotEmpty() }.map(::decode)
        fun param(name: String) = query.split('&').firstOrNull { it.startsWith("$name=") }?.substringAfter('=')?.let(::decode)
        fun ok(value: String?) = value != null && id.matches(value)

        if (parts.firstOrNull() == "verify") return "progress"
        if (parts.firstOrNull() != "student") return "home"
        val a = parts.getOrNull(2)
        val b = parts.getOrNull(3)
        return when (parts.getOrNull(1)) {
            "classes" -> "classes"
            "progress" -> "progress"
            "account" -> "account"
            "chat" -> param("room")?.takeIf(::ok)?.let { "room?id=${News.encode(it)}&title=Chat" } ?: "chat"
            "learn" -> if (ok(a)) "learn/${News.encode(a!!)}" + (if (ok(b)) "?lesson=${News.encode(b!!)}" else "") else "home"
            "course", "courses" -> if (ok(a)) "course/${News.encode(a!!)}" else "courses"
            "series", "test-series" -> "courses"
            // Opens the test's instructions page; nothing starts without a tap
            "test" -> if (ok(a) && ok(b)) "test/${News.encode(a!!)}/${News.encode(b!!)}" else "home"
            "test-report" -> if (ok(a)) "report/${News.encode(a!!)}" else "home"
            else -> "home"
        }
    }

    private fun decode(value: String): String = try {
        URLDecoder.decode(value.replace("+", "%2B"), "UTF-8")
    } catch (e: IllegalArgumentException) {
        ""
    }
}
