
// App.js

import "./global.css";
import "react-native-gesture-handler";

import React, { useEffect } from "react";
import { View, Text } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";

import * as Notifications from "expo-notifications";
import * as Updates from "expo-updates";
import { Audio } from "expo-av";

import { store } from "./src/store";
import { AuthProvider } from "./src/context/AuthContext";
import Navigation from "./src/navigation";

// ======================================
// Notification Handler
// ======================================

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function App() {
  const storeOk =
    store &&
    typeof store.getState === "function" &&
    typeof store.dispatch === "function";

  // ======================================
  // OTA UPDATE CHECK
  // ======================================

  useEffect(() => {
    let mounted = true;

    const checkForUpdates = async () => {
      try {
        // OTA updates are only available in enabled native builds.
        if (__DEV__ || !Updates.isEnabled) {
          console.log("[OTA] Updates unavailable in this environment");
          return;
        }

        console.log("[OTA] Checking for updates...");

        const update =
          await Updates.checkForUpdateAsync();

        if (!mounted) return;

        if (update.isAvailable) {
          console.log("[OTA] New update available");

          const result =
            await Updates.fetchUpdateAsync();

          if (!mounted) return;

          if (result.isNew) {
            console.log("[OTA] Update downloaded successfully");

            // Restart app and load the downloaded update.
            await Updates.reloadAsync();
          }
        } else {
          console.log("[OTA] App is already up to date");
        }
      } catch (error) {
        console.log(
          "[OTA] Update check failed:",
          error?.message || error
        );
      }
    };

    checkForUpdates();

    return () => {
      mounted = false;
    };
  }, []);

  // ======================================
  // AUDIO + NOTIFICATION SOUND
  // ======================================

  useEffect(() => {
    let soundObject = null;
    let isMounted = true;

    const setupAudio = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
      } catch (error) {
        console.warn(
          "[Audio] Setup failed:",
          error
        );
      }
    };

    setupAudio();

    const subscription =
      Notifications.addNotificationReceivedListener(
        async () => {
          try {
            if (soundObject) {
              await soundObject.unloadAsync();
              soundObject = null;
            }

            const { sound } =
              await Audio.Sound.createAsync(
                require("./assets/sounds/notification.wav"),
                {
                  shouldPlay: true,
                  volume: 1.0,
                }
              );

            if (!isMounted) {
              await sound.unloadAsync();
              return;
            }

            soundObject = sound;

            sound.setOnPlaybackStatusUpdate(
              async (status) => {
                if (status.didJustFinish) {
                  try {
                    await sound.unloadAsync();
                  } catch (error) {
                    console.warn(error);
                  }

                  if (soundObject === sound) {
                    soundObject = null;
                  }
                }
              }
            );
          } catch (error) {
            console.warn(
              "[Audio] Notification sound failed:",
              error
            );
          }
        }
      );

    return () => {
      isMounted = false;

      subscription.remove();

      if (soundObject) {
        soundObject.unloadAsync().catch(() => {});
        soundObject = null;
      }
    };
  }, []);

  // ======================================
  // REDUX STORE VALIDATION
  // ======================================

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
        <Text
          style={{
            color: "#fff",
            fontSize: 16,
            textAlign: "center",
          }}
        >
          Store failed to load.
          {"\n\n"}
          Please check Redux store configuration.
        </Text>
      </View>
    );
  }

  // ======================================
  // MAIN APPLICATION
  // ======================================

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
