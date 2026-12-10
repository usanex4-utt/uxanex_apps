import "./global.css";
import "react-native-gesture-handler";

import React from "react";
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
// 🔇 SUPPRESS HARMLESS LIBRARY WARNINGS (works on web)
// =====================================================
const SUPPRESSED_WARNINGS = [
  "pointerEvents is deprecated",
  "shadow* style props are deprecated",
  "useNativeDriver is not supported",
];

const originalWarn = console.warn;
console.warn = (...args) => {
  const msg = typeof args[0] === "string" ? args[0] : "";
  if (SUPPRESSED_WARNINGS.some((w) => msg.includes(w))) {
    return; // skip
  }
  originalWarn(...args);
};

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