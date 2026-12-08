package co.cimindia.student.ui.courses

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Article
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ExpandLess
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.Headphones
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.PictureAsPdf
import androidx.compose.material.icons.outlined.PlayCircle
import androidx.compose.material.icons.outlined.Quiz
import androidx.compose.material.icons.outlined.Slideshow
import androidx.compose.material.icons.outlined.ViewModule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import co.cimindia.student.core.Format
import co.cimindia.student.data.Course
import co.cimindia.student.data.Grant
import co.cimindia.student.data.Lesson
import co.cimindia.student.data.Outline
import co.cimindia.student.data.Price
import co.cimindia.student.data.Section
import co.cimindia.student.ui.common.BusyButton
import co.cimindia.student.ui.common.Facts
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Pill
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.Title
import co.cimindia.student.ui.common.attempt
import co.cimindia.student.ui.common.heroBrush
import co.cimindia.student.ui.common.openLink
import co.cimindia.student.ui.common.rememberAction
import co.cimindia.student.ui.theme.Brand
import coil.compose.AsyncImage
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

@Composable
fun PriceLine(price: Price) {
    val now = System.currentTimeMillis()
    val today = price.current(now)
    Row(verticalAlignment = Alignment.CenterVertically) {
        if (today == 0.0) {
            Text("Free", style = MaterialTheme.typography.titleLarge, color = Brand.Success)
        } else {
            Text(Format.rupees(today), style = MaterialTheme.typography.titleLarge)
        }
        if (price.mrp > today) {
            Spacer(Modifier.width(8.dp))
            Text(Format.rupees(price.mrp), textDecoration = TextDecoration.LineThrough, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.width(8.dp))
            Pill("${((price.mrp - today) * 100 / price.mrp).toInt()}% off")
        }
    }
    if (price.early(now)) Hint("Early-bird price until ${Format.date(price.earlyUntil)}")
    if (price.validityDays > 0) Hint("Access for ${price.validityDays} days")
}

/** The picture of a course, or the institute's colours when it has none. */
@Composable
fun CourseArt(url: String?, modifier: Modifier = Modifier) {
    val api = LocalSession.current.repo.api
    Box(modifier.fillMaxWidth().aspectRatio(16f / 9f).background(heroBrush)) {
        if (url != null) AsyncImage(api.resolve(url), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
    }
}

/** A large card for one course, used on the home and catalogue screens. */
@Composable
fun CourseCard(course: Course, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Card(
        modifier = modifier.fillMaxWidth().clickable(onClick = onClick),
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 3.dp),
    ) {
        CourseArt(course.coverUrl)
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            val tags = listOf(course.category, course.level).filter { it.isNotBlank() }
            if (tags.isNotEmpty()) Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { tags.forEach { Pill(it, Brand.Accent, Brand.Navy) } }
            Text(course.title, style = MaterialTheme.typography.titleLarge)
            if (course.subtitle.isNotBlank()) Hint(course.subtitle)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) { PriceLine(course.price) }
                Hint(Format.plural(course.lessonCount, "lesson"))
            }
        }
    }
}

@Composable
fun CatalogueScreen() {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    var search by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf("") }

    Page("Courses", back = false) {
        Load(pull = true, load = { repo.courses() }) { courses: List<Course>, _ ->
            val categories = courses.map { it.category }.filter { it.isNotBlank() }.distinct().sorted()
            val shown = courses.filter {
                (category.isEmpty() || it.category == category) &&
                    (search.isBlank() || "${it.title} ${it.subtitle} ${it.instructor}".contains(search.trim(), ignoreCase = true))
            }
            Rows {
                item {
                    OutlinedTextField(search, { search = it }, Modifier.fillMaxWidth(), label = { Text("Search courses") }, singleLine = true, shape = RoundedCornerShape(16.dp))
                }
                if (categories.size > 1) {
                    item {
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            (listOf("") + categories).forEach { c ->
                                FilterChip(category == c, { category = c }, { Text(c.ifEmpty { "All" }) })
                            }
                        }
                    }
                }
                if (shown.isEmpty()) item { Hint(if (courses.isEmpty()) "No courses are open yet." else "No course matches.") }
                items(shown, key = { it.id }) { c -> CourseCard(c) { nav.course(c.id) } }
            }
        }
    }
}

fun lessonIcon(type: String) = when (type) {
    "video" -> Icons.Outlined.PlayCircle
    "audio" -> Icons.Outlined.Headphones
    "slides" -> Icons.Outlined.Slideshow
    "image" -> Icons.Outlined.Image
    "pdf" -> Icons.Outlined.PictureAsPdf
    "test" -> Icons.Outlined.Quiz
    "assignment" -> Icons.AutoMirrored.Outlined.Assignment
    else -> Icons.AutoMirrored.Outlined.Article
}

