package co.cimindia.student.ui.learn

import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import co.cimindia.student.ui.common.Load
import co.cimindia.student.ui.common.LocalNav
import co.cimindia.student.ui.common.LocalSession
import co.cimindia.student.ui.common.Page
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID

/** An open PDF. Android allows one page to be drawn at a time, and none after closing. */
private class PdfDocument(private val file: File) {
    private val handle = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    private val renderer = PdfRenderer(handle)
    private var closed = false
    val pages = renderer.pageCount

    @Synchronized
    fun draw(index: Int, width: Int): Bitmap? {
        if (closed) return null
        return renderer.openPage(index).use { page ->
            val height = (width.toLong() * page.height / page.width).toInt().coerceAtLeast(1)
            val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            bitmap.eraseColor(android.graphics.Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            bitmap
        }
    }

    @Synchronized
    fun close() {
        if (closed) return
        closed = true
        renderer.close()
        handle.close()
        file.delete()
    }
}

/**
 * Lesson PDFs, drawn natively. The file is fetched with the student's login into the app's private
 * cache and deleted on leaving; there is no share, save or print, and screenshots are blocked.
 */
@Composable
fun PdfScreen(path: String, title: String) {
    val repo = LocalSession.current.repo
    val nav = LocalNav.current
    val context = LocalContext.current
    var zoom by rememberSaveable { mutableStateOf(1f) }

    Page(title, actions = {
        TextButton({ zoom = if (zoom >= 2f) 1f else zoom + 0.5f }) { Text("Zoom ${zoom}x") }
    }) {
        Load(path, load = {
            val folder = File(context.cacheDir, "pdf").apply { mkdirs() }
            val file = File(folder, "${UUID.randomUUID()}.pdf")
            repo.download(path, file)
            withContext(Dispatchers.IO) {
                try {
                    PdfDocument(file)
                } catch (e: Exception) {
                    file.delete()
                    throw IllegalStateException("This PDF could not be opened.")
                }
            }
        }) { document, _ ->
            DisposableEffect(document) { onDispose { document.close() } }
            BoxWithConstraints(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.surfaceVariant)) {
                val pageWidth = maxWidth * zoom
                val pixels = with(LocalDensity.current) { pageWidth.roundToPx() }.coerceIn(1, 2200)
                Box(Modifier.horizontalScroll(rememberScrollState())) {
                    LazyColumn(Modifier.width(pageWidth).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(document.pages) { index -> PdfPage(document, index, pixels, nav.user.email) }
                    }
                }
            }
        }
    }
}

@Composable
private fun PdfPage(document: PdfDocument, index: Int, width: Int, watermark: String) {
    val bitmap by produceState<Bitmap?>(null, document, index, width) {
        value = withContext(Dispatchers.Default) { document.draw(index, width) }
    }
    val ready = bitmap
    Box(
        Modifier.fillMaxWidth().aspectRatio(ready?.let { it.width.toFloat() / it.height } ?: 0.707f).background(Color.White),
        contentAlignment = Alignment.Center,
    ) {
        if (ready != null) Image(ready.asImageBitmap(), "Page ${index + 1}", Modifier.fillMaxSize(), contentScale = ContentScale.FillWidth)
        Text(
            watermark, Modifier.rotate(-30f).padding(8.dp), color = Color.Black.copy(alpha = 0.13f),
            style = MaterialTheme.typography.titleLarge,
        )
    }
}
