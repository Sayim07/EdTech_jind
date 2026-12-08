package co.cimindia.student.ui.tests

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Matrix
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.view.CameraController
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import co.cimindia.student.core.Proctor
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.coroutines.resume

/** The front camera, for still photos only: no video and no sound are ever recorded. */
class ProctorCamera(private val context: Context) {
    private val controller = LifecycleCameraController(context).apply {
        cameraSelector = CameraSelector.DEFAULT_FRONT_CAMERA
        setEnabledUseCases(CameraController.IMAGE_CAPTURE)
    }

    fun start(owner: LifecycleOwner) = controller.bindToLifecycle(owner)

    fun stop() = controller.unbind()

    @Composable
    fun Preview(modifier: Modifier) {
        AndroidView(
            modifier = modifier,
            factory = {
                PreviewView(it).apply {
                    // Drawn like an ordinary view, so it can float over the question
                    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                    scaleType = PreviewView.ScaleType.FILL_CENTER
                    controller = this@ProctorCamera.controller
                }
            },
            onRelease = { it.controller = null },
        )
    }

    /** A small JPEG of what the camera sees now, or null if it is not ready. */
    suspend fun photo(): ByteArray? {
        val image = take() ?: return null
        return withContext(Dispatchers.Default) {
            try {
                shrink(image)
            } catch (e: Exception) {
                null
            } finally {
                image.close()
            }
        }
    }

    private suspend fun take(): ImageProxy? = withContext(Dispatchers.Main) {
        suspendCancellableCoroutine { waiting ->
            try {
                controller.takePicture(
                    ContextCompat.getMainExecutor(context),
                    object : ImageCapture.OnImageCapturedCallback() {
                        override fun onCaptureSuccess(image: ImageProxy) {
                            if (waiting.isActive) waiting.resume(image) else image.close()
                        }

                        override fun onError(exception: ImageCaptureException) {
                            if (waiting.isActive) waiting.resume(null)
                        }
                    },
                )
            } catch (e: Exception) {
                // Not initialised yet, or no front camera
                if (waiting.isActive) waiting.resume(null)
            }
        }
    }

    private fun shrink(image: ImageProxy): ByteArray {
        val source = image.toBitmap()
        val turn = Matrix().apply { postRotate(image.imageInfo.rotationDegrees.toFloat()) }
        val upright = Bitmap.createBitmap(source, 0, 0, source.width, source.height, turn, true)
        val width = Proctor.PHOTO_WIDTH
        val height = (upright.height.toLong() * width / upright.width).toInt()
        val small = Bitmap.createScaledBitmap(upright, width, height, true)
        var quality = Proctor.PHOTO_QUALITY
        while (true) {
            val out = ByteArrayOutputStream()
            small.compress(Bitmap.CompressFormat.JPEG, quality, out)
            if (out.size() <= Proctor.PHOTO_MAX_BYTES || quality <= 20) return out.toByteArray()
            quality -= 15
        }
    }
}
