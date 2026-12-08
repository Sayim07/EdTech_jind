package co.cimindia.student.ui.tests

import android.view.WindowManager
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalTextToolbar
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.TextToolbar
import androidx.compose.ui.platform.TextToolbarStatus
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import co.cimindia.student.core.Answer
import co.cimindia.student.core.Answers
import co.cimindia.student.core.Proctor
import co.cimindia.student.core.QuestionStatus
import co.cimindia.student.core.Runner
import co.cimindia.student.core.SaveState
import co.cimindia.student.core.TestClock
import co.cimindia.student.data.Question
import co.cimindia.student.platform.Notifications
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.ReportQuestion
import co.cimindia.student.ui.common.RichText
import co.cimindia.student.ui.common.attempt
import co.cimindia.student.ui.common.findActivity
import co.cimindia.student.ui.common.toast
import co.cimindia.student.ui.theme.Brand
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import kotlin.random.Random

/** No cut, copy or paste menu on the paper */
private object NoTextMenu : TextToolbar {
    override val status = TextToolbarStatus.Hidden
    override fun hide() {}
    override fun showMenu(
        rect: Rect,
        onCopyRequested: (() -> Unit)?,
        onPasteRequested: (() -> Unit)?,
        onCutRequested: (() -> Unit)?,
        onSelectAllRequested: (() -> Unit)?,
    ) {
    }
}

/**
 * The paper. Pop-ups here are drawn inside the screen rather than as dialog windows, because a
 * proctored test treats the app losing window focus as a violation.
 */
@Composable
fun RunnerScreen(runner: Runner, camera: ProctorCamera) {
    val context = LocalContext.current
    val session = runner.session
    var confirm by remember { mutableStateOf(false) }
    var palette by remember { mutableStateOf(false) }

    TestWindow()
    DisposableEffect(Unit) {
        Notifications.examRunning = true
        onDispose { Notifications.examRunning = false }
    }
    BackHandler {
        when {
            confirm -> confirm = false
            palette -> palette = false
            else -> context.toast("You cannot leave a running test. Use Submit when you are done.")
        }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_START) { runner.visible = true }
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) {
        runner.visible = false
        if (context.findActivity()?.isChangingConfigurations != true) runner.violation("app_backgrounded")
    }
    val scope = rememberCoroutineScope()
    LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { scope.launch { runner.save() } }
    if (session.proctored) {
        Guards(runner)
        Snapshots(runner, camera)
    }

    val question = runner.question
    CompositionLocalProvider(LocalTextToolbar provides NoTextMenu) {
        Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background).safeDrawingPadding()) {
            Column(Modifier.fillMaxSize()) {
                TopBar(runner) { palette = true }
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    if (runner.warning.isNotEmpty() && session.proctored) {
                        val left = session.maxViolations - runner.violations
                        Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFFDEBEC))) {
                            Column(Modifier.padding(12.dp)) {
                                Text("${runner.warning}. This was recorded.", style = MaterialTheme.typography.titleSmall, color = Brand.Danger)
                                Text(if (left > 0) "$left more and the test is submitted automatically." else "The test is being submitted.")
                                TextButton({ runner.warning = "" }) { Text("Dismiss") }
                            }
                        }
                    }
                    Sections(runner)
                    if (question == null) {
                        Text("This test has no questions.")
                    } else {
                        key(question.id) {
                            Paper(runner, question)
                            ReportQuestion(question.id)
                        }
                    }
                    // Room for the camera picture, which floats over the corner
                    if (session.proctored) Spacer(Modifier.size(150.dp))
                }
                BottomBar(runner) { confirm = true }
            }

            if (session.proctored) {
                Column(Modifier.align(Alignment.BottomEnd).padding(end = 10.dp, bottom = 130.dp).width(96.dp).border(2.dp, Brand.Danger)) {
                    camera.Preview(Modifier.fillMaxWidth().aspectRatio(3f / 4f))
                    Text("PROCTORING ON", Modifier.fillMaxWidth().background(Brand.Danger).padding(2.dp), color = Color.White, textAlign = TextAlign.Center, style = MaterialTheme.typography.labelSmall)
                }
            }

            if (palette) {
                Overlay {
                    Text("Questions", style = MaterialTheme.typography.titleLarge)
                    Hint("${runner.answered} of ${session.questions.size} answered. Filled: answered. Gold: marked.")
                    Palette(runner, Modifier.heightIn(max = 360.dp).padding(vertical = 12.dp)) {
                        runner.go(it)
                        palette = false
                    }
                    Button({ palette = false; confirm = true }, Modifier.fillMaxWidth()) { Text("Submit test") }
                    TextButton({ palette = false }, Modifier.fillMaxWidth()) { Text("Close") }
                }
            }
            if (confirm) {
                Overlay {
                    val skipped = session.questions.size - runner.answered
                    Text("Submit your test?", style = MaterialTheme.typography.titleLarge)
                    Text(
                        "You answered ${runner.answered} of ${session.questions.size} questions. " +
                            (if (skipped > 0) "Unanswered questions score zero. " else "") + "You cannot change answers after submitting.",
                        Modifier.padding(vertical = 12.dp),
                    )
                    Button({ confirm = false; runner.finish() }, Modifier.fillMaxWidth()) { Text("Submit test") }
                    TextButton({ confirm = false }, Modifier.fillMaxWidth()) { Text("Keep working") }
                }
            }
            if (runner.submitting) {
                Overlay {
                    CircularProgressIndicator(Modifier.align(Alignment.CenterHorizontally))
                    Text("Submitting your test…", Modifier.fillMaxWidth().padding(top = 12.dp), textAlign = TextAlign.Center)
                }
            } else if (runner.submitError.isNotEmpty() && runner.remaining <= 0) {
                Overlay {
                    Text("Time is up", style = MaterialTheme.typography.titleLarge)
                    Text("${runner.submitError} Your saved answers are safe. Trying again every few seconds.", Modifier.padding(vertical = 12.dp))
                    Button({ runner.finish() }, Modifier.fillMaxWidth()) { Text("Try now") }
                }
            }
            if (runner.replaced) {
                val nav = LocalNav.current
                Overlay {
                    Text("This test was opened somewhere else", style = MaterialTheme.typography.titleLarge)
                    Text("Only one device can take a test at a time. Continue on the newer one.", Modifier.padding(vertical = 12.dp))
                    Button({ nav.back() }, Modifier.fillMaxWidth()) { Text("Close") }
                }
            }
        }
    }
}

