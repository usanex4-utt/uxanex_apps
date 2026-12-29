package expo.modules.incomingcall

import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.concurrent.thread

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

    Function("show") { data: Map<String, String> ->
      // Off the JS thread: the caller photo is downloaded first.
      val app = context.applicationContext
      thread { CallNotifications.show(app, data) }
      Unit
    }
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
  }
}
