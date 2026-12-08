package co.cimindia.student.ui.school

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import co.cimindia.student.core.Format
import co.cimindia.student.data.LiveClass
import co.cimindia.student.ui.common.Heading
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.openLink
import co.cimindia.student.ui.theme.Brand

@Composable
fun ClassesScreen() {
    val repo = LocalSession.current.repo
    Page("Live classes") {
        Load(pull = true, load = { repo.schedule() }) { all: List<LiveClass>, _ ->
            val now = System.currentTimeMillis()
            val (coming, past) = all.partition { it.endsAt >= now }
            Rows {
                item { Heading("Coming up") }
                if (coming.isEmpty()) item { Hint("No classes scheduled.") }
                items(coming, key = { it.id }) { ClassCard(it, now) }
                if (past.isNotEmpty()) {
                    item { Heading("Last two weeks") }
                    items(past.reversed(), key = { it.id }) { ClassCard(it, now) }
                }
            }
        }
    }
}

@Composable
private fun ClassCard(c: LiveClass, now: Long) {
    val context = LocalContext.current
    val over = c.endsAt < now
    val live = !over && c.startsAt - 10 * 60_000 <= now
    Panel {
        if (live) Text("LIVE NOW", color = Brand.Danger, style = MaterialTheme.typography.labelLarge)
        Text(c.title, style = MaterialTheme.typography.titleMedium)
        Hint(listOf(Format.dateTime(c.startsAt), "${c.durationMin} min", c.teacher).filter { it.isNotBlank() }.joinToString(" · "))
        val button = Modifier.fillMaxWidth().padding(top = 10.dp)
        if (!over && c.joinUrl != null) {
            if (live) Button({ context.openLink(c.joinUrl) }, button) { Text("Join class") }
            else OutlinedButton({ context.openLink(c.joinUrl) }, button) { Text("Join link") }
        }
        if (over && c.recordingUrl != null) OutlinedButton({ context.openLink(c.recordingUrl) }, button) { Text("Recording") }
    }
}