fun lessonLabel(type: String) = when (type) {
    "video" -> "Video"
    "audio" -> "Audio"
    "slides" -> "Slides"
    "image" -> "Infographic"
    "pdf" -> "PDF"
    "test" -> "Test"
    "assignment" -> "Assignment"
    else -> "Reading"
}

@Composable
fun LessonRow(lesson: Lesson, open: Boolean, done: Boolean, selected: Boolean, preview: Boolean, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(if (selected) MaterialTheme.colorScheme.primaryContainer else Color.Transparent)
            .clickable(enabled = open, onClick = onClick)
            .heightIn(min = 52.dp)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Icon(
            if (!open) Icons.Outlined.Lock else if (done) Icons.Outlined.CheckCircle else lessonIcon(lesson.type),
            null,
            tint = if (done) Brand.Success else if (open) Brand.Navy else Brand.MutedInk,
        )
        Column(Modifier.weight(1f)) {
            Text(lesson.title, color = if (open) Brand.Ink else Brand.MutedInk)
            Hint(
                listOfNotNull(
                    lessonLabel(lesson.type),
                    if (lesson.durationMin > 0) "${lesson.durationMin} min" else null,
                    if (preview && lesson.isFreePreview) "Free preview" else null,
                    if (done) "Done" else null,
                ).joinToString(" · "),
            )
        }
    }
}

/** One module: a numbered header that opens to its lessons, with a price when it can be bought. */
@Composable
fun ModuleCard(
    number: Int,
    section: Section,
    lessons: List<Lesson>,
    owned: Boolean,
    done: Set<String>,
    startOpen: Boolean,
    selected: String? = null,
    buy: (() -> Unit)? = null,
    onLesson: (Lesson) -> Unit,
) {
    var open by rememberSaveable(section.id) { mutableStateOf(startOpen) }
    val finished = lessons.isNotEmpty() && lessons.all { it.id in done }
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = BorderStroke(1.dp, if (owned) Brand.Gold.copy(alpha = 0.6f) else Brand.Line),
    ) {
        Row(Modifier.fillMaxWidth().clickable { open = !open }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(shape = CircleShape, color = if (finished) Brand.Success else Brand.Navy) {
                Box(Modifier.size(38.dp), contentAlignment = Alignment.Center) {
                    Text("$number", color = Color.White, style = MaterialTheme.typography.titleSmall)
                }
            }
            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                Text(section.title, style = MaterialTheme.typography.titleMedium)
                Hint(
                    Format.plural(lessons.size, "lesson") +
                        if (done.isNotEmpty()) " · ${lessons.count { it.id in done }} done" else "",
                )
            }
            Icon(if (open) Icons.Outlined.ExpandLess else Icons.Outlined.ExpandMore, if (open) "Hide lessons" else "Show lessons")
        }
        if (buy != null) {
            Button(
                buy, Modifier.fillMaxWidth().padding(start = 14.dp, end = 14.dp, bottom = 12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Brand.Gold, contentColor = Brand.OnGold),
            ) { Text("Buy this module · ${Format.rupees(section.price)}") }
        }
        AnimatedVisibility(open) {
            Column(Modifier.padding(start = 6.dp, end = 6.dp, bottom = 8.dp)) {
                lessons.forEach { l ->
                    LessonRow(l, open = owned || l.isFreePreview, done = l.id in done, selected = l.id == selected, preview = !owned) { onLesson(l) }
                }
            }
        }
    }
}

/** A line above the first module of each part of the course. */
fun showsGroup(sections: List<Section>, index: Int) =
    sections[index].group.isNotBlank() && sections[index].group != sections.getOrNull(index - 1)?.group

/** Says so when the money already paid for modules comes off the full course. */
@Composable
private fun UpgradeCredit(courseId: String, round: Int) {
    val repo = LocalSession.current.repo
    var price by remember(courseId) { mutableStateOf<Pair<Double, Double>?>(null) }
    LaunchedEffect(courseId, round) { attempt { repo.upgradePrice(courseId) }.onSuccess { price = it } }
    price?.let { (credit, amount) ->
        if (credit > 0) Pill("You pay ${Format.rupees(amount)}: ${Format.rupees(credit)} already paid is taken off")
    }
}

private data class CoursePage(val course: Course?, val outline: Outline, val grant: Grant?, val done: Set<String>)

