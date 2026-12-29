
package expo.modules.incomingcall

import android.app.ActivityManager
import android.app.KeyguardManager
import android.content.Context
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.notifications.RemoteMessageSerializer
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import expo.modules.notifications.service.delegates.FirebaseMessagingDelegate

/** Shows call and message pushes natively, including when the app is backgrounded. */
class CallMessagingService : ExpoFirebaseMessagingService() {

  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val data = remoteMessage.data

    when (data["type"]) {
      "incoming_call" -> {
        // The in-app UI handles calls when the app is foregrounded and unlocked.
        // This runs on a Firebase worker thread, so loading the photo is fine.
        if (!isInForeground()) {
          CallNotifications.show(this, data)
        }
      }

      "call_cancelled" -> {
        CallNotifications.cancel(this, data["call_id"] ?: "")
      }

      else -> {
        val body = data["body"]

        if (remoteMessage.notification != null || body.isNullOrEmpty()) {
          super.onMessageReceived(remoteMessage)
          return
        }

        if (!isInForeground()) {
          MessageNotifications.show(this, data)
        }

        // Preserve Expo background tasks such as delivery receipts.
        (firebaseMessagingDelegate as? FirebaseMessagingDelegate)
          ?.getBackgroundTasks()
          ?.forEach {
            it.scheduleJob(RemoteMessageSerializer.toBundle(remoteMessage))
          }
      }
    }
  }

  private fun isInForeground(): Boolean {
    val state = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(state)

    val locked = (
      getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    ).isKeyguardLocked

    return !locked &&
      state.importance ==
      ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }
}
