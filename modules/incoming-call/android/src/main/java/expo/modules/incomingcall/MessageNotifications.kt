package expo.modules.incomingcall

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat

object MessageNotifications {
  // Same channel the JS side creates in pushNotifications.js.
  private const val CHANNEL_ID = "usanex_default_v2"

  fun show(context: Context, data: Map<String, String>) {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val sound = Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/raw/notification")

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.getNotificationChannel(CHANNEL_ID) == null) {
      val channel = NotificationChannel(CHANNEL_ID, "Usanex Notifications", NotificationManager.IMPORTANCE_HIGH)
      channel.setSound(sound, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build())
      channel.enableVibration(true)
      manager.createNotificationChannel(channel)
    }

    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    val body = data["body"] ?: return
    // One entry per sender: a newer message replaces the older one.
    val tag = "${data["type"]}:${data["sender_id"] ?: data["message_id"]}"

    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(data["title"] ?: "UtaNexa")
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setSound(sound)
      .setAutoCancel(true)
      .setContentIntent(PendingIntent.getActivity(context, tag.hashCode(), launch, PendingIntent.FLAG_IMMUTABLE))
      .build()
    manager.notify(tag, 7303, notification)
  }
}
