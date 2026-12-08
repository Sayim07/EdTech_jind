package co.cimindia.student.ui.common

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp

private val reasons = listOf("Wrong answer", "Question is unclear", "Typing mistake", "Picture missing", "Something else")

/**
 * "Report question", opening in place. Not a dialog: a second window would count as leaving a
 * proctored test.
 */
@Composable
fun ReportQuestion(questionId: String) {
    val repo = LocalSession.current.repo
    val context = LocalContext.current.applicationContext
    val action = rememberAction()
    var open by rememberSaveable(questionId) { mutableStateOf(false) }
    var reason by rememberSaveable(questionId) { mutableStateOf("") }
    var details by rememberSaveable(questionId) { mutableStateOf("") }
    val message = listOf(if (reason == "Something else") "" else reason, details.trim()).filter { it.isNotEmpty() }.joinToString(": ")

    if (!open) {
        TextButton({ open = true }) { Text("Report question") }
        return
    }
    Panel {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("What is wrong with this question?")
            Hint("Question ID $questionId")
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                reasons.forEach { r -> FilterChip(reason == r, { reason = if (reason == r) "" else r }, { Text(r) }) }
            }
            OutlinedTextField(details, { details = it.take(900) }, Modifier.fillMaxWidth(), label = { Text("Details") }, minLines = 2)
            BusyButton("Send report", action.busy, enabled = message.length >= 3) {
                action {
                    repo.reportQuestion(questionId, message)
                    open = false
                    reason = ""
                    details = ""
                    context.toast("Thank you. Our teachers have been told.")
                }
            }
            TextButton({ open = false }, Modifier.fillMaxWidth()) { Text("Cancel") }
        }
    }
}
