// Audio lectures, infographics, assignment upload and the student's own note.
package co.cimindia.student.ui.learn

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Forward10
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Replay10
import androidx.compose.material.icons.outlined.Bookmark
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import co.cimindia.student.core.Format
import co.cimindia.student.data.Course
import co.cimindia.student.data.Lesson
import co.cimindia.student.data.LessonContent
import co.cimindia.student.data.Note
import co.cimindia.student.data.num
import co.cimindia.student.data.str
import co.cimindia.student.ui.common.BusyButton
import co.cimindia.student.ui.common.Hero
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.Loading
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.rememberAction
import co.cimindia.student.ui.common.toast
import co.cimindia.student.ui.theme.Brand
import coil.compose.AsyncImage
import coil.request.CachePolicy
import coil.request.ImageRequest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/** A recording, streamed from a one-hour address so it is never saved on the phone. */
@Composable
fun AudioLesson(path: String, title: String, startAt: Int, onProgress: (Int) -> Unit, onEnded: () -> Unit) {
    val repo = LocalSession.current.repo
    val progress by rememberUpdatedState(onProgress)
    val ended by rememberUpdatedState(onEnded)

    Load(path, load = { repo.fileUrl(path) }) { url, _ ->
        val player = remember(url) { MediaPlayer() }
        var ready by remember(url) { mutableStateOf(false) }
        var failed by remember(url) { mutableStateOf(false) }
        var playing by remember(url) { mutableStateOf(false) }
        var at by remember(url) { mutableIntStateOf(0) }
        var seeking by remember(url) { mutableStateOf<Float?>(null) }

        DisposableEffect(url) {
            player.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            player.setOnPreparedListener {
                ready = true
                if (startAt > 0 && startAt * 1000 < it.duration - 5000) it.seekTo(startAt * 1000)
                at = it.currentPosition
            }
            player.setOnCompletionListener {
                playing = false
                ended()
            }
            player.setOnErrorListener { _, _, _ ->
                failed = true
                true
            }
            try {
                player.setDataSource(url)
                player.prepareAsync()
            } catch (e: Exception) {
                failed = true
            }
            onDispose {
                if (ready) progress(player.currentPosition / 1000)
                player.release()
            }
        }
        LaunchedEffect(playing) {
            var ticks = 0
            while (playing) {
                delay(500)
                at = player.currentPosition
                if (++ticks % 30 == 0) progress(at / 1000)
            }
        }
        LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) {
            if (playing) {
                player.pause()
                playing = false
            }
        }

        fun seek(ms: Int) {
            at = ms.coerceIn(0, player.duration)
            player.seekTo(at)
        }

        if (failed) {
            Panel { Text("This recording could not be played. Check your connection and open the lesson again.") }
        } else {
            val length = if (ready) player.duration else 0
            Hero {
                Text("AUDIO LECTURE", color = Brand.Gold, style = MaterialTheme.typography.labelLarge)
                Text(title, Modifier.padding(top = 4.dp), color = Color.White, style = MaterialTheme.typography.titleMedium)
                Slider(
                    value = seeking ?: at.toFloat(),
                    onValueChange = { seeking = it },
                    onValueChangeFinished = {
                        seeking?.let { seek(it.toInt()) }
                        seeking = null
                    },
                    valueRange = 0f..length.toFloat().coerceAtLeast(1f),
                    enabled = ready,
                    colors = SliderDefaults.colors(thumbColor = Brand.Gold, activeTrackColor = Brand.Gold, inactiveTrackColor = Color.White.copy(alpha = 0.25f)),
                    modifier = Modifier.padding(top = 8.dp),
                )
                Row(Modifier.fillMaxWidth()) {
                    Text(Format.videoClock(at / 1000.0), Modifier.weight(1f), color = Color.White.copy(alpha = 0.75f))
                    Text(Format.videoClock(length / 1000.0), color = Color.White.copy(alpha = 0.75f))
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                    IconButton({ seek(player.currentPosition - 10_000) }, enabled = ready) { Icon(Icons.Filled.Replay10, "Back 10 seconds", tint = Color.White) }
                    FilledIconButton(
                        {
                            if (playing) player.pause() else player.start()
                            playing = !playing
                        },
                        Modifier.padding(horizontal = 18.dp).size(64.dp), enabled = ready,
                        colors = IconButtonDefaults.filledIconButtonColors(containerColor = Brand.Gold, contentColor = Brand.OnGold),
                    ) { Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, "Play or pause", Modifier.size(34.dp)) }
                    IconButton({ seek(player.currentPosition + 10_000) }, enabled = ready) { Icon(Icons.Filled.Forward10, "Forward 10 seconds", tint = Color.White) }
                }
            }
        }
    }
}

