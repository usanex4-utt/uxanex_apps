package expo.modules.incomingcall

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

class CallDeclineReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val extras = intent.getBundleExtra(CallNotifications.EXTRA_DATA) ?: return
    val data = CallNotifications.withDeclineDetails(context, extras)
    CallNotifications.cancel(context, data.getString("call_id") ?: "")

    val url = data.getString("decline_url")
    if (url.isNullOrEmpty()) return

    val body = JSONObject()
      .put("callId", data.getString("call_id"))
      .put("callerId", data.getString("caller_id")?.toLongOrNull())
      .put("calleeId", data.getString("callee_id")?.toLongOrNull())
      .put("token", data.getString("decline_token"))
      .toString()

    val pending = goAsync()
    thread {
      try {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.requestMethod = "POST"
        connection.connectTimeout = 4000
        connection.readTimeout = 4000
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.outputStream.use { it.write(body.toByteArray()) }
        Log.d("IncomingCall", "decline -> ${connection.responseCode}")
        connection.disconnect()
      } catch (error: Exception) {
        Log.w("IncomingCall", "decline failed", error)
      } finally {
        pending.finish()
      }
    }
  }
}
