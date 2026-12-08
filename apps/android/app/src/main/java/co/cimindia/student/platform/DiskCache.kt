package co.cimindia.student.platform

import android.content.Context
import co.cimindia.student.data.ReplyCache
import java.io.File
import java.security.MessageDigest

/** Saved copies of lists, in the app's private cache. Emptied on signing in or out. */
class DiskCache(context: Context) : ReplyCache {
    private val folder = File(context.cacheDir, "offline")

    private fun file(key: String) =
        File(folder, MessageDigest.getInstance("SHA-256").digest(key.toByteArray()).joinToString("") { "%02x".format(it) })

    override fun read(key: String): String? = runCatching { file(key).takeIf { it.isFile }?.readText() }.getOrNull()

    override fun write(key: String, value: String) {
        // A full phone only means no saved copy
        runCatching {
            folder.mkdirs()
            file(key).writeText(value)
        }
    }

    fun clear() {
        folder.deleteRecursively()
    }
}
