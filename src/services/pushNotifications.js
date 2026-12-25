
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

  await Notifications.setNotificationChannelAsync(
    ANDROID_CHANNEL_ID,
    {
      name: "Usanex Notifications",
      description: "Messages and activity notifications",
      importance: Notifications.AndroidImportance.MAX,
      sound: "notification.wav",
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
      enableVibrate: true,
      enableLights: true,
      showBadge: true,
    }
  );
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
      console.log("[push] Web platform skipped");
      return null;
    }

    // Physical device required.
    if (!Device.isDevice) {
      console.log("[push] Physical device required");
      return null;
    }

    // Configure Android channel.
    await configureAndroidNotificationChannel();

    // Check notification permission.
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } =
        await Notifications.requestPermissionsAsync();

      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log(
        "[push] Notification permission not granted"
      );
      return null;
    }



    // Register Android background notification task.
    if (Platform.OS === "android") {
      const taskRegistered =
        await TaskManager.isTaskRegisteredAsync(
          "UTANEXA_MESSAGE_DELIVERY_TASK"
        );

      if (!taskRegistered) {
        await Notifications.registerTaskAsync(
          "UTANEXA_MESSAGE_DELIVERY_TASK"
        );
      }

      console.log("[push] Background delivery task registered");
    }

    // Get native device push token (FCM on Android).
    const tokenData =
      await Notifications.getDevicePushTokenAsync();

    const rawToken = tokenData?.data;

    // Handle SDK token formats.
    const fcmToken =
      typeof rawToken === "object" && rawToken !== null
        ? rawToken.data
        : rawToken;

    if (
      !fcmToken ||
      typeof fcmToken !== "string"
    ) {
      console.warn(
        "[push] Device push token not available"
      );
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
    await api(
      "/api/notifications/register-token",
      {
        method: "POST",
        body: {
          fcm_token: fcmToken,
          device_type: Platform.OS,
        },
      }
    );

    console.log(
      "[push] Device token registered successfully"
    );

    return fcmToken;

  } catch (error) {
    console.warn(
      "[push] Registration failed:",
      error?.message || error
    );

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

    if (
      !messageId ||
      !/^\d+$/.test(String(messageId))
    ) {
      return;
    }

    await api(
  `${WS_URL}/api/chat/message/${messageId}/delivered`,
  {
    method: "POST",
    silent401: true,
  }
);

    console.log(
      "[push] Message delivery acknowledged:",
      messageId
    );

  } catch (error) {
    console.warn(
      "[push] Delivery acknowledgement failed:",
      error?.message || error
    );
  }
}

// =====================================================
// SHOW ANDROID LOCAL NOTIFICATION
// =====================================================

async function showLocalPushNotification(pushData) {
  try {
    const title =
      typeof pushData?.title === "string"
        ? pushData.title
        : "UtaNexa";

    const body =
      typeof pushData?.body === "string"
        ? pushData.body
        : "";

    if (!body) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: pushData || {},
        sound: "notification.wav",
        channelId: ANDROID_CHANNEL_ID,
      },
      trigger: null,
    });

  } catch (error) {
    console.warn(
      "[push] Local notification display failed:",
      error?.message || error
    );
  }
}

// =====================================================
// ANDROID BACKGROUND MESSAGE DELIVERY TASK
// =====================================================

if (Platform.OS === "android") {
  TaskManager.defineTask(
    "UTANEXA_MESSAGE_DELIVERY_TASK",
    async ({ data, error }) => {
      if (error) {
        console.warn(
          "[push] Background task error:",
          error.message || error
        );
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
            parseError?.message || parseError
          );
          return;
        }
      } else if (
        data?.notification?.request?.content?.data
      ) {
        pushData =
          data.notification.request.content.data;
      }

      if (!pushData || typeof pushData !== "object") {
        return;
      }

      // Confirm receipt by the app.
      await acknowledgeMessageDelivery(pushData);

      // Display the received data as a local notification.
      await showLocalPushNotification(pushData);
    }
  );
}


// =====================================================
// NOTIFICATION LISTENERS
// =====================================================

export function addNotificationListeners(
  onNotificationReceived,
  onNotificationResponse
) {
  const receivedSubscription =
    Notifications.addNotificationReceivedListener(
      async (notification) => {
        console.log(
          "[push] Notification received:",
          notification.request.content
        );
        // Acknowledge message delivery.
const pushData =
  notification?.request?.content?.data || {};

await acknowledgeMessageDelivery(pushData);

        onNotificationReceived?.(notification);
      }
    );

  const responseSubscription =
    Notifications.addNotificationResponseReceivedListener(
      (response) => {
        console.log(
          "[push] Notification clicked:",
          response.notification.request.content.data
        );

        onNotificationResponse?.(response);
      }
    );

  return () => {
    receivedSubscription.remove();
    responseSubscription.remove();
  };
}
