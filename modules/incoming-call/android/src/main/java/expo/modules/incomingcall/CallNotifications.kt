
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
import android.os.PowerManager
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

    val channel = NotificationChannel(
      CHANNEL_ID,
      "Incoming calls",
      NotificationManager.IMPORTANCE_HIGH
    )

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

  /** Shows native incoming-call notification. Loads the caller photo: not for the main thread. */
  fun show(context: Context, data: Map<String, String>) {
    val callId = data["call_id"] ?: return

    val p = prefs(context)

    // Saved before the duplicate check below: the app can show this call first,
    // without these fields, and the push that carries them arrives second.
    if (!data["decline_url"].isNullOrEmpty()) {
      p.edit()
        .putString("decline_call_id", callId)
        .putString("decline_url", data["decline_url"])
        .putString("decline_token", data["decline_token"])
        .putString("decline_callee_id", data["callee_id"])
        .apply()
    }

    if (p.getString("accept_call_id", null) == callId) return

    if (
      p.getString("ringing", null) == callId &&
      manager(context).activeNotifications.any { it.id == NOTIFICATION_ID }
    ) return

    p.edit().putString("ringing", callId).apply()

    createChannel(context)

    val avatar = brandedAvatar(context, data["caller_photo"])
    // The call may have been answered or cancelled while the photo was loading.
    if (p.getString("ringing", null) != callId) return

    val extras = Bundle().apply {
      data.forEach { (key, value) -> putString(key, value) }
    }

    val flags =
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    fun screen(accept: Boolean) =
      Intent(context, IncomingCallActivity::class.java)
        .addFlags(
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_CLEAR_TOP
        )
        .putExtra(EXTRA_DATA, extras)
        .putExtra(EXTRA_ACCEPT, accept)

    val open = PendingIntent.getActivity(
      context, 1, screen(false), flags
    )

    val accept = PendingIntent.getActivity(
      context, 2, screen(true), flags
    )

    val decline = PendingIntent.getBroadcast(
      context,
      3,
      Intent(context, CallDeclineReceiver::class.java)
        .putExtra(EXTRA_DATA, extras),
      flags
    )

    val video = data["call_type"] == "video"

    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .withBrand(context)
      .apply { if (avatar != null) setLargeIcon(avatar) }
      .setContentTitle(data["caller_name"] ?: "Incoming call")
      .setContentText(
        if (video) "Incoming video call" else "Incoming voice call"
      )
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setTimeoutAfter(RING_MS)
      .setContentIntent(open)
      .setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      )
      .addAction(0, "Decline", decline)
      // The phone has to be unlocked before the call can be answered.
      .addAction(
        NotificationCompat.Action.Builder(0, "Answer", accept)
          .setAuthenticationRequired(true)
          .build()
      )
      .build()

    notification.flags =
      notification.flags or Notification.FLAG_INSISTENT

    manager(context).notify(NOTIFICATION_ID, notification)
    wakeScreen(context)
  }

  /** Lights up the lock screen so the call notification is seen. */
  @Suppress("DEPRECATION")
  private fun wakeScreen(context: Context) {
    val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
    if (power.isInteractive) return
    power.newWakeLock(
      PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP,
      "utanexa:incoming_call"
    ).acquire(10_000L)
  }

  /** Adds the server decline details saved from the push, if the buttons lack them. */
  fun withDeclineDetails(context: Context, data: Bundle): Bundle {
    val p = prefs(context)
    if (!data.getString("decline_url").isNullOrEmpty()) return data
    if (p.getString("decline_call_id", null) != data.getString("call_id")) return data

    return Bundle(data).apply {
      putString("decline_url", p.getString("decline_url", null))
      putString("decline_token", p.getString("decline_token", null))
      putString("callee_id", p.getString("decline_callee_id", null))
    }
  }

  /** Cancels the notification for the matching call. */
  fun cancel(context: Context, callId: String) {
    val ringing = prefs(context).getString("ringing", null)

    if (callId.isNotEmpty() && ringing != null && ringing != callId) {
      return
    }

    prefs(context).edit().remove("ringing").apply()
    manager(context).cancel(NOTIFICATION_ID)

    context.sendBroadcast(
      Intent(ACTION_DISMISS).setPackage(context.packageName)
    )
  }

  /** Silences notification while answer screen is being opened. */
  fun cancelNotificationOnly(context: Context) {
    prefs(context).edit().remove("ringing").apply()
    manager(context).cancel(NOTIFICATION_ID)
  }

  /** Saves the accepted call for the React Native app. */
  fun savePendingAccept(context: Context, data: Bundle) {
    prefs(context).edit()
      .putString("accept_call_id", data.getString("call_id"))
      .putString("accept_caller_id", data.getString("caller_id"))
      .putLong("accept_at", System.currentTimeMillis())
      .apply()
  }

  /** Returns pending accept action to the React Native app once. */
  fun consumePendingAccept(context: Context): Map<String, String>? {
    val p = prefs(context)

    val callId = p.getString("accept_call_id", null) ?: return null
    val callerId = p.getString("accept_caller_id", null) ?: ""

    val fresh =
      System.currentTimeMillis() - p.getLong("accept_at", 0) < RING_MS

    p.edit()
      .remove("accept_call_id")
      .remove("accept_caller_id")
      .remove("accept_at")
      .apply()

    return if (fresh) {
      mapOf(
        "action" to "accept",
        "callId" to callId,
        "callerId" to callerId
      )
    } else {
      null
    }
  }
}
