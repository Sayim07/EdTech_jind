package co.cimindia.student.data

import co.cimindia.student.core.Answer
import co.cimindia.student.core.Answers
import co.cimindia.student.core.PasswordKey
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import java.io.File

data class Login(val token: String, val user: User)

data class LibraryCourse(val grant: Grant, val course: Course?, val progress: Progress) {
    val total get() = course?.lessonCount ?: 0
    val done get() = progress.completed.size.coerceAtMost(total)
}

data class Library(val courses: List<LibraryCourse>)

data class Note(val lessonId: String, val courseId: String, val lessonTitle: String, val courseTitle: String, val text: String, val bookmarked: Boolean)

data class CertificatePart(val sectionId: String?, val title: String, val ready: Boolean, val code: String?)

data class Certificates(val manual: Boolean, val modules: List<CertificatePart>, val whole: CertificatePart)

data class Order(val id: String, val title: String, val amount: Double, val status: String, val createdAt: Long)

data class Saved(val closed: Boolean, val serverNow: Long, val deadlineAt: Long?)

data class ViolationResult(val count: Int, val autoSubmitted: Boolean, val report: Report?)

/** Everything the app asks the server for. */
class Repo(val api: Api) {

    // ------------------------------------------------------------ accounts

    private suspend fun key(email: String, password: String) = withContext(Dispatchers.Default) { PasswordKey.derive(email, password) }

    private fun login(o: JsonObject) = Login(o.str("token"), User.from(o.obj("user") ?: JsonObject(emptyMap())))

    suspend fun logIn(email: String, password: String): Login =
        login(api.post("/auth/login", jsonOf("email" to email.trim(), "key" to key(email, password))))

    suspend fun signUp(name: String, email: String, password: String): Login {
        if (password.length < 8) throw ApiException("Use at least 8 characters for the password.", "auth/weak-password", 400)
        return login(api.post("/auth/sign-up", jsonOf("name" to name.trim(), "email" to email.trim(), "role" to "student", "key" to key(email, password))))
    }

    /** The Google client ID saved on the website; null while Google sign-in is off. */
    suspend fun googleClientId(): String? = api.get("/health").str("googleClientId").ifBlank { null }

    suspend fun googleLogIn(credential: String): Login = login(api.post("/auth/google", jsonOf("credential" to credential)))

    suspend fun deleteAccountWithGoogle(credential: String) {
        api.post("/auth/delete", jsonOf("credential" to credential))
    }

    suspend fun forgotPassword(email: String) {
        api.post("/auth/forgot", jsonOf("email" to email.trim()))
    }

    /** null when the saved login is no longer accepted */
    suspend fun me(): User? = api.get("/auth/me").obj("user")?.let { User.from(it) }

    suspend fun logOut() {
        api.post("/auth/logout")
    }

    suspend fun updateName(name: String): User {
        val o = api.post("/auth/account", jsonOf("displayName" to name.trim()))
        return User.from(o.obj("user") ?: JsonObject(emptyMap()))
    }

    suspend fun sendVerification() {
        api.post("/auth/verify/send")
    }

    suspend fun devices(): List<Device> =
        api.get("/auth/sessions").objects("sessions").map { Device(it.str("id"), it.str("device"), it.long("since"), it.bool("current")) }

    suspend fun endDevice(id: String) {
        api.post("/auth/sessions/end", jsonOf("id" to id))
    }

    suspend fun deleteAccount(email: String, password: String) {
        api.post("/auth/delete", jsonOf("key" to key(email, password)))
    }

    // ------------------------------------------------------------ courses

    private val published = listOf(Triple<String, String, Any>("status", "==", "published"))
    private fun mine(user: User) = listOf(Triple<String, String, Any>("userId", "==", user.uid))

    suspend fun courses(): List<Course> = api.query("courses", published).map { Course.from(it.id, it.data) }.sortedByDescending { it.createdAt }

    suspend fun course(id: String): Course? = api.document("courses/$id")?.let { Course.from(id, it) }

    suspend fun outline(courseId: String): Outline = coroutineScope {
        val sections = async { api.query("courses/$courseId/sections") }
        val lessons = async { api.query("courses/$courseId/lessons") }
        Outline(
            sections.await().map { Section(it.id, it.data.str("title"), it.data.num("order") ?: 0.0, it.data.num("price") ?: 0.0, it.data.str("group")) }.sortedBy { it.order },
            lessons.await().map {
                val d = it.data
                Lesson(it.id, d.str("sectionId"), d.str("title"), d.str("type"), d.num("order") ?: 0.0, d.int("durationMin"), d.bool("isFreePreview"))
            }.sortedBy { it.order },
        )
    }

    suspend fun lessonContent(courseId: String, lessonId: String): LessonContent? =
        api.document("courses/$courseId/content/$lessonId")?.let { LessonContent.from(it) }

    private fun grant(o: JsonObject, kind: String) =
        Grant(
            o.str("${kind}Id"), o.str("${kind}Title"), o.long("expiresAt"), o.long("createdAt"),
            if (o["modules"] is JsonArray) o.list("modules").mapNotNull { (it as? JsonPrimitive)?.content }.toSet() else null,
        )

    suspend fun enrollment(user: User, courseId: String): Grant? =
        api.document("enrollments/${user.uid}_$courseId")?.let { grant(it, "course") }?.takeIf { it.active(System.currentTimeMillis()) }

    suspend fun enrollments(user: User): List<Grant> =
        api.query("enrollments", mine(user)).map { grant(it.data, "course") }.sortedByDescending { it.createdAt }

    /** Joins a course that costs nothing today. */
    suspend fun joinCourse(user: User, course: Course) {
        val now = System.currentTimeMillis()
        require(course.price.current(now) == 0.0) { "This course is paid." }
        if (course.price.price == 0.0 && course.price.validityDays == 0) {
            api.set(
                "enrollments/${user.uid}_${course.id}",
                jsonOf(
                    "userId" to user.uid, "userName" to user.name.ifBlank { null }, "userEmail" to user.email,
                    "courseId" to course.id, "courseTitle" to course.title, "source" to "free", "createdAt" to now,
                ),
            )
        } else {
            freeOrder("course", course.id)
        }
    }

    suspend fun joinSeries(series: Series) {
        require(series.price.current(System.currentTimeMillis()) == 0.0) { "This test series is paid." }
        freeOrder("series", series.id)
    }

    /** The server grants a zero-rupee order at once. Anything else is refused: the app takes no payments. */
    private suspend fun freeOrder(kind: String, id: String) {
        val order = api.callObject("createOrder", jsonOf("kind" to kind, "refId" to id))
        if (order.str("status") != "paid") throw ApiException("This one is not free, so it cannot be joined in the app.", "paid", 400)
    }

    suspend fun progress(user: User, courseId: String): Progress = Progress.from(api.document("progress/${user.uid}_$courseId"))

    /** Nested maps are merged, so one lesson never overwrites another. */
    suspend fun saveProgress(user: User, courseId: String, lessonId: String, completed: Boolean? = null, position: Int? = null) {
        api.set(
            "progress/${user.uid}_$courseId",
            jsonOf(
                "userId" to user.uid, "courseId" to courseId, "lastLessonId" to lessonId, "updatedAt" to System.currentTimeMillis(),
                "completed" to completed?.let { mapOf(lessonId to it) },
                "positions" to position?.let { mapOf(lessonId to it) },
            ),
            merge = true,
        )
    }

    suspend fun submission(user: User, lessonId: String): JsonObject? = api.document("submissions/${user.uid}_$lessonId")

    suspend fun download(path: String, into: File) = api.download(path, into)

    // ------------------------------------------------------------ test series

    suspend fun seriesList(): List<Series> = api.query("testSeries", published).map { Series.from(it.id, it.data) }.sortedByDescending { it.createdAt }

    suspend fun series(id: String): Series? = api.document("testSeries/$id")?.let { Series.from(id, it) }

    suspend fun tests(seriesId: String): List<SeriesTest> =
        api.query("testSeries/$seriesId/tests").map { SeriesTest.from(it.id, it.data) }.sortedBy { it.order }

    suspend fun test(seriesId: String, testId: String): SeriesTest? =
        api.document("testSeries/$seriesId/tests/$testId")?.let { SeriesTest.from(testId, it) }

    suspend fun seriesAccess(user: User, seriesId: String): Grant? =
        api.document("seriesAccess/${user.uid}_$seriesId")?.let { grant(it, "series") }?.takeIf { it.active(System.currentTimeMillis()) }

    suspend fun mySeries(user: User): List<Grant> =
        api.query("seriesAccess", mine(user)).map { grant(it.data, "series") }.sortedByDescending { it.createdAt }

    suspend fun attempts(user: User): List<AttemptSummary> =
        api.query("testAttempts", mine(user)).map { AttemptSummary.from(it.id, it.data) }.sortedByDescending { it.startedAt }

