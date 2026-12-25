package expo.modules.incomingcall

import android.app.ActivityManager
import android.app.KeyguardManager
import android.content.Context
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService

/** Handles call pushes natively (works with the app killed); passes the rest to Expo. */
class CallMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val data = remoteMessage.data
    when (data["type"]) {
      "incoming_call" -> {
        // With the app open and unlocked, the in-app screen handles it.
        if (!isInForeground()) CallNotifications.show(this, data)
      }
      "call_cancelled" -> CallNotifications.cancel(this, data["call_id"] ?: "")
      else -> super.onMessageReceived(remoteMessage)
    }
  }

  private fun isInForeground(): Boolean {
    val state = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(state)
    val locked = (getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager).isKeyguardLocked
    return !locked && state.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }
}
