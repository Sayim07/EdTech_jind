package co.cimindia.student.ui.tests

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.os.SystemClock
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import co.cimindia.student.BuildConfig
import co.cimindia.student.core.Format
import co.cimindia.student.core.Runner
import co.cimindia.student.data.AttemptSummary
import co.cimindia.student.data.Repo
import co.cimindia.student.data.RepoTestServer
import co.cimindia.student.data.Series
import co.cimindia.student.data.SeriesTest
import co.cimindia.student.data.TestSession
import co.cimindia.student.ui.common.BusyButton
import co.cimindia.student.ui.common.Heading
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.rememberAction
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

/** Keeps a running test alive while its screen is redrawn. */
class TestModel : ViewModel() {
    var runner by mutableStateOf<Runner?>(null)
        private set

    fun begin(session: TestSession, repo: Repo) {
        val next = Runner(session, RepoTestServer(repo), viewModelScope) { SystemClock.elapsedRealtime() }
        runner = next
        viewModelScope.launch { next.tick() }
    }
}

private data class Intro(val series: Series?, val test: SeriesTest?, val owned: Boolean, val attempts: List<AttemptSummary>)

@Composable
fun TestScreen(seriesId: String, testId: String, courseId: String?) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    val context = LocalContext.current
    val model: TestModel = viewModel()
    val camera = remember { ProctorCamera(context.applicationContext) }
    var checking by remember { mutableStateOf(false) }

    val runner = model.runner
    if (runner != null) {
        val report = runner.report
        if (report != null) {
            DisposableEffect(Unit) {
                camera.stop()
                onDispose { }
            }
            Page("Your report") { ReportView(report) }
        } else {
            RunnerScreen(runner, camera)
        }
        return
    }

    Page(if (checking) "Proctoring check" else "Test") {
        Load(seriesId, testId, load = {
            coroutineScope {
                val series = async { repo.series(seriesId) }
                val test = async { repo.test(seriesId, testId) }
                val access = async { repo.seriesAccess(nav.user, seriesId) }
                val attempts = async { repo.attempts(nav.user) }
                Intro(series.await(), test.await(), access.await() != null, attempts.await().filter { it.testId == testId })
            }
        }) { intro, reload ->
            val series = intro.series
            val test = intro.test
            if (series == null || test == null) {
                Rows { item { Hint("This test was not found.") } }
                return@Load
            }
            val now = System.currentTimeMillis()
            val resume = intro.attempts.any { it.running && it.deadlineAt > now }
            suspend fun start(selfie: String?, id: String?, bypass: Boolean) {
                model.begin(repo.startTest(seriesId, testId, courseId, selfie, id, bypass), repo)
            }
            if (checking) {
                ProctorSetup(camera, test, resume, ::start) {
                    camera.stop()
                    checking = false
                }
            } else {
                Instructions(series, test, intro, resume, courseId, { checking = true }, { start(null, null, false) }, reload)
            }
        }
    }
}

@Composable
private fun Instructions(
    series: Series,
    test: SeriesTest,
    intro: Intro,
    resume: Boolean,
    courseId: String?,
    check: () -> Unit,
    start: suspend () -> Unit,
    reload: () -> Unit,
) {
    val nav = LocalNav.current
    val action = rememberAction()
    val now = System.currentTimeMillis()
    val finished = intro.attempts.firstOrNull { !it.running }
    // A test inside a course is opened with its course; the server checks the enrolment
    val blocked = when {
        !intro.owned && !test.isFreePreview && courseId == null -> "Join this test series to take this test."
        resume -> null
        test.availableFrom > 0 && now < test.availableFrom -> "This test opens on ${Format.dateTime(test.availableFrom)}."
        test.availableUntil > 0 && now > test.availableUntil -> "The window for this test has closed."
        intro.attempts.size >= test.attemptsAllowed -> "You have used all your attempts."
        else -> null
    }

    Rows {
        item {
            Hint(series.title)
            Text(test.title, style = MaterialTheme.typography.headlineSmall)
        }
        item {
            Panel {
                Text("${Format.plural(test.questionCount, "question")} · ${test.durationMin} minutes · ${Format.number(test.totalMarks)} marks")
            }
        }
        item {
            Heading("Instructions")
            val lines = listOfNotNull(
                "Each right answer gives +${Format.number(test.marksCorrect)}. Each wrong answer takes off ${Format.number(test.marksWrong)}. Unanswered questions score 0.",
                "The timer runs on our server. Changing your phone's clock does nothing.",
                "Your answers are saved as you go. If your connection drops, reopen the test to continue with the real time left.",
                "You can take this test ${Format.plural(test.attemptsAllowed, "time")}.",
                test.instructions,
                if (test.availableUntil > 0) "Closes ${Format.dateTime(test.availableUntil)}." else null,
            )
            lines.forEach { Text("•  $it", Modifier.padding(top = 6.dp)) }
        }
        if (series.proctored) {
            item {
                Panel(colour = MaterialTheme.colorScheme.primaryContainer) {
                    Text("This test is proctored", style = MaterialTheme.typography.titleSmall)
                    Text(
                        "You will take a selfie${if (test.requireId) " and a photo of your ID card" else ""}, then the test opens in full screen. " +
                            "Leaving the app or the test window is recorded, and after ${series.maxViolations} violations the test is submitted. A teacher reviews each attempt.",
                        Modifier.padding(top = 6.dp),
                    )
                }
            }
        }
        item {
            if (blocked != null) {
                Text(blocked)
                if (!intro.owned && !test.isFreePreview) OutlinedButton({ nav.tab("courses") }) { Text("View courses") }
            } else {
                BusyButton(
                    if (resume) "Resume test" else if (series.proctored) "Continue to proctoring check" else "Start test",
                    action.busy,
                ) { if (series.proctored) check() else action { start() } }
            }
            if (finished != null) OutlinedButton({ nav.report(finished.id) }, Modifier.padding(top = 8.dp)) { Text("See your report") }
            TextButton(reload) { Text("Refresh") }
        }
    }
}

