package co.cimindia.student.ui.common

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import android.view.WindowManager
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import kotlinx.coroutines.delay
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import coil.compose.AsyncImage
import co.cimindia.student.data.User
import co.cimindia.student.enc
import co.cimindia.student.platform.Session
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

val LocalSession = staticCompositionLocalOf<Session> { error("No session") }
val LocalNav = staticCompositionLocalOf<Nav> { error("No navigation") }

/** Where the app can go, so screens do not build addresses themselves. */
class Nav(private val controller: NavController, val user: User) {
    private fun go(route: String) = controller.navigate(route) { launchSingleTop = true }
    fun back() {
        controller.popBackStack()
    }

    fun tab(route: String) = go(route)
    fun account() = go("account")
    fun course(id: String) = go("course/${enc(id)}")
    fun learn(courseId: String, lessonId: String? = null) =
        go("learn/${enc(courseId)}" + (lessonId?.let { "?lesson=${enc(it)}" } ?: ""))

    fun pdf(path: String, title: String) = go("pdf?path=${enc(path)}&title=${enc(title)}")
    fun test(seriesId: String, testId: String, courseId: String? = null) =
        go("test/${enc(seriesId)}/${enc(testId)}" + (courseId?.let { "?course=${enc(it)}" } ?: ""))

    fun classes() = go("classes")
    fun report(attemptId: String) = go("report/${enc(attemptId)}")
    fun room(id: String, title: String) = go("room?id=${enc(id)}&title=${enc(title)}")
}

/** Like runCatching, but never swallows a cancelled screen. */
suspend fun <T> attempt(block: suspend () -> T): Result<T> = try {
    Result.success(block())
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    Result.failure(e)
}

fun Throwable.say(): String = message?.takeIf { it.isNotBlank() } ?: "Something went wrong."

/** Loads something for a screen, showing a spinner, or the error with a button to try again. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T> Load(vararg keys: Any?, pull: Boolean = false, load: suspend () -> T, content: @Composable (data: T, reload: () -> Unit) -> Unit) {
    val context = LocalContext.current
    var refreshing by remember { mutableStateOf(false) }
    var state by remember(*keys) { mutableStateOf<Result<T>?>(null) }
    var round by remember { mutableIntStateOf(0) }
    LaunchedEffect(*keys, round) {
        val result = attempt { load() }
        // A failed refresh keeps what is already on screen
        if (result.isSuccess || state?.isSuccess != true) state = result
        else result.exceptionOrNull()?.let { context.toast(it.say()) }
        refreshing = false
    }
    val current = state
    when {
        current == null -> Loading()
        current.isFailure -> Problem(current.exceptionOrNull()!!.say()) {
            state = null
            round++
        }
        !pull -> content(current.getOrThrow()) { round++ }
        else -> PullToRefreshBox(refreshing, { refreshing = true; round++ }, Modifier.fillMaxSize()) {
            content(current.getOrThrow()) { round++ }
        }
    }
}

@Composable
fun Loading(modifier: Modifier = Modifier) {
    var slow by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        delay(7_000)
        slow = true
    }
    Column(
        modifier.fillMaxWidth().heightIn(min = 200.dp).padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        CircularProgressIndicator()
        if (slow) Text("Still loading. Your connection looks slow.", Modifier.padding(top = 16.dp), textAlign = TextAlign.Center)
    }
}

@Composable
fun Problem(message: String, retry: (() -> Unit)? = null) {
    Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(message, textAlign = TextAlign.Center, color = MaterialTheme.colorScheme.error)
        if (retry != null) OutlinedButton(retry, Modifier.padding(top = 12.dp)) { Text("Try again") }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Page(
    title: String,
    back: Boolean = true,
    bar: Boolean = true,
    actions: @Composable RowScope.() -> Unit = {},
    content: @Composable () -> Unit,
) {
    val nav = LocalNav.current
    Scaffold(
        topBar = {
            if (bar) TopAppBar(
                title = { Text(title, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis) },
                navigationIcon = {
                    if (back) IconButton({ nav.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") }
                },
                actions = actions,
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.White),
            )
        },
    ) { padding -> Box(Modifier.fillMaxSize().padding(padding).imePadding()) { content() } }
}

/** A scrolling list with the app's usual spacing. */
@Composable
fun Rows(content: LazyListScope.() -> Unit) {
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
}

@Composable
fun Panel(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, colour: Color = Color.White, content: @Composable ColumnScope.() -> Unit) {
    Card(
        modifier = modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
        colors = CardDefaults.cardColors(containerColor = colour),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) { Column(Modifier.padding(16.dp), content = content) }
}

@Composable
fun Heading(text: String) {
    Text(text, style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 8.dp))
}

@Composable
fun Hint(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
fun Cover(url: String?) {
    val api = LocalSession.current.repo.api
    if (url != null) {
        AsyncImage(
            model = api.resolve(url), contentDescription = null, contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9f).padding(bottom = 10.dp),
        )
    }
}

@Composable
fun BusyButton(text: String, busy: Boolean, modifier: Modifier = Modifier.fillMaxWidth(), enabled: Boolean = true, onClick: () -> Unit) {
    Button(onClick, modifier.heightIn(min = 50.dp), enabled = enabled && !busy) {
        if (busy) {
            CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
            Spacer(Modifier.width(10.dp))
        }
        Text(text)
    }
}

/** One thing happening after a tap: remembers that it is running and shows what went wrong. */
class Action(private val run: (suspend () -> Unit) -> Unit, private val running: () -> Boolean) {
    val busy: Boolean get() = running()
    operator fun invoke(block: suspend () -> Unit) = run(block)
}

@Composable
fun rememberAction(): Action {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current.applicationContext
    var busy by remember { mutableStateOf(false) }
    return remember {
        Action(
            run = { block ->
                if (!busy) {
                    busy = true
                    scope.launch {
                        try {
                            attempt { block() }.onFailure { context.toast(it.say()) }
                        } finally {
                            busy = false
                        }
                    }
                }
            },
            running = { busy },
        )
    }
}

fun Context.toast(message: String) = Toast.makeText(this, message, Toast.LENGTH_LONG).show()

tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

/** Opens a web or phone link in another app. */
fun Context.openLink(url: String) {
    try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    } catch (e: ActivityNotFoundException) {
        toast("No app on this phone can open that.")
    }
}

