package co.cimindia.student.core

import java.text.Normalizer

/** How a piece of text looks. Colours are 0xAARRGGBB; null means the normal colour. */
data class TextLook(
    val bold: Boolean = false,
    val italic: Boolean = false,
    val underline: Boolean = false,
    val strike: Boolean = false,
    /** +1 raised, -1 lowered */
    val shift: Int = 0,
    val colour: Int? = null,
    val background: Int? = null,
)

sealed interface Inline {
    data class Words(val text: String, val look: TextLook) : Inline

    /** LaTeX between \( \) or \[ \], already cleaned */
    data class Formula(val latex: String, val look: TextLook) : Inline
}

sealed interface Block {
    data class Paragraph(val parts: List<Inline>) : Block

    /** [src] is a data: address, a full address or one that starts with "/" */
    data class Picture(val src: String) : Block

    data class Table(val rows: List<List<List<Block>>>) : Block
}

/**
 * Reads the HTML and LaTeX teachers write into blocks the app draws with ordinary Android views.
 * Maths is handled as the website does it (helpers/regexHelpers.ts): both \( \) and \[ \] are
 * set in line, and stray editor markup inside a formula is removed.
 */
object RichDoc {
    private val maths = Regex("""\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)""")
    private val token = Regex("""<!--[\s\S]*?-->|<(/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^<>"'])*)>""")
    private val attribute = Regex("""([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')""")
    private val spaces = Regex("[ \\t\\r\\n\\f]+")

    /** Stands for formula number n while the HTML around it is read */
    private const val MARK = '\uE000'

    fun parse(html: String): List<Block> {
        val formulas = mutableListOf<String>()
        val marked = maths.replace(html.replace(MARK.toString(), "")) { m ->
            formulas += cleanLatex(m.groups[1]?.value ?: m.groups[2]?.value.orEmpty())
            "$MARK${formulas.size - 1}$MARK"
        }
        return Reader(formulas).read(marked)
    }

    fun cleanLatex(raw: String): String {
        val text = decode(
            raw.replace(Regex("""<br\s*/?>|</p>|</div>""", RegexOption.IGNORE_CASE), " ")
                .replace(Regex("""</?[a-zA-Z][^<>]*>"""), ""),
        )
        val mapped = buildString {
            var i = 0
            while (i < text.length) {
                val code = text.codePointAt(i)
                val one = String(Character.toChars(code))
                val command = unicodeToLatex[one]
                if (command == null) {
                    append(one)
                } else {
                    append(command)
                    // "πr" must not become the unknown command "\pir"
                    val next = text.getOrNull(i + one.length)
                    if (command.last().isAsciiLetter() && next != null && next.isAsciiLetter()) append(' ')
                }
                i += one.length
            }
        }
        return Normalizer.normalize(mapped, Normalizer.Form.NFKC)
            .replace('\u00A0', ' ')
            .replace(Regex("[\u200B-\u200D\uFEFF]"), "")
            .replace('“', '"').replace('”', '"')
            .replace('‘', '\'').replace('’', '\'')
            .replace('−', '-').replace('–', '-').replace('—', '-')
            .trim()
    }

    private fun Char.isAsciiLetter() = this in 'a'..'z' || this in 'A'..'Z'

    private class Frame(val name: String, val look: TextLook)

    private class TableBuild(val outer: MutableList<Block>) {
        val rows = mutableListOf<MutableList<List<Block>>>()
        var cell: MutableList<Block>? = null
    }

    private class Reader(private val formulas: List<String>) {
        private var blocks = mutableListOf<Block>()
        private var parts = mutableListOf<Inline>()
        private val open = mutableListOf<Frame>()
        private val tables = mutableListOf<TableBuild>()
        private val lists = mutableListOf<Int?>()

        private val look get() = open.lastOrNull()?.look ?: TextLook()

        fun read(html: String): List<Block> {
            var at = 0
            var skipping: String? = null
            for (m in token.findAll(html)) {
                if (skipping == null) words(html.substring(at, m.range.first))
                at = m.range.last + 1
                val name = m.groups[2]?.value?.lowercase() ?: continue
                val closing = m.groups[1]?.value == "/"
                if (skipping != null) {
                    if (closing && name == skipping) skipping = null
                    continue
                }
                if (name == "script" || name == "style") {
                    if (!closing) skipping = name
                    continue
                }
                if (closing) close(name) else start(name, m.groups[3]?.value.orEmpty())
            }
            if (skipping == null) words(html.substring(at))
            while (tables.isNotEmpty()) endTable()
            endParagraph()
            return blocks
        }

