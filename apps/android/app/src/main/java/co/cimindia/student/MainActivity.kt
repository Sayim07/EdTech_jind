package co.cimindia.student

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import co.cimindia.student.ui.theme.Brand
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.automirrored.outlined.Chat
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.School
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import co.cimindia.student.core.DeepLink
import co.cimindia.student.data.User
import co.cimindia.student.platform.Notifications
import co.cimindia.student.platform.Session
import co.cimindia.student.ui.account.AccountScreen
import co.cimindia.student.ui.auth.AuthScreens
import co.cimindia.student.ui.auth.ConfirmEmailScreen
import co.cimindia.student.ui.chat.ChatListScreen
import co.cimindia.student.ui.chat.ChatRoomScreen
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Nav
import co.cimindia.student.ui.courses.CatalogueScreen
import co.cimindia.student.ui.courses.CourseScreen
import co.cimindia.student.ui.home.HomeScreen
import co.cimindia.student.ui.learn.LearnScreen
import co.cimindia.student.ui.learn.PdfScreen
import co.cimindia.student.ui.progress.ProgressScreen
import co.cimindia.student.ui.school.ClassesScreen
import kotlinx.coroutines.flow.MutableStateFlow
import co.cimindia.student.ui.tests.ReportScreen
import co.cimindia.student.ui.library.LibraryScreen
import co.cimindia.student.ui.tests.TestScreen
import co.cimindia.student.ui.theme.CimTheme

class MainActivity : ComponentActivity() {
    /** Where a tapped notification wants to go, until a signed-in screen takes it there */
    private val link = MutableStateFlow<String?>(null)

    private fun take(intent: Intent?) {
        intent?.getStringExtra(Notifications.PATH)?.let { link.value = it }
        intent?.removeExtra(Notifications.PATH)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        take(intent)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // No screenshots or screen recording anywhere in the app, and a blank card in Recent apps
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        if (savedInstanceState == null) take(intent)
        // Light only: dark icons on the system bars whatever the phone is set to
        val bars = SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
        val session = (application as CimApp).session
        setContent {
            CimTheme {
                Surface(Modifier.fillMaxSize()) { Root(session, link) }
            }
        }
    }
}

@Composable
private fun Root(session: Session, link: MutableStateFlow<String?>) {
    val user by session.user.collectAsStateWithLifecycle()
    LaunchedEffect(Unit) { session.refresh() }
    CompositionLocalProvider(LocalSession provides session) {
        val me = user
        when {
            me == null -> AuthScreens()
            me.mustVerify -> ConfirmEmailScreen(me)
            else -> key(me.uid) { SignedIn(me, link) }
        }
    }
}

/** A size that ignores the phone's large-text setting, for places with no room to grow. */
@Composable
private fun fixedSp(size: Int) = (size / androidx.compose.ui.platform.LocalDensity.current.fontScale).sp

private data class Tab(val route: String, val label: String, val icon: androidx.compose.ui.graphics.vector.ImageVector)

private val tabs = listOf(
    Tab("home", "Home", Icons.Outlined.Home),
    Tab("courses", "Courses", Icons.Outlined.School),
    Tab("learning", "My courses", Icons.AutoMirrored.Outlined.MenuBook),
    Tab("chat", "Chat", Icons.AutoMirrored.Outlined.Chat),
    Tab("account", "Profile", Icons.Outlined.Person),
)

@Composable
private fun SignedIn(user: User, link: MutableStateFlow<String?>) {
    val controller = rememberNavController()
    val entry by controller.currentBackStackEntryAsState()
    val route = entry?.destination?.route
    val nav = Nav(controller, user)
    val stale by LocalSession.current.repo.api.stale.collectAsStateWithLifecycle()

    val wanted by link.collectAsStateWithLifecycle()
    val ready = entry != null
    LaunchedEffect(wanted, ready) {
        val path = wanted ?: return@LaunchedEffect
        if (!ready) return@LaunchedEffect
        link.value = null
        // A running test is never left because of a notification
        if (controller.currentDestination?.route?.startsWith("test/") != true) {
            controller.navigate(DeepLink.route(path)) { launchSingleTop = true }
        }
    }

    CompositionLocalProvider(LocalNav provides nav) {
        Scaffold(
            contentWindowInsets = androidx.compose.foundation.layout.WindowInsets(0, 0, 0, 0),
            bottomBar = {
                if (tabs.any { it.route == route }) {
                    NavigationBar {
                        tabs.forEach { tab ->
                            NavigationBarItem(
                                selected = route == tab.route,
                                onClick = {
                                    controller.navigate(tab.route) {
                                        popUpTo(controller.graph.findStartDestination().id) { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                icon = { Icon(tab.icon, null) },
                                // One line, and never wrapped: a wrapped label shows only its first word
                                label = { Text(tab.label, softWrap = false, fontSize = fixedSp(11)) },
                            )
                        }
                    }
                }
            },
        ) { padding ->
            Column(Modifier.padding(padding).consumeWindowInsets(padding)) {
            // Not during a test, which has its own message about saving
            if (stale && route?.startsWith("test/") != true) {
                Text(
                    "No connection. Showing saved information.",
                    Modifier.fillMaxWidth().background(Brand.GoldSoft).statusBarsPadding().padding(8.dp),
                    color = Brand.OnGold, textAlign = TextAlign.Center,
                )
            }
            NavHost(controller, startDestination = "home", modifier = Modifier.weight(1f)) {
                composable("home") { HomeScreen() }
                composable("courses") { CatalogueScreen() }
                composable("learning") { LibraryScreen() }
                composable("chat") { ChatListScreen() }
                composable("progress") { ProgressScreen() }
                composable("account") { AccountScreen() }
                composable("classes") { ClassesScreen() }
                composable("course/{id}") { CourseScreen(it.arg("id")) }
                composable(
                    "learn/{courseId}?lesson={lesson}",
                    listOf(navArgument("lesson") { type = NavType.StringType; nullable = true }),
                ) { LearnScreen(it.arg("courseId"), it.arguments?.getString("lesson")) }
                composable("pdf?path={path}&title={title}") { PdfScreen(it.arg("path"), it.arg("title")) }
                composable(
                    "test/{seriesId}/{testId}?course={course}",
                    listOf(navArgument("course") { type = NavType.StringType; nullable = true }),
                ) { TestScreen(it.arg("seriesId"), it.arg("testId"), it.arguments?.getString("course")) }
                composable("report/{id}") { ReportScreen(it.arg("id")) }
                composable("room?id={id}&title={title}") { ChatRoomScreen(it.arg("id"), it.arg("title")) }
            }
            }
        }
    }
}

private fun androidx.navigation.NavBackStackEntry.arg(name: String): String = arguments?.getString(name).orEmpty()

/** Safe to put inside a route */
fun enc(value: String): String = Uri.encode(value)
