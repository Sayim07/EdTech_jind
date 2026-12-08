package co.cimindia.student.ui.common

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.BackgroundColorSpan
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.ReplacementSpan
import android.text.style.StrikethroughSpan
import android.text.style.StyleSpan
import android.text.style.SubscriptSpan
import android.text.style.SuperscriptSpan
import android.text.style.UnderlineSpan
import android.util.Base64
import android.util.TypedValue
import android.widget.TextView
import androidx.compose.foundation.Image
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.res.ResourcesCompat
import coil.compose.AsyncImage
import co.cimindia.student.R
import co.cimindia.student.core.Block
import co.cimindia.student.core.Inline
import co.cimindia.student.core.RichDoc
import co.cimindia.student.core.TextLook
import co.cimindia.student.ui.theme.Brand
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import ru.noties.jlatexmath.JLatexMathDrawable
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.roundToInt

private const val TEXT_SP = 16f

/**
 * Text written by teachers: HTML and LaTeX, drawn natively. Words are an Android TextView with
 * spans, formulas are set by JLaTeXMath into the same line, and pictures and tables are Compose.
 */
@Composable
fun RichText(html: String, modifier: Modifier = Modifier, onTap: (() -> Unit)? = null) {
    val blocks = remember(html) { RichDoc.parse(html) }
    Blocks(blocks, LocalContentColor.current, if (onTap == null) modifier else modifier.clickable(onClick = onTap), onTap)
}

@Composable
private fun Blocks(blocks: List<Block>, ink: Color, modifier: Modifier, onTap: (() -> Unit)?) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        blocks.forEach { block ->
            when (block) {
                is Block.Paragraph -> Paragraph(block.parts, ink, onTap)
                is Block.Picture -> Picture(block.src)
                is Block.Table -> Table(block.rows, ink, onTap)
            }
        }
    }
}

@Composable
private fun Paragraph(parts: List<Inline>, ink: Color, onTap: (() -> Unit)?) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val textPx = with(density) { TEXT_SP.dp.toPx() * fontScale }
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val width = constraints.maxWidth
        val bounded = constraints.hasBoundedWidth
        val text = remember(parts, ink, width, textPx) {
            spanned(parts, ink.toArgb(), textPx, if (bounded) width else Int.MAX_VALUE)
        }
        AndroidView(
            modifier = Modifier.fillMaxWidth(),
            factory = {
                TextView(it).apply {
                    typeface = font(it)
                    includeFontPadding = false
                    setLineSpacing(0f, 1.25f)
                }
            },
            update = {
                it.setTextSize(TypedValue.COMPLEX_UNIT_PX, textPx)
                it.setTextColor(ink.toArgb())
                it.text = text
                // A view that takes taps would hide them from the card around it
                if (onTap != null) it.setOnClickListener { onTap() } else {
                    it.setOnClickListener(null)
                    it.isClickable = false
                }
            },
        )
    }
}

private var manrope: Typeface? = null

private fun font(context: Context): Typeface =
    manrope ?: (runCatching { ResourcesCompat.getFont(context, R.font.manrope) }.getOrNull() ?: Typeface.DEFAULT).also { manrope = it }

