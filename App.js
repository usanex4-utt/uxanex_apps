import "./global.css";
import "react-native-gesture-handler";

import React, { useEffect } from "react";
import { Platform } from "react-native";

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
  '"shadow*" style props are deprecated', 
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

// Notification taps must never redirect users to the Vercel website.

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
  // Clear any stale notification response. Do not open external URLs.
  useEffect(() => {
    if (Platform.OS === "web") return;
    Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
  }, []);

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <AuthProvider>
          <NotificationProvider>
            <StatusBar style="light" backgroundColor="#05070b" translucent={false} animated />
            <Navigation />
          </NotificationProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </Provider>
  );
}