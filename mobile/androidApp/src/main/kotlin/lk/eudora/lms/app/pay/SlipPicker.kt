package lk.eudora.lms.app.pay

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import lk.eudora.lms.ui.PickedFile
import java.io.ByteArrayOutputStream

/**
 * A bank slip from the system file picker (app-plan §14, direct build): a photo is re-encoded as JPEG with its long
 * side at most 2400 px, which keeps it well under the 5 MB limit; a PDF is passed as it is (the form checks its size).
 */
@Composable
fun rememberSlipPicker(onPicked: (PickedFile?) -> Unit): () -> Unit {
    val ctx = LocalContext.current
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        onPicked(uri?.let { runCatching { read(ctx, it) }.getOrNull() })
    }
    return { launcher.launch(arrayOf("image/*", "application/pdf")) }
}

private const val LONG_SIDE = 2400

private fun read(ctx: Context, uri: Uri): PickedFile? {
    val cr = ctx.contentResolver
    val mime = cr.getType(uri) ?: return null
    if (mime == "application/pdf") return cr.openInputStream(uri)?.use { PickedFile("slip.pdf", mime, it.readBytes()) }
    if (!mime.startsWith("image/")) return null
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    cr.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= LONG_SIDE) sample *= 2
    val bmp = cr.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) } ?: return null
    val scale = LONG_SIDE.toFloat() / maxOf(bmp.width, bmp.height)
    val out = if (scale < 1f) Bitmap.createScaledBitmap(bmp, (bmp.width * scale).toInt(), (bmp.height * scale).toInt(), true) else bmp
    val jpeg = ByteArrayOutputStream().also { out.compress(Bitmap.CompressFormat.JPEG, 85, it) }.toByteArray()
    return PickedFile("slip.jpg", "image/jpeg", jpeg)
}
