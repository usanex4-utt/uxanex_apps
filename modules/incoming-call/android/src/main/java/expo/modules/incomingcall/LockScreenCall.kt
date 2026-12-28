package expo.modules.incomingcall

import android.app.Activity
import android.app.Application
import android.app.KeyguardManager
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import java.lang.ref.WeakReference

/** Lets the main app sit over the lock screen, only while an answered call lasts. */
object LockScreenCall {
  @Volatile var active = false
    private set
  var onBegin: (() -> Unit)? = null
  private var main = WeakReference<Activity>(null)

  fun register(app: Application) {
    app.registerActivityLifecycleCallbacks(object : Application.ActivityLifecycleCallbacks {
      override fun onActivityCreated(activity: Activity, state: Bundle?) = track(activity)
      override fun onActivityStarted(activity: Activity) = track(activity)
      override fun onActivityResumed(activity: Activity) {}
      override fun onActivityPaused(activity: Activity) {}
      override fun onActivityStopped(activity: Activity) {}
      override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) {}
      override fun onActivityDestroyed(activity: Activity) {}
    })
  }

  private fun track(activity: Activity) {
    val launcher = activity.packageManager
      .getLaunchIntentForPackage(activity.packageName)?.component?.className
    if (activity.javaClass.name != launcher) return
    main = WeakReference(activity)
    if (active) overLockScreen(activity, true)
  }

  fun begin() {
    active = true
    onBegin?.invoke()
    main.get()?.let { overLockScreen(it, true) }
  }

  /** Call finished: remove the permission and go back to the lock screen. */
  fun end() {
    if (!active) return
    active = false
    val activity = main.get() ?: return
    activity.runOnUiThread {
      overLockScreen(activity, false)
      val keyguard = activity.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
      if (keyguard.isKeyguardLocked) activity.moveTaskToBack(true)
    }
  }

  private fun overLockScreen(activity: Activity, enabled: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(enabled)
      activity.setTurnScreenOn(enabled)
    } else {
      @Suppress("DEPRECATION")
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (enabled) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
    }
  }
}