/** Before a proctored test: consent, camera, a selfie and, when the test asks, a photo of the ID card. */
@Composable
private fun ProctorSetup(
    camera: ProctorCamera,
    test: SeriesTest,
    resume: Boolean,
    start: suspend (selfie: String?, id: String?, bypass: Boolean) -> Unit,
    cancel: () -> Unit,
) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val begin = rememberAction()
    val snap = rememberAction()
    var consent by remember { mutableStateOf(false) }
    var on by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    var selfie by remember { mutableStateOf<ByteArray?>(null) }
    var idCard by remember { mutableStateOf<ByteArray?>(null) }

    fun open() {
        try {
            camera.start(owner)
            on = true
            failed = false
        } catch (e: Exception) {
            failed = true
        }
    }

    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) open() else failed = true
    }
    val ready = consent && on && (resume || (selfie != null && (!test.requireId || idCard != null)))

    Rows {
        item {
            Hint(if (resume) "Turn the camera back on to continue your test." else "A few quick steps before the test starts.")
        }
        item {
            Panel {
                Row(verticalAlignment = Alignment.Top) {
                    Checkbox(consent, { consent = it })
                    Text(
                        "I agree. My camera will take still photos (no video, no sound) before and during the test. Leaving the app or full screen is recorded. " +
                            "The photos are used only to check this attempt and are deleted after a set period. If I am under 18, my parent or guardian agrees too.",
                        Modifier.padding(top = 12.dp),
                    )
                }
            }
        }
        item {
            Panel {
                Text("Camera", style = MaterialTheme.typography.titleSmall)
                if (!on) {
                    OutlinedButton(
                        {
                            val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                            if (granted) open() else ask.launch(Manifest.permission.CAMERA)
                        },
                        Modifier.padding(top = 8.dp),
                        enabled = consent,
                    ) { Text("Turn on camera") }
                } else {
                    camera.Preview(Modifier.fillMaxWidth().aspectRatio(3f / 4f).padding(top = 8.dp))
                    Hint("Make sure your face is clearly visible and the room is well lit.")
                }
                if (failed) {
                    Text(
                        "The camera could not be turned on. Allow camera access for CIM India in your phone's settings, close other camera apps, then try again.",
                        color = MaterialTheme.colorScheme.error,
                    )
                    // The local test server can skip the camera, as the website allows on localhost
                    if (BuildConfig.DEBUG && repo.api.isLocal) {
                        TextButton({ begin { start(null, null, true) } }) { Text("Skip camera (local testing only)") }
                    }
                }
            }
        }
        if (!resume) {
            item {
                Shot("Selfie", "Look at the camera.", selfie, on && !snap.busy) {
                    snap { selfie = camera.photo() ?: error("The camera is not ready yet. Wait a second and try again.") }
                }
            }
            if (test.requireId) {
                item {
                    Shot("ID card", "Hold your school or government ID card (front) next to your face.", idCard, on && !snap.busy) {
                        snap { idCard = camera.photo() ?: error("The camera is not ready yet. Wait a second and try again.") }
                    }
                }
            }
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                BusyButton("Start test in full screen", begin.busy, enabled = ready) {
                    begin {
                        var selfiePath: String? = null
                        var idPath: String? = null
                        if (!resume) {
                            val folder = "proctoring/${nav.user.uid}/pre-${test.id}"
                            selfiePath = repo.uploadPhoto("$folder/selfie-${System.currentTimeMillis()}.jpg", selfie!!)
                            if (test.requireId) idPath = repo.uploadPhoto("$folder/id-${System.currentTimeMillis()}.jpg", idCard!!)
                        }
                        start(selfiePath, idPath, false)
                    }
                }
                OutlinedButton(cancel, enabled = !begin.busy) { Text("Cancel") }
            }
        }
    }
}

@Composable
private fun Shot(label: String, hint: String, jpeg: ByteArray?, enabled: Boolean, take: () -> Unit) {
    val image = remember(jpeg) { jpeg?.let { BitmapFactory.decodeByteArray(it, 0, it.size)?.asImageBitmap() } }
    Panel {
        Text(label, style = MaterialTheme.typography.titleSmall)
        Hint(hint)
        if (image != null) Image(image, "$label preview", Modifier.fillMaxWidth(0.5f).padding(top = 8.dp).aspectRatio(image.width.toFloat() / image.height))
        OutlinedButton(take, Modifier.padding(top = 8.dp), enabled = enabled) {
            Text(if (jpeg == null) "Take ${label.lowercase()}" else "Retake ${label.lowercase()}")
        }
    }
}
