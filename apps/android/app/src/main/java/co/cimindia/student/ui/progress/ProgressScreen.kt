package co.cimindia.student.ui.progress

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import co.cimindia.student.core.Format
import co.cimindia.student.data.Leader
import co.cimindia.student.data.Overview
import co.cimindia.student.ui.common.Heading
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Rows
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

@Composable
fun ProgressScreen() {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current

    Page("My progress") {
        Load(pull = true, load = {
            coroutineScope {
                val overview = async { repo.overview() }
                val leaders = async { repo.leaderboard() }
                overview.await() to leaders.await()
            }
        }) { (o: Overview, leaders: List<Leader>), _ ->
            Rows {
                item {
                    Panel {
                        Text("${o.streak} day streak", style = MaterialTheme.typography.titleLarge)
                        Hint("${Format.plural(o.tests.size, "test")} taken · ${Format.plural(o.practiceRounds, "practice round")}")
                        if (o.badges.isNotEmpty()) Text(o.badges.joinToString(" · "), Modifier.padding(top = 6.dp))
                    }
                }
                item { Heading("Courses") }
                if (o.courses.isEmpty()) item { Hint("You have not joined a course yet.") }
                items(o.courses) { c ->
                    Panel {
                        Text(c.title, style = MaterialTheme.typography.titleSmall)
                        Hint("${c.done} of ${c.total} lessons")
                        LinearProgressIndicator({ if (c.total > 0) c.done.toFloat() / c.total else 0f }, Modifier.fillMaxWidth().padding(top = 8.dp))
                    }
                }
                item { Heading("Test scores") }
                if (o.tests.isEmpty()) item { Hint("Take a test to see your scores here.") }
                items(o.tests.take(10)) { t ->
                    Panel(onClick = { nav.report(t.id) }) {
                        Text(t.title, style = MaterialTheme.typography.titleSmall)
                        Hint("${Format.number(t.score)} / ${Format.number(t.maxScore)} · ${Format.date(t.at)}")
                    }
                }
                if (o.weak.isNotEmpty()) {
                    item { Heading("Chapters to work on") }
                    items(o.weak) { w ->
                        Panel {
                            Text(w.name, style = MaterialTheme.typography.titleSmall)
                            Hint("${w.accuracy}% right of ${w.total}")
                        }
                    }
                }
                if (o.attendance.isNotEmpty()) {
                    item { Heading("Attendance") }
                    items(o.attendance) { a ->
                        Panel {
                            Text(a.name, style = MaterialTheme.typography.titleSmall)
                            Hint("${a.present} of ${a.total} classes")
                        }
                    }
                }
                if (o.fees.isNotEmpty()) {
                    item { Heading("Fees") }
                    items(o.fees) { f ->
                        Panel {
                            Text("${f.title}: ${Format.rupees(f.amount)}", style = MaterialTheme.typography.titleSmall)
                            Hint(if (f.paid) "Paid" else "Due ${f.dueDate}. Fees cannot be paid in this app.")
                        }
                    }
                }
                if (o.certificates.isNotEmpty()) {
                    item { Heading("Certificates") }
                    items(o.certificates) { c ->
                        Panel {
                            Text(c.course, style = MaterialTheme.typography.titleSmall)
                            Hint("${c.code} · ${Format.date(c.issuedAt)}")
                        }
                    }
                }
                if (leaders.isNotEmpty()) {
                    item { Heading("Leaderboard, last 30 days") }
                    itemsIndexed(leaders) { i, l ->
                        Panel(colour = if (l.me) MaterialTheme.colorScheme.primaryContainer else androidx.compose.ui.graphics.Color.White) {
                            Text("${i + 1}. ${l.name}${if (l.me) " (you)" else ""}")
                            Hint("${Format.number(l.points)} points · ${Format.plural(l.tests, "test")}")
                        }
                    }
                }
            }
        }
    }
}
