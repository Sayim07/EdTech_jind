package co.cimindia.student.ui.auth

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.Surface
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import co.cimindia.student.ui.common.openLink
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.material3.OutlinedButton
import co.cimindia.student.platform.googleToken
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import co.cimindia.student.R
import co.cimindia.student.ui.common.BusyButton
import co.cimindia.student.ui.common.Hint
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.attempt
import co.cimindia.student.ui.common.say
import co.cimindia.student.ui.theme.Brand
import kotlinx.coroutines.launch

private enum class Mode { LogIn, SignUp, Forgot }

private val emailShape = Regex("""^[^@\s]+@[^@\s]+\.[^@\s]+$""")

@Composable
fun AuthScreens() {
    val session = LocalSession.current
    val scope = rememberCoroutineScope()
    var mode by rememberSaveable { mutableStateOf(Mode.LogIn) }
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    // Not saveable: a password is never written to the saved screen state
    var password by remember { mutableStateOf("") }
    var show by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var info by remember { mutableStateOf("") }

    fun switch(to: Mode) {
        mode = to
        error = ""
        info = ""
    }
    BackHandler(mode != Mode.LogIn) { switch(Mode.LogIn) }

    fun submit() {
        if (busy) return
        error = when {
            mode == Mode.SignUp && name.isBlank() -> "Enter your name."
            !emailShape.matches(email.trim()) -> "Enter a valid email address."
            mode == Mode.LogIn && password.isEmpty() -> "Enter your password."
            mode == Mode.SignUp && password.length < 8 -> "Use at least 8 characters for the password."
            else -> ""
        }
        if (error.isNotEmpty()) return
        busy = true
        info = ""
        scope.launch {
            attempt {
                when (mode) {
                    Mode.LogIn -> session.begin(session.repo.logIn(email, password))
                    Mode.SignUp -> session.begin(session.repo.signUp(name, email, password))
                    Mode.Forgot -> {
                        session.repo.forgotPassword(email)
                        info = "If an account uses this email, a link is on its way. It opens our website, where you choose a new password. It works for one hour."
                    }
                }
            }.onFailure { error = it.say() }
            busy = false
        }
    }

    val context = LocalContext.current
    var google by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) { attempt { google = session.repo.googleClientId() } }

    fun withGoogle(clientId: String) {
        if (busy) return
        busy = true
        error = ""
        info = ""
        scope.launch {
            attempt { googleToken(context, clientId)?.let { session.begin(session.repo.googleLogIn(it)) } }
                .onFailure { error = it.say() }
            busy = false
        }
    }
    Column(
        Modifier.fillMaxSize()
            .background(Brush.verticalGradient(0f to Brand.Navy, 0.34f to Brand.Navy, 0.34f to Brand.Background, 1f to Brand.Background))
            .safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp)
            .wrapContentWidth(Alignment.CenterHorizontally).widthIn(max = 480.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Surface(shape = RoundedCornerShape(18.dp), color = Color.White, shadowElevation = 6.dp) {
            Image(painterResource(R.drawable.logo), "Central Institute of Management", Modifier.padding(horizontal = 18.dp, vertical = 12.dp).height(64.dp))
        }
        Text("Learning that builds careers", color = Color.White, style = MaterialTheme.typography.titleMedium)

        Surface(Modifier.fillMaxWidth(), shape = RoundedCornerShape(24.dp), color = Color.White, shadowElevation = 10.dp) {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (mode != Mode.Forgot) {
                    Row(Modifier.fillMaxWidth().background(Brand.Muted, RoundedCornerShape(14.dp)).padding(4.dp)) {
                        listOf(Mode.LogIn to "Log in", Mode.SignUp to "Sign up").forEach { (to, label) ->
                            val on = mode == to
                            Surface(
                                onClick = { switch(to) }, enabled = !busy, modifier = Modifier.weight(1f).height(44.dp),
                                shape = RoundedCornerShape(11.dp), color = if (on) Brand.Navy else Color.Transparent,
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text(label, color = if (on) Color.White else Brand.MutedInk, style = MaterialTheme.typography.titleSmall)
                                }
                            }
                        }
                    }
                }
                Text(
                    when (mode) {
                        Mode.LogIn -> "Welcome back"
                        Mode.SignUp -> "Create your account"
                        Mode.Forgot -> "Forgot your password?"
                    },
                    style = MaterialTheme.typography.headlineSmall,
                )
                Hint(
                    when (mode) {
                        Mode.LogIn -> "Log in to your courses."
                        Mode.SignUp -> "It takes a minute."
                        Mode.Forgot -> "We will email you a link to set a new one."
                    },
                )

                val field = RoundedCornerShape(14.dp)
                if (mode == Mode.SignUp) {
                    OutlinedTextField(
                        name, { name = it.take(80) }, Modifier.fillMaxWidth(), label = { Text("Full name") }, singleLine = true, shape = field,
                        leadingIcon = { Icon(Icons.Filled.Person, null) },
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Next),
                    )
                }
                OutlinedTextField(
                    email, { email = it.trim() }, Modifier.fillMaxWidth(), label = { Text("Email") }, singleLine = true, shape = field,
                    leadingIcon = { Icon(Icons.Filled.Email, null) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = if (mode == Mode.Forgot) ImeAction.Done else ImeAction.Next),
                    keyboardActions = KeyboardActions(onDone = { submit() }),
                )
                if (mode != Mode.Forgot) {
                    OutlinedTextField(
                        password, { password = it }, Modifier.fillMaxWidth(), label = { Text("Password") }, singleLine = true, shape = field,
                        leadingIcon = { Icon(Icons.Filled.Lock, null) },
                        supportingText = if (mode == Mode.SignUp) { { Text("At least 8 characters") } } else null,
                        visualTransformation = if (show) VisualTransformation.None else PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { submit() }),
                        trailingIcon = {
                            IconButton({ show = !show }) {
                                Icon(if (show) Icons.Filled.VisibilityOff else Icons.Filled.Visibility, if (show) "Hide password" else "Show password")
                            }
                        },
                    )
                }
                if (mode == Mode.LogIn) {
                    TextButton({ switch(Mode.Forgot) }, Modifier.align(Alignment.End), enabled = !busy) { Text("Forgot password?") }
                }
                if (error.isNotEmpty()) Text(error, color = MaterialTheme.colorScheme.error)
                if (info.isNotEmpty()) Text(info, color = Brand.Success)

                BusyButton(
                    when (mode) {
                        Mode.LogIn -> "Log in"
                        Mode.SignUp -> "Create account"
                        Mode.Forgot -> "Send the link"
                    },
                    busy,
                    onClick = ::submit,
                )
                google?.takeIf { mode != Mode.Forgot }?.let { clientId ->
                    OutlinedButton({ withGoogle(clientId) }, Modifier.fillMaxWidth().height(50.dp), enabled = !busy, shape = field) {
                        Text("Continue with Google")
                    }
                    if (mode == Mode.LogIn) Hint("By continuing with Google you agree to our terms and privacy policy.")
                }
                if (mode == Mode.SignUp) {
                    Hint("By creating an account you agree to our terms and privacy policy. If you are under 18, a parent or guardian must agree too.")
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                        TextButton({ context.openLink("${session.repo.api.origin}/terms") }) { Text("Terms") }
                        TextButton({ context.openLink("${session.repo.api.origin}/privacy") }) { Text("Privacy policy") }
                    }
                }
                if (mode == Mode.Forgot) {
                    TextButton({ switch(Mode.LogIn) }, Modifier.fillMaxWidth(), enabled = !busy) { Text("Back to log in") }
                }
            }
        }

        TextButton({ context.openLink("tel:+919899058456") }) { Text("Need help? Call +91 98990 58456") }
    }
}
