package expo.modules.incomingcall

import android.app.ActivityManager
import android.app.KeyguardManager
import android.content.Context
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.notifications.RemoteMessageSerializer
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import expo.modules.notifications.service.delegates.FirebaseMessagingDelegate

/** Shows call and message pushes natively, so they work with the app closed. */
class CallMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val data = remoteMessage.data
    when (data["type"]) {
      "incoming_call" -> {
        // With the app open and unlocked, the in-app screen handles it.
        if (!isInForeground()) CallNotifications.show(this, data)
      }
      "call_cancelled" -> CallNotifications.cancel(this, data["call_id"] ?: "")
      else -> {
        val body = data["body"]
        if (remoteMessage.notification != null || body.isNullOrEmpty()) {
          super.onMessageReceived(remoteMessage)
          return
        }
        if (!isInForeground()) MessageNotifications.show(this, data)
        // Not calling super avoids a second notification from Expo, but the
        // JS background task (delivery receipt) must still run.
        (firebaseMessagingDelegate as? FirebaseMessagingDelegate)
          ?.getBackgroundTasks()
          ?.forEach { it.scheduleJob(RemoteMessageSerializer.toBundle(remoteMessage)) }
      }
    }
  }

  private fun isInForeground(): Boolean {
    val state = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(state)
    val locked = (getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager).isKeyguardLocked
    return !locked && state.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }
}
