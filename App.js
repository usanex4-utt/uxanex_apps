// ⚠️ MUST be the very first import — patches console.warn/error before
// any module (e.g. react-native-tab-view) calls StyleSheet.create with
// shadow* props and triggers the deprecation warnings.
import "./src/suppressWarnings";
import "./src/lib/ignoreFontTimeout";

import "./global.css";
import "react-native-gesture-handler";

import { useEffect } from "react";
import { Platform } from "react-native";

import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";

import * as Notifications from "expo-notifications";

import { store } from "./src/store";

import { AuthProvider } from "./src/context/AuthContext";
import { NotificationProvider } from "./src/context/NotificationContext";

import Navigation from "./src/navigation/index";
import { CallProvider } from "./src/context/CallContext";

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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <SafeAreaProvider>
          <AuthProvider>
            <CallProvider>
              <NotificationProvider>
                <StatusBar style="light" backgroundColor="#05070b" translucent={false} animated />
                <Navigation />
              </NotificationProvider>
            </CallProvider>
          </AuthProvider>
        </SafeAreaProvider>
      </Provider>
    </GestureHandlerRootView>
  );
}