        private fun words(raw: String) {
            if (raw.isEmpty()) return
            val pieces = raw.split(MARK)
            // Odd pieces are formula numbers
            pieces.forEachIndexed { i, piece ->
                if (i % 2 == 1) {
                    val latex = piece.toIntOrNull()?.let { formulas.getOrNull(it) }
                    if (!latex.isNullOrEmpty()) parts += Inline.Formula(latex, look)
                } else {
                    // Non-breaking spaces become ordinary ones afterwards, so long lines still wrap on a phone
                    val text = decode(piece.replace(spaces, " ")).replace('\u00A0', ' ')
                    if (text.isNotEmpty()) add(text)
                }
            }
        }

        private fun add(text: String) {
            val last = parts.lastOrNull()
            if (last is Inline.Words && last.look == look) parts[parts.lastIndex] = Inline.Words(last.text + text, look)
            else parts += Inline.Words(text, look)
        }

        private fun endParagraph() {
            val trimmed = parts.toMutableList()
            parts = mutableListOf()
            while (trimmed.firstOrNull().let { it is Inline.Words && it.text.isBlank() }) trimmed.removeAt(0)
            while (trimmed.lastOrNull().let { it is Inline.Words && it.text.isBlank() }) trimmed.removeAt(trimmed.lastIndex)
            if (trimmed.isEmpty()) return
            (trimmed.first() as? Inline.Words)?.let { trimmed[0] = it.copy(text = it.text.trimStart()) }
            (trimmed.last() as? Inline.Words)?.let { trimmed[trimmed.lastIndex] = it.copy(text = it.text.trimEnd()) }
            blocks += Block.Paragraph(trimmed)
        }

        private fun start(name: String, rest: String) {
            val attributes = attribute.findAll(rest).associate {
                it.groupValues[1].lowercase() to decode(it.groups[2]?.value ?: it.groups[3]?.value.orEmpty())
            }
            when (name) {
                "br" -> add("\n")
                "img" -> attributes["src"]?.takeIf { it.isNotBlank() }?.let {
                    endParagraph()
                    blocks += Block.Picture(it)
                }
                "hr" -> endParagraph()
                "table" -> {
                    endParagraph()
                    tables += TableBuild(blocks)
                }
                "tr" -> tables.lastOrNull()?.let { endCell(it); it.rows += mutableListOf<List<Block>>() }
                "td", "th" -> tables.lastOrNull()?.let {
                    endCell(it)
                    if (it.rows.isEmpty()) it.rows += mutableListOf<List<Block>>()
                    it.cell = mutableListOf()
                    blocks = it.cell!!
                }
                "ul", "ol" -> {
                    endParagraph()
                    lists += if (name == "ol") 0 else null
                }
                "li" -> {
                    endParagraph()
                    val count = lists.lastOrNull()?.plus(1)
                    if (count != null) lists[lists.lastIndex] = count
                    add(if (count != null) "$count. " else "•  ")
                }
                "p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "blockquote" -> endParagraph()
            }
            if (name in void || rest.trimEnd().endsWith("/")) return
            var next = look
            when (name) {
                "b", "strong", "th", "h1", "h2", "h3", "h4", "h5", "h6" -> next = next.copy(bold = true)
                "i", "em" -> next = next.copy(italic = true)
                "u", "ins" -> next = next.copy(underline = true)
                "s", "strike", "del" -> next = next.copy(strike = true)
                "sup" -> next = next.copy(shift = 1)
                "sub" -> next = next.copy(shift = -1)
            }
            attributes["style"]?.let { next = styled(next, it) }
            open += Frame(name, next)
        }

        private fun close(name: String) {
            when (name) {
                "p", "div", "li", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "blockquote" -> endParagraph()
                "ul", "ol" -> {
                    endParagraph()
                    lists.removeLastOrNull()
                }
                "td", "th" -> tables.lastOrNull()?.let { endCell(it) }
                "tr" -> tables.lastOrNull()?.let { endCell(it) }
                "table" -> if (tables.isNotEmpty()) endTable()
            }
            // Editors do not always close tags in order: drop back to the matching one
            val i = open.indexOfLast { it.name == name }
            if (i >= 0) while (open.size > i) open.removeAt(open.lastIndex)
        }

        private fun endCell(table: TableBuild) {
            val cell = table.cell ?: return
            endParagraph()
            table.rows.last() += cell
            table.cell = null
            blocks = table.outer
        }

        private fun endTable() {
            val table = tables.removeAt(tables.lastIndex)
            if (table.cell != null) endCell(table) else endParagraph()
            blocks = table.outer
            val rows = table.rows.filter { it.isNotEmpty() }
            if (rows.isNotEmpty()) blocks += Block.Table(rows)
        }
    }

    private val void = setOf("br", "img", "hr", "input", "meta", "link", "col", "wbr")

