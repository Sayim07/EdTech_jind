package co.cimindia.student.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull

// Records are free-form documents, so each field is read leniently: missing or odd means "not set".

private fun JsonObject.primitive(key: String) = (this[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }

fun JsonObject.str(key: String): String = primitive(key)?.content.orEmpty()
fun JsonObject.strOrNull(key: String): String? = str(key).ifBlank { null }
fun JsonObject.num(key: String): Double? = primitive(key)?.doubleOrNull
fun JsonObject.long(key: String): Long = num(key)?.toLong() ?: 0L
fun JsonObject.int(key: String): Int = num(key)?.toInt() ?: 0
fun JsonObject.bool(key: String): Boolean = primitive(key)?.booleanOrNull ?: false
fun JsonObject.obj(key: String): JsonObject? = this[key] as? JsonObject
fun JsonObject.list(key: String): List<JsonElement> = (this[key] as? JsonArray) ?: emptyList()
fun JsonObject.objects(key: String): List<JsonObject> = list(key).filterIsInstance<JsonObject>()

fun jsonOf(vararg pairs: Pair<String, Any?>): JsonObject =
    JsonObject(pairs.filter { it.second != null }.associate { it.first to toElement(it.second) })

fun toElement(value: Any?): JsonElement = when (value) {
    null -> JsonNull
    is JsonElement -> value
    is String -> JsonPrimitive(value)
    is Number -> JsonPrimitive(value)
    is Boolean -> JsonPrimitive(value)
    is Map<*, *> -> JsonObject(value.entries.associate { it.key.toString() to toElement(it.value) })
    is Iterable<*> -> JsonArray(value.map { toElement(it) })
    else -> error("Cannot send ${value::class}")
}
