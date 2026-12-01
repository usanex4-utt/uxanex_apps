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
import { NotificationProvider } from "./src/context/NotificationContext"; // ✅ Import
import Navigation from "./src/navigation/index";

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
          <NotificationProvider> {/* ✅ Wrap Navigation */}
            <StatusBar style="light" />
            <Navigation />
          </NotificationProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </Provider>
  );
}