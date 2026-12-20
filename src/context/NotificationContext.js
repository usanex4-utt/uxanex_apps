
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
} from "react";

import {
  View,
  Platform,
  StyleSheet,
} from "react-native";

import ToastNotification from "../components/notifications/ToastNotification";

// ==================================================
// NOTIFICATION CONTEXT
// ==================================================

const NotificationCtx = createContext(null);

export const useNotification = () =>
  useContext(NotificationCtx);

// ==================================================
// NOTIFICATION PROVIDER
// ==================================================

export function NotificationProvider({ children }) {
  const [toast, setToast] = useState(null);

  const timerRef = useRef(null);
  const seqRef = useRef(0);

  // ==================================================
  // HIDE TOAST
  // ==================================================

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setToast((current) => current ? { ...current, visible: false } : null);
    timerRef.current = setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 260);
  }, []);

  // ==================================================
  // SHOW TOAST
  // ==================================================

  const showToast = useCallback((payload) => {
    if (!payload) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    seqRef.current += 1;

    setToast({
      ...payload,
      visible: true,
      _toastId: `${Date.now()}_${seqRef.current}`,
    });

    timerRef.current = setTimeout(() => {
      setToast((current) => current ? { ...current, visible: false } : null);
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 260);
    }, 4200);
  }, []);

  // ==================================================
  // CLEANUP TIMER
  // ==================================================

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // ==================================================
  // TOAST PRESS
  // ==================================================

  const handlePress = useCallback(() => {
    const callback = toast?.onPress;

    hideToast();

    if (typeof callback === "function") {
      callback();
    }
  }, [toast, hideToast]);

  // ==================================================
  // PLATFORM OVERLAY
  // ==================================================

  const overlayStyle =
    Platform.OS === "web"
      ? styles.webOverlay
      : styles.nativeOverlay;

  // ==================================================
  // RENDER
  // ==================================================

  return (
    <NotificationCtx.Provider
      value={{
        showToast,
        hideToast,
      }}
    >
      <View style={styles.container}>
        {/* APP CONTENT */}

        <View style={styles.content}>
          {children}
        </View>

        {/* TOAST OVERLAY */}

        {toast ? (
          <View
            style={[
              styles.overlay,
              overlayStyle,
            ]}
          >
            <ToastNotification
              key={toast._toastId}
              visible={toast.visible !== false}
              title={toast.title}
              message={toast.message}
              type={toast.type}
              profilePhoto={toast.profilePhoto}
              emoji={toast.emoji}
              onClose={hideToast}
              onPress={handlePress}
            />
          </View>
        ) : null}
      </View>
    </NotificationCtx.Provider>
  );
}

// ==================================================
// STYLES
// ==================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: "relative",
  },

  content: {
    flex: 1,
    zIndex: 1,
  },

  overlay: {
    zIndex: 99999,
    elevation: 99999,
    pointerEvents: "box-none",
  },

  webOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },

  nativeOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

export default NotificationProvider;
