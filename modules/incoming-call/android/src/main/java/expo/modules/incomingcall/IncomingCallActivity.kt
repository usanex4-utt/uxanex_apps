package expo.modules.incomingcall

import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat

/** Full-screen ringing UI shown over the lock screen. */
class IncomingCallActivity : Activity() {
  private var data = Bundle()
  private val handler = Handler(Looper.getMainLooper())
  private val dismissReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = finish()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    ContextCompat.registerReceiver(
      this, dismissReceiver, IntentFilter(CallNotifications.ACTION_DISMISS),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
    handler.postDelayed({ finish() }, 45_000)
    handle(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    handle(intent)
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    unregisterReceiver(dismissReceiver)
    super.onDestroy()
  }

  private fun handle(intent: Intent) {
    data = intent.getBundleExtra(CallNotifications.EXTRA_DATA) ?: return finish()
    if (intent.getBooleanExtra(CallNotifications.EXTRA_ACCEPT, false)) answer() else render()
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

  private fun label(value: String, size: Float, color: Int) = TextView(this).apply {
    text = value
    textSize = size
    setTextColor(color)
    gravity = Gravity.CENTER
    setPadding(dp(24), dp(8), dp(24), dp(8))
  }

  private fun button(value: String, color: String, onPress: () -> Unit) = Button(this).apply {
    text = value
    isAllCaps = false
    textSize = 17f
    setTextColor(Color.WHITE)
    background = GradientDrawable().apply {
      cornerRadius = dp(32).toFloat()
      setColor(Color.parseColor(color))
    }
    setOnClickListener { onPress() }
    layoutParams = LinearLayout.LayoutParams(0, dp(64), 1f).apply { setMargins(dp(12), 0, dp(12), 0) }
  }

  private fun render() {
    val video = data.getString("call_type") == "video"
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#05070b"))
      setPadding(dp(16), dp(32), dp(16), dp(48))
    }
    val logo = ImageView(this).apply { setImageResource(R.drawable.utanexa_logo) }
    root.addView(logo, LinearLayout.LayoutParams(dp(96), dp(96)).apply { bottomMargin = dp(16) })
    root.addView(label(data.getString("caller_name") ?: "Unknown", 30f, Color.WHITE))
    root.addView(label(if (video) "Incoming video call" else "Incoming voice call", 16f, Color.parseColor("#9aa7bb")))
    // Flexible spacer keeps the buttons at the bottom on any screen size.
    root.addView(TextView(this), LinearLayout.LayoutParams(1, 0, 1f))
    val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
    row.addView(button("Decline", "#e53950") {
      sendBroadcast(Intent(this, CallDeclineReceiver::class.java).putExtra(CallNotifications.EXTRA_DATA, data))
      finish()
    })
    row.addView(button("Answer", "#22c55e") { answer() })
    root.addView(row, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
    setContentView(root)
  }

  private fun answer() {
    CallNotifications.savePendingAccept(this, data)
    CallNotifications.cancelNotificationOnly(this)

    // Do not ask for unlock: show only the call over the lock screen.
    val keyguard = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    if (keyguard.isKeyguardLocked) LockScreenCall.begin()
    openApp()
  }

  private fun openApp() {
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      startActivity(it)
    }
    finish()
  }
}
