package co.cimindia.student.core

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import co.cimindia.student.data.ApiException
import co.cimindia.student.data.Report
import co.cimindia.student.data.Saved
import co.cimindia.student.data.TestSession
import co.cimindia.student.data.ViolationResult
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/** What a running test needs from the server */
interface TestServer {
    suspend fun save(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>): Saved
    suspend fun submit(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>): Report
    suspend fun violation(session: TestSession, type: String): ViolationResult
}

enum class SaveState { Saved, Saving, Offline }

/**
 * A test in progress: answers, autosave, the timer, violations and submitting.
 * The rules match components/Test/TestRunner.tsx on the website.
 * [elapsed] is milliseconds since the phone started, which the user cannot change.
 */
class Runner(
    val session: TestSession,
    private val server: TestServer,
    private val scope: CoroutineScope,
    private val elapsed: () -> Long,
) {
    var answers by mutableStateOf(session.answers)
        private set
    var marked by mutableStateOf(emptySet<String>())
        private set
    var index by mutableIntStateOf(0)
        private set
    var saveState by mutableStateOf(SaveState.Saved)
        private set
    var violations by mutableIntStateOf(session.violations)
        private set
    var warning by mutableStateOf("")
    var replaced by mutableStateOf(false)
        private set
    var submitting by mutableStateOf(false)
        private set
    var submitError by mutableStateOf("")
        private set
    var report by mutableStateOf<Report?>(null)
        private set

    private var clock = TestClock(session.deadlineAt, session.serverNow, elapsed())
    var remaining by mutableLongStateOf(clock.remaining(elapsed()))
        private set

    /** Seconds on each question, counted only while the paper is on screen */
    val timings = HashMap(session.timings)

    /** False while the app is in the background */
    var visible = true

    private var finishing = false
    private var retrySubmitAt = 0L
    private var pendingSave: Job? = null
    private val saving = Mutex()
    private val debounce = ViolationDebounce()
    private val unsent = ArrayDeque<String>()
    private val sending = Mutex()

    private val over get() = report != null || replaced

    val question get() = session.questions.getOrNull(index)

    fun go(to: Int) {
        index = to.coerceIn(0, (session.questions.size - 1).coerceAtLeast(0))
    }

    fun status(id: String) = Answers.status(answers[id], id in marked)

    val answered get() = session.questions.count { with(Answers) { !answers[it.id].isBlank } }

    fun toggleMark(id: String) {
        marked = if (id in marked) marked - id else marked + id
    }

    fun answer(questionId: String, answer: Answer?) {
        if (finishing || over) return
        answers = Answers.set(answers, questionId, answer)
        saveState = SaveState.Saving
        pendingSave?.cancel()
        pendingSave = scope.launch {
            delay(1200)
            // Not cancelled by the next tap once it is on its way
            scope.launch { save() }
        }
    }

    suspend fun save() = saving.withLock {
        if (finishing || over) return@withLock
        val sent = answers
        try {
            val result = server.save(session, sent, HashMap(timings))
            clock = TestClock(result.deadlineAt ?: clock.deadlineAt, result.serverNow, elapsed())
            if (sent == answers) saveState = SaveState.Saved
            if (result.closed) finish()
            else flushViolations()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (e is ApiException && e.sessionReplaced) replaced = true else saveState = SaveState.Offline
        }
    }

    /** Runs for as long as the test screen exists. */
    suspend fun tick() {
        var ticks = 0L
        while (scope.isActive && !over) {
            delay(500)
            ticks++
            remaining = clock.remaining(elapsed())
            if (visible && ticks % 2 == 0L) question?.let { timings[it.id] = (timings[it.id] ?: 0) + 1 }
            if (remaining <= 0 && !finishing && elapsed() >= retrySubmitAt) finish()
            // Retry quickly when offline; otherwise save now and then to keep the clock and timings right
            val every = if (saveState == SaveState.Offline) 10L else 60L
            if (ticks % every == 0L && !finishing) scope.launch { save() }
        }
    }

    fun finish(ready: Report? = null) {
        if (finishing || over) return
        finishing = true
        submitting = true
        submitError = ""
        pendingSave?.cancel()
        scope.launch {
            try {
                report = ready ?: server.submit(session, answers, HashMap(timings))
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (e is ApiException && e.sessionReplaced) {
                    replaced = true
                } else {
                    finishing = false
                    retrySubmitAt = elapsed() + 5_000
                    submitError = e.message ?: "Could not submit."
                    saveState = SaveState.Offline
                }
            }
            submitting = false
        }
    }

    fun violation(type: String) {
        if (!session.proctored || finishing || over || !debounce.accept(elapsed())) return
        warning = Proctor.violationText(type)
        unsent.addLast(type)
        scope.launch { flushViolations() }
    }

    /** Violations made without a connection are sent when it returns. */
    private suspend fun flushViolations() = sending.withLock {
        while (unsent.isNotEmpty() && !finishing && !over) {
            try {
                val result = server.violation(session, unsent.first())
                unsent.removeFirst()
                violations = result.count
                if (result.autoSubmitted) finish(result.report)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                if (e is ApiException && e.sessionReplaced) replaced = true
                break
            }
        }
    }
}
