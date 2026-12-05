
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { useNotification } from "../context/NotificationContext";
import { useAuth } from "../context/AuthContext";
import { openSocket } from "../api/client";

// =====================================================
// CONFIGURATION
// =====================================================

const getApiBaseUrl = () => {
  const configuredUrl =
    typeof process !== "undefined"
      ? process.env?.EXPO_PUBLIC_API_URL
      : null;

  return (
    configuredUrl ||
    "https://usanex-backendapps.onrender.com"
  ).replace(/\/+$/, "");
};

// =====================================================
// GLOBAL OBJECT
// =====================================================

const getGlobalObject = () => {
  if (typeof globalThis !== "undefined") {
    return globalThis;
  }

  if (typeof global !== "undefined") {
    return global;
  }

  return null;
};

// =====================================================
// NOTIFICATION EMITTER
// =====================================================

const ensureEmitter = () => {
  const root = getGlobalObject();

  if (!root) {
    return { notify: null };
  }

  if (
    !root.chatNotificationEmitter ||
    typeof root.chatNotificationEmitter !== "object"
  ) {
    root.chatNotificationEmitter = {
      notify: null,
    };
  }

  return root.chatNotificationEmitter;
};

ensureEmitter();

// =====================================================
// WEBSOCKET URL
// =====================================================

const getWebSocketUrl = (path) => {
  const baseUrl = getApiBaseUrl();
  const url = new URL(path, baseUrl);

  url.protocol =
    url.protocol === "https:" ? "wss:" : "ws:";

  return url.toString();
};

// =====================================================
// OPEN SOCKET
// =====================================================

const openSocket = (path) => {
  if (typeof WebSocket === "undefined") {
    throw new Error("WebSocket is not supported");
  }

  const url = getWebSocketUrl(path);

  console.log("[Notifications] Connecting:", url);

  return new WebSocket(url);
};

// =====================================================
// SAFE APP STATE
// =====================================================

const getInitialAppState = () => {
  if (Platform.OS === "web") {
    return "active";
  }

  try {
    return AppState.currentState || "active";
  } catch (error) {
    console.warn(
      "[Notifications] Unable to read AppState:",
      error
    );

    return "active";
  }
};

// =====================================================
// MAIN HOOK
// =====================================================

