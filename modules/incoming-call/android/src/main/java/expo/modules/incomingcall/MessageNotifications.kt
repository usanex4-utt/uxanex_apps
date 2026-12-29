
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

  private const val CHANNEL_ID = "usanex_default_v2"
  private const val NOTIFICATION_ID = 7303

  const val EXTRA_CHAT = "chat_user_id"

  fun show(
    context: Context,
    data: Map<String, String>
  ) {

    val body = data["body"]
      ?.takeIf { it.isNotBlank() }
      ?: return

    val manager = context.getSystemService(
      Context.NOTIFICATION_SERVICE
    ) as NotificationManager

    val sound = Uri.parse(
      "${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/raw/notification"
    )

    // Create channel if it does not exist.
    if (
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      manager.getNotificationChannel(CHANNEL_ID) == null
    ) {

      val channel = NotificationChannel(
        CHANNEL_ID,
        "UtaNexa Notifications",
        NotificationManager.IMPORTANCE_HIGH
      ).apply {

        description = "UtaNexa messages and notifications"

        enableVibration(true)

        setSound(
          sound,
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(
              AudioAttributes.CONTENT_TYPE_SONIFICATION
            )
            .build()
        )
      }

      manager.createNotificationChannel(channel)
    }

    val type = data["type"] ?: "chat"

    val senderId = data["sender_user_id"]
      ?: data["sender_id"]
      ?: data["message_id"]
      ?: return

    // Separate notification per sender and type.
    val tag = "$type:$senderId"

    val isChat =
      type == "chat" ||
      type == "message_reaction"

    // Get application launch intent.
    val launch = context.packageManager
      .getLaunchIntentForPackage(context.packageName)
      ?: return

    launch.addFlags(
      Intent.FLAG_ACTIVITY_NEW_TASK or
      Intent.FLAG_ACTIVITY_SINGLE_TOP or
      Intent.FLAG_ACTIVITY_CLEAR_TOP
    )

    // Open sender's chat.
    if (isChat) {
      launch.putExtra(
        EXTRA_CHAT,
        data["sender_user_id"] ?: senderId
      )
    }

    // Sender name.
    val senderName = data["sender_name"]
      ?.takeIf { it.isNotBlank() }

    val title = if (
      type == "chat" && senderName != null
    ) {
      senderName
    } else {
      data["title"] ?: "UtaNexa"
    }

    // Actual sender photo + original UtaNexa logo badge.
    val avatar = brandedAvatar(
      context,
      data["sender_photo"]
    )

    // Unique PendingIntent identity.
    launch.data = Uri.parse(
      "utanexa://notification/$type/$senderId"
    )

    val pendingIntent = PendingIntent.getActivity(
      context,
      tag.hashCode(),
      launch,
      PendingIntent.FLAG_UPDATE_CURRENT or
      PendingIntent.FLAG_IMMUTABLE
    )

    // Build notification.
    val builder = NotificationCompat.Builder(
      context,
      CHANNEL_ID
    )
      .withBrand(context)

      .setContentTitle(title)

      .setContentText(body)

      .setStyle(
        NotificationCompat.BigTextStyle()
          .setBigContentTitle(title)
          .bigText(body)
      )

      .setCategory(
        NotificationCompat.CATEGORY_MESSAGE
      )

      .setPriority(
        NotificationCompat.PRIORITY_HIGH
      )

      .setVisibility(
        NotificationCompat.VISIBILITY_PRIVATE
      )

      .setAutoCancel(true)

      .setContentIntent(pendingIntent)

      .setSound(sound)

    // Sender DP is the main notification image.
    // UtaNexa logo is already overlaid in brandedAvatar().
    if (avatar != null) {
      builder.setLargeIcon(avatar)
    }

    // Publish notification.
    manager.notify(
      tag,
      NOTIFICATION_ID,
      builder.build()
    )
  }
}
