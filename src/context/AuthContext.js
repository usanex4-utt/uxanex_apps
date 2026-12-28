// src/context/AuthContext.js
import { createContext, useContext, useEffect, useCallback, useRef } from "react";

import { Alert, Platform } from "react-native";
import { useDispatch, useSelector } from "react-redux";

import { setUnauthorizedHandler, clearSession } from "../api/client";

import {
  bootstrapAuth,
  signInThunk,
  signOutThunk,
  patchUser as patchUserAction,
  clearUser,
} from "../store/slices/authSlice";

import {
  registerForPushNotifications,
  unregisterPushNotifications,
} from "../services/pushNotifications";
import IncomingCall from "../../modules/incoming-call";

// âœ… ADD â€” web + native fallback (Metro .web.js automatically resolve karta hai)
import {
  registerForWebPushNotifications,
  unregisterWebPushNotifications,
} from "../services/webPushNotifications";

const Ctx = createContext(null);

export const useAuth = () => useContext(Ctx);

// =====================================================
// NORMALIZE USER ID
// =====================================================
// âœ… FIXED: Priority `user.id` (Database ID) ko di hai, kyunki backend
// `sender_id` me database ID bhejta hai. `user_id` (public string)
// ek secondary identifier hai.
const normalizeUserId = (user) => {
  const id = user?.id ?? user?.db_id ?? user?.user_id ?? user?.uid;

  if (id === null || id === undefined) {
    return null;
  }

  return String(id).trim() || null;
};

export function AuthProvider({ children }) {
  const dispatch = useDispatch();

  const { user, booting } = useSelector((state) => state.auth);

  const registeredForUser = useRef(null);

  // =====================================================
  // NORMALIZED USER
  // =====================================================
  // âœ… FIXED: `id` aur `user_id` ko separately preserve kar rahe hain.
  // `id` database ki integer ID hai (sender_id match ke liye).
  // `user_id` public string ID hai (profile routes ke liye).
  const normalizedUser = user
    ? {
        ...user,
        // Dono IDs ko separately maintain karo
        id: user?.id ?? user?.db_id ?? normalizeUserId(user),
        db_id: user?.db_id ?? user?.id ?? normalizeUserId(user),
        user_id: user?.user_id ?? normalizeUserId(user),
        uid: user?.uid ?? normalizeUserId(user),
      }
    : null;

  // Push notification ke liye canonical ID
  const normalizedUserId = normalizedUser?.id ?? null;

  // â”€â”€ Sign out current user â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const signOut = useCallback(() => {
    registeredForUser.current = null;

    // Must run before logout so the request is still authenticated.
    unregisterPushNotifications().catch((error) => {});
    unregisterWebPushNotifications().catch((error) => {});

    // Start server logout first so it can read the current authenticated session.
    const logoutTask = dispatch(signOutThunk());

    // Switch the app to the Login stack immediately; never wait for network/push cleanup.
    dispatch(clearUser());

    // Local session is also cleared by signOutThunk without waiting for the server.
    logoutTask.unwrap().catch(async (error) => {
      try {
        await clearSession();
      } catch (clearError) {}
    });
  }, [dispatch]);

  // â”€â”€ Sign in user â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const signIn = useCallback(
    async (identifier, password) => {
      const result = await dispatch(
        signInThunk({
          identifier,
          password,
        }),
      );

      if (result.meta.requestStatus === "rejected") {
        throw new Error(result.payload || "Login failed.");
      }

      return result.payload;
    },
    [dispatch],
  );

  // â”€â”€ Update current user information â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const patchUser = useCallback(
    (patch) => {
      dispatch(patchUserAction(patch));
    },
    [dispatch],
  );

  // â”€â”€ Initialize authentication â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      registeredForUser.current = null;
      dispatch(clearUser());
    });

    dispatch(bootstrapAuth());
  }, [dispatch]);

  // â”€â”€ Register push notifications after authentication â”€â”€
  useEffect(() => {
    if (!normalizedUserId) {
      registeredForUser.current = null;
      return;
    }

    // Prevent duplicate registration for same user
    if (registeredForUser.current === normalizedUserId) {
      return;
    }

    registeredForUser.current = normalizedUserId;

    // Web: refresh the token silently if permission was already given.
    // Asking for permission stays behind the Settings button.
    if (Platform.OS === "web" && globalThis.Notification?.permission === "granted") {
      registerForWebPushNotifications();
    }

    // Native (Android/iOS) â€” FCM token. Without this, calls cannot ring
    // while the app is closed or the phone is locked.
    registerForPushNotifications().then((token) => {
      if (!token || IncomingCall.canUseFullScreenIntent()) return;

      Alert.alert(
        "Allow call screen",
        "To show incoming calls on the lock screen, allow full-screen notifications for UtaNexa.",
        [
          { text: "Later", style: "cancel" },
          { text: "Open settings", onPress: IncomingCall.openFullScreenIntentSettings },
        ],
      );
    });

   
  }, [normalizedUserId]);

  return (
    <Ctx.Provider
      value={{
        user: normalizedUser,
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

