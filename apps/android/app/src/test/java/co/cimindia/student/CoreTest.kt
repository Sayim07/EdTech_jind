package co.cimindia.student

import co.cimindia.student.core.Answer
import co.cimindia.student.core.Answers
import co.cimindia.student.core.Block
import co.cimindia.student.core.Channel
import co.cimindia.student.core.DeepLink
import co.cimindia.student.core.Event
import co.cimindia.student.core.News
import co.cimindia.student.core.Reminders
import co.cimindia.student.data.Api
import co.cimindia.student.data.Feed
import co.cimindia.student.data.FeedItem
import co.cimindia.student.data.ReplyCache
import co.cimindia.student.data.Room
import co.cimindia.student.data.Rooms
import kotlinx.coroutines.runBlocking
import co.cimindia.student.core.Inline
import co.cimindia.student.core.RichDoc
import co.cimindia.student.core.PasswordKey
import co.cimindia.student.core.Proctor
import co.cimindia.student.core.QuestionStatus
import co.cimindia.student.core.TestClock
import co.cimindia.student.core.ViolationDebounce
import co.cimindia.student.core.YouTubeId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CoreTest {
    // Expected values come from Node: pbkdf2Sync(password, "cimindia:<email>", 210000, 32, "sha256")
    @Test fun passwordKeyMatchesTheServer() {
        val key = "b2c7a77debd7b93f3d372dc4a9f21a7f2b759758c57ef09d2782b9bf7ab01f35"
        assertEquals(key, PasswordKey.derive("student@cim.test", "Student@12345"))
        assertEquals(key, PasswordKey.derive("  Student@CIM.TEST ", "Student@12345"))
        assertEquals(
            "3bbe480fd7cb56a964a5d42d5ee7162b38d6503fe0083b9a20a8b144a3cbecc0",
            PasswordKey.derive("riya@example.com", "correct horse battery"),
        )
        assertEquals(
            "72d1541cf13979b4c205f63a0581698db6fd2cac1bf9e3ba1f62268d42fc2b1b",
            PasswordKey.derive("a@b.in", "পাসওয়ার্ড-Ünï 🔑"),
        )
    }

    @Test fun answersAreSetClearedAndToggled() {
        var all = Answers.set(emptyMap(), "q1", Answer.One("option2"))
        all = Answers.set(all, "q2", Answers.toggle(null, "a"))
        all = Answers.set(all, "q2", Answers.toggle(all["q2"], "c"))
        assertEquals(Answer.Many(listOf("a", "c")), all["q2"])
        all = Answers.set(all, "q2", Answers.toggle(all["q2"], "a"))
        all = Answers.set(all, "q2", Answers.toggle(all["q2"], "c"))
        assertFalse("q2" in all)
        assertTrue(Answers.set(all, "q1", Answer.One("")).isEmpty())
        assertTrue(Answers.set(all, "q1", null).isEmpty())
    }

    @Test fun answersSurviveTheJsonTheServerStores() {
        val all = mapOf("q1" to Answer.One("option2"), "q2" to Answer.Many(listOf("a", "c")), "q3" to Answer.One("-2.5"))
        val json = Answers.toJson(all + ("q4" to Answer.One("")))
        assertEquals("""{"q1":"option2","q2":["a","c"],"q3":"-2.5"}""", json.toString())
        assertEquals(all, Answers.fromJson(json))
    }

    @Test fun questionStatusAndNumberTyping() {
        assertEquals(QuestionStatus.UnAnswered, Answers.status(null, false))
        assertEquals(QuestionStatus.Answered, Answers.status(Answer.One("1"), false))
        assertEquals(QuestionStatus.Marked, Answers.status(Answer.One("1"), true))
        assertEquals("-2.5", Answers.cleanNumber("−2,5 m"))
        assertEquals("-3", Answers.flipSign("3"))
        assertEquals("3", Answers.flipSign("-3"))
    }

    @Test fun clockUsesServerTime() {
        val clock = TestClock(deadlineAt = 1_060_000, serverNow = 1_000_000, elapsedAtSync = 500)
        assertEquals(60_000, clock.remaining(500))
        assertEquals(30_000, clock.remaining(30_500))
        assertEquals("01:00", TestClock.format(59_001))
        assertEquals("00:00", TestClock.format(-5))
        assertEquals("01:00:00", TestClock.format(3_600_000))
    }

    @Test fun snapshotTimesAndDebounce() {
        assertEquals(4_000, Proctor.snapshotAt(0, 0.9))
        assertEquals(60_000, Proctor.snapshotAt(1, 0.0))
        assertEquals(Proctor.SLOT_MS, Proctor.snapshotAt(1, 1.0))
        assertEquals(Proctor.SLOT_MS + 60_000, Proctor.snapshotAt(2, 0.0))
        val debounce = ViolationDebounce()
        assertTrue(debounce.accept(0))
        assertFalse(debounce.accept(1_000))
        assertTrue(debounce.accept(1_600))
    }

    private fun paragraph(html: String) = (RichDoc.parse(html).single() as Block.Paragraph).parts

    @Test fun wordsAndFormulasAreSeparated() {
        val parts = paragraph("""<p><span style="color: rgb(0, 0, 0);">If&nbsp;x &gt; 0, find \(\frac{1}{x}\)</span></p>""")
        assertEquals("If x > 0, find ", (parts[0] as Inline.Words).text)
        assertNull((parts[0] as Inline.Words).look.colour)
        assertEquals("""\frac{1}{x}""", (parts[1] as Inline.Formula).latex)
    }

    @Test fun editorMarkupInsideFormulasIsCleaned() {
        assertEquals("""a & b \\ c < d""", RichDoc.cleanLatex("""<span style="color: red;">a</span>&nbsp;&amp;&nbsp;b \\ c &lt; d"""))
        assertEquals("""\pi r^2 - 1""", RichDoc.cleanLatex("πr² − 1"))
        val matrix = paragraph("""<p>\[\begin{vmatrix}1&amp;2\\3&amp;4\end{vmatrix}\]</p>""")
        assertEquals("""\begin{vmatrix}1&2\\3&4\end{vmatrix}""", (matrix.single() as Inline.Formula).latex)
    }

    @Test fun formattingPicturesTablesAndUnsafeTags() {
        val sup = paragraph("<p>H<sub>2</sub>O is <strong>water</strong></p>")
        assertEquals(-1, (sup[1] as Inline.Words).look.shift)
        assertTrue((sup[3] as Inline.Words).look.bold)
        val blocks = RichDoc.parse("""<p>See<img src="data:image/png;base64,AAAA">now</p><table><tbody><tr><td>A</td><td><p>B</p></td></tr></tbody></table><script>alert(1)</script>""")
        assertTrue(blocks[1] is Block.Picture)
        assertEquals(2, (blocks[3] as Block.Table).rows.single().size)
        assertEquals(4, blocks.size)
        assertEquals("See [picture] now A B", RichDoc.summary("""<p>See<img src="/a.png">now</p><table><tr><td>A</td><td>B</td></tr></table>"""))
        assertTrue(RichDoc.parse("<p><br></p>").isEmpty())
    }

    private fun item(at: Long, title: String, link: String = "") = FeedItem(title, "body", at, "", link)

    @Test fun firstCheckIsSilentThenOnlyNewThingsAreAnnounced() {
        val feed = Feed(listOf(item(10, "Old")), listOf(item(20, "Older notice", "/student/library")), 0)
        val (none, seen) = News.diff(feed, null, null)
        assertTrue(none.isEmpty())
        val rooms = Rooms(listOf(Room("course:c1", "Physics", "course", "hi", 50, 2), Room("dm:a:b", "Sir", "direct", "x", 60, 1)), emptyList())
        val later = Feed(listOf(item(30, "New"), item(10, "Old")), listOf(item(40, "Reply", "/student/chat?room=dm:a:b")) + feed.notices, 0)
        val (notes, next) = News.diff(later, rooms, seen)
        assertEquals(listOf(Channel.Announcements, Channel.Chat, Channel.Chat), notes.map { it.channel })
        assertEquals("2 new messages", notes[2].text)
        assertTrue(News.diff(later, rooms, next).first.isEmpty())
    }

    @Test fun remindersComeShortlyBeforeAndOnlyForTheWeekAhead() {
        val hour = 3_600_000L
        val events = listOf(
            Event("a", "Soon", 5 * 60_000, false, "/student/classes"),
            Event("b", "Later", 2 * hour, true, "/student/test/s/t"),
            Event("c", "Past", -1, false, ""),
            Event("d", "Next month", 31 * 24 * hour, false, ""),
        )
        val plan = Reminders.plan(0, events) { "then" }
        assertEquals(listOf("a@300000", "b@7200000"), plan.map { it.key })
        assertEquals(0L, plan[0].fireAt)
        assertEquals(2 * hour - Reminders.LEAD_MS, plan[1].fireAt)
    }

    @Test fun notificationLinksOnlyReachKnownScreens() {
        assertEquals("report/abc", DeepLink.route("https://cimindia-platform.singhveeta.workers.dev/student/test-report/abc"))
        assertEquals("learn/c1?lesson=l1", DeepLink.route("/student/learn/c1/l1"))
        assertEquals("room?id=dm%3Aa%3Ab&title=Chat", DeepLink.route("/student/chat?room=dm%3Aa%3Ab"))
        assertEquals("test/s/t", DeepLink.route("/student/test/s/t"))
        assertEquals("classes", DeepLink.route("/student/classes"))
        assertEquals("progress", DeepLink.route("/verify/DS-1"))
        listOf(null, "", "/admin/users", "javascript:alert(1)", "/student/unknown/x").forEach { assertEquals("home", DeepLink.route(it)) }
        assertEquals("home", DeepLink.route("/student/learn/..%2F..%2Fx"))
    }

    @Test fun savedListsAreShownWithoutAConnectionButNeverLessonContent() = runBlocking {
        val kept = HashMap<String, String>()
        val cache = object : ReplyCache {
            override fun read(key: String) = kept[key]
            override fun write(key: String, value: String) { kept[key] = value }
        }
        // Nothing listens on port 9
        val api = Api("http://127.0.0.1:9/api", { null }, cache = cache)
        assertTrue(runCatching { api.document("courses/c1") }.isFailure)
        kept["""/db/get {"path":"courses/c1"}"""] = """{"data":{"title":"Saved"}}"""
        kept["""/db/get {"path":"courses/c1/content/l1"}"""] = """{"data":{}}"""
        assertEquals("Saved", api.document("courses/c1")?.get("title").toString().trim('"'))
        assertTrue(api.stale.value)
        assertTrue(runCatching { api.document("courses/c1/content/l1") }.isFailure)
    }

    @Test fun youTubeIds() {
        val id = "jNQXAC9IVRw"
        listOf(id, "https://youtu.be/$id?si=x", "https://www.youtube.com/watch?v=$id&t=2", "youtube.com/embed/$id", "https://youtube.com/shorts/$id")
            .forEach { assertEquals(it, id, YouTubeId.from(it)) }
        assertNull(YouTubeId.from("https://example.com/watch?v=$id"))
        assertNull(YouTubeId.from(""))
    }
}
