package co.cimindia.student.ui.account

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import co.cimindia.student.core.Format
import co.cimindia.student.platform.googleToken
import androidx.compose.runtime.LaunchedEffect
import co.cimindia.student.ui.common.attempt
import co.cimindia.student.ui.common.BusyButton
import co.cimindia.student.ui.common.Heading
import co.cimindia.student.ui.common.Hero
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.NotificationPanel
import co.cimindia.student.ui.common.Page
import co.cimindia.student.ui.common.Panel
import co.cimindia.student.ui.common.Rows
import co.cimindia.student.ui.common.openLink
import co.cimindia.student.ui.common.rememberAction
import co.cimindia.student.ui.common.toast
import co.cimindia.student.ui.theme.Brand

@Composable
fun AccountScreen() {
    val nav = LocalNav.current
    val session = LocalSession.current
    val repo = session.repo
    val user = LocalNav.current.user
    val context = LocalContext.current
    val action = rememberAction()
    var name by remember { mutableStateOf(user.name) }
    var deleting by remember { mutableStateOf(false) }
    var password by remember { mutableStateOf("") }
    var google by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) { attempt { google = repo.googleClientId() } }

    Page("Profile", back = false) {
        Load(load = { repo.devices() to repo.orders(user) }) { (devices, orders), reload ->
            Rows {
                item {
                    Hero {
                        Text(user.name, color = Color.White, style = MaterialTheme.typography.headlineSmall)
                        Text(user.email, color = Color.White.copy(alpha = 0.75f))
                        Row(Modifier.padding(top = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button({ nav.tab("progress") }, colors = ButtonDefaults.buttonColors(containerColor = Brand.Gold, contentColor = Brand.OnGold)) { Text("My progress") }
                            OutlinedButton({ nav.classes() }) { Text("My classes", color = Color.White) }
                        }
                    }
                }
                item {
                    Panel {
                        Text(user.email, style = MaterialTheme.typography.titleSmall)
                        if (user.verified) {
                            Text("Email confirmed", color = Brand.Success)
                        } else {
                            Hint("Email not confirmed yet.")
                            OutlinedButton({ action { repo.sendVerification(); context.toast("Check your email for the link.") } }, enabled = !action.busy) {
                                Text("Send the confirmation link")
                            }
                        }
                        OutlinedTextField(name, { name = it.take(80) }, Modifier.fillMaxWidth().padding(top = 8.dp), label = { Text("Name") }, singleLine = true)
                        OutlinedButton(
                            { action { session.update(repo.updateName(name)); context.toast("Saved.") } },
                            enabled = !action.busy && name.isNotBlank() && name.trim() != user.name,
                        ) { Text("Save name") }
                    }
                }
                if (user.refCode != null) {
                    item {
                        Panel {
                            Hint("Your referral code")
                            androidx.compose.foundation.text.selection.SelectionContainer { Text(user.refCode, style = MaterialTheme.typography.titleLarge) }
                        }
                    }
                }
                item { NotificationPanel(always = true) }
                if (orders.isNotEmpty()) {
                    item { Heading("My orders") }
                    items(orders, key = { it.id }) { o ->
                        Panel {
                            Text(o.title)
                            Hint("${Format.rupees(o.amount)} · ${o.status.replaceFirstChar { it.uppercase() }} · ${Format.date(o.createdAt)}")
                        }
                    }
                }
                item { Heading("Devices signed in") }
                items(devices, key = { it.id }) { d ->
                    Panel {
                        Text(d.name)
                        Hint("Since ${Format.date(d.since)}${if (d.current) " · this phone" else ""}")
                        if (!d.current) OutlinedButton({ action { repo.endDevice(d.id); reload() } }, enabled = !action.busy) { Text("Sign out") }
                    }
                }
                item { BusyButton("Log out", action.busy) { action { session.logOut() } } }
                item {
                    TextButton({ context.openLink("${repo.api.origin}/privacy") }) { Text("Privacy policy") }
                    TextButton({ context.openLink("${repo.api.origin}/policies") }) { Text("Terms and all policies") }
                    TextButton({ deleting = true }) { Text("Delete my account", color = MaterialTheme.colorScheme.error) }
                }
            }
        }
    }

    if (deleting) {
        AlertDialog(
            onDismissRequest = { deleting = false },
            title = { Text("Delete your account?") },
            text = {
                androidx.compose.foundation.layout.Column {
                    Text("This removes your login and profile for good. Courses you bought are lost. It cannot be undone.")
                    OutlinedTextField(
                        password, { password = it }, Modifier.padding(top = 12.dp), label = { Text("Your password") }, singleLine = true,
                        visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    )
                    google?.let { clientId ->
                        TextButton(
                            {
                                action {
                                    googleToken(context, clientId)?.let {
                                        repo.deleteAccountWithGoogle(it)
                                        context.toast("Your account has been deleted.")
                                        session.forget()
                                    }
                                }
                            },
                            enabled = !action.busy,
                        ) { Text("I log in with Google: confirm with it and delete", color = MaterialTheme.colorScheme.error) }
                    }
                }
            },
            confirmButton = {
                Button(
                    {
                        action {
                            repo.deleteAccount(user.email, password)
                            context.toast("Your account has been deleted.")
                            session.forget()
                        }
                    },
                    enabled = password.isNotEmpty() && !action.busy,
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
                ) { Text("Delete account") }
            },
            dismissButton = { TextButton({ deleting = false }) { Text("Keep my account") } },
        )
    }
}
