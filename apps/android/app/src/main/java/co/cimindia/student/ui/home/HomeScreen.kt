package co.cimindia.student.ui.home

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.LiveTv
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import co.cimindia.student.R
import co.cimindia.student.core.Format
import co.cimindia.student.data.Course
import co.cimindia.student.data.Feed
import co.cimindia.student.data.Library
import co.cimindia.student.data.LiveClass
import co.cimindia.student.ui.common.Hero
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.IconTile
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Meter
import co.cimindia.student.ui.common.NotificationPanel
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.Title
import co.cimindia.student.ui.common.attempt
import co.cimindia.student.ui.courses.CourseCard
import co.cimindia.student.ui.theme.Brand
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

private data class HomeData(val feed: Feed, val library: Library, val classes: List<LiveClass>, val courses: List<Course>)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen() {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    var round by rememberSaveable { mutableIntStateOf(0) }
    var all by rememberSaveable { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Image(painterResource(R.drawable.logo), null, Modifier.size(42.dp))
                        Column {
                            Text("CIM India", style = MaterialTheme.typography.titleMedium, color = Brand.Navy)
                            Hint("Central Institute of Management")
                        }
                    }
                },
                actions = { IconButton({ round++ }) { Icon(Icons.Outlined.Refresh, "Refresh") } },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.White),
            )
        },
    ) { padding ->
        androidx.compose.foundation.layout.Box(Modifier.padding(padding)) {
            Load(round, pull = true, load = {
                coroutineScope {
                    val feed = async { repo.feed() }
                    val library = async { repo.library(nav.user) }
                    // The home page still opens if the timetable cannot be fetched
                    val classes = async { attempt { repo.schedule() }.getOrDefault(emptyList()) }
                    val courses = async { repo.courses() }
                    HomeData(feed.await(), library.await(), classes.await(), courses.await())
                }
            }) { (feed, library, classes, courses), _ ->
                val mine = library.courses.map { it.grant.refId }.toSet()
                val resume = library.courses.firstOrNull { it.progress.lastLessonId != null } ?: library.courses.firstOrNull()
                val others = courses.filter { it.id !in mine }
                Rows {
                    item {
                        Hero {
                            Text("Hello, ${nav.user.name.ifBlank { "student" }.substringBefore(' ')}", color = Brand.Gold, style = MaterialTheme.typography.titleSmall)
                            Spacer(Modifier.size(6.dp))
                            if (resume != null) {
                                Text(resume.course?.title ?: resume.grant.title, color = Color.White, style = MaterialTheme.typography.headlineSmall)
                                Spacer(Modifier.size(14.dp))
                                Meter(resume.done, resume.total, track = Color.White.copy(alpha = 0.2f))
                                Text("${resume.done} of ${Format.plural(resume.total, "lesson")} done", Modifier.padding(top = 6.dp), color = Color.White.copy(alpha = 0.75f))
                                Button(
                                    { nav.learn(resume.grant.refId) }, Modifier.fillMaxWidth().padding(top = 14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Brand.Gold, contentColor = Brand.OnGold),
                                ) { Text(if (resume.done == 0) "Start learning" else "Continue learning") }
                            } else {
                                Text("Study for a diploma at your own pace", color = Color.White, style = MaterialTheme.typography.headlineSmall)
                                Text("Take a full course, or one module at a time.", Modifier.padding(top = 6.dp), color = Color.White.copy(alpha = 0.75f))
                                Button(
                                    { nav.tab("courses") }, Modifier.fillMaxWidth().padding(top = 14.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = Brand.Gold, contentColor = Brand.OnGold),
                                ) { Text("Explore courses") }
                            }
                        }
                    }

                    item { NotificationPanel(always = false) }

                    if (others.isNotEmpty()) {
                        item { Title("Courses for you", "See all") { nav.tab("courses") } }
                        items(others.take(3), key = { it.id }) { c -> CourseCard(c) { nav.course(c.id) } }
                    }

                    item {
                        val next = classes.firstOrNull { it.endsAt >= System.currentTimeMillis() }
                        Panel(onClick = { nav.classes() }) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                IconTile(Icons.Outlined.LiveTv)
                                Column {
                                    Text(next?.title ?: "Live classes", style = MaterialTheme.typography.titleSmall)
                                    Hint(if (next != null) Format.dateTime(next.startsAt) else "Timetable and recordings")
                                }
                            }
                        }
                    }

                    val news = (feed.announcements + feed.notices).sortedByDescending { it.at }
                    if (news.isNotEmpty()) item { Title("Announcements") }
                    items(if (all) news else news.take(3)) { n ->
                        Panel {
                            Text(n.title, style = MaterialTheme.typography.titleSmall)
                            if (n.body.isNotBlank()) Text(n.body, Modifier.padding(top = 4.dp))
                            Hint(listOf(n.by, Format.dateTime(n.at)).filter { it.isNotBlank() }.joinToString(" · "), Modifier.padding(top = 6.dp))
                        }
                    }
                    if (news.size > 3) item { OutlinedButton({ all = !all }) { Text(if (all) "Show fewer" else "Show all ${news.size}") } }
                }
            }
        }
    }
}
