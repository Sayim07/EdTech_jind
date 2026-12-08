package co.cimindia.student.ui.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.MarkEmailRead
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import co.cimindia.student.data.User
import co.cimindia.student.ui.common.BusyButton
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.rememberAction
import co.cimindia.student.ui.common.toast

/** Shown to a new account until the link in the email has been opened. Uses only /auth calls. */
@Composable
fun ConfirmEmailScreen(user: User) {
    val session = LocalSession.current
    val context = LocalContext.current
    val check = rememberAction()
    val other = rememberAction()

    // Coming back from the email app checks by itself
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { check { session.refresh() } }

    Column(
        Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(Icons.Outlined.MarkEmailRead, null, Modifier.size(56.dp), tint = MaterialTheme.colorScheme.primary)
        Text("Confirm your email", style = MaterialTheme.typography.headlineSmall)
        Text(
            "We sent a link to ${user.email}. Open it to start using your account. Look in the spam folder too.",
            textAlign = TextAlign.Center,
        )
        BusyButton("I have confirmed it", check.busy) {
            check {
                session.refresh()
                if (session.user.value?.mustVerify == true) context.toast("Not confirmed yet. Open the link in the email, then try again.")
            }
        }
        OutlinedButton(
            { other { session.repo.sendVerification(); context.toast("Sent. Check your inbox and the spam folder.") } },
            Modifier.fillMaxWidth().height(52.dp),
            enabled = !other.busy,
        ) { Text("Send the link again") }
        TextButton({ other { session.logOut() } }, Modifier.height(48.dp)) { Text("Sign out") }
    }
}
