
package expo.modules.incomingcall

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.util.Log
import androidx.core.app.NotificationCompat
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Collections
import java.util.IdentityHashMap

/**
 * Uses the original UtaNexa logo as notification small icon.
 *
 * Android may tint the small icon automatically.
 * The full-colour original logo is also drawn over the sender DP.
 */
fun NotificationCompat.Builder.withBrand(
  context: Context
): NotificationCompat.Builder =
  setSmallIcon(R.drawable.utanexa_logo)
    .setColor(Color.parseColor("#167BFF"))

private const val AVATAR_PX = 192
private const val MAX_PHOTO_BYTES = 10 * 1024 * 1024

/**
 * Creates:
 * 1. Circular sender profile photo.
 * 2. Original UtaNexa blue logo in bottom-right corner.
 * 3. Small circular white border around the logo.
 *
 * Must run on a background thread.
 */
fun brandedAvatar(
  context: Context,
  url: String?
): Bitmap? {

  if (url.isNullOrBlank()) return null

  var connection: HttpURLConnection? = null

  var photo: Bitmap? = null
  var square: Bitmap? = null
  var scaledPhoto: Bitmap? = null
  var logo: Bitmap? = null
  var result: Bitmap? = null

  try {

    // Download sender profile photo.
    connection = URL(url).openConnection() as HttpURLConnection

    connection.connectTimeout = 7000
    connection.readTimeout = 7000
    connection.instanceFollowRedirects = true

    connection.connect()

    if (connection.responseCode !in 200..299) {
      return null
    }

    if (connection.contentLengthLong > MAX_PHOTO_BYTES) {
      return null
    }

    val bytes = connection.inputStream.use { input ->

      val output = ByteArrayOutputStream()
      val buffer = ByteArray(8192)

      var total = 0

      while (true) {

        val count = input.read(buffer)

        if (count == -1) break

        total += count

        if (total > MAX_PHOTO_BYTES) {
          return null
        }

        output.write(buffer, 0, count)
      }

      output.toByteArray()
    }

    if (bytes.isEmpty()) return null

    // Read image dimensions first.
    val bounds = BitmapFactory.Options().apply {
      inJustDecodeBounds = true
    }

    BitmapFactory.decodeByteArray(
      bytes,
      0,
      bytes.size,
      bounds
    )

    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
      return null
    }

    // Reduce memory usage for large photos.
    var sample = 1

    while (
      minOf(bounds.outWidth, bounds.outHeight) /
      (sample * 2) >= AVATAR_PX
    ) {
      sample *= 2
    }

    photo = BitmapFactory.decodeByteArray(
      bytes,
      0,
      bytes.size,
      BitmapFactory.Options().apply {
        inSampleSize = sample
        inPreferredConfig = Bitmap.Config.ARGB_8888
      }
    ) ?: return null

    // Center crop sender photo.
    val side = minOf(photo.width, photo.height)

    val cropX = (photo.width - side) / 2
    val cropY = (photo.height - side) / 2

    square = Bitmap.createBitmap(
      photo,
      cropX,
      cropY,
      side,
      side
    )

    scaledPhoto = Bitmap.createScaledBitmap(
      square,
      AVATAR_PX,
      AVATAR_PX,
      true
    )

    // Create transparent circular avatar.
    result = Bitmap.createBitmap(
      AVATAR_PX,
      AVATAR_PX,
      Bitmap.Config.ARGB_8888
    )

    val canvas = Canvas(result)

    // Draw sender DP as circular background.
    val photoPaint = Paint(
      Paint.ANTI_ALIAS_FLAG or
      Paint.FILTER_BITMAP_FLAG
    )

    val center = AVATAR_PX / 2f

    photoPaint.shader = BitmapShader(
      scaledPhoto,
      Shader.TileMode.CLAMP,
      Shader.TileMode.CLAMP
    )

    canvas.drawCircle(
      center,
      center,
      center - 1f,
      photoPaint
    )

    photoPaint.shader = null

    // Load original UtaNexa logo.
    logo = BitmapFactory.decodeResource(
      context.resources,
      R.drawable.utanexa_logo,
      BitmapFactory.Options().apply {
        inPreferredConfig = Bitmap.Config.ARGB_8888
      }
    ) ?: return result

    // Small logo badge at bottom-right.
    val badgeSize = AVATAR_PX * 0.40f
    val badgeRadius = badgeSize / 2f

    val badgeCenterX = AVATAR_PX - badgeRadius - 2f
    val badgeCenterY = AVATAR_PX - badgeRadius - 2f

    // White circular border.
    val borderPaint = Paint(
      Paint.ANTI_ALIAS_FLAG
    ).apply {
      color = Color.WHITE
      style = Paint.Style.FILL
    }

    canvas.drawCircle(
      badgeCenterX,
      badgeCenterY,
      badgeRadius,
      borderPaint
    )

    // Clip logo inside circular badge.
    val innerRadius = badgeRadius * 0.88f

    val logoPath = Path().apply {
      addCircle(
        badgeCenterX,
        badgeCenterY,
        innerRadius,
        Path.Direction.CW
      )
    }

    canvas.save()
    canvas.clipPath(logoPath)

    val logoRect = RectF(
      badgeCenterX - innerRadius,
      badgeCenterY - innerRadius,
      badgeCenterX + innerRadius,
      badgeCenterY + innerRadius
    )

    val logoPaint = Paint(
      Paint.ANTI_ALIAS_FLAG or
      Paint.FILTER_BITMAP_FLAG
    )

    // Draw original full-colour blue UtaNexa logo.
    canvas.drawBitmap(
      logo,
      null,
      logoRect,
      logoPaint
    )

    canvas.restore()

    return result

  } catch (error: Exception) {

    Log.w(
      "IncomingCall",
      "Could not create branded sender avatar",
      error
    )

    return null

  } finally {

    connection?.disconnect()

    // Release intermediate bitmap memory.
    // Do not recycle the final result bitmap.
    val recycled = Collections.newSetFromMap(
      IdentityHashMap<Bitmap, Boolean>()
    )

    listOf(
      photo,
      square,
      scaledPhoto,
      logo
    ).forEach { bitmap ->

      if (
        bitmap != null &&
        bitmap !== result &&
        recycled.add(bitmap) &&
        !bitmap.isRecycled
      ) {
        bitmap.recycle()
      }
    }
  }
}
