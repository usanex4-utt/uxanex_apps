
import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useRef,
} from "react";

import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";

import { useDispatch, useSelector } from "react-redux";

import {
  api,
  setUnauthorizedHandler,
  clearSession,
} from "../api/client";

import {
  bootstrapAuth,
  signInThunk,
  signOutThunk,
  patchUser as patchUserAction,
  clearUser,
} from "../store/slices/authSlice";

const Ctx = createContext(null);

export const useAuth = () => useContext(Ctx);

// Register the device for push notifications
async function registerForPushNotifications() {
  try {
    // Skip push notification registration on web
    if (Platform.OS === "web") {
      console.log("[push] Push notifications are skipped on web.");
      return;
    }

    // Push notifications require a physical device
    if (!Device.isDevice) {
      console.log("[push] A physical device is required.");
      return;
    }

    // Check notification permissions
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    // Request permission if not already granted
    if (existingStatus !== "granted") {
      const { status } =
        await Notifications.requestPermissionsAsync();

      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("[push] Notification permission was denied.");
      return;
    }

    // Configure the Android notification channel
  if (Platform.OS === "android") {
  await Notifications.setNotificationChannelAsync("default", {
    name: "Default",
    importance: Notifications.AndroidImportance.MAX,
    sound: "notification.wav",          // file name exactly same
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#FF231F7C",
  });
}

    // Get the native FCM/APNs device token
    const tokenData =
      await Notifications.getDevicePushTokenAsync();

    const deviceToken = tokenData?.data;

    if (!deviceToken) {
      console.log("[push] No device push token was received.");
      return;
    }

    // Register the device token with the backend
    await api("/api/notifications/register-token", {
      method: "POST",
      body: {
        fcm_token: deviceToken,
        device_type: Platform.OS,
      },
    });

    console.log("[push] Device token registered successfully.");
  } catch (error) {
    console.warn(
      "[push] Push notification registration failed:",
      error?.message || error
    );
  }
}

export function AuthProvider({ children }) {
  const dispatch = useDispatch();

  const { user, booting } = useSelector((state) => state.auth);

  const registeredForUser = useRef(null);

  // Sign out the current user
  const signOut = useCallback(async () => {
    registeredForUser.current = null;
    await dispatch(signOutThunk());
  }, [dispatch]);

  // Sign in the user
  const signIn = useCallback(
    async (identifier, password) => {
      const result = await dispatch(
        signInThunk({ identifier, password })
      );

      if (result.meta.requestStatus === "rejected") {
        throw new Error(result.payload || "Login failed.");
      }

      return result.payload;
    },
    [dispatch]
  );

  // Update the current user information
  const patchUser = useCallback(
    (patch) => dispatch(patchUserAction(patch)),
    [dispatch]
  );

  // Initialize authentication and handle unauthorized requests
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      registeredForUser.current = null;
      dispatch(clearUser());
    });

    dispatch(bootstrapAuth());
  }, [dispatch]);

  // Register push notifications after successful authentication
  useEffect(() => {
    if (!user?.id) {
      registeredForUser.current = null;
      return;
    }

    // Prevent duplicate registration for the same user
    if (registeredForUser.current === user.id) {
      return;
    }

    registeredForUser.current = user.id;

    registerForPushNotifications();
  }, [user?.id]);

  return (
    <Ctx.Provider
      value={{
        user,
        booting,
        signIn,
        signOut,
        patchUser,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
