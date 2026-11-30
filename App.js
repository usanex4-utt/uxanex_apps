
// App.js

import "./global.css";
import "react-native-gesture-handler";
import React from "react";
import { View, Text } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";

import { store } from "./src/store";
import { AuthProvider } from "./src/context/AuthContext";
import Navigation from "./src/navigation";

export default function App() {
  const storeOk =
    store &&
    typeof store.getState === "function" &&
    typeof store.dispatch === "function";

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
