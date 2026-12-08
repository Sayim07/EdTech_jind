package co.cimindia.student

import co.cimindia.student.core.Answer
import co.cimindia.student.core.Runner
import co.cimindia.student.core.SaveState
import co.cimindia.student.core.TestServer
import co.cimindia.student.data.ApiException
import co.cimindia.student.data.Question
import co.cimindia.student.data.Report
import co.cimindia.student.data.Saved
import co.cimindia.student.data.TestSession
import co.cimindia.student.data.ViolationResult
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class RunnerTest {
    private class FakeServer : TestServer {
        var offline = false
        var replaced = false
        val saved = mutableListOf<Map<String, Answer>>()
        var submits = 0
        val violations = mutableListOf<String>()

        private fun check() {
            if (replaced) throw ApiException("session-replaced", "internal", 409)
            if (offline) throw ApiException("offline", "network", 0)
        }

        override suspend fun save(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>): Saved {
            check()
            saved += answers
            return Saved(false, 0, null)
        }

        override suspend fun submit(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>): Report {
            check()
            submits++
            return Report.from(JsonObject(emptyMap()))
        }

        override suspend fun violation(session: TestSession, type: String): ViolationResult {
            check()
            violations += type
            return ViolationResult(violations.size, false, null)
        }
    }

    private val session = TestSession(
        "a1", "t1", 0, 60_000, true, 5, 0, "Test", "Series", emptyMap(), emptyMap(),
        listOf(Question("q1", "MCQ", "<p>?</p>", emptyList(), 0, "")),
    )

    private fun TestScope.runner(server: FakeServer) = Runner(session, server, backgroundScope) { testScheduler.currentTime }

    @Test fun answersAreSavedShortlyAfterTheLastChange() = runTest {
        val server = FakeServer()
        val runner = runner(server)
        runner.answer("q1", Answer.One("a"))
        advanceTimeBy(500)
        runner.answer("q1", Answer.One("b"))
        advanceTimeBy(1_300)
        runCurrent()
        assertEquals(listOf(mapOf<String, Answer>("q1" to Answer.One("b"))), server.saved)
        assertEquals(SaveState.Saved, runner.saveState)
    }

    @Test fun timeRunningOutSubmitsOnceAndRetriesWhenOffline() = runTest {
        val server = FakeServer().apply { offline = true }
        val runner = runner(server)
        val ticking = backgroundScope.launch { runner.tick() }
        advanceTimeBy(62_000)
        assertEquals(0, server.submits)
        assertEquals(SaveState.Offline, runner.saveState)
        server.offline = false
        advanceTimeBy(10_000)
        assertEquals(1, server.submits)
        assertNotNull(runner.report)
        ticking.cancel()
    }

    @Test fun violationsMadeOfflineAreSentLater() = runTest {
        val server = FakeServer().apply { offline = true }
        val runner = runner(server)
        runner.violation("window_blur")
        runCurrent()
        assertTrue(server.violations.isEmpty())
        server.offline = false
        runner.save()
        assertEquals(listOf("window_blur"), server.violations)
        assertEquals(1, runner.violations)
    }

    @Test fun openingElsewhereStopsThisOne() = runTest {
        val server = FakeServer().apply { replaced = true }
        val runner = runner(server)
        runner.save()
        assertTrue(runner.replaced)
    }

}