@Composable
private fun Protected(url: String, watermark: String, modifier: Modifier) {
    val context = LocalContext.current
    Box(modifier, contentAlignment = Alignment.Center) {
        AsyncImage(
            // Never written to the phone's storage
            model = ImageRequest.Builder(context).data(url).diskCachePolicy(CachePolicy.DISABLED).build(),
            contentDescription = "Infographic", contentScale = ContentScale.FillWidth, modifier = Modifier.fillMaxWidth(),
        )
        Text(watermark, Modifier.rotate(-30f), color = Color.Gray.copy(alpha = 0.4f), style = MaterialTheme.typography.titleLarge)
    }
}

/** An infographic; tapping it opens it full screen, where two fingers zoom. */
@Composable
fun ImageLesson(path: String, watermark: String) {
    val repo = LocalSession.current.repo
    var full by remember { mutableStateOf(false) }

    Load(path, load = { repo.fileUrl(path) }) { url, _ ->
        Column {
            Protected(url, watermark, Modifier.fillMaxWidth().heightIn(min = 160.dp).clickable { full = true })
            Hint("Tap the picture to zoom.", Modifier.padding(top = 6.dp))
        }
        if (full) {
            Dialog({ full = false }, DialogProperties(usePlatformDefaultWidth = false, securePolicy = SecureFlagPolicy.SecureOn)) {
                var zoom by remember { mutableFloatStateOf(1f) }
                var shift by remember { mutableStateOf(Offset.Zero) }
                Box(
                    Modifier.fillMaxSize().background(Color.Black).pointerInput(Unit) {
                        detectTransformGestures { _, pan, change, _ ->
                            zoom = (zoom * change).coerceIn(1f, 8f)
                            shift = if (zoom == 1f) Offset.Zero else shift + pan
                        }
                    },
                    contentAlignment = Alignment.Center,
                ) {
                    Protected(url, watermark, Modifier.fillMaxWidth().graphicsLayer(scaleX = zoom, scaleY = zoom, translationX = shift.x, translationY = shift.y))
                    IconButton({ full = false }, Modifier.align(Alignment.TopEnd).padding(16.dp).background(Color.Black.copy(alpha = 0.6f), CircleShape)) {
                        Icon(Icons.Filled.Close, "Close", tint = Color.White)
                    }
                }
            }
        }
    }
}

private fun Context.fileName(uri: Uri): String =
    contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) it.getString(0) else null
    } ?: "answer"

private const val LARGEST_ANSWER = 15 * 1024 * 1024

