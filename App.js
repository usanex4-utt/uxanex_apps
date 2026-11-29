// App.js
import "./global.css";
import "react-native-gesture-handler";
import React, { useEffect, useRef } from "react";
import { View, Text, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import * as Notifications from "expo-notifications";
import { Audio } from "expo-av";

import { store } from "./src/store";
import { AuthProvider } from "./src/context/AuthContext";
import Navigation from "./src/navigation";

// Notification Handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,   // system/default sound
    shouldSetBadge: false,
  }),
});

export default function App() {
  const storeOk =
    store &&
    typeof store.getState === "function" &&
    typeof store.dispatch === "function";

  // Audio mode + custom bell sound
  useEffect(() => {
    let soundObject = null;

    // 1. Audio mode set karo (bahut important)
    const setupAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,     // silent mode me bhi bajaao
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
      } catch (e) {
        console.warn("Audio mode setup failed:", e);
      }
    };
    setupAudio();

    // 2. Foreground notification pe custom bell play karo
    const subscription = Notifications.addNotificationReceivedListener(
      async (notification) => {
        try {
          if (soundObject) {
            await soundObject.unloadAsync();
            soundObject = null;
          }

          const { sound } = await Audio.Sound.createAsync(
            require("./assets/sounds/notification.wav"),
            { shouldPlay: true, volume: 1.0 }
          );
          soundObject = sound;

          // Play complete hone ke baad unload
          sound.setOnPlaybackStatusUpdate(async (status) => {
            if (status.didJustFinish) {
              await sound.unloadAsync();
              soundObject = null;
            }
          });
        } catch (e) {
          console.warn("Bell sound play failed:", e);
        }
      }
    );

    return () => {
      subscription.remove();
      if (soundObject) {
        soundObject.unloadAsync().catch(() => {});
      }
    };
  }, []);

  if (!storeOk) {
    console.error("[App] Store is invalid:", store);
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#05070b",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}
      >
        <Text style={{ color: "#fff", fontSize: 16, textAlign: "center" }}>
          Store failed to load.{"\n\n"}Open the browser console and look for
          `[store]` errors — that will point to the failing slice.
        </Text>
      </View>
    );
  }

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="light" />
          <Navigation />
        </AuthProvider>
      </SafeAreaProvider>
    </Provider>
  );
}