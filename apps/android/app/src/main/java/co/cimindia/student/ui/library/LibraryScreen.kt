package co.cimindia.student.ui.library

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Bookmark
import androidx.compose.material.icons.outlined.Insights
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import co.cimindia.student.core.Format
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.IconTile
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Meter
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Pill
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.Title
import co.cimindia.student.ui.courses.CourseArt
import co.cimindia.student.ui.theme.Brand
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

/** What the student has joined or bought, and the lessons they saved. */
@Composable
fun LibraryScreen() {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current

    Page("My learning", back = false) {
        Load(pull = true, load = {
            coroutineScope {
                val library = async { repo.library(nav.user) }
                val saved = async { repo.savedLessons(nav.user) }
                library.await() to saved.await()
            }
        }) { (library, saved), _ ->
            Rows {
                item {
                    Panel(onClick = { nav.tab("progress") }) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            IconTile(Icons.Outlined.Insights)
                            Column {
                                Text("My progress", style = MaterialTheme.typography.titleSmall)
                                Hint("Streak, attendance, fees and certificates")
                            }
                        }
                    }
                }
                if (library.courses.isEmpty()) {
                    item {
                        Panel {
                            Text("You have not joined a course yet.")
                            OutlinedButton({ nav.tab("courses") }, Modifier.padding(top = 8.dp)) { Text("Browse courses") }
                        }
                    }
                }
                items(library.courses) { c ->
                    Panel(onClick = { nav.course(c.grant.refId) }) {
                        CourseArt(c.course?.coverUrl)
                        Spacer(Modifier.size(10.dp))
                        c.grant.modules?.let { Pill(Format.plural(it.size, "module"), Brand.Accent, Brand.Navy) }
                        Text(c.course?.title ?: c.grant.title, style = MaterialTheme.typography.titleMedium)
                        if (c.total > 0) {
                            Meter(c.done, c.total, Modifier.padding(top = 10.dp))
                            Hint("${c.done} of ${Format.plural(c.total, "lesson")} done", Modifier.padding(top = 6.dp))
                        }
                        if (c.grant.expiresAt > 0) Hint("Access until ${Format.date(c.grant.expiresAt)}")
                    }
                }
                if (saved.isNotEmpty()) item { Title("Saved lessons") }
                items(saved) { n ->
                    Panel(onClick = { nav.learn(n.courseId, n.lessonId) }) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            IconTile(Icons.Outlined.Bookmark)
                            Column {
                                Text(n.lessonTitle, style = MaterialTheme.typography.titleSmall)
                                Hint(n.courseTitle)
                            }
                        }
                    }
                }
            }
        }
    }
}
