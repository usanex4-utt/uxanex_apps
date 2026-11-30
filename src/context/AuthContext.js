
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

import {
  registerForPushNotifications,
} from "../services/pushNotifications";

const Ctx = createContext(null);

export const useAuth = () => useContext(Ctx);

// Normalize user ID
const normalizeUserId = (user) => {
  const id = user?.user_id ?? user?.id;

  if (id === null || id === undefined) {
    return null;
  }

  return String(id).trim() || null;
};

export function AuthProvider({ children }) {
  const dispatch = useDispatch();

  const { user, booting } = useSelector(
    (state) => state.auth
  );

  const registeredForUser = useRef(null);

  // Normalize logged-in user
  const normalizedUser = user
    ? {
        ...user,
        db_id: user.id,
        id: normalizeUserId(user),
        user_id: normalizeUserId(user),
      }
    : null;

  const normalizedUserId = normalizedUser?.id ?? null;

  // Sign out current user
  const signOut = useCallback(async () => {
    registeredForUser.current = null;

    await dispatch(signOutThunk());
  }, [dispatch]);

  // Sign in user
  const signIn = useCallback(
    async (identifier, password) => {
      const result = await dispatch(
        signInThunk({
          identifier,
          password,
        })
      );

      if (result.meta.requestStatus === "rejected") {
        throw new Error(
          result.payload || "Login failed."
        );
      }

      return result.payload;
    },
    [dispatch]
  );

  // Update current user information
  const patchUser = useCallback(
    (patch) => {
      dispatch(patchUserAction(patch));
    },
    [dispatch]
  );

  // Initialize authentication
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      registeredForUser.current = null;
      dispatch(clearUser());
    });

    dispatch(bootstrapAuth());

  }, [dispatch]);

  // Register push notifications after authentication
  useEffect(() => {
    if (!normalizedUserId) {
      registeredForUser.current = null;
      return;
    }

    // Prevent duplicate registration for same user
    if (
      registeredForUser.current === normalizedUserId
    ) {
      return;
    }

    registeredForUser.current = normalizedUserId;

    registerForPushNotifications();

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
