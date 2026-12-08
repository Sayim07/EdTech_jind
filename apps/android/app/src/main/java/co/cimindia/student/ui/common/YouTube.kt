package co.cimindia.student.ui.common

import android.annotation.SuppressLint
import android.content.pm.ActivityInfo
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Forward10
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Replay10
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import co.cimindia.student.core.Format
import kotlinx.coroutines.delay

private const val PLAYING = 1
private const val PAUSED = 2
private const val ENDED = 0

/** What the page inside the player tells the app. It can only report; it cannot ask for anything. */
private class Player {
    private val main = Handler(Looper.getMainLooper())
    var view: WebView? = null
    var ready by mutableStateOf(false)
    var failed by mutableStateOf(false)
    var state by mutableStateOf(-1)
    var time by mutableStateOf(0.0)
    var length by mutableStateOf(0.0)

    fun run(js: String) {
        view?.evaluateJavascript("if (window.player) { $js }", null)
    }

    @JavascriptInterface
    fun ready() {
        main.post { ready = true }
    }

    @JavascriptInterface
    fun failed() {
        main.post { failed = true }
    }

    @JavascriptInterface
    fun state(value: Int) {
        main.post { state = value }
    }

    @JavascriptInterface
    fun time(current: Double, duration: Double) {
        main.post {
            time = current
            length = duration
        }
    }
}

private fun page(videoId: String, startAt: Int, origin: String) = """<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#p,iframe{width:100%;height:100%;border:0}</style>
</head><body><div id="p"></div>
<script>
function onYouTubeIframeAPIReady() {
  var p = new YT.Player('p', {
    videoId: '$videoId', host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
    playerVars: { controls: 0, rel: 0, modestbranding: 1, playsinline: 1, fs: 0, iv_load_policy: 3, disablekb: 1, start: $startAt, origin: '$origin' },
    events: {
      onReady: function () {
        window.player = p; App.ready();
        setInterval(function () { App.time(p.getCurrentTime() || 0, p.getDuration() || 0); }, 500);
      },
      onStateChange: function (e) { App.state(e.data); },
      onError: function () { App.failed(); }
    }
  });
}
</script>
<script src="https://www.youtube.com/iframe_api" onerror="App.failed()"></script>
</body></html>"""

/**
 * An unlisted YouTube video, played by YouTube's embedded player in a WebView with the app's own
 * controls. The WebView receives no touches at all, so the title, share button, "Watch on YouTube"
 * link and long-press menu, which all give out the address, cannot be reached.
 */
@SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility", "JavascriptInterface")
@Composable
fun YouTubePlayer(
    videoId: String,
    watermark: String,
    modifier: Modifier = Modifier,
    startAt: Int = 0,
    fullScreen: Boolean = false,
    onFullScreen: ((Boolean) -> Unit)? = null,
    onProgress: (Int) -> Unit = {},
    onEnded: () -> Unit = {},
) {
    val api = LocalSession.current.repo.api
    // YouTube wants to know which site is embedding it
    val origin = if (api.origin.startsWith("https://")) api.origin else "https://cimindia-platform.singhveeta.workers.dev"
    val player: Player = remember(videoId) { Player() }
    val progress by rememberUpdatedState(onProgress)
    val ended by rememberUpdatedState(onEnded)
    var speed by remember { mutableStateOf(1f) }
    var seeking by remember { mutableStateOf<Float?>(null) }

    LaunchedEffect(videoId) {
        delay(25_000)
        if (!player.ready) player.failed = true
    }
    LaunchedEffect(player.state) {
        if (player.state == PAUSED) progress(player.time.toInt())
        if (player.state == ENDED) ended()
        while (player.state == PLAYING) {
            delay(5_000)
            progress(player.time.toInt())
        }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) {
        player.run("player.pauseVideo()")
        if (player.time > 0) progress(player.time.toInt())
    }
    if (fullScreen && onFullScreen != null) {
        BackHandler { onFullScreen(false) }
        Landscape()
    }

    Column(modifier.background(Color.Black)) {
        val frame = if (fullScreen) Modifier.fillMaxWidth().weight(1f) else Modifier.fillMaxWidth().aspectRatio(16f / 9f)
        BoxWithConstraints(frame) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = {
                    WebView(it).apply {
                        // Without a size of its own a WebView gives the page a height of 0: sound, but a black picture
                        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                        setBackgroundColor(android.graphics.Color.BLACK)
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.mediaPlaybackRequiresUserGesture = false
                        settings.allowFileAccess = false
                        settings.allowContentAccess = false
                        isFocusable = false
                        isLongClickable = false
                        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
                        setOnTouchListener { _, _ -> true }
                        addJavascriptInterface(player, "App")
                        webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.isForMainFrame
                        }
                        player.view = this
                        loadDataWithBaseURL("$origin/app-player", page(videoId, startAt, origin), "text/html", "utf-8", null)
                    }
                },
                onRelease = {
                    player.view = null
                    it.destroy()
                },
            )
            if (!player.ready && !player.failed) CircularProgressIndicator(Modifier.align(Alignment.Center), color = Color.White)
            if (player.failed) {
                Text("This video could not be played. Check your connection and open the lesson again.", Modifier.align(Alignment.Center).padding(24.dp), color = Color.White)
            }
            if (player.state == ENDED) Box(Modifier.fillMaxSize().background(Color.Black))
            // Drifts across the picture so a leaked recording can be traced
            val drift = rememberInfiniteTransition(label = "watermark")
            val x by drift.animateFloat(0.02f, 0.45f, infiniteRepeatable(tween(17_000, easing = LinearEasing), RepeatMode.Reverse), label = "x")
            val y by drift.animateFloat(0.08f, 0.82f, infiniteRepeatable(tween(23_000, easing = LinearEasing), RepeatMode.Reverse), label = "y")
            Text(watermark, Modifier.offset(maxWidth * x, maxHeight * y), color = Color.White.copy(alpha = 0.35f), style = MaterialTheme.typography.labelSmall)
        }

        val white = Color.White
        Slider(
            value = seeking ?: player.time.toFloat(),
            onValueChange = { seeking = it },
            onValueChangeFinished = {
                seeking?.let { player.run("player.seekTo($it, true)"); player.time = it.toDouble() }
                seeking = null
            },
            valueRange = 0f..player.length.toFloat().coerceAtLeast(1f),
            enabled = player.ready,
            modifier = Modifier.padding(horizontal = 12.dp),
        )
        Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton({ player.run(if (player.state == PLAYING) "player.pauseVideo()" else "player.playVideo()") }, enabled = player.ready) {
                Icon(if (player.state == PLAYING) Icons.Filled.Pause else Icons.Filled.PlayArrow, "Play or pause", tint = white)
            }
            IconButton({ player.run("player.seekTo(Math.max(0, player.getCurrentTime() - 10), true)") }, enabled = player.ready) {
                Icon(Icons.Filled.Replay10, "Back 10 seconds", tint = white)
            }
            IconButton({ player.run("player.seekTo(player.getCurrentTime() + 10, true)") }, enabled = player.ready) {
                Icon(Icons.Filled.Forward10, "Forward 10 seconds", tint = white)
            }
            Text("${Format.videoClock(player.time)} / ${Format.videoClock(player.length)}", color = white, style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f))
            TextButton({
                val speeds = listOf(0.75f, 1f, 1.25f, 1.5f, 2f)
                speed = speeds[(speeds.indexOf(speed) + 1) % speeds.size]
                player.run("player.setPlaybackRate($speed)")
            }, enabled = player.ready) { Text("${speed}x", color = white) }
            if (onFullScreen != null) {
                IconButton({ onFullScreen(!fullScreen) }) {
                    Icon(if (fullScreen) Icons.Filled.FullscreenExit else Icons.Filled.Fullscreen, "Full screen", tint = white)
                }
            }
        }
    }
}

@Composable
private fun Landscape() {
    val context = LocalContext.current
    DisposableEffect(Unit) {
        val activity = context.findActivity()
        activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        val bars = activity?.let { WindowCompat.getInsetsController(it.window, it.window.decorView) }
        bars?.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        bars?.hide(WindowInsetsCompat.Type.systemBars())
        onDispose {
            activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            bars?.show(WindowInsetsCompat.Type.systemBars())
        }
    }
}
