package co.cimindia.student.data

import co.cimindia.student.core.Answer
import co.cimindia.student.core.TestServer

class RepoTestServer(private val repo: Repo) : TestServer {
    override suspend fun save(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>) =
        repo.saveAnswers(session, answers, timings)

    override suspend fun submit(session: TestSession, answers: Map<String, Answer>, timings: Map<String, Int>) =
        repo.submitTest(session, answers, timings)

    override suspend fun violation(session: TestSession, type: String) = repo.logViolation(session, type)
}