/** Full screen, and the screen stays on, for as long as the paper is open. */
@Composable
private fun TestWindow() {
    val context = LocalContext.current
    DisposableEffect(Unit) {
        val window = context.findActivity()?.window
        val bars = window?.let { WindowCompat.getInsetsController(it, it.decorView) }
        window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        bars?.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        bars?.hide(WindowInsetsCompat.Type.systemBars())
        // Pins the app, so Home and Recent apps do nothing until the paper is handed in. The phone
        // asks the student first, and Android always keeps its own gesture for getting out
        val activity = context.findActivity()
        runCatching { activity?.startLockTask() }
        context.toast("Allow pinning: the test stays on screen until you submit.")
        onDispose {
            runCatching { activity?.stopLockTask() }
            window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            bars?.show(WindowInsetsCompat.Type.systemBars())
        }
    }
}

/** Notices the window losing focus (notification shade, another window) and split screen. */
@Composable
private fun Guards(runner: Runner) {
    val context = LocalContext.current
    val window = LocalWindowInfo.current
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(runner) {
        val opened = android.os.SystemClock.elapsedRealtime()
        snapshotFlow { window.isWindowFocused }.collectLatest { focused ->
            if (!focused) {
                delay(700)
                // The phone's own "pin this app?" question takes the focus as the test opens
                val settled = android.os.SystemClock.elapsedRealtime() - opened > 15_000
                if (settled && owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) runner.violation("window_blur")
            }
        }
    }
    LaunchedEffect(runner) {
        var split = false
        while (true) {
            val now = context.findActivity()?.isInMultiWindowMode == true
            if (now && !split) runner.violation("left_fullscreen")
            split = now
            delay(1_000)
        }
    }
}

/** One photo just after the start, then one at a random moment in each six minutes. */
@Composable
private fun Snapshots(runner: Runner, camera: ProctorCamera) {
    val repo = LocalSession.current.repo
    val uid = LocalNav.current.user.uid
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(runner) {
        attempt { camera.start(owner) }
        val opened = android.os.SystemClock.elapsedRealtime()
        var slot = 0
        while (runner.report == null) {
            val at = opened + Proctor.snapshotAt(slot, Random.nextDouble())
            delay((at - android.os.SystemClock.elapsedRealtime()).coerceAtLeast(1_000))
            // A missed photo must never break the test
            if (runner.visible) {
                attempt {
                    val jpeg = camera.photo() ?: return@attempt
                    val path = repo.uploadPhoto("proctoring/$uid/${runner.session.attemptId}/snap-${System.currentTimeMillis()}.jpg", jpeg)
                    repo.registerSnapshot(runner.session, path)
                }
            }
            slot++
        }
    }
}

@Composable
private fun TopBar(runner: Runner, openPalette: () -> Unit) {
    val session = runner.session
    Column(Modifier.fillMaxWidth().background(Color.White).padding(horizontal = 16.dp, vertical = 8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Column(Modifier.weight(1f)) {
                Text(session.title, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Hint("Question ${runner.index + 1} of ${session.questions.size}")
            }
            val low = runner.remaining < 5 * 60_000
            Text(
                TestClock.format(runner.remaining),
                Modifier.border(BorderStroke(1.dp, if (low) Brand.Danger else Brand.Line), RoundedCornerShape(8.dp)).padding(horizontal = 10.dp, vertical = 6.dp),
                color = if (low) Brand.Danger else Brand.Ink,
                style = MaterialTheme.typography.titleLarge,
            )
            IconButton(openPalette) { Icon(Icons.Filled.GridView, "Question list") }
        }
        val saved = when (runner.saveState) {
            SaveState.Saved -> "All answers saved"
            SaveState.Saving -> "Saving…"
            SaveState.Offline -> "Offline. Answers will save when you are back online."
        }
        Hint(if (session.proctored) "Violations: ${runner.violations} of ${session.maxViolations} · $saved" else saved)
    }
}

/** Papers with more than one subject get a button for each */
@Composable
private fun Sections(runner: Runner) {
    val sections = remember(runner.session) {
        runner.session.questions.mapIndexed { i, q -> q.subject to i }.filter { it.first.isNotEmpty() }.distinctBy { it.first }
    }
    if (sections.size < 2) return
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        sections.forEach { (name, at) ->
            FilterChip(runner.question?.subject == name, { runner.go(at) }, { Text(name.replaceFirstChar { it.uppercase() }) })
        }
    }
}