    private fun styled(look: TextLook, style: String): TextLook {
        var next = look
        for (rule in style.split(';')) {
            val name = rule.substringBefore(':', "").trim().lowercase()
            val value = rule.substringAfter(':', "").trim().lowercase()
            when (name) {
                // Near-black is the normal ink
                "color" -> colour(value)?.let { next = next.copy(colour = if (isInk(it)) null else it) }
                "background-color", "background" -> colour(value)?.let { next = next.copy(background = if (isPaper(it)) null else it) }
                "font-weight" -> next = next.copy(bold = value == "bold" || (value.toIntOrNull() ?: 0) >= 600)
                "font-style" -> next = next.copy(italic = value == "italic")
                "text-decoration" -> next = next.copy(underline = "underline" in value, strike = "line-through" in value)
            }
        }
        return next
    }

    fun colour(value: String): Int? {
        fun argb(r: Int, g: Int, b: Int) = (0xFF shl 24) or (r.coerceIn(0, 255) shl 16) or (g.coerceIn(0, 255) shl 8) or b.coerceIn(0, 255)
        if (value.startsWith("#")) {
            var hex = value.drop(1)
            if (hex.length == 3) hex = hex.map { "$it$it" }.joinToString("")
            val n = hex.takeIf { it.length == 6 }?.toIntOrNull(16) ?: return null
            return (0xFF shl 24) or n
        }
        if (value.startsWith("rgb")) {
            val n = value.substringAfter('(').substringBefore(')').split(',', ' ', '/').filter { it.isNotBlank() }
                .map { it.trim().toDoubleOrNull() ?: return null }
            if (n.size < 3 || (n.size > 3 && n[3] == 0.0)) return null
            return argb(n[0].toInt(), n[1].toInt(), n[2].toInt())
        }
        return named[value]?.let { (0xFF shl 24) or it }
    }

    private fun channels(c: Int) = listOf((c shr 16) and 0xFF, (c shr 8) and 0xFF, c and 0xFF)
    private fun isInk(c: Int) = channels(c).let { it.max() < 80 && it.max() - it.min() < 40 }
    private fun isPaper(c: Int) = channels(c).min() > 245

    private val named = mapOf(
        "black" to 0x000000, "white" to 0xFFFFFF, "red" to 0xD40C1A, "green" to 0x1D7D3E, "blue" to 0x1D4ED8,
        "yellow" to 0xFFFF00, "orange" to 0xEA580C, "purple" to 0x7E22CE, "gray" to 0x6B7280, "grey" to 0x6B7280,
    )

    private val entity = Regex("""&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);""")
    private val entities = mapOf(
        "amp" to "&", "lt" to "<", "gt" to ">", "quot" to "\"", "apos" to "'", "nbsp" to "\u00A0",
        "times" to "×", "divide" to "÷", "deg" to "°", "plusmn" to "±", "middot" to "·", "minus" to "−",
        "ndash" to "–", "mdash" to "—", "hellip" to "…", "lsquo" to "‘", "rsquo" to "’", "ldquo" to "“", "rdquo" to "”",
        "le" to "≤", "ge" to "≥", "ne" to "≠", "asymp" to "≈", "infin" to "∞", "radic" to "√", "sum" to "∑", "int" to "∫",
        "rarr" to "→", "larr" to "←", "harr" to "↔", "rArr" to "⇒", "hArr" to "⇔", "alpha" to "α", "beta" to "β",
        "gamma" to "γ", "delta" to "δ", "Delta" to "Δ", "theta" to "θ", "lambda" to "λ", "mu" to "μ", "pi" to "π",
        "rho" to "ρ", "sigma" to "σ", "tau" to "τ", "phi" to "φ", "omega" to "ω", "Omega" to "Ω",
        "frac12" to "½", "frac14" to "¼", "frac34" to "¾", "sup2" to "²", "sup3" to "³", "micro" to "µ",
    )

    fun decode(text: String): String = if ('&' !in text) text else entity.replace(text) { m ->
        val body = m.groupValues[1]
        entities[body] ?: if (body.startsWith("#")) {
            val hex = body.length > 1 && (body[1] == 'x' || body[1] == 'X')
            val code = body.drop(if (hex) 2 else 1).toIntOrNull(if (hex) 16 else 10)
            if (code != null && Character.isValidCodePoint(code)) String(Character.toChars(code)) else m.value
        } else {
            m.value
        }
    }

    /** The words only, for one-line summaries */
    fun summary(html: String): String {
        fun text(blocks: List<Block>): String = blocks.joinToString(" ") { block ->
            when (block) {
                is Block.Paragraph -> block.parts.joinToString("") { if (it is Inline.Words) it.text else " [formula] " }
                is Block.Picture -> "[picture]"
                is Block.Table -> block.rows.joinToString(" ") { row -> row.joinToString(" ") { text(it) } }
            }
        }
        return text(parse(html)).replace(Regex("\\s+"), " ").trim()
    }
}