@Composable
fun CourseScreen(courseId: String) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    val context = LocalContext.current
    val join = rememberAction()
    // Set when the student left to pay, so the page is fetched again on the way back
    var paying by rememberSaveable { mutableStateOf(false) }
    var round by rememberSaveable { mutableStateOf(0) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (paying) {
            paying = false
            round++
        }
    }
    fun checkout(path: String) {
        paying = true
        context.openLink("${repo.api.origin}/student/checkout/$path")
    }

    Page("Course") {
        Load(courseId, round, pull = true, load = {
            coroutineScope {
                val course = async { repo.course(courseId) }
                val outline = async { repo.outline(courseId) }
                val grant = async { repo.enrollment(nav.user, courseId) }
                val progress = async { repo.progress(nav.user, courseId) }
                CoursePage(course.await(), outline.await(), grant.await(), progress.await().completed)
            }
        }) { (course, outline, grant, done), reload ->
            if (course == null) {
                Rows { item { Hint("This course was removed or is not open yet.") } }
                return@Load
            }
            val today = course.price.current(System.currentTimeMillis())
            val free = today == 0.0
            val whole = grant != null && grant.modules == null
            val byModule = !free && outline.sections.any { it.price > 0 }
            // What the full course saves, when every module is also sold on its own
            val oneByOne = if (byModule && outline.sections.all { it.price > 0 }) outline.sections.sumOf { it.price } else 0.0
            val saving = (oneByOne - today).coerceAtLeast(0.0)

            Column(Modifier.fillMaxSize()) {
                LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    item {
                        CourseArt(course.coverUrl)
                        Column(Modifier.padding(start = 16.dp, end = 16.dp, top = 14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            val tags = listOf(course.category, course.level, course.language).filter { it.isNotBlank() }
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { tags.forEach { Pill(it, Brand.Accent, Brand.Navy) } }
                            Text(course.title, style = MaterialTheme.typography.headlineSmall)
                            if (course.subtitle.isNotBlank()) Hint(course.subtitle)
                            if (course.instructor.isNotBlank()) Hint("Taught by ${course.instructor}")
                            Facts(
                                listOfNotNull(
                                    (Icons.Outlined.ViewModule to Format.plural(outline.sections.size, "module")),
                                    (Icons.Outlined.PlayCircle to Format.plural(course.videos, "video")).takeIf { course.videos > 0 },
                                    (Icons.Outlined.Headphones to Format.plural(course.audios, "audio lecture")).takeIf { course.audios > 0 },
                                    (Icons.Outlined.Slideshow to Format.plural(course.slides, "slide deck")).takeIf { course.slides > 0 },
                                    (Icons.Outlined.Image to Format.plural(course.images, "infographic")).takeIf { course.images > 0 },
                                    (Icons.Outlined.PictureAsPdf to Format.plural(course.pdfs, "PDF")).takeIf { course.pdfs > 0 },
                                    (Icons.AutoMirrored.Outlined.Assignment to Format.plural(course.assignments, "assignment")).takeIf { course.assignments > 0 },
                                ),
                                Modifier.padding(top = 4.dp),
                            )
                        }
                    }
                    if (course.description.isNotBlank()) {
                        item { Panel(Modifier.padding(horizontal = 16.dp)) { Text(course.description) } }
                    }
                    item {
                        Column(Modifier.padding(horizontal = 16.dp)) {
                            Title("Modules")
                            if (byModule && !whole) Hint("Take the full course, or buy one module at a time.")
                            if (outline.lessons.isEmpty()) Hint("Lessons are being added.")
                        }
                    }
                    outline.sections.forEachIndexed { i, section ->
                        item(key = section.id) {
                            Column(Modifier.padding(horizontal = 16.dp)) {
                                if (showsGroup(outline.sections, i)) {
                                    Text(section.group.uppercase(), Modifier.padding(top = 6.dp, bottom = 8.dp), style = MaterialTheme.typography.labelLarge, color = Brand.Danger)
                                }
                                val owned = grant != null && grant.opens(section.id)
                                ModuleCard(
                                    number = i + 1, section = section, lessons = outline.lessons.filter { it.sectionId == section.id },
                                    owned = owned, done = done, startOpen = i == 0,
                                    buy = if (byModule && !owned && section.price > 0) ({ checkout("module/$courseId:${section.id}") }) else null,
                                ) { nav.learn(courseId, it.id) }
                            }
                        }
                    }
                    if (grant != null && outline.lessons.isNotEmpty()) {
                        item { CertificateCard(courseId, done.size, Modifier.padding(horizontal = 16.dp)) }
                    }
                    item { Spacer(Modifier.size(8.dp)) }
                }

                // The one action stays in reach at the bottom
                Surface(shadowElevation = 12.dp, color = Color.White) {
                    Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        when {
                            whole -> BusyButton("Continue learning", false) { nav.learn(courseId) }
                            free -> BusyButton("Join for free", join.busy) {
                                join {
                                    repo.joinCourse(nav.user, course)
                                    reload()
                                    nav.learn(courseId)
                                }
                            }
                            else -> {
                                if (grant != null) OutlinedButton({ nav.learn(courseId) }, Modifier.fillMaxWidth()) { Text("Continue learning") }
                                if (grant != null) UpgradeCredit(courseId, round)
                                if (grant == null && saving > 0) {
                                    Pill("Full course saves ${Format.rupees(saving)} over buying module by module")
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f)) { PriceLine(course.price) }
                                    Button({ checkout("course/$courseId") }, Modifier.heightIn(min = 50.dp)) {
                                        Text(if (grant != null) "Get every module" else "Buy full course")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
