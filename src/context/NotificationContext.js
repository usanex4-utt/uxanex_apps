
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
} from "react";

import { View, Platform } from "react-native";

import ToastNotification from "../components/notifications/ToastNotification";

const NotificationCtx = createContext(null);

export const useNotification = () => useContext(NotificationCtx);

export function NotificationProvider({ children }) {
  const [toast, setToast] = useState(null);

  const timerRef = useRef(null);
  const seqRef = useRef(0);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setToast(null);
  }, []);

  const showToast = useCallback((payload) => {
    if (!payload) return;

    seqRef.current += 1;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    setToast({
      ...payload,
      _toastId: `${Date.now()}_${seqRef.current}`,
    });

    timerRef.current = setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handlePress = useCallback(() => {
    const callback = toast?.onPress;

    hideToast();

    if (typeof callback === "function") {
      callback();
    }
  }, [toast, hideToast]);

  return (
    <NotificationCtx.Provider
      value={{
        showToast,
        hideToast,
      }}
    >
      <View
        style={{
          flex: 1,
          position: "relative",
        }}
      >
        <View
          style={{
            flex: 1,
            zIndex: 1,
          }}
        >
          {children}
        </View>

        {toast ? (
          <View
            style={{
              pointerEvents: "box-none",
              ...(Platform.OS === "web"
                ? {
                    position: "fixed",
                    inset: 0,
                  }
                : {
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                  }),
              zIndex: 99999,
              elevation: 99999,
            }}
          >
            <ToastNotification
              key={toast._toastId}
              visible={true}
              title={toast.title}
              message={toast.message}
              type={toast.type}
              onClose={hideToast}
              onPress={handlePress}
            />
          </View>
        ) : null}
      </View>
    </NotificationCtx.Provider>
  );
}
