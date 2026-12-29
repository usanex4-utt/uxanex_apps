
package expo.modules.incomingcall

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.util.Log
import androidx.core.app.NotificationCompat
import java.net.HttpURLConnection
import java.net.URL

/** UtaNexa branding for native notifications. */
fun NotificationCompat.Builder.withBrand(
  context: Context
): NotificationCompat.Builder =
  setSmallIcon(R.drawable.ic_stat_utanexa)
    .setColor(Color.parseColor("#167BFF"))
    .setLargeIcon(
      BitmapFactory.decodeResource(
        context.resources,
        R.drawable.utanexa_logo
      )
    )

private const val AVATAR_PX = 192
private const val MAX_PHOTO_BYTES = 10 * 1024 * 1024

/**
 * Full circular sender photo with a small circular UtaNexa
 * logo badge overlapping the bottom-right corner.
 *
 * Must never be called on the main thread.
 */
fun brandedAvatar(context: Context, url: String?): Bitmap? {
  if (url.isNullOrBlank() || !url.startsWith("http")) return null

  return try {
    val connection = URL(url).openConnection() as HttpURLConnection
    connection.connectTimeout = 5000
    connection.readTimeout = 5000
    connection.instanceFollowRedirects = true

    val bytes = try {
      connection.connect()

      if (connection.contentLengthLong > MAX_PHOTO_BYTES) {
        return null
      }

      connection.inputStream.use { input ->
        val output = java.io.ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        var total = 0

        while (true) {
          val count = input.read(buffer)
          if (count == -1) break

          total += count
          if (total > MAX_PHOTO_BYTES) return null

          output.write(buffer, 0, count)
        }

        output.toByteArray()
      }
    } finally {
      connection.disconnect()
    }

    val bounds = BitmapFactory.Options().apply {
      inJustDecodeBounds = true
    }

    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)

    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
      return null
    }

    var sample = 1
    while (
      minOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= AVATAR_PX
    ) {
      sample *= 2
    }

    val photo = BitmapFactory.decodeByteArray(
      bytes,
      0,
      bytes.size,
      BitmapFactory.Options().apply {
        inSampleSize = sample
        inPreferredConfig = Bitmap.Config.ARGB_8888
      }
    ) ?: return null

    // Center-crop sender photo into a square.
    val side = minOf(photo.width, photo.height)
    val x = (photo.width - side) / 2
    val y = (photo.height - side) / 2

    val square = Bitmap.createBitmap(photo, x, y, side, side)

    val scaledPhoto = Bitmap.createScaledBitmap(
      square,
      AVATAR_PX,
      AVATAR_PX,
      true
    )

    // Create circular sender avatar.
    val result = Bitmap.createBitmap(
      AVATAR_PX,
      AVATAR_PX,
      Bitmap.Config.ARGB_8888
    )

    val canvas = Canvas(result)
    val photoPaint = Paint(
      Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG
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

    // Load UtaNexa logo.
    val logo = BitmapFactory.decodeResource(
      context.resources,
      R.drawable.utanexa_logo
    ) ?: return result

    // Badge dimensions.
    val badgeSize = AVATAR_PX * 0.40f
    val badgeRadius = badgeSize / 2f
    val badgeCenterX = AVATAR_PX - badgeRadius - 2f
    val badgeCenterY = AVATAR_PX - badgeRadius - 2f

    // White circular border around UtaNexa logo.
    val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      style = Paint.Style.FILL
    }

    canvas.drawCircle(
      badgeCenterX,
      badgeCenterY,
      badgeRadius,
      borderPaint
    )

    // Keep the logo inside a circular badge.
    val innerRadius = badgeRadius * 0.84f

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

    canvas.drawBitmap(
      logo,
      null,
      logoRect,
      Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    )

    canvas.restore()

    result
  } catch (error: Exception) {
    Log.w("IncomingCall", "Could not create branded avatar", error)
    null
  }
}
