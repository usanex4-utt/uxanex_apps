package expo.modules.incomingcall

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color
import androidx.core.app.NotificationCompat

/** UtaNexa logo on every native notification. */
fun NotificationCompat.Builder.withBrand(context: Context): NotificationCompat.Builder =
  setSmallIcon(R.drawable.ic_stat_utanexa)
    .setColor(Color.parseColor("#167BFF"))
    .setLargeIcon(BitmapFactory.decodeResource(context.resources, R.drawable.utanexa_logo))
