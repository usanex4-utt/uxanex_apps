package expo.modules.incomingcall

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class IncomingCallModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var pendingChat: String? = null

  /** Reads the chat to open from a notification tap, only once. */
  private fun takeChat(intent: Intent?): String? {
    val userId = intent?.getStringExtra(MessageNotifications.EXTRA_CHAT) ?: return null
    intent.removeExtra(MessageNotifications.EXTRA_CHAT)
    // Reopening from Recents replays the old intent.
    return if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) null else userId
  }

  override fun definition() = ModuleDefinition {
    Name("IncomingCall")
    Events("onCallAction", "onChatOpen")

    OnCreate {
      LockScreenCall.onBegin = { sendEvent("onCallAction", emptyMap<String, Any>()) }
    }
    OnDestroy { LockScreenCall.onBegin = null }

    Function("isLockScreenCall") { LockScreenCall.active }
    Function("endLockScreenCall") {
      LockScreenCall.end()
      Unit
    }

    OnNewIntent { intent ->
      takeChat(intent)?.let {
        pendingChat = it
        sendEvent("onChatOpen", emptyMap<String, Any>())
      }
      sendEvent("onCallAction", emptyMap<String, Any>())
    }

    Function("consumePendingChat") {
      val userId = pendingChat ?: takeChat(appContext.currentActivity?.intent)
      pendingChat = null
      userId
    }

    Function("show") { data: Map<String, String> -> CallNotifications.show(context, data) }
    Function("cancel") { callId: String -> CallNotifications.cancel(context, callId) }
    Function("consumePendingAction") { CallNotifications.consumePendingAccept(context) }

    Function("startOngoing") { video: Boolean ->
      try {
        ContextCompat.startForegroundService(
          context,
          Intent(context, OngoingCallService::class.java).putExtra("video", video)
        )
      } catch (error: Exception) {
        Log.w("IncomingCall", "could not start call service", error)
      }
      Unit
    }
    Function("stopOngoing") {
      context.stopService(Intent(context, OngoingCallService::class.java))
      Unit
    }

    Function("canUseFullScreenIntent") {
      Build.VERSION.SDK_INT < 34 ||
        (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).canUseFullScreenIntent()
    }
    Function("openFullScreenIntentSettings") {
      if (Build.VERSION.SDK_INT >= 34) {
        context.startActivity(
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
    }
  }
}
