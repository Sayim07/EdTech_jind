package co.cimindia.student.core

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/** One answer in a timed test, in the shape the server grades (packages/cim-api/src/grading.js). */
sealed interface Answer {
    /** MCQ option id, or the typed Numerical / Text answer */
    data class One(val value: String) : Answer

    /** MSQ option ids */
    data class Many(val values: List<String>) : Answer
}

enum class QuestionStatus { Answered, UnAnswered, Marked }

object Answers {
    val Answer?.isBlank: Boolean
        get() = when (this) {
            null -> true
            is Answer.One -> value.isEmpty()
            is Answer.Many -> values.isEmpty()
        }

    fun status(answer: Answer?, marked: Boolean): QuestionStatus = when {
        marked -> QuestionStatus.Marked
        answer.isBlank -> QuestionStatus.UnAnswered
        else -> QuestionStatus.Answered
    }

    /** A new map with this question's answer set; blank answers are removed. */
    fun set(all: Map<String, Answer>, questionId: String, answer: Answer?): Map<String, Answer> =
        if (answer == null || answer.isBlank) all - questionId else all + (questionId to answer)

    /** Ticks or unticks one MSQ option. */
    fun toggle(current: Answer?, optionId: String): Answer? {
        val chosen = (current as? Answer.Many)?.values.orEmpty()
        val next = if (optionId in chosen) chosen - optionId else chosen + optionId
        return if (next.isEmpty()) null else Answer.Many(next)
    }

    fun isChosen(answer: Answer?, optionId: String): Boolean = when (answer) {
        is Answer.One -> answer.value == optionId
        is Answer.Many -> optionId in answer.values
        null -> false
    }

    /** Keeps only what a number can be made of. Some keyboards type a comma or a long minus. */
    fun cleanNumber(typed: String): String =
        typed.replace(',', '.').replace('−', '-').filter { it.isDigit() && it in '0'..'9' || it in ".-+eE" }.take(40)

    fun flipSign(value: String): String = if (value.startsWith("-")) value.drop(1) else "-$value"

    fun toJson(all: Map<String, Answer>): JsonObject = JsonObject(
        all.filterValues { !it.isBlank }.mapValues { (_, a) ->
            when (a) {
                is Answer.One -> JsonPrimitive(a.value)
                is Answer.Many -> JsonArray(a.values.map { JsonPrimitive(it) })
            }
        },
    )

    fun fromElement(value: JsonElement?): Answer? = when (value) {
        null, JsonNull -> null
        is JsonPrimitive -> value.content.takeIf { it.isNotEmpty() }?.let { Answer.One(it) }
        is JsonArray -> value.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p !is JsonNull }?.content }
            .takeIf { it.isNotEmpty() }?.let { Answer.Many(it) }
        is JsonObject -> null
    }

    fun fromJson(saved: JsonObject?): Map<String, Answer> =
        saved.orEmpty().mapNotNull { (id, v) -> fromElement(v)?.let { id to it } }.toMap()
}
