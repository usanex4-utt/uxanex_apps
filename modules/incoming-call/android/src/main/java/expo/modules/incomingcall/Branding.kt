package expo.modules.incomingcall

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Shader
import android.util.Log
import androidx.core.app.NotificationCompat
import java.net.HttpURLConnection
import java.net.URL

/** UtaNexa logo on every native notification. */
fun NotificationCompat.Builder.withBrand(context: Context): NotificationCompat.Builder =
  setSmallIcon(R.drawable.ic_stat_utanexa)
    .setColor(Color.parseColor("#167BFF"))
    .setLargeIcon(BitmapFactory.decodeResource(context.resources, R.drawable.utanexa_logo))

private const val AVATAR_PX = 192
private const val MAX_PHOTO_BYTES = 10 * 1024 * 1024

/**
 * Round user photo with the UtaNexa logo in the corner, or null if it cannot be loaded.
 * Does network work: never call on the main thread.
 */
fun brandedAvatar(context: Context, url: String?): Bitmap? {
  if (url.isNullOrEmpty() || !url.startsWith("http")) return null
  return try {
    val connection = URL(url).openConnection() as HttpURLConnection
    connection.connectTimeout = 3000
    connection.readTimeout = 3000
    val bytes = try {
      if (connection.contentLength > MAX_PHOTO_BYTES) return null
      connection.inputStream.use { it.readBytes() }
    } finally {
      connection.disconnect()
    }

    // Decode at a reduced size so a large photo cannot run out of memory.
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
    var sample = 1
    while (minOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= AVATAR_PX) sample *= 2
    val photo = BitmapFactory.decodeByteArray(
      bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample }
    ) ?: return null

    val side = minOf(photo.width, photo.height)
    val x = (photo.width - side) / 2
    val y = (photo.height - side) / 2
    val square = Bitmap.createScaledBitmap(
      Bitmap.createBitmap(photo, x, y, side, side), AVATAR_PX, AVATAR_PX, true
    )

    val result = Bitmap.createBitmap(AVATAR_PX, AVATAR_PX, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(result)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    val half = AVATAR_PX / 2f
    paint.shader = BitmapShader(square, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    canvas.drawCircle(half, half, half, paint)
    paint.shader = null

    val logo = BitmapFactory.decodeResource(context.resources, R.drawable.utanexa_logo)
    val badge = AVATAR_PX * 2 / 5
    canvas.drawBitmap(logo, null, Rect(AVATAR_PX - badge, AVATAR_PX - badge, AVATAR_PX, AVATAR_PX), paint)
    result
  } catch (error: Exception) {
    Log.w("IncomingCall", "could not load avatar", error)
    null
  }
}