    suspend fun startTest(seriesId: String, testId: String, courseId: String?, selfiePath: String?, idPath: String?, devBypass: Boolean): TestSession =
        TestSession.from(
            api.callObject(
                "startTest",
                jsonOf(
                    "seriesId" to seriesId, "testId" to testId, "courseId" to courseId, "selfiePath" to selfiePath, "idPath" to idPath,
                    "devBypass" to if (devBypass) true else null,
                ),
            ),
        )

    private fun running(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>) = jsonOf(
        "attemptId" to session.attemptId, "sessionToken" to session.sessionToken, "answers" to Answers.toJson(answers),
        "timings" to JsonObject(timings.mapValues { JsonPrimitive(it.value) }),
    )

    suspend fun saveAnswers(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>): Saved {
        val o = api.callObject("saveAnswers", running(session, answers, timings))
        return Saved(o.bool("closed"), o.long("serverNow"), o.num("deadlineAt")?.toLong())
    }

    suspend fun submitTest(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>): Report =
        Report.from(api.callObject("submitTest", running(session, answers, timings)))

    suspend fun logViolation(session: TestSession, type: String): ViolationResult {
        val o = api.callObject("logViolation", jsonOf("attemptId" to session.attemptId, "sessionToken" to session.sessionToken, "type" to type))
        return ViolationResult(o.int("count"), o.bool("autoSubmitted"), o.obj("report")?.let { Report.from(it) })
    }

    suspend fun uploadPhoto(path: String, jpeg: ByteArray): String {
        api.upload(path, jpeg, "image/jpeg")
        return path
    }

    suspend fun registerSnapshot(session: TestSession, path: String) {
        api.call("registerSnapshot", jsonOf("attemptId" to session.attemptId, "sessionToken" to session.sessionToken, "path" to path))
    }

    suspend fun report(attemptId: String): Report = Report.from(api.callObject("testReport", jsonOf("attemptId" to attemptId)))

    /** Tells every teacher and admin that something is wrong with a question. */
    suspend fun reportQuestion(questionId: String, message: String) {
        api.call("reportQuestion", jsonOf("questionId" to questionId, "message" to message))
    }

    // ------------------------------------------------------------ files, notes and certificates

    /** A one-hour address for a private file, for players and picture loaders that cannot send the login. */
    suspend fun fileUrl(path: String): String = api.post("/files-url", jsonOf("path" to path)).str("url")

    suspend fun submit(user: User, courseId: String, courseTitle: String, lesson: Lesson, content: LessonContent, name: String, type: String, bytes: ByteArray) {
        val safe = name.replace(Regex("[^A-Za-z0-9._-]+"), "_")
        val now = System.currentTimeMillis()
        val path = "submissions/${user.uid}/${lesson.id}/$now-$safe"
        api.upload(path, bytes, type)
        api.set(
            "submissions/${user.uid}_${lesson.id}",
            jsonOf(
                "userId" to user.uid, "userName" to user.name, "userEmail" to user.email, "courseId" to courseId, "courseTitle" to courseTitle,
                "lessonId" to lesson.id, "lessonTitle" to lesson.title, "filePath" to path, "fileName" to name,
                "maxMarks" to content.maxMarks, "status" to "submitted", "submittedAt" to now,
            ),
        )
    }

    private fun noteFrom(o: JsonObject) =
        Note(o.str("lessonId"), o.str("courseId"), o.str("lessonTitle"), o.str("courseTitle"), o.str("text"), o.bool("bookmarked"))

    suspend fun note(user: User, lessonId: String): Note? = api.document("notes/${user.uid}_$lessonId")?.let { noteFrom(it) }

    suspend fun savedLessons(user: User): List<Note> = api.query("notes", mine(user)).map { noteFrom(it.data) }.filter { it.bookmarked }

    suspend fun saveNote(user: User, note: Note) {
        api.set(
            "notes/${user.uid}_${note.lessonId}",
            jsonOf(
                "userId" to user.uid, "courseId" to note.courseId, "courseTitle" to note.courseTitle, "lessonId" to note.lessonId,
                "lessonTitle" to note.lessonTitle, "text" to note.text, "bookmarked" to note.bookmarked, "updatedAt" to System.currentTimeMillis(),
            ),
        )
    }

    /** For someone who owns some modules: what comes off the full course price, and what is left to pay. */
    suspend fun upgradePrice(courseId: String): Pair<Double, Double> {
        val o = api.callObject("previewPrice", jsonOf("kind" to "course", "refId" to courseId))
        return (o.num("credit") ?: 0.0) to (o.num("amount") ?: 0.0)
    }

