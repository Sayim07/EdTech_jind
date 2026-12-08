package co.cimindia.student.data

import co.cimindia.student.core.Answer
import co.cimindia.student.core.Answers
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

data class User(
    val uid: String,
    val email: String,
    val name: String,
    val role: String,
    val verified: Boolean,
    val refCode: String?,
    /** A new account that has not opened the link in its email yet: the server refuses everything else */
    val mustVerify: Boolean = false,
) {
    fun toJson() = jsonOf(
        "uid" to uid, "email" to email, "displayName" to name, "role" to role, "verified" to verified, "refCode" to refCode,
        "mustVerify" to mustVerify,
    )

    companion object {
        fun from(o: JsonObject) = User(o.str("uid"), o.str("email"), o.str("displayName"), o.str("role"), o.bool("verified"), o.strOrNull("refCode"), o.bool("mustVerify"))
    }
}

/** What a course or test series costs today. */
data class Price(val price: Double, val mrp: Double, val earlyPrice: Double?, val earlyUntil: Long, val validityDays: Int) {
    fun early(now: Long) = earlyPrice != null && earlyUntil > now
    fun current(now: Long): Double = if (early(now)) earlyPrice ?: price else price

    companion object {
        fun from(o: JsonObject) = Price(o.num("price") ?: 0.0, o.num("mrp") ?: 0.0, o.num("earlyPrice"), o.long("earlyUntil"), o.int("validityDays"))
    }
}

data class Course(
    val id: String,
    val title: String,
    val subtitle: String,
    val description: String,
    val category: String,
    val level: String,
    val language: String,
    val instructor: String,
    val coverUrl: String?,
    val lessonCount: Int,
    val videos: Int,
    val pdfs: Int,
    val assignments: Int,
    val audios: Int,
    val slides: Int,
    val images: Int,
    val price: Price,
    val createdAt: Long,
) {
    companion object {
        fun from(id: String, o: JsonObject): Course {
            val counts = o.obj("typeCounts") ?: JsonObject(emptyMap())
            return Course(
                id, o.str("title"), o.str("subtitle"), o.str("description"), o.str("category"), o.str("level"), o.str("language"),
                o.str("instructor"), o.strOrNull("coverUrl"), o.int("lessonCount"), counts.int("video"), counts.int("pdf"),
                counts.int("assignment"), counts.int("audio"), counts.int("slides"), counts.int("image"), Price.from(o), o.long("createdAt"),
            )
        }
    }
}

/** A module of a course. [price] is for this module alone; 0 means it is not sold on its own. */
data class Section(val id: String, val title: String, val order: Double, val price: Double = 0.0, val group: String = "")

data class Lesson(
    val id: String,
    val sectionId: String,
    val title: String,
    val type: String,
    val order: Double,
    val durationMin: Int,
    val isFreePreview: Boolean,
)

data class Outline(val sections: List<Section>, val lessons: List<Lesson>) {
    /** Lessons in the order a student walks through them. */
    val ordered: List<Lesson> get() = sections.flatMap { s -> lessons.filter { it.sectionId == s.id } }
}

data class LessonContent(
    val youtubeId: String?,
    val pdfPath: String?,
    val instructions: String?,
    val dueDate: String?,
    val maxMarks: Double?,
    val noteText: String?,
    val seriesId: String?,
    val testId: String?,
    val filePath: String? = null,
    val fileName: String? = null,
    val attachmentPath: String? = null,
) {
    companion object {
        fun from(o: JsonObject) = LessonContent(
            o.strOrNull("youtubeId"), o.strOrNull("pdfPath"), o.strOrNull("instructions"), o.strOrNull("dueDate"),
            o.num("maxMarks"), o.strOrNull("noteText"), o.strOrNull("seriesId"), o.strOrNull("testId"),
            o.strOrNull("filePath"), o.strOrNull("fileName"), o.strOrNull("attachmentPath"),
        )
    }
}

/** A course joined, or a test series joined */
data class Grant(val refId: String, val title: String, val expiresAt: Long, val createdAt: Long, val modules: Set<String>? = null) {
    /** Without a list of modules the whole course is open */
    fun opens(sectionId: String) = modules == null || sectionId in modules
    fun active(now: Long) = expiresAt == 0L || expiresAt > now
}

