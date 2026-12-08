package co.cimindia.student.ui.tests

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import co.cimindia.student.core.Format
import co.cimindia.student.core.YouTubeId
import co.cimindia.student.data.Report
import co.cimindia.student.data.ResultRow
import co.cimindia.student.ui.common.Heading
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.RichSummary
import co.cimindia.student.ui.common.ReportQuestion
import co.cimindia.student.ui.common.RichText
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.YouTubePlayer
import co.cimindia.student.ui.theme.Brand

@Composable
fun ReportScreen(attemptId: String) {
    val repo = LocalSession.current.repo
    Page("Your report") {
        Load(attemptId, load = { repo.report(attemptId) }) { report, _ -> ReportView(report) }
    }
}

@Composable
fun ReportView(report: Report) {
    val nav = LocalNav.current
    var open by remember { mutableStateOf(emptySet<String>()) }
    val subjects = report.rows.filter { it.subject.isNotEmpty() }.groupBy { it.subject }

    Rows {
        item {
            Hint(report.seriesTitle)
            Text(report.testTitle, style = MaterialTheme.typography.headlineSmall)
            if (report.status == "auto_submitted") Text("This test was submitted automatically (time ran out or too many violations were recorded).", Modifier.padding(top = 6.dp))
        }
        item {
            Panel(colour = MaterialTheme.colorScheme.primary) {
                Text("Your score", color = Color.White.copy(alpha = 0.8f))
                Text("${Format.number(report.score)} / ${Format.number(report.maxScore)}", style = MaterialTheme.typography.displaySmall, color = Color.White)
                Text("${report.correct} right · ${report.wrong} wrong · ${report.skipped} skipped", color = Color.White)
            }
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Stat("Rank", "#${report.rank} of ${report.totalStudents}", Modifier.weight(1f))
                    Stat("Percentile", report.percentile?.toString() ?: "–", Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Stat("Accuracy", "${report.accuracy}%", Modifier.weight(1f))
                    Stat("Time taken", Format.duration(report.timeTakenSec), Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Stat("Average score", Format.number(report.average), Modifier.weight(1f))
                    Stat("Top score", Format.number(report.topper), Modifier.weight(1f))
                }
            }
        }
        if (subjects.size > 1) {
            item { Heading("Section-wise") }
            items(subjects.entries.toList()) { (name, rows) ->
                Panel {
                    Text(name.replaceFirstChar { it.uppercase() }, style = MaterialTheme.typography.titleSmall)
                    Hint("${rows.count { it.isCorrect == true }}/${rows.size} right · ${Format.number(rows.sumOf { it.marks })} marks · ${Format.duration(rows.sumOf { it.timeSec ?: 0 })}")
                }
            }
        }
        if (report.chapters.isNotEmpty()) {
            item { Heading("Chapter-wise") }
            items(report.chapters) { c ->
                Panel {
                    Text(c.name, style = MaterialTheme.typography.titleSmall)
                    Hint("${c.correct}/${c.total} right · ${Format.number(c.marks)} marks")
                    LinearProgressIndicator({ if (c.total > 0) c.correct.toFloat() / c.total else 0f }, Modifier.fillMaxWidth().padding(top = 8.dp))
                }
            }
        }
        item { Heading("Review your answers (${report.rows.size})") }
        itemsIndexed(report.rows, key = { _, r -> r.questionId }) { i, r ->
            val shown = r.questionId in open
            val toggle = { open = if (shown) open - r.questionId else open + r.questionId }
            Review(i + 1, r, shown, toggle)
        }
        item { OutlinedButton({ nav.back() }, Modifier.fillMaxWidth()) { Text("Done") } }
    }
}

@Composable
private fun Stat(label: String, value: String, modifier: Modifier) {
    Panel(modifier) {
        Text(value, style = MaterialTheme.typography.titleLarge)
        Hint(label)
    }
}

@Composable
private fun Review(number: Int, r: ResultRow, shown: Boolean, toggle: () -> Unit) {
    val verdict = when (r.isCorrect) {
        true -> "Correct" to Brand.Success
        false -> "Wrong" to Brand.Danger
        null -> "Skipped" to Brand.MutedInk
    }
    Panel(onClick = toggle) {
        Text("Q$number · ${verdict.first} · ${if (r.marks > 0) "+" else ""}${Format.number(r.marks)}", color = verdict.second, style = MaterialTheme.typography.titleSmall)
        if (!shown) {
            RichSummary(r.question)
            Hint("Tap to see the answer")
        } else {
            RichText(r.question, Modifier.padding(top = 6.dp), onTap = toggle)
            Hint("Your answer", Modifier.padding(top = 10.dp))
            RichText(r.describe(r.answer))
            Hint("Correct answer", Modifier.padding(top = 8.dp))
            RichText(r.describe(r.correctAnswer))
            if (r.timeSec != null) Hint("Time on this question: ${Format.duration(r.timeSec)}", Modifier.padding(top = 6.dp))
            if (r.solution.isNotBlank()) {
                Text("Solution", Modifier.padding(top = 10.dp), style = MaterialTheme.typography.titleSmall)
                RichText(r.solution)
            }
            if (r.hint.isNotBlank()) {
                Text("Hint", Modifier.padding(top = 10.dp), style = MaterialTheme.typography.titleSmall)
                RichText(r.hint)
            }
            val video = remember(r.solutionVideo) { YouTubeId.from(r.solutionVideo) }
            if (video != null) {
                var watch by remember { mutableStateOf(false) }
                if (watch) YouTubePlayer(video, LocalNav.current.user.email, Modifier.padding(top = 10.dp))
                else OutlinedButton({ watch = true }, Modifier.padding(top = 10.dp)) { Text("Watch video solution") }
            }
            ReportQuestion(r.questionId)
        }
    }
}