private fun spanned(parts: List<Inline>, ink: Int, textPx: Float, width: Int): CharSequence {
    val out = SpannableStringBuilder()
    fun mark(what: Any, from: Int) = out.setSpan(what, from, out.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    fun dress(look: TextLook, from: Int) {
        val style = (if (look.bold) Typeface.BOLD else 0) or (if (look.italic) Typeface.ITALIC else 0)
        if (style != 0) mark(StyleSpan(style), from)
        if (look.underline) mark(UnderlineSpan(), from)
        if (look.strike) mark(StrikethroughSpan(), from)
        look.colour?.let { mark(ForegroundColorSpan(it), from) }
        look.background?.let { mark(BackgroundColorSpan(it), from) }
        if (look.shift != 0) {
            mark(if (look.shift > 0) SuperscriptSpan() else SubscriptSpan(), from)
            mark(RelativeSizeSpan(0.75f), from)
        }
    }
    for (part in parts) {
        val from = out.length
        when (part) {
            is Inline.Words -> {
                out.append(part.text)
                dress(part.look, from)
            }
            is Inline.Formula -> {
                val size = if (part.look.shift != 0) textPx * 0.8f else textPx * 1.08f
                val drawable = formula(part.latex, size, part.look.colour ?: ink)
                if (drawable == null) {
                    // Shown as typed, in red, as the website does with maths it cannot read
                    out.append(part.latex)
                    mark(ForegroundColorSpan(Brand.Danger.toArgb()), from)
                } else {
                    out.append('\uFFFC')
                    mark(FormulaSpan(drawable, width), from)
                }
            }
        }
    }
    return out
}

private fun formula(latex: String, textPx: Float, colour: Int): JLatexMathDrawable? = try {
    // In-line style, as on the website; \displaystyle inside a formula still takes effect
    JLatexMathDrawable.builder("\\textstyle $latex").textSize(textPx).color(colour).build()
} catch (e: Exception) {
    null
} catch (e: StackOverflowError) {
    null
}

/** A formula sitting on the line's baseline. One wider than the line is shrunk to fit. */
private class FormulaSpan(private val drawable: JLatexMathDrawable, available: Int) : ReplacementSpan() {
    private val naturalWidth = drawable.intrinsicWidth.coerceAtLeast(1)
    private val naturalHeight = drawable.intrinsicHeight.coerceAtLeast(1)
    private val scale = if (naturalWidth > available - 2) max(0.2f, (available - 2f) / naturalWidth) else 1f
    private val width = ceil(naturalWidth * scale).toInt()
    private val height = ceil(naturalHeight * scale).toInt()
    private val depth = (drawable.icon().iconDepth * scale).roundToInt()

    override fun getSize(paint: Paint, text: CharSequence, start: Int, end: Int, fm: Paint.FontMetricsInt?): Int {
        if (fm != null) {
            val own = paint.fontMetricsInt
            fm.ascent = minOf(own.ascent, depth - height - 2)
            fm.descent = maxOf(own.descent, depth + 2)
            fm.top = fm.ascent
            fm.bottom = fm.descent
        }
        return width
    }

    override fun draw(canvas: Canvas, text: CharSequence, start: Int, end: Int, x: Float, top: Int, y: Int, bottom: Int, paint: Paint) {
        canvas.save()
        canvas.translate(x, (y + depth - height).toFloat())
        drawable.setBounds(0, 0, width, height)
        drawable.draw(canvas)
        canvas.restore()
    }
}

/** A diagram, at its own size or the width of the screen, whichever is smaller. */
@Composable
private fun Picture(src: String) {
    if (src.startsWith("data:")) {
        val bitmap by produceState<Result<android.graphics.Bitmap?>?>(null, src) {
            value = withContext(Dispatchers.Default) { runCatching { decodeData(src) } }
        }
        val ready = bitmap ?: return
        val image = ready.getOrNull()
        if (image == null) {
            Hint("This picture could not be shown.")
            return
        }
        Fitted(image.width.dp, image.width.toFloat() / image.height) { modifier ->
            Image(image.asImageBitmap(), "Picture in the question", modifier, contentScale = ContentScale.FillWidth)
        }
    } else {
        val url = LocalSession.current.repo.api.resolve(src)
        AsyncImage(url, "Picture in the question", Modifier.fillMaxWidth(), contentScale = ContentScale.Fit)
    }
}

@Composable
private fun Fitted(natural: Dp, ratio: Float, content: @Composable (Modifier) -> Unit) {
    BoxWithConstraints {
        val width = if (constraints.hasBoundedWidth) minOf(natural, maxWidth) else natural
        content(Modifier.width(width).aspectRatio(ratio))
    }
}

private fun decodeData(src: String): android.graphics.Bitmap? {
    if (";base64," !in src) return null
    val bytes = Base64.decode(src.substringAfter(";base64,"), Base64.DEFAULT)
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, size)
    val options = BitmapFactory.Options()
    // Phone photos pasted into a question are far bigger than any screen
    var sample = 1
    while (size.outWidth / sample > 2000 || size.outHeight / sample > 2000) sample *= 2
    options.inSampleSize = sample
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
}

@Composable
private fun Table(rows: List<List<List<Block>>>, ink: Color, onTap: (() -> Unit)?) {
    val columns = rows.maxOf { it.size }
    Column(Modifier.fillMaxWidth().border(1.dp, Brand.Line)) {
        rows.forEach { row ->
            Row(Modifier.fillMaxWidth()) {
                repeat(columns) { i ->
                    Blocks(row.getOrNull(i).orEmpty(), ink, Modifier.weight(1f).border(0.5.dp, Brand.Line).padding(6.dp), onTap)
                }
            }
        }
    }
}

/** Plain one-line text for lists */
@Composable
fun RichSummary(html: String, modifier: Modifier = Modifier) {
    val text = remember(html) { RichDoc.summary(html) }
    Text(text, modifier, maxLines = 2, style = MaterialTheme.typography.bodyLarge)
}