data class Progress(val completed: Set<String>, val positions: Map<String, Double>, val lastLessonId: String?) {
    companion object {
        val EMPTY = Progress(emptySet(), emptyMap(), null)

        fun from(o: JsonObject?): Progress {
            if (o == null) return EMPTY
            val done = o.obj("completed")
            val at = o.obj("positions")
            return Progress(
                done?.keys?.filter { done.bool(it) }?.toSet() ?: emptySet(),
                at?.keys?.associateWith { at.num(it) ?: 0.0 } ?: emptyMap(),
                o.strOrNull("lastLessonId"),
            )
        }
    }
}

data class Series(
    val id: String,
    val title: String,
    val subtitle: String,
    val description: String,
    val category: String,
    val coverUrl: String?,
    val proctored: Boolean,
    val maxViolations: Int,
    val testCount: Int,
    val price: Price,
    val createdAt: Long,
) {
    companion object {
        fun from(id: String, o: JsonObject) = Series(
            id, o.str("title"), o.str("subtitle"), o.str("description"), o.str("category"), o.strOrNull("coverUrl"),
            o.bool("proctored"), o.int("maxViolations").takeIf { it > 0 } ?: 5, o.int("testCount"), Price.from(o), o.long("createdAt"),
        )
    }
}

data class SeriesTest(
    val id: String,
    val title: String,
    val order: Double,
    val durationMin: Int,
    val questionCount: Int,
    val totalMarks: Double,
    val marksCorrect: Double,
    val marksWrong: Double,
    val attemptsAllowed: Int,
    val availableFrom: Long,
    val availableUntil: Long,
    val isFreePreview: Boolean,
    val requireId: Boolean,
    val instructions: String?,
) {
    companion object {
        fun from(id: String, o: JsonObject) = SeriesTest(
            id, o.str("title"), o.num("order") ?: 0.0, o.int("durationMin"), o.int("questionCount"), o.num("totalMarks") ?: 0.0,
            o.num("marksCorrect") ?: 4.0, o.num("marksWrong") ?: 1.0, o.int("attemptsAllowed").takeIf { it > 0 } ?: 1,
            o.long("availableFrom"), o.long("availableUntil"), o.bool("isFreePreview"), o.bool("requireId"), o.strOrNull("instructions"),
        )
    }
}

data class AttemptSummary(
    val id: String,
    val seriesId: String,
    val testId: String,
    val testTitle: String,
    val status: String,
    val startedAt: Long,
    val deadlineAt: Long,
    val score: Double?,
    val maxScore: Double?,
) {
    val running get() = status == "in_progress"

    companion object {
        fun from(id: String, o: JsonObject) = AttemptSummary(
            id, o.str("seriesId"), o.str("testId"), o.str("testTitle"), o.str("status"), o.long("startedAt"), o.long("deadlineAt"),
            o.num("score"), o.num("maxScore"),
        )
    }
}

data class Option(val id: String, val value: String) {
    companion object {
        fun list(o: JsonObject) = o.objects("options").map { Option(it.str("id"), it.str("value")) }
    }
}

data class Question(
    val id: String,
    val type: String,
    val question: String,
    val options: List<Option>,
    val decimalPrecision: Int,
    val subject: String,
)

data class TestSession(
    val attemptId: String,
    val sessionToken: String,
    val serverNow: Long,
    val deadlineAt: Long,
    val proctored: Boolean,
    val maxViolations: Int,
    val violations: Int,
    val title: String,
    val seriesTitle: String,
    val answers: Map<String, Answer>,
    val timings: Map<String, Int>,
    val questions: List<Question>,
) {
    companion object {
        fun from(o: JsonObject): TestSession {
            val times = o.obj("timings")
            return TestSession(
                o.str("attemptId"), o.str("sessionToken"), o.long("serverNow"), o.long("deadlineAt"), o.bool("proctored"),
                o.int("maxViolations").takeIf { it > 0 } ?: 5, o.int("violations"), o.str("title"), o.str("seriesTitle"),
                Answers.fromJson(o.obj("answers")),
                times?.keys?.associateWith { times.int(it) } ?: emptyMap(),
                o.objects("questions").map {
                    Question(it.str("id"), it.str("type"), it.str("question"), Option.list(it), it.int("decimalPrecision"), it.str("subject"))
                },
            )
        }
    }
}