export default function useGlobalNotificationSocket() {
  const navigation = useNavigation();

  const { user } = useAuth();
  const { showToast } = useNotification();

  const showToastRef = useRef(showToast);
  const navigationRef = useRef(navigation);

  const userId =
    user?.id ??
    user?.db_id ??
    user?.user_id ??
    user?.uid ??
    null;

  // ===================================================
  // KEEP LATEST REFERENCES
  // ===================================================

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  useEffect(() => {
    navigationRef.current = navigation;
  }, [navigation]);

  // ===================================================
  // GLOBAL NOTIFICATION EMITTER
  // ===================================================

  useEffect(() => {
    const root = getGlobalObject();
    const emitter = ensureEmitter();

    if (userId == null) {
      emitter.notify = null;
      return undefined;
    }

    let active = true;

    const notify = (data = {}) => {
      if (!active) return;

      if (!data?.type) {
        console.warn(
          "[Notifications] Invalid notification payload",
          data
        );
        return;
      }

      const title =
        data.senderName ||
        data.title ||
        "New Message";

      const message =
        data.messageContent ||
        data.message ||
        "You have a new message";

      const peer =
        data.peer ||
        data.user ||
        null;

      if (typeof showToastRef.current !== "function") {
        console.warn(
          "[Notifications] showToast is not ready"
        );
        return;
      }

      try {
        showToastRef.current({
          title,
          message,
          type: data.type,

          onPress: () => {
            if (!active) return;

            const nav = navigationRef.current;

            if (!nav) return;

            try {
              if (data.type === "couple") {
                nav.navigate("CoupleChat", {
                  user: peer,
                });
              } else if (data.type === "chat") {
                nav.navigate("Chat", {
                  user: peer,
                });
              }
            } catch (error) {
              console.warn(
                "[Notifications] Navigation failed:",
                error
              );
            }
          },
        });
      } catch (error) {
        console.warn(
          "[Notifications] Toast error:",
          error
        );
      }
    };

    emitter.notify = notify;

    console.log(
      "[Notifications] Global notification emitter registered"
    );

    return () => {
      active = false;

      if (
        root &&
        root.chatNotificationEmitter === emitter &&
        emitter.notify === notify
      ) {
        emitter.notify = null;
      }
    };
  }, [userId]);

  // ===================================================
  // GLOBAL WEBSOCKET
  // ===================================================

  useEffect(() => {
    if (userId == null) {
      return undefined;
    }

    let closed = false;
    let socket = null;

    let retryTimer = null;
    let pingTimer = null;

    let appState = getInitialAppState();

    // =================================================
    // CLEAR TIMERS
    // =================================================

    const clearTimers = () => {
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }

      if (pingTimer !== null) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    // =================================================
    // STOP SOCKET
    // =================================================

    const stopSocket = () => {
      clearTimers();

      const currentSocket = socket;
      socket = null;

      if (currentSocket) {
        currentSocket.onopen = null;
        currentSocket.onmessage = null;
        currentSocket.onerror = null;
        currentSocket.onclose = null;

        try {
          if (
            currentSocket.readyState === WebSocket.OPEN ||
            currentSocket.readyState === WebSocket.CONNECTING
          ) {
            currentSocket.close(1000, "App background");
          }
        } catch (error) {
          console.warn(
            "[Notifications] Socket close error:",
            error
          );
        }
      }
    };

    // =================================================
    // RECONNECT
    // =================================================

    const scheduleReconnect = () => {
      if (
        closed ||
        appState !== "active" ||
        retryTimer !== null
      ) {
        return;
      }

      retryTimer = setTimeout(() => {
        retryTimer = null;
        connect();
      }, 3000);
    };

    // =================================================
    // CONNECT
    // =================================================

    const connect = () => {
      if (
        closed ||
        appState !== "active"
      ) {
        return;
      }

      if (
        socket &&
        (
          socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING
        )
      ) {
        return;
      }

      clearTimers();

      try {
        socket = openSocket("/api/chat/home/ws");
      } catch (error) {
        console.warn(
          "[Notifications] Connection failed:",
          error
        );

        scheduleReconnect();
        return;
      }

      const currentSocket = socket;

      // -----------------------------------------------
      // OPEN
      // -----------------------------------------------

      currentSocket.onopen = () => {
        if (
          closed ||
          appState !== "active" ||
          socket !== currentSocket
        ) {
          currentSocket.close();
          return;
        }

        console.log(
          "[Notifications] Global socket connected"
        );

        pingTimer = setInterval(() => {
          if (
            currentSocket.readyState === WebSocket.OPEN
          ) {
            try {
              currentSocket.send(
                JSON.stringify({
                  type: "ping",
                })
              );
            } catch (error) {
              console.warn(
                "[Notifications] Ping failed:",
                error
              );
            }
          }
        }, 25000);
      };

      // -----------------------------------------------
      // MESSAGE
      // -----------------------------------------------

      currentSocket.onmessage = (event) => {
        if (
          closed ||
          socket !== currentSocket
        ) {
          return;
        }

        let data;

        try {
          data = JSON.parse(event.data);
        } catch (error) {
          console.warn(
            "[Notifications] Invalid socket JSON"
          );
          return;
        }

        // Acknowledge delivered messages
        if (
          data?.type === "message" &&
          data?.message?.id != null &&
          currentSocket.readyState === WebSocket.OPEN
        ) {
          try {
            currentSocket.send(
              JSON.stringify({
                type: "delivered",
                message_id: data.message.id,
              })
            );
          } catch (error) {
            console.warn(
              "[Notifications] Delivery acknowledgement failed:",
              error
            );
          }
        }
      };

      // -----------------------------------------------
      // ERROR
      // -----------------------------------------------

      currentSocket.onerror = (error) => {
        console.warn(
          "[Notifications] WebSocket error:",
          error
        );
      };

      // -----------------------------------------------
      // CLOSE
      // -----------------------------------------------

      currentSocket.onclose = (event) => {
        if (socket === currentSocket) {
          socket = null;
        }

        if (pingTimer !== null) {
          clearInterval(pingTimer);
          pingTimer = null;
        }

        console.log(
          "[Notifications] Socket closed:",
          event.code
        );

        // Authorization errors
        if ([4401, 4403, 4404].includes(event.code)) {
          console.warn(
            "[Notifications] Socket authorization failed"
          );
          return;
        }

        scheduleReconnect();
      };
    };

    // =================================================
    // APP STATE LISTENER
    // =================================================

    let appStateSubscription = null;

    if (Platform.OS !== "web") {
      try {
        appStateSubscription =
          AppState.addEventListener(
            "change",
            (nextState) => {
              appState = nextState;

              if (nextState === "active") {
                connect();
              } else {
                stopSocket();
              }
            }
          );
      } catch (error) {
        console.warn(
          "[Notifications] AppState listener failed:",
          error
        );
      }
    }

    // Initial connection
    if (appState === "active") {
      connect();
    }

    // =================================================
    // CLEANUP
    // =================================================

    return () => {
      closed = true;

      try {
        appStateSubscription?.remove?.();
      } catch (error) {
        console.warn(
          "[Notifications] Listener cleanup error:",
          error
        );
      }

      stopSocket();

      console.log(
        "[Notifications] Global socket cleanup complete"
      );
    };
  }, [userId]);

  return null;
}
