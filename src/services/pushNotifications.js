import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import * as TaskManager from "expo-task-manager";
import { api } from "../api/client";
import { WS_URL } from "../config";

// =====================================================
// FOREGROUND NOTIFICATION HANDLER
// =====================================================

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// =====================================================
// ANDROID CHANNEL CONFIGURATION
// =====================================================

const ANDROID_CHANNEL_ID = "usanex_default_v2";

async function configureAndroidNotificationChannel() {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: "Usanex Notifications",
    description: "Messages and activity notifications",
    importance: Notifications.AndroidImportance.MAX,
    sound: "notification.wav",
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#FF231F7C",
    enableVibrate: true,
    enableLights: true,
    showBadge: true,
  });
}

let registeredToken = null;
let tokenSubscription = null;

/** Call before the session is cleared, so this phone stops ringing. */
export function unregisterPushNotifications() {
  tokenSubscription?.remove();
  tokenSubscription = null;

  if (!registeredToken) return Promise.resolve();

  const fcm_token = registeredToken;
  registeredToken = null;

  return api("/api/notifications/remove-token", {
    method: "DELETE",
    body: { fcm_token, device_type: Platform.OS },
    silent401: true,
  });
}

// =====================================================
// REGISTER PUSH NOTIFICATIONS
// =====================================================

export async function registerForPushNotifications() {
  try {
    // Web does not support this native registration flow.
    if (Platform.OS === "web") {
      return null;
    }

    // Physical device required.
    if (!Device.isDevice) {
      return null;
    }

    // Configure Android channel.
    await configureAndroidNotificationChannel();

    // Check notification permission.
    const { status: existingStatus } = await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();

      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      return null;
    }

    // Register Android background notification task.
    if (Platform.OS === "android") {
      const taskRegistered = await TaskManager.isTaskRegisteredAsync(
        "UTANEXA_MESSAGE_DELIVERY_TASK",
      );

      if (!taskRegistered) {
        await Notifications.registerTaskAsync("UTANEXA_MESSAGE_DELIVERY_TASK");
      }
    }

    // Get native device push token (FCM on Android).
    const tokenData = await Notifications.getDevicePushTokenAsync();

    const rawToken = tokenData?.data;

    // Handle SDK token formats.
    const fcmToken = typeof rawToken === "object" && rawToken !== null ? rawToken.data : rawToken;

    if (!fcmToken || typeof fcmToken !== "string") {
      console.warn("[push] Device push token not available");
      return null;
    }

    registeredToken = fcmToken;

    // FCM can rotate the token; keep the backend up to date.
    tokenSubscription?.remove();
    tokenSubscription = Notifications.addPushTokenListener(({ data }) => {
      if (typeof data !== "string" || data === registeredToken) return;
      registeredToken = data;
      api("/api/notifications/register-token", {
        method: "POST",
        body: { fcm_token: data, device_type: Platform.OS },
        silent401: true,
      }).catch(() => {});
    });

    // Register token with backend.
    await api("/api/notifications/register-token", {
      method: "POST",
      body: {
        fcm_token: fcmToken,
        device_type: Platform.OS,
      },
    });

    return fcmToken;
  } catch (error) {
    console.warn("[push] Registration failed:", error?.message || error);

    return null;
  }
}

// =====================================================
// MESSAGE DELIVERY ACKNOWLEDGEMENT
// =====================================================

// =====================================================
// MESSAGE DELIVERY ACKNOWLEDGEMENT
// =====================================================

async function acknowledgeMessageDelivery(pushData) {
  try {
    const messageId = pushData?.message_id;

    if (!messageId || !/^\d+$/.test(String(messageId))) {
      return;
    }

    await api(`${WS_URL}/api/chat/message/${messageId}/delivered`, {
      method: "POST",
      silent401: true,
    });
  } catch (error) {
    console.warn("[push] Delivery acknowledgement failed:", error?.message || error);
  }
}

// =====================================================
// ANDROID BACKGROUND MESSAGE DELIVERY TASK
// =====================================================

if (Platform.OS === "android") {
  TaskManager.defineTask("UTANEXA_MESSAGE_DELIVERY_TASK", async ({ data, error }) => {
    if (error) {
      console.warn("[push] Background task error:", error.message || error);
      return;
    }

    // Ignore notification action taps.
    if (data?.actionIdentifier) {
      return;
    }

    let pushData = {};

    // Android data-only FCM payload.
    if (typeof data?.dataString === "string") {
      try {
        pushData = JSON.parse(data.dataString);
      } catch (parseError) {
        console.warn(
          "[push] Could not parse background push data:",
          parseError?.message || parseError,
        );
        return;
      }
    } else if (data?.notification?.request?.content?.data) {
      pushData = data.notification.request.content.data;
    }

    if (!pushData || typeof pushData !== "object") {
      return;
    }

   // Confirm receipt by the app.
await acknowledgeMessageDelivery(pushData);

// Incoming calls are handled by the native incoming-call module.
if (pushData.type === "incoming_call") {
  return;
}

// Display normal chat message notification locally.
// Android receives our chat push as a data-only FCM message.
if (pushData.type === "chat" || pushData.type === "chat_message") {
  const title = String(pushData.title || "New message");
  const body = String(pushData.body || "You received a new message.");

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: pushData,
        sound: "notification.wav",
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger: null,
    });

    console.log("[push] Local chat notification displayed");
  } catch (notificationError) {
    console.error(
      "[push] Local notification failed:",
      notificationError?.message || notificationError,
    );
  }
}
  });
}

// =====================================================
// NOTIFICATION LISTENERS
// =====================================================
