package co.cimindia.student.ui.common

import android.Manifest
import android.content.Context
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import co.cimindia.student.platform.Notifications

/**
 * Explains what notifications are for before Android asks. On the home page ([always] false) it
 * disappears once they are on, or after "Not now".
 */
@Composable
fun NotificationPanel(always: Boolean) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("cim_ui", Context.MODE_PRIVATE) }
    var on by remember { mutableStateOf(Notifications.allowed(context)) }
    var dismissed by remember { mutableStateOf(prefs.getBoolean("notifications-later", false)) }
    var asked by remember { mutableStateOf(prefs.getBoolean("notifications-asked", false)) }

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { on = Notifications.allowed(context) }
    fun settings() {
        runCatching { context.startActivity(Notifications.settingsIntent(context)) }
    }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { on = Notifications.allowed(context) }

    if (!always && (on || dismissed)) return
    Panel {
        Text(if (on) "Notifications are on" else "Turn on notifications", style = MaterialTheme.typography.titleSmall)
        Hint(
            "Reminders before classes and tests, announcements, results and messages. The app checks about every 15 minutes, " +
                "and your phone may delay it to save battery.",
            Modifier.padding(top = 4.dp),
        )
        if (on) {
            OutlinedButton(::settings, Modifier.fillMaxWidth().padding(top = 8.dp)) { Text("Choose which ones") }
        } else {
            Button(
                {
                    // Android stops showing its question after two refusals: then only settings can help
                    if (Build.VERSION.SDK_INT >= 33 && !asked) {
                        asked = true
                        prefs.edit().putBoolean("notifications-asked", true).apply()
                        ask.launch(Manifest.permission.POST_NOTIFICATIONS)
                    } else {
                        settings()
                    }
                },
                Modifier.fillMaxWidth().padding(top = 8.dp),
            ) { Text("Turn on") }
            if (!always) {
                TextButton({
                    dismissed = true
                    prefs.edit().putBoolean("notifications-later", true).apply()
                }) { Text("Not now") }
            }
        }
    }
}
