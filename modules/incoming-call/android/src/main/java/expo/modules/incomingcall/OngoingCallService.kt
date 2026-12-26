package expo.modules.incomingcall

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat

/** Keeps mic (and camera) alive if the screen is locked during a call. */
class OngoingCallService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val video = intent?.getBooleanExtra("video", false) ?: false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(
        NotificationChannel("ongoing_call", "Ongoing call", NotificationManager.IMPORTANCE_LOW)
      )
    }
    val launch = packageManager.getLaunchIntentForPackage(packageName) ?: Intent()
    val notification = NotificationCompat.Builder(this, "ongoing_call")
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle(if (video) "Video call in progress" else "Voice call in progress")
      .setContentText("Tap to return to the call")
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setOngoing(true)
      .setContentIntent(PendingIntent.getActivity(this, 4, launch, PendingIntent.FLAG_IMMUTABLE))
      .build()
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        if (video) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        startForeground(7302, notification, type)
      } else {
        startForeground(7302, notification)
      }
    } catch (error: Exception) {
      Log.w("IncomingCall", "ongoing call service failed", error)
      stopSelf()
    }
    return START_NOT_STICKY
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    stopSelf()
  }
}
