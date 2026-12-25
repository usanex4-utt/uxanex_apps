package expo.modules.incomingcall

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.os.Bundle
import androidx.core.app.NotificationCompat

object CallNotifications {
  const val CHANNEL_ID = "incoming_calls_v1"
  const val ACTION_DISMISS = "expo.modules.incomingcall.DISMISS"
  const val EXTRA_DATA = "call"
  const val EXTRA_ACCEPT = "accept"
  private const val NOTIFICATION_ID = 7301
  private const val RING_MS = 45_000L
  private const val PREFS = "incoming_call"

  private fun manager(context: Context) =
    context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun prefs(context: Context) =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun createChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel = NotificationChannel(CHANNEL_ID, "Incoming calls", NotificationManager.IMPORTANCE_HIGH)
    channel.setSound(
      RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
    )
    channel.enableVibration(true)
    channel.vibrationPattern = longArrayOf(0, 800, 600, 800, 600)
    channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    manager(context).createNotificationChannel(channel)
  }

  /** `data` uses the same keys as the FCM payload from node-chat-service. */
  fun show(context: Context, data: Map<String, String>) {
    val callId = data["call_id"] ?: return
    // Both the push and the socket can report the same call: ring once.
    val p = prefs(context)
    if (p.getString("accept_call_id", null) == callId) return // being answered
    if (p.getString("ringing", null) == callId &&
      manager(context).activeNotifications.any { it.id == NOTIFICATION_ID }
    ) return
    prefs(context).edit().putString("ringing", callId).apply()
    createChannel(context)

    val extras = Bundle().apply { data.forEach { (k, v) -> putString(k, v) } }
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    fun screen(accept: Boolean) = Intent(context, IncomingCallActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      .putExtra(EXTRA_DATA, extras)
      .putExtra(EXTRA_ACCEPT, accept)

    val open = PendingIntent.getActivity(context, 1, screen(false), flags)
    val accept = PendingIntent.getActivity(context, 2, screen(true), flags)
    val decline = PendingIntent.getBroadcast(
      context, 3,
      Intent(context, CallDeclineReceiver::class.java).putExtra(EXTRA_DATA, extras),
      flags
    )

    val video = data["call_type"] == "video"
    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(data["caller_name"] ?: "Incoming call")
      .setContentText(if (video) "Incoming video call" else "Incoming voice call")
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setTimeoutAfter(RING_MS)
      .setContentIntent(open)
      .setFullScreenIntent(open, true)
      // Pre-Android 8 has no channels.
      .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
      .addAction(0, "Decline", decline)
      .addAction(0, "Answer", accept)
      .build()
    // Repeat the ringtone until the notification is cancelled.
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    manager(context).notify(NOTIFICATION_ID, notification)
  }

  /** Empty callId cancels whatever is ringing. */
  fun cancel(context: Context, callId: String) {
    val ringing = prefs(context).getString("ringing", null)
    if (callId.isNotEmpty() && ringing != null && ringing != callId) return
    // "ringing" is kept so a late socket event cannot ring this call again.
    manager(context).cancel(NOTIFICATION_ID)
    context.sendBroadcast(Intent(ACTION_DISMISS).setPackage(context.packageName))
  }

  /** Silences ringing but keeps the answer screen open (waiting for unlock). */
  fun cancelNotificationOnly(context: Context) {
    manager(context).cancel(NOTIFICATION_ID)
  }

  fun savePendingAccept(context: Context, data: Bundle) {
    prefs(context).edit()
      .putString("accept_call_id", data.getString("call_id"))
      .putString("accept_caller_id", data.getString("caller_id"))
      .putLong("accept_at", System.currentTimeMillis())
      .apply()
  }

  fun consumePendingAccept(context: Context): Map<String, String>? {
    val p = prefs(context)
    val callId = p.getString("accept_call_id", null) ?: return null
    val callerId = p.getString("accept_caller_id", null) ?: ""
    val fresh = System.currentTimeMillis() - p.getLong("accept_at", 0) < RING_MS
    p.edit().remove("accept_call_id").remove("accept_caller_id").remove("accept_at").apply()
    return if (fresh) mapOf("action" to "accept", "callId" to callId, "callerId" to callerId) else null
  }
}