data class ResultRow(
    val questionId: String,
    val isCorrect: Boolean?,
    val marks: Double,
    val answer: Answer?,
    val correctAnswer: Answer?,
    val type: String,
    val question: String,
    val options: List<Option>,
    val subject: String,
    val solution: String,
    val solutionVideo: String,
    val hint: String,
    val timeSec: Long?,
) {
    /** An answer in words (may contain HTML), using the option text where there are options. */
    fun describe(value: Answer?): String {
        fun label(id: String) = options.firstOrNull { it.id == id }?.value ?: id
        return when (value) {
            null -> "Not answered"
            is Answer.One -> label(value.value)
            is Answer.Many -> value.values.joinToString("<br>") { label(it) }
        }
    }

    companion object {
        private fun verdict(value: JsonElement?): Boolean? = when ((value as? JsonPrimitive)?.content) {
            "true" -> true
            "false" -> false
            else -> null
        }

        fun from(o: JsonObject) = ResultRow(
            o.str("questionId"), verdict(o["isCorrect"]), o.num("marks") ?: 0.0, Answers.fromElement(o["answer"]),
            Answers.fromElement(o["correctAnswer"]), o.str("type"), o.str("question"), Option.list(o), o.str("subject"),
            o.str("solution"), o.str("solutionVideo"), o.str("hint"), o.num("timeSec")?.toLong(),
        )
    }
}

data class ChapterScore(val name: String, val total: Int, val correct: Int, val marks: Double)

data class Report(
    val attemptId: String,
    val seriesId: String,
    val seriesTitle: String,
    val testTitle: String,
    val status: String,
    val score: Double,
    val maxScore: Double,
    val correct: Int,
    val wrong: Int,
    val skipped: Int,
    val timeTakenSec: Long?,
    val rows: List<ResultRow>,
    val rank: Int,
    val totalStudents: Int,
    val percentile: Int?,
    val average: Double,
    val topper: Double,
    val chapters: List<ChapterScore>,
) {
    val accuracy: Int get() = if (correct + wrong > 0) Math.round(correct * 100.0 / (correct + wrong)).toInt() else 0

    companion object {
        fun from(o: JsonObject): Report {
            val a = o.obj("attempt") ?: JsonObject(emptyMap())
            return Report(
                a.str("id"), a.str("seriesId"), a.str("seriesTitle"), a.str("testTitle"), a.str("status"), a.num("score") ?: 0.0,
                a.num("maxScore") ?: 0.0, a.int("correct"), a.int("wrong"), a.int("skipped"), a.num("timeTakenSec")?.toLong(),
                a.objects("results").map { ResultRow.from(it) }, o.int("rank"), o.int("totalStudents"), o.num("percentile")?.toInt(),
                o.num("average") ?: 0.0, o.num("topper") ?: 0.0,
                o.objects("chapters").map { ChapterScore(it.str("name"), it.int("total"), it.int("correct"), it.num("marks") ?: 0.0) },
            )
        }
    }
}

data class FeedItem(val title: String, val body: String, val at: Long, val by: String, val link: String = "")
/** A live class; links are kept only when they are https */
data class LiveClass(
    val id: String,
    val title: String,
    val startsAt: Long,
    val durationMin: Int,
    val teacher: String,
    val joinUrl: String?,
    val recordingUrl: String?,
) {
    val endsAt get() = startsAt + durationMin * 60_000L
}

data class Feed(val announcements: List<FeedItem>, val notices: List<FeedItem>, val unreadChat: Int)

data class Room(val id: String, val title: String, val kind: String, val last: String, val lastAt: Long, val unread: Int)
data class Teacher(val id: String, val name: String)
data class Rooms(val rooms: List<Room>, val teachers: List<Teacher>)
data class Message(val id: String, val at: Long, val userId: String, val name: String, val role: String, val text: String)

data class TestScore(val id: String, val title: String, val score: Double, val maxScore: Double, val at: Long)
data class CourseDone(val title: String, val done: Int, val total: Int)
data class WeakChapter(val name: String, val accuracy: Int, val total: Int)
data class Attendance(val name: String, val present: Int, val total: Int)
data class Fee(val title: String, val amount: Double, val dueDate: String, val paid: Boolean)
data class Certificate(val code: String, val course: String, val issuedAt: Long)
data class Overview(
    val streak: Int,
    val practiceRounds: Int,
    val badges: List<String>,
    val tests: List<TestScore>,
    val weak: List<WeakChapter>,
    val courses: List<CourseDone>,
    val attendance: List<Attendance>,
    val fees: List<Fee>,
    val certificates: List<Certificate>,
)

data class Leader(val name: String, val points: Double, val tests: Int, val me: Boolean)
data class Device(val id: String, val name: String, val since: Long, val current: Boolean)
