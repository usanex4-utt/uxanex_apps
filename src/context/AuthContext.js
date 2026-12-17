// src/context/AuthContext.js
import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useRef,
} from "react";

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

///import {
 /// registerForPushNotifications,
///} from "../services/pushNotifications";

// ✅ ADD — web + native fallback (Metro .web.js automatically resolve karta hai)
import {
  registerForWebPushNotifications,
  unregisterWebPushNotifications,
} from "../services/webPushNotifications";

const Ctx = createContext(null);

export const useAuth = () => useContext(Ctx);

// =====================================================
// NORMALIZE USER ID
// =====================================================
// ✅ FIXED: Priority `user.id` (Database ID) ko di hai, kyunki backend 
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
  // ✅ FIXED: `id` aur `user_id` ko separately preserve kar rahe hain.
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

  // ── Sign out current user ─────────────────────────
  const signOut = useCallback(async () => {
    registeredForUser.current = null;

    // Push cleanup must not prevent the user from leaving the account.
    try {
      await unregisterWebPushNotifications();
    } catch (error) {
      console.log("Push logout cleanup failed:", error?.message || error);
    }

    // Clear the authenticated state so Navigation switches to Login.
    try {
      await dispatch(signOutThunk()).unwrap();
    } catch (error) {
      console.log("Server logout failed; clearing local session:", error?.message || error);
      try {
        await clearSession();
      } catch (clearError) {
        console.log("Local session cleanup failed:", clearError?.message || clearError);
      }
      dispatch(clearUser());
    }
  }, [dispatch]);

  // ── Sign in user ──────────────────────────────────
  const signIn = useCallback(
    async (identifier, password) => {
      const result = await dispatch(
        signInThunk({
          identifier,
          password,
        })
      );

      if (result.meta.requestStatus === "rejected") {
        throw new Error(result.payload || "Login failed.");
      }

      return result.payload;
    },
    [dispatch]
  );

  // ── Update current user information ───────────────
  const patchUser = useCallback(
    (patch) => {
      dispatch(patchUserAction(patch));
    },
    [dispatch]
  );

  // ── Initialize authentication ─────────────────────
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      registeredForUser.current = null;
      dispatch(clearUser());
    });

    dispatch(bootstrapAuth());
  }, [dispatch]);

  // ── Register push notifications after authentication ──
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

    // Native (Android/iOS) — FCM token
    // TEMP TEST: Android APK crash diagnosis
    // registerForPushNotifications();

    // ✅ ADD — Web (browser) — FCM token via Firebase JS SDK
    registerForWebPushNotifications();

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
