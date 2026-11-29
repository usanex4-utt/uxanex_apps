// src/services/pushNotifications.js
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { api } from "../api/client";

export async function registerForPushNotifications() {
  try {
    if (Platform.OS === "web") return;

    if (!Device.isDevice) {
      console.log("[push] Physical device required");
      return;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") return;

    if (Platform.OS === "android") {
  await Notifications.setNotificationChannelAsync("default", {
    name: "Default",
    importance: Notifications.AndroidImportance.MAX,
    sound: "notification.wav",          // file name exactly same
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#FF231F7C",
  });
}

    const tokenData = await Notifications.getDevicePushTokenAsync();
    const fcmToken = tokenData?.data;
    if (!fcmToken) return;

    await api("/api/notifications/register-token", {
      method: "POST",
      body: { fcm_token: fcmToken, device_type: Platform.OS },
    });
  } catch (e) {
    console.warn("[push] Registration failed:", e?.message);
  }
}