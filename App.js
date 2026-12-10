import "./global.css";
import "react-native-gesture-handler";

import React, { useEffect } from "react";
import { Platform, Linking } from "react-native";

import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";

import * as Notifications from "expo-notifications";

import { store } from "./src/store";

import { AuthProvider } from "./src/context/AuthContext";
import { NotificationProvider } from "./src/context/NotificationContext";

import Navigation from "./src/navigation/index";

// =====================================================
// 🔇 SUPPRESS HARMLESS LIBRARY WARNINGS
// =====================================================
const SUPPRESSED_WARNINGS = [
  "pointerEvents is deprecated",
  "shadow* style props are deprecated",
  "useNativeDriver is not supported",
  "style.resizeMode is deprecated",
  "textShadow* style props are deprecated",
  "Feed service unavailable",
];

const _originalWarn = console.warn;
console.warn = function (...args) {
  const first = typeof args[0] === "string" ? args[0] : "";
  if (SUPPRESSED_WARNINGS.some((w) => first.includes(w))) {
    return;
  }
  _originalWarn.apply(console, args);
};

// =====================================================
// 📲 NOTIFICATION → BROWSER SITE
// =====================================================
const SITE_URL = "https://uxanexapps.vercel.app";

function buildNotificationUrl(data = {}) {
  // 1. Agar backend ne seedha URL bheja hai
  if (data.url && typeof data.url === "string") {
    return data.url;
  }

  // 2. Chat / message notification
  const type = String(data.type || "").toLowerCase();

  if (
    (type === "chat" || type === "message" || type === "couple") &&
    data.user_id
  ) {
    return `${SITE_URL}/chat/${encodeURIComponent(String(data.user_id))}`;
  }

  // 3. Default → home (web pe login ho to seedha feed)
  return `${SITE_URL}/home`;
}

async function handleNotificationTap(notification) {
  if (!notification) return;

  try {
    const data = notification?.request?.content?.data || {};
    const url = buildNotificationUrl(data);

    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      console.log("Cannot open URL:", url);
      return;
    }

    await Linking.openURL(url);
  } catch (err) {
    console.log("Notification tap error:", err?.message || err);
  }
}

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowAlert: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export default function App() {
  // =====================================================
  // 📲 NOTIFICATION TAP HANDLING
  // =====================================================
  useEffect(() => {
    if (Platform.OS === "web") return;

    // 1. Cold start — app notification se khula ho
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          handleNotificationTap(response.notification);
        }
      })
      .catch(() => {});

    // 2. App running — notification pe tap
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        handleNotificationTap(response.notification);
      }
    );

    return () => sub.remove();
  }, []);

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <AuthProvider>
          <NotificationProvider>
            <StatusBar style="light" />
            <Navigation />
          </NotificationProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </Provider>
  );
}