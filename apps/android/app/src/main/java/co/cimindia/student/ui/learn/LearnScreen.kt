package co.cimindia.student.ui.learn

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import co.cimindia.student.core.YouTubeId
import co.cimindia.student.data.Course
import co.cimindia.student.data.Grant
import co.cimindia.student.data.Lesson
import co.cimindia.student.data.LessonContent
import co.cimindia.student.data.Outline
import co.cimindia.student.data.Progress
import co.cimindia.student.ui.common.BusyButton
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.Title
import co.cimindia.student.ui.common.YouTubePlayer
import co.cimindia.student.ui.common.attempt
import co.cimindia.student.ui.common.rememberAction
import co.cimindia.student.ui.courses.CertificateCard
import co.cimindia.student.ui.courses.ModuleCard
import co.cimindia.student.ui.courses.lessonLabel
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

private data class CourseData(val course: Course?, val outline: Outline, val grant: Grant?, val progress: Progress) {
    val enrolled get() = grant != null

    /** A student may own only some modules */
    fun canOpen(l: Lesson) = l.isFreePreview || grant?.opens(l.sectionId) == true
}

@Composable
fun LearnScreen(courseId: String, startLesson: String?) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    var chosen by rememberSaveable { mutableStateOf(startLesson) }
    var fullScreen by rememberSaveable { mutableStateOf(false) }

    Load(courseId, load = {
        coroutineScope {
            val course = async { repo.course(courseId) }
            val outline = async { repo.outline(courseId) }
            val grant = async { repo.enrollment(nav.user, courseId) }
            val progress = async { repo.progress(nav.user, courseId) }
            CourseData(course.await(), outline.await(), grant.await(), progress.await())
        }
    }) { data, _ ->
        val lessons = data.outline.ordered
        // With no lesson chosen: carry on where the student stopped
        val current = lessons.firstOrNull { it.id == chosen }
            ?: lessons.firstOrNull { it.id == data.progress.lastLessonId && data.canOpen(it) }
            ?: lessons.firstOrNull { data.canOpen(it) }

        if (data.course == null || current == null) {
            Page(data.course?.title ?: "Course") {
                Rows { item { Hint(if (data.course == null) "This course is not available." else "There is no lesson you can open yet.") } }
            }
        } else {
            Lessons(data, data.course, current, fullScreen, { fullScreen = it }) { chosen = it }
        }
    }
}

@Composable
private fun Lessons(
    data: CourseData,
    course: Course,
    current: Lesson,
    fullScreen: Boolean,
    onFullScreen: (Boolean) -> Unit,
    choose: (String) -> Unit,
) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    val scope = rememberCoroutineScope()
    val save = rememberAction()
    var completed by remember { mutableStateOf(data.progress.completed) }
    val positions = remember { HashMap(data.progress.positions) }
    val lessons = data.outline.ordered
    val index = lessons.indexOf(current)
    val accessible = data.canOpen(current)
    val done = current.id in completed
    val percent = if (lessons.isEmpty()) 0 else lessons.count { it.id in completed } * 100 / lessons.size

    fun markDone(value: Boolean) = save {
        repo.saveProgress(nav.user, course.id, current.id, completed = value)
        completed = if (value) completed + current.id else completed - current.id
    }

    val body: @Composable (LessonContent?) -> Unit = { content ->
        Column(Modifier.fillMaxSize()) {
            val video = content?.youtubeId?.let { YouTubeId.from(it) }
            // The player stays first, so going full screen does not restart the video
            if (current.type == "video" && video != null) {
                key(current.id) {
                    YouTubePlayer(
                        videoId = video,
                        watermark = nav.user.email,
                        modifier = if (fullScreen) Modifier.fillMaxSize() else Modifier.fillMaxWidth(),
                        startAt = positions[current.id]?.toInt() ?: 0,
                        fullScreen = fullScreen,
                        onFullScreen = onFullScreen,
                        onProgress = { seconds ->
                            positions[current.id] = seconds.toDouble()
                            if (data.enrolled) scope.launch { attempt { repo.saveProgress(nav.user, course.id, current.id, position = seconds) } }
                        },
                        onEnded = { if (data.enrolled && current.id !in completed) markDone(true) },
                    )
                }
            }
            if (!fullScreen) {
                Rows {
                    item {
                        Hint("${lessonLabel(current.type)}${if (data.enrolled) " · $percent% of the course done" else " · Free preview"}")
                        Text(current.title, style = MaterialTheme.typography.titleLarge)
                    }
                    if (!accessible) {
                        item {
                            Panel {
                                Text(if (data.enrolled) "This module is not part of what you bought." else "This lesson is locked. Join the course to open it.")
                                OutlinedButton({ nav.course(course.id) }, Modifier.padding(top = 8.dp)) { Text("View course") }
                            }
                        }
                    } else {
                        item {
                            val file = content?.filePath
                            when {
                                content == null -> Hint("Nothing has been added to this lesson yet.")
                                current.type == "video" -> if (video == null) Hint("The video has not been added yet.")
                                current.type == "audio" -> if (file == null) Hint("The recording has not been added yet.") else key(current.id) {
                                    AudioLesson(
                                        path = file, title = current.title, startAt = positions[current.id]?.toInt() ?: 0,
                                        onProgress = { seconds ->
                                            positions[current.id] = seconds.toDouble()
                                            if (data.enrolled) scope.launch { attempt { repo.saveProgress(nav.user, course.id, current.id, position = seconds) } }
                                        },
                                        onEnded = { if (data.enrolled && current.id !in completed) markDone(true) },
                                    )
                                }
                                current.type == "image" -> if (file == null) Hint("The picture has not been added yet.") else ImageLesson(file, nav.user.email)
                                current.type == "pdf" || current.type == "slides" -> {
                                    val path = content.pdfPath
                                    if (path == null) Hint("This has not been added yet.")
                                    else BusyButton(if (current.type == "slides") "View the slides" else "Open PDF", false) { nav.pdf(path, current.title) }
                                }
                                current.type == "test" -> {
                                    val series = content.seriesId
                                    val test = content.testId
                                    if (series == null || test == null) Hint("This test is not available right now.")
                                    else BusyButton("Open the test", false) { nav.test(series, test, course.id) }
                                }
                                current.type == "assignment" -> AssignmentLesson(course, current, content) {
                                    // Handing the work in finishes the lesson; the certificate waits for the marking
                                    if (current.id !in completed) markDone(true)
                                }
                                else -> Panel { Text(content.noteText ?: "") }
                            }
                        }
                        if (data.enrolled) {
                            item {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    if (current.type != "assignment" && current.type != "test") {
                                        OutlinedButton({ markDone(!done) }, enabled = !save.busy) { Text(if (done) "Completed ✓" else "Mark as complete") }
                                    }
                                    OutlinedButton({ nav.room("lesson:${course.id}:${current.id}", "Doubts: ${current.title}") }) { Text("Doubts") }
                                }
                            }
                        }
                    }
                    item {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            val previous = lessons.getOrNull(index - 1)
                            val next = lessons.getOrNull(index + 1)
                            OutlinedButton({ previous?.let { choose(it.id) } }, Modifier.weight(1f), enabled = previous != null && data.canOpen(previous)) { Text("Previous") }
                            OutlinedButton({ next?.let { choose(it.id) } }, Modifier.weight(1f), enabled = next != null && data.canOpen(next)) { Text("Next") }
                        }
                    }
                    if (data.enrolled && accessible) {
                        item { NotePanel(course, current) }
                    }
                    item { Title("Course content") }
                    data.outline.sections.forEachIndexed { i, section ->
                        item(key = section.id) {
                            ModuleCard(
                                number = i + 1, section = section, lessons = data.outline.lessons.filter { it.sectionId == section.id },
                                owned = data.grant?.opens(section.id) == true, done = completed,
                                startOpen = section.id == current.sectionId, selected = current.id,
                            ) { choose(it.id) }
                        }
                    }
                    if (data.enrolled) {
                        item { CertificateCard(course.id, completed.size) }
                    }
                }
            }
        }
    }

    val loaded: @Composable () -> Unit = {
        if (!accessible) body(null)
        else key(current.id) { Load(current.id, load = { repo.lessonContent(course.id, current.id) }) { content, _ -> body(content) } }
    }

    // One call for both modes, so the player is not rebuilt
    Page(course.title, bar = !fullScreen) { loaded() }
}