@Composable
private fun Paper(runner: Runner, q: Question) {
    val value = runner.answers[q.id]
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        RichText(q.question)
        when (q.type) {
            "MCQ", "MSQ" -> {
                val multi = q.type == "MSQ"
                if (multi) Hint("Select all that apply.")
                q.options.forEach { option ->
                    val on = Answers.isChosen(value, option.id)
                    val pick = {
                        val latest = runner.answers[q.id]
                        runner.answer(q.id, if (multi) Answers.toggle(latest, option.id) else Answer.One(option.id))
                    }
                    Card(
                        Modifier.fillMaxWidth().clickable(onClick = pick),
                        colors = CardDefaults.cardColors(containerColor = if (on) Brand.Accent else Color.White),
                        border = BorderStroke(if (on) 2.dp else 1.dp, if (on) Brand.Navy else Brand.Line),
                    ) {
                        Row(Modifier.padding(8.dp).heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
                            if (multi) Checkbox(on, { pick() }) else RadioButton(on, pick)
                            RichText(option.value, Modifier.weight(1f).padding(end = 8.dp), onTap = pick)
                        }
                    }
                }
            }
            "Numerical" -> {
                val typed = (value as? Answer.One)?.value.orEmpty()
                OutlinedTextField(
                    typed,
                    { runner.answer(q.id, Answer.One(Answers.cleanNumber(it))) },
                    label = { Text(if (q.decimalPrecision > 0) "Your answer (${q.decimalPrecision} decimal places)" else "Your answer") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal, autoCorrectEnabled = false),
                )
                // Many number keyboards have no minus key
                OutlinedButton({ runner.answer(q.id, Answer.One(Answers.flipSign(typed))) }) { Text("+ / −") }
            }
            else -> OutlinedTextField(
                (value as? Answer.One)?.value.orEmpty(),
                { runner.answer(q.id, Answer.One(it.take(500))) },
                Modifier.fillMaxWidth(),
                label = { Text("Your answer") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(autoCorrectEnabled = false),
            )
        }
    }
}

@Composable
private fun BottomBar(runner: Runner, submit: () -> Unit) {
    val q = runner.question
    val last = runner.index >= runner.session.questions.size - 1
    Column(Modifier.fillMaxWidth().background(Color.White).padding(horizontal = 12.dp, vertical = 4.dp)) {
        if (q != null) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                TextButton({ runner.toggleMark(q.id) }) { Text(if (q.id in runner.marked) "Unmark" else "Mark for review") }
                TextButton({ runner.answer(q.id, null) }, enabled = q.id in runner.answers) { Text("Clear answer") }
            }
        }
        Row(Modifier.fillMaxWidth().padding(bottom = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton({ runner.go(runner.index - 1) }, Modifier.weight(1f), enabled = runner.index > 0) { Text("Previous") }
            Button({ if (last) submit() else runner.go(runner.index + 1) }, Modifier.weight(1f)) { Text(if (last) "Submit" else "Next") }
        }
    }
}

@Composable
private fun Palette(runner: Runner, modifier: Modifier, select: (Int) -> Unit) {
    LazyVerticalGrid(GridCells.Adaptive(48.dp), modifier, horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(runner.session.questions.size) { i ->
            val status = runner.status(runner.session.questions[i].id)
            val fill = when (status) {
                QuestionStatus.Answered -> Brand.Navy
                QuestionStatus.Marked -> Brand.Gold
                QuestionStatus.UnAnswered -> Color.White
            }
            Box(
                Modifier.size(48.dp).background(fill, RoundedCornerShape(8.dp))
                    .border(if (i == runner.index) 3.dp else 1.dp, if (i == runner.index) Brand.Ink else Brand.Line, RoundedCornerShape(8.dp))
                    .clickable { select(i) },
                contentAlignment = Alignment.Center,
            ) {
                Text("${i + 1}", color = if (status == QuestionStatus.Answered) Color.White else Brand.Ink)
            }
        }
    }
}

@Composable
private fun Overlay(content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit) {
    Box(
        // Takes the taps, so nothing behind can be pressed
        Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.55f)).clickable(interactionSource = null, indication = null) {},
        contentAlignment = Alignment.Center,
    ) {
        Card(Modifier.fillMaxWidth().padding(24.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
            Column(Modifier.padding(20.dp), content = content)
        }
    }
}
