package co.cimindia.student.platform

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import co.cimindia.student.MainActivity
import co.cimindia.student.R
import co.cimindia.student.core.Channel
import co.cimindia.student.core.Note

/** Notifications made on the phone itself. No push service is involved. */
object Notifications {
    /** The website address a tapped notification points to */
    const val PATH = "co.cimindia.student.PATH"

    /** True while a test is on screen: nothing should distract from it */
    @Volatile
    var examRunning = false

    fun createChannels(context: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val manager = context.getSystemService(NotificationManager::class.java)
        fun make(channel: Channel, name: String, about: String, importance: Int) = manager.createNotificationChannel(
            NotificationChannel(channel.name, name, importance).apply { description = about },
        )
        make(Channel.Reminders, "Class and test reminders", "Shortly before a live class or a scheduled test", NotificationManager.IMPORTANCE_HIGH)
        make(Channel.Announcements, "Announcements", "News from CIM India and your teachers", NotificationManager.IMPORTANCE_DEFAULT)
        make(Channel.Account, "Your account", "Results, library changes and fees", NotificationManager.IMPORTANCE_DEFAULT)
        make(Channel.Chat, "Chat", "New messages", NotificationManager.IMPORTANCE_DEFAULT)
    }

    fun allowed(context: Context): Boolean =
        NotificationManagerCompat.from(context).areNotificationsEnabled() &&
            (Build.VERSION.SDK_INT < 33 ||
                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

    fun settingsIntent(context: Context): Intent =
        if (Build.VERSION.SDK_INT >= 26) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.fromParts("package", context.packageName, null))
        }

    @SuppressLint("MissingPermission") // checked by allowed()
    fun show(context: Context, note: Note) {
        if (!allowed(context)) return
        val id = note.key.hashCode()
        val open = Intent(context, MainActivity::class.java)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(PATH, note.path)
        val tap = PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val builder = NotificationCompat.Builder(context, note.channel.name)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(0xFF232378.toInt())
            .setContentTitle(note.title)
            .setContentText(note.text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(note.text))
            .setContentIntent(tap)
            .setAutoCancel(true)
            // Names and messages are not shown on a locked screen
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPriority(if (note.channel == Channel.Reminders) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
        NotificationManagerCompat.from(context).notify(id, builder.build())
    }

    fun clear(context: Context) = NotificationManagerCompat.from(context).cancelAll()
}