    /** The certificate's code, for one module or (with no section) the whole course. */
    suspend fun claimCertificate(courseId: String, sectionId: String? = null): String =
        api.callObject("claimCertificate", jsonOf("courseId" to courseId, "sectionId" to sectionId)).str("code")

    /** Where the student stands for each module's certificate and for the course's. */
    suspend fun certificates(courseId: String): Certificates {
        val o = api.callObject("certificateStatus", jsonOf("courseId" to courseId))
        fun part(p: JsonObject?, id: String?, title: String) = CertificatePart(
            id, title, p?.bool("ready") == true, p?.strOrNull("code"),
        )
        return Certificates(
            o.str("mode") == "manual",
            o.objects("modules").filter { it.int("total") > 0 }.map { part(it, it.str("sectionId"), it.str("title")) },
            part(o["whole"] as? JsonObject, null, "Full course certificate"),
        )
    }

    suspend fun orders(user: User): List<Order> = api.query("orders", mine(user)).map { doc ->
        val d = doc.data
        Order(doc.id, d.objects("items").joinToString(", ") { it.str("title") }, d.num("amount") ?: 0.0, d.str("status"), d.long("createdAt"))
    }.sortedByDescending { it.createdAt }

    // ------------------------------------------------------------ school

    suspend fun feed(): Feed {
        val o = api.callObject("feed")
        return Feed(
            o.objects("announcements").map { FeedItem(it.str("title"), it.str("body"), it.long("createdAt"), it.str("byName")) },
            o.objects("notices").map { FeedItem(it.str("title"), it.str("body"), it.long("at"), "", it.str("link")) },
            o.int("unreadChat"),
        )
    }

    suspend fun library(user: User): Library = coroutineScope {
        val now = System.currentTimeMillis()
        val courses = enrollments(user).filter { it.active(now) }.map { g ->
            async {
                // A course that was unpublished cannot be read any more; it still shows by name
                val course = try {
                    course(g.refId)
                } catch (e: ApiException) {
                    if (e.offline) throw e
                    null
                }
                LibraryCourse(g, course, progress(user, g.refId))
            }
        }
        Library(courses.awaitAll())
    }

    suspend fun rooms(): Rooms {
        val o = api.callObject("chatRooms")
        return Rooms(
            o.objects("rooms").map { Room(it.str("id"), it.str("title"), it.str("kind"), it.str("last"), it.long("lastAt"), it.int("unread")) },
            o.objects("teachers").map { Teacher(it.str("id"), it.str("name")) },
        )
    }

    suspend fun messages(room: String): List<Message> =
        api.callObject("chatMessages", jsonOf("room" to room)).objects("messages").map {
            Message(it.str("id"), it.long("at"), it.str("userId"), it.str("name"), it.str("role"), it.str("text"))
        }

    suspend fun sendMessage(room: String, text: String) {
        api.call("chatSend", jsonOf("room" to room, "text" to text))
    }

    suspend fun schedule(): List<LiveClass> {
        fun link(value: String) = value.takeIf { it.startsWith("https://") }
        return api.callObject("schedule").objects("classes").map {
            LiveClass(
                it.str("id"), it.str("title"), it.long("startsAt"), it.int("durationMin").takeIf { m -> m > 0 } ?: 60,
                it.str("teacher"), link(it.str("joinUrl")), link(it.str("recordingUrl")),
            )
        }
    }

    suspend fun overview(): Overview {
        val o = api.callObject("overview")
        return Overview(
            o.int("streak"), o.int("practiceRounds"),
            o.list("badges").mapNotNull { (it as? JsonPrimitive)?.content },
            o.objects("tests").map { TestScore(it.str("id"), it.str("title"), it.num("score") ?: 0.0, it.num("maxScore") ?: 0.0, it.long("at")) },
            o.objects("weak").map { WeakChapter(it.str("name"), it.int("accuracy"), it.int("total")) },
            o.objects("courses").map { CourseDone(it.str("title"), it.int("done"), it.int("total")) },
            o.objects("attendance").map { Attendance(it.str("name"), it.int("present"), it.int("total")) },
            o.objects("fees").map { Fee(it.str("title"), it.num("amount") ?: 0.0, it.str("dueDate"), it.str("status") == "paid") },
            o.objects("certificates").map { Certificate(it.str("id"), it.str("courseTitle"), it.long("issuedAt")) },
        )
    }

    suspend fun leaderboard(): List<Leader> =
        api.callObject("leaderboard").objects("rows").map { Leader(it.str("name"), it.num("points") ?: 0.0, it.int("tests"), it.bool("me")) }
}
