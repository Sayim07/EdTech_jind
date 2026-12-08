package co.cimindia.student.ui.courses

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.WorkspacePremium
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import co.cimindia.student.data.CertificatePart
import co.cimindia.student.data.Certificates
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.openLink
import co.cimindia.student.ui.common.rememberAction
import co.cimindia.student.ui.theme.Brand

/** A certificate for each module and one for the whole course. [done] makes it ask again after a lesson is finished. */
@Composable
fun CertificateCard(courseId: String, done: Int, modifier: Modifier = Modifier) {
    val repo = LocalSession.current.repo
    val context = LocalContext.current
    val action = rememberAction()

    Load(courseId, done, load = { repo.certificates(courseId) }) { at: Certificates, reload ->
        Panel(modifier) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.WorkspacePremium, null, tint = Brand.Gold)
                Text("Certificates", Modifier.padding(start = 8.dp), style = MaterialTheme.typography.titleMedium)
            }
            (listOf(at.whole) + at.modules).forEach { part: CertificatePart ->
                HorizontalDivider(Modifier.padding(vertical = 8.dp), color = Brand.Line)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(part.title, style = MaterialTheme.typography.titleSmall)
                        Hint(
                            when {
                                part.code != null -> "Issued · ${part.code}"
                                !part.ready -> "Not finished yet"
                                at.manual -> "Finished. The institute will issue it."
                                else -> "Finished"
                            },
                        )
                    }
                    val code = part.code
                    if (code != null) {
                        OutlinedButton({ context.openLink("${repo.api.origin}/verify/$code") }) { Text("View") }
                    } else if (part.ready && !at.manual) {
                        Button(
                            {
                                action {
                                    repo.claimCertificate(courseId, part.sectionId)
                                    reload()
                                }
                            },
                            enabled = !action.busy,
                            colors = ButtonDefaults.buttonColors(containerColor = Brand.Gold, contentColor = Brand.OnGold),
                        ) { Text("Get it") }
                    }
                }
            }
        }
    }
}