@Composable
fun AssignmentLesson(course: Course, lesson: Lesson, content: LessonContent, onSent: () -> Unit) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    val context = LocalContext.current
    val action = rememberAction()

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Panel {
            Text(content.instructions ?: "No instructions yet.")
            content.dueDate?.let { Hint("Due $it", Modifier.padding(top = 6.dp)) }
            content.maxMarks?.let { Hint("Marks: ${Format.number(it)}") }
            content.attachmentPath?.takeIf { it.isNotBlank() }?.let { path ->
                if (path.endsWith(".pdf", ignoreCase = true)) {
                    TextButton({ nav.pdf(path, "Question file") }) { Text("Read the question file") }
                } else {
                    ImageLesson(path, nav.user.email)
                }
            }
        }
        Load(lesson.id, load = { repo.submission(nav.user, lesson.id) }) { sent, reload ->
            val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
                if (uri != null) action {
                    val name = context.fileName(uri)
                    val bytes = withContext(Dispatchers.IO) {
                        context.contentResolver.openInputStream(uri)?.use { input ->
                            val out = java.io.ByteArrayOutputStream()
                            val buffer = ByteArray(64 * 1024)
                            while (out.size() <= LARGEST_ANSWER) {
                                val n = input.read(buffer)
                                if (n < 0) break
                                out.write(buffer, 0, n)
                            }
                            out.toByteArray()
                        }
                    } ?: throw IllegalStateException("That file could not be read.")
                    if (bytes.size > LARGEST_ANSWER) throw IllegalStateException("Files up to 15 MB are allowed.")
                    val type = context.contentResolver.getType(uri) ?: "application/octet-stream"
                    repo.submit(nav.user, course.id, course.title, lesson, content, name, type, bytes)
                    context.toast("Submitted.")
                    onSent()
                    reload()
                }
            }
            val graded = sent?.str("status") == "graded"
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (sent != null) {
                    Panel {
                        Text(if (graded) "Checked" else "Submitted, waiting to be checked", style = MaterialTheme.typography.titleSmall)
                        Hint(sent.str("fileName"))
                        sent.num("marks")?.let { Text("Marks: ${Format.number(it)}") }
                        if (sent.str("feedback").isNotBlank()) Text(sent.str("feedback"))
                    }
                }
                if (!graded) {
                    BusyButton(if (sent == null) "Choose a file and submit" else "Replace the file", action.busy) {
                        pick.launch(arrayOf("application/pdf", "image/*"))
                    }
                }
            }
        }
    }
}

/** Only the student sees this. The bookmark puts the lesson on "My learning". */
@Composable
fun NotePanel(course: Course, lesson: Lesson) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    val context = LocalContext.current
    val action = rememberAction()

    androidx.compose.runtime.key(lesson.id) {
        var note by remember { mutableStateOf<Note?>(null) }
        var text by remember { mutableStateOf("") }
        var loaded by remember { mutableStateOf(false) }
        LaunchedEffect(Unit) {
            co.cimindia.student.ui.common.attempt { repo.note(nav.user, lesson.id) }.onSuccess {
                note = it ?: Note(lesson.id, course.id, lesson.title, course.title, "", false)
                text = it?.text.orEmpty()
                loaded = true
            }
        }
        val current = note
        if (!loaded || current == null) {
            Loading()
        } else {
            Panel {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("My note", Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
                    IconButton({
                        action {
                            val next = current.copy(text = text, bookmarked = !current.bookmarked)
                            repo.saveNote(nav.user, next)
                            note = next
                        }
                    }) {
                        Icon(
                            if (current.bookmarked) Icons.Outlined.Bookmark else Icons.Outlined.BookmarkBorder,
                            if (current.bookmarked) "Remove from saved lessons" else "Save lesson", tint = Brand.Navy,
                        )
                    }
                }
                OutlinedTextField(
                    text, { text = it.take(5000) }, Modifier.fillMaxWidth(), placeholder = { Text("Only you can see this.") },
                    minLines = 3, shape = RoundedCornerShape(12.dp),
                )
                OutlinedButton(
                    {
                        action {
                            val next = current.copy(text = text)
                            repo.saveNote(nav.user, next)
                            note = next
                            context.toast("Saved.")
                        }
                    },
                    Modifier.padding(top = 8.dp), enabled = !action.busy && text != current.text,
                ) { Text("Save note") }
            }
        }
    }
}
