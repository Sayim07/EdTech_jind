package co.cimindia.student.platform

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import co.cimindia.student.CimApp
import co.cimindia.student.core.Channel
import co.cimindia.student.core.Event
import co.cimindia.student.core.News
import co.cimindia.student.core.Note
import co.cimindia.student.core.Reminder
import co.cimindia.student.core.Reminders
import co.cimindia.student.core.Seen
import co.cimindia.student.data.ApiException
import co.cimindia.student.data.Repo
import co.cimindia.student.data.User
import co.cimindia.student.data.jsonOf
import co.cimindia.student.data.long
import co.cimindia.student.data.bool
import co.cimindia.student.data.str
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import java.util.concurrent.TimeUnit

private const val PERIODIC = "news"
private const val NOW = "news-now"
private const val TAG = "cim"
private const val HOUR = 60 * 60_000L

/** What the background checks remember between runs. Nothing here is secret. */
private class Memory(context: Context) {
    private val prefs = context.getSharedPreferences("cim_notify", Context.MODE_PRIVATE)

    var seen: Seen?
        get() = if (!prefs.contains("seenA")) null
        else Seen(prefs.getLong("seenA", 0), prefs.getLong("seenN", 0), prefs.getLong("seenC", 0))
        set(value) {
            if (value != null) prefs.edit().putLong("seenA", value.announcements).putLong("seenN", value.notices).putLong("seenC", value.chat).apply()
        }

    fun time(name: String) = prefs.getLong("at-$name", 0)
    fun stamp(name: String, at: Long) = prefs.edit().putLong("at-$name", at).apply()

    fun events(name: String): List<Event> = try {
        (Json.parseToJsonElement(prefs.getString("events-$name", "[]")!!) as JsonArray).map {
            val o = it as JsonObject
            Event(o.str("id"), o.str("title"), o.long("at"), o.bool("test"), o.str("path"))
        }
    } catch (e: Exception) {
        emptyList()
    }

    fun keepEvents(name: String, events: List<Event>) = prefs.edit().putString(
        "events-$name",
        JsonArray(events.map { jsonOf("id" to it.id, "title" to it.title, "at" to it.startsAt, "test" to it.isTest, "path" to it.path) }).toString(),
    ).apply()

    var scheduled: Set<String>
        get() = prefs.getStringSet("scheduled", emptySet())!!.toSet()
        set(value) = prefs.edit().putStringSet("scheduled", value).apply()

    var fired: Set<String>
        get() = prefs.getStringSet("fired", emptySet())!!.toSet()
        set(value) = prefs.edit().putStringSet("fired", value).apply()

    fun forget() = prefs.edit().clear().apply()
}

/**
 * Checks for news about every 15 minutes (Android decides the exact moment, and may wait much
 * longer while the phone is idle), and sets reminders for classes and tests.
 */
object Background {
    private val online = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
    private val one = Mutex()

    fun start(context: Context) {
        val work = WorkManager.getInstance(context)
        work.enqueueUniquePeriodicWork(
            PERIODIC, ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<NewsWorker>(15, TimeUnit.MINUTES).setConstraints(online).addTag(TAG).build(),
        )
        work.enqueueUniqueWork(NOW, ExistingWorkPolicy.KEEP, OneTimeWorkRequestBuilder<NewsWorker>().setConstraints(online).addTag(TAG).build())
    }

    /** On signing out: no more checks, reminders or old notifications. */
    fun stop(context: Context) {
        WorkManager.getInstance(context).cancelAllWorkByTag(TAG)
        Memory(context).forget()
        Notifications.clear(context)
    }

    internal suspend fun check(context: Context, repo: Repo, user: User) = one.withLock {
        if (Notifications.examRunning) return@withLock
        val memory = Memory(context)
        val now = System.currentTimeMillis()
        fun due(name: String, every: Long) = now - memory.time(name) >= every

        // The server is on a free plan, so the less urgent lists are asked for less often
        val feed = repo.feed()
        val rooms = if (due("chat", HOUR / 2)) repo.rooms().also { memory.stamp("chat", now) } else null
        val (notes, seen) = News.diff(feed, rooms, memory.seen)
        memory.seen = seen
        notes.forEach { Notifications.show(context, it) }

        if (due("classes", HOUR)) {
            memory.keepEvents(
                "classes",
                repo.schedule().filter { it.startsAt > now }.map { Event("class-${it.id}", it.title, it.startsAt, false, "/student/classes") },
            )
            memory.stamp("classes", now)
        }
        if (due("tests", 3 * HOUR)) {
            val taken = repo.attempts(user).map { it.testId }.toSet()
            val events = repo.mySeries(user).filter { it.active(now) }.take(10).flatMap { series ->
                repo.tests(series.refId).filter { it.availableFrom > now && it.id !in taken }.map {
                    Event("test-${series.refId}-${it.id}", it.title, it.availableFrom, true, "/student/test/${series.refId}/${it.id}")
                }
            }
            memory.keepEvents("tests", events)
            memory.stamp("tests", now)
        }
        schedule(context, memory, Reminders.plan(now, memory.events("classes") + memory.events("tests")), now)
    }

    private fun schedule(context: Context, memory: Memory, planned: List<Reminder>, now: Long) {
        val work = WorkManager.getInstance(context)
        val fired = memory.fired
        val wanted = planned.filter { it.key !in fired }
        val keys = wanted.map { it.key }.toSet()
        // Cancelled or moved classes lose their old reminder
        (memory.scheduled - keys).forEach { work.cancelUniqueWork("reminder:$it") }
        wanted.forEach {
            work.enqueueUniqueWork(
                "reminder:${it.key}", ExistingWorkPolicy.KEEP,
                OneTimeWorkRequestBuilder<ReminderWorker>()
                    .setInitialDelay(it.fireAt - now, TimeUnit.MILLISECONDS)
                    .setInputData(workDataOf("key" to it.key, "title" to it.title, "text" to it.text, "path" to it.path, "startsAt" to it.startsAt))
                    .setBackoffCriteria(BackoffPolicy.LINEAR, 60, TimeUnit.SECONDS)
                    .addTag(TAG)
                    .build(),
            )
        }
        memory.scheduled = keys
        memory.fired = fired.filter { key -> (key.substringAfterLast('@').toLongOrNull() ?: 0) > now - 24 * HOUR }.toSet()
    }

    internal fun remind(context: Context, key: String, note: Note) {
        val memory = Memory(context)
        if (key in memory.fired) return
        Notifications.show(context, note)
        memory.fired = memory.fired + key
    }
}

private fun CoroutineWorker.session() = (applicationContext as CimApp).session

class NewsWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val session = session()
        val user = session.user.value ?: return Result.success()
        if (user.mustVerify) return Result.success()
        return try {
            Background.check(applicationContext, session.repo, user)
            Result.success()
        } catch (e: ApiException) {
            // The next periodic run tries again
            Result.success()
        }
    }
}

class ReminderWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        if (session().user.value == null) return Result.success()
        val startsAt = inputData.getLong("startsAt", 0)
        // Held back so long by the phone that it is no use any more
        if (System.currentTimeMillis() > startsAt + 10 * 60_000L) return Result.success()
        if (Notifications.examRunning) return Result.retry()
        val key = inputData.getString("key").orEmpty()
        Background.remind(
            applicationContext, key,
            Note(key, Channel.Reminders, inputData.getString("title").orEmpty(), inputData.getString("text").orEmpty(), inputData.getString("path").orEmpty()),
        )
        return Result.success()
    }
}
