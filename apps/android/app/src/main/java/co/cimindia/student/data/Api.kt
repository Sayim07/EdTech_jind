package co.cimindia.student.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.File
import java.io.IOException
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

class ApiException(message: String, val code: String, val status: Int) : Exception(message) {
    val offline get() = status == 0
    val sessionReplaced get() = message == "session-replaced"
}

/** Keeps the last good reply of read-only requests, to show when there is no connection */
interface ReplyCache {
    fun read(key: String): String?
    fun write(key: String, value: String)
}

data class Doc(val id: String, val data: JsonObject)

/**
 * Talks to the CIM India API (a Cloudflare Worker). [base] ends in /api.
 * No Android classes here, so it can be tested on a computer against a local server.
 */
class Api(
    val base: String,
    private val token: () -> String?,
    private val onSignedOut: () -> Unit = {},
    private val cache: ReplyCache? = null,
) {
    private val _stale = MutableStateFlow(false)

    /** True while what is on screen came from saved copies */
    val stale: StateFlow<Boolean> = _stale

    private val lists = setOf("/db/query", "/db/get", "/fn/feed", "/fn/schedule", "/fn/overview", "/fn/leaderboard", "/fn/chatRooms")

    /** Lesson content holds the private video address, so it is never kept */
    private fun cacheKey(path: String, body: String): String? =
        if (cache != null && path in lists && "/content" !in body) "$path $body" else null

    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(40, TimeUnit.SECONDS)
        .writeTimeout(40, TimeUnit.SECONDS)
        .build()

    private val jsonType = "application/json".toMediaType()

    /** "https://cimindia-platform.singhveeta.workers.dev" for "https://cimindia-platform.singhveeta.workers.dev/api" */
    val origin: String = base.toHttpUrl().let { url ->
        val port = if (url.port == HttpUrl.defaultPort(url.scheme)) "" else ":${url.port}"
        "${url.scheme}://${url.host}$port"
    }

    /** A server on the developer's own computer */
    val isLocal: Boolean = base.toHttpUrl().host in setOf("localhost", "127.0.0.1", "10.0.2.2")

    private suspend fun execute(path: String, method: String, body: RequestBody?): Response {
        val sent = token()
        val request = Request.Builder().url("$base$path").method(method, body)
            .header("User-Agent", "CIMIndiaApp (Android)")
        if (sent != null) request.header("Authorization", "Bearer $sent")

        val response = try {
            client.newCall(request.build()).await()
        } catch (e: IOException) {
            throw ApiException("Could not reach the server. Check your connection.", "network", 0)
        }
        if (response.isSuccessful) return response

        val info = withContext(Dispatchers.IO) {
            response.use { r ->
                try {
                    Json.parseToJsonElement(r.body?.string().orEmpty()) as? JsonObject
                } catch (e: Exception) {
                    null
                }
            }
        }
        val error = ApiException(
            info?.strOrNull("error") ?: "Request failed (${response.code})",
            info?.strOrNull("code") ?: "internal",
            response.code,
        )
        // The saved login no longer works (expired, or signed out from another device)
        if (sent != null && error.status == 401 && error.code == "unauthenticated" && sent == token()) onSignedOut()
        throw error
    }

    private suspend fun json(path: String, method: String, body: RequestBody?, key: String? = null): JsonObject {
        val response = try {
            execute(path, method, body)
        } catch (e: ApiException) {
            // No connection, or the server is having a bad moment
            if (key == null || !(e.offline || e.status >= 500)) throw e
            val saved = withContext(Dispatchers.IO) { cache?.read(key) } ?: throw e
            _stale.value = true
            return Json.parseToJsonElement(saved) as JsonObject
        }
        _stale.value = false
        return withContext(Dispatchers.IO) {
            response.use {
                val text = try {
                    it.body!!.string()
                } catch (e: IOException) {
                    throw ApiException("The connection dropped. Try again.", "network", 0)
                }
                try {
                    (Json.parseToJsonElement(text) as JsonObject).also { if (key != null) cache?.write(key, text) }
                } catch (e: Exception) {
                    throw ApiException("The server sent an unexpected reply.", "internal", it.code)
                }
            }
        }
    }

    suspend fun get(path: String): JsonObject = json(path, "GET", null)

    suspend fun post(path: String, body: JsonObject = JsonObject(emptyMap())): JsonObject {
        val text = body.toString()
        return json(path, "POST", text.toRequestBody(jsonType), cacheKey(path, text))
    }

    /** Calls a server function and returns its result. */
    suspend fun call(name: String, data: JsonObject = JsonObject(emptyMap())): JsonElement =
        post("/fn/$name", JsonObject(mapOf("data" to data)))["data"] ?: JsonNull

    suspend fun callObject(name: String, data: JsonObject = JsonObject(emptyMap())): JsonObject =
        call(name, data) as? JsonObject ?: throw ApiException("The server sent an unexpected reply.", "internal", 200)

    suspend fun document(path: String): JsonObject? = post("/db/get", jsonOf("path" to path)).obj("data")

    /** Every matching record; the server sends them a page at a time. */
    suspend fun query(path: String, where: List<Triple<String, String, Any>> = emptyList()): List<Doc> {
        val out = mutableListOf<Doc>()
        var offset: Int? = 0
        while (offset != null) {
            val page = post(
                "/db/query",
                jsonOf("path" to path, "where" to where.map { listOf(it.first, it.second, it.third) }, "orderBy" to emptyList<String>(), "offset" to offset),
            )
            page.objects("docs").forEach { out += Doc(it.str("id"), it.obj("data") ?: JsonObject(emptyMap())) }
            offset = page.num("next")?.toInt()
        }
        return out
    }

    suspend fun set(path: String, data: JsonObject, merge: Boolean = false) {
        post("/db/write", jsonOf("ops" to listOf(jsonOf("type" to "set", "path" to path, "data" to data, "merge" to merge))))
    }

    private fun filePath(path: String) =
        "/files/" + path.split('/').joinToString("/") { URLEncoder.encode(it, "UTF-8").replace("+", "%20") }

    suspend fun upload(path: String, bytes: ByteArray, contentType: String) {
        execute(filePath(path), "PUT", bytes.toRequestBody(contentType.toMediaType())).close()
    }

    /** Fetched with the student's own login, so the file rules apply. */
    suspend fun download(path: String, into: File) {
        val response = execute(filePath(path), "GET", null)
        withContext(Dispatchers.IO) {
            response.use { r ->
                try {
                    into.outputStream().use { out -> r.body!!.byteStream().copyTo(out) }
                } catch (e: IOException) {
                    into.delete()
                    throw ApiException("The download stopped. Try again.", "network", 0)
                }
            }
        }
    }

    /** Covers are stored either as a full address or as one that starts with "/". */
    fun resolve(url: String): String = if (url.startsWith("/")) origin + url else url
}

private suspend fun Call.await(): Response = suspendCancellableCoroutine { cont ->
    cont.invokeOnCancellation { cancel() }
    enqueue(object : Callback {
        override fun onFailure(call: Call, e: IOException) {
            if (cont.isActive) cont.resumeWithException(e)
        }

        override fun onResponse(call: Call, response: Response) {
            if (cont.isActive) cont.resume(response) else response.close()
        }
    })
}
