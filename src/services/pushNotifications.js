
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { api } from "../api/client";

export async function registerForPushNotifications() {
  try {
    // Web does not support this native registration flow.
    if (Platform.OS === "web") return;

    // Push notifications require a physical device.
    if (!Device.isDevice) {
      console.log("[push] Physical device required");
      return;
    }

    // Check notification permissions.
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } =
        await Notifications.requestPermissionsAsync();

      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("[push] Notification permission not granted");
      return;
    }

    // Configure Android notification channel.
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.MAX,
        sound: "notification.wav",
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    // Get native device push token (FCM on Android).
    const tokenData =
      await Notifications.getDevicePushTokenAsync();

    const rawToken = tokenData?.data;

    // SDK 51 compatibility:
    // Token may be a string or an object containing data.
    const fcmToken =
      typeof rawToken === "object" && rawToken !== null
        ? rawToken.data
        : rawToken;

    if (!fcmToken) {
      console.warn("[push] Device push token not available");
      return;
    }

    // Register token with backend.
    await api("/api/notifications/register-token", {
      method: "POST",
      body: {
        fcm_token: String(fcmToken),
        device_type: Platform.OS,
      },
    });

    console.log("[push] Device token registered successfully");
  } catch (e) {
    console.warn(
      "[push] Registration failed:",
      e?.message || e
    );
  }
}
