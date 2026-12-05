
import { AppState, useEffect, useRef } from "react";
import { Platform } from "react-native";

import { useNavigation } from "@react-navigation/native";

import { useNotification } from "../context/NotificationContext";
import { useAuth } from "../context/AuthContext";
import { openSocket } from "../api/client";

const ensureEmitter = () => {
  const existing =
    globalThis.chatNotificationEmitter || global?.chatNotificationEmitter;

  if (existing && typeof existing === "object") {
    globalThis.chatNotificationEmitter = existing;
    if (typeof global !== "undefined") {
      global.chatNotificationEmitter = existing;
    }
    return existing;
  }

  const created = { notify: null };
  globalThis.chatNotificationEmitter = created;
  if (typeof global !== "undefined") {
    global.chatNotificationEmitter = created;
  }
  return created;
};

ensureEmitter();

export default function useGlobalNotificationSocket() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { showToast } = useNotification();

  const showToastRef = useRef(showToast);
  const navigationRef = useRef(navigation);
  const userRef = useRef(user);

  showToastRef.current = showToast;
  navigationRef.current = navigation;
  userRef.current = user;

  const userId =
    user?.id ??
    user?.db_id ??
    user?.user_id ??
    user?.uid ??
    null;

  useEffect(() => {
    const emitter = ensureEmitter();

    if (userId == null) {
      emitter.notify = null;
      return;
    }

    emitter.notify = (data = {}) => {
      if (!data?.type) {
        console.warn("Invalid notification payload", data);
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

      const peer = data.peer || data.user || null;

      console.log("🔔 Global notification received:", {
        title,
        message,
        type: data.type,
        hasPeerUserId: Boolean(peer?.user_id),
      });

      if (typeof showToastRef.current !== "function") {
        console.warn("showToast is not ready");
        return;
      }

      showToastRef.current({
        title,
        message,
        type: data.type,
        onPress: () => {
          const nav = navigationRef.current;
          if (!nav) return;

          if (data.type === "couple") {
            nav.navigate("CoupleChat", {
              user: peer,
            });
          } else if (data.type === "chat") {
            const targetUserId = peer?.user_id ?? peer?.id;
            if (!targetUserId) return;

            nav.navigate("Chat", {
              user: { ...peer, user_id: String(targetUserId) },
              user_id: String(targetUserId),
            });
           }
        },
      });
    };

    console.log("✅ Global notification emitter registered");

    return () => {
      const currentEmitter =
        globalThis.chatNotificationEmitter || global?.chatNotificationEmitter;
      if (currentEmitter === emitter) {
        emitter.notify = null;
      }
    };
  }, [userId]);


    // Global socket: acknowledge messages received outside Chat screen
    // Global socket: acknowledge messages received outside Chat screen
  useEffect(() => {
    if (userId == null) return;
    if (Platform.OS === "android") return; // TEMP: Android crash test

    let closed = false;
    let socket = null;
    let retryTimer = null;
    let pingTimer = null;
    let appState = AppState.currentState;

    const stopSocket = () => {
      if (retryTimer) clearTimeout(retryTimer);
      if (pingTimer) clearInterval(pingTimer);

      retryTimer = null;
      pingTimer = null;

      const currentSocket = socket;
      socket = null;

      if (currentSocket) {
        currentSocket.onclose = null;
        currentSocket.close(1000, "App background");
      }
    };

    const connect = () => {
      if (
        closed ||
        appState !== "active" ||
        socket?.readyState === WebSocket.OPEN ||
        socket?.readyState === WebSocket.CONNECTING
      ) {
        return;
      }

      try {
        socket = openSocket("/api/chat/home/ws");
      } catch (error) {
        retryTimer = setTimeout(connect, 3000);
        return;
      }

      const currentSocket = socket;

      currentSocket.onopen = () => {
        if (closed || appState !== "active") {
          currentSocket.close();
          return;
        }

        pingTimer = setInterval(() => {
          if (currentSocket.readyState === WebSocket.OPEN) {
            currentSocket.send(JSON.stringify({
              type: "ping",
            }));
          }
        }, 25000);
      };

      currentSocket.onmessage = (event) => {
        let data;

        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }

        if (
          data.type === "message" &&
          data.message?.id != null &&
          currentSocket.readyState === WebSocket.OPEN
        ) {
          currentSocket.send(JSON.stringify({
            type: "delivered",
            message_id: data.message.id,
          }));
        }
      };

      currentSocket.onclose = (event) => {
        if (socket === currentSocket) socket = null;

        if (pingTimer) clearInterval(pingTimer);
        pingTimer = null;

        if ([4401, 4403, 4404].includes(event.code)) return;

        if (!closed && appState === "active") {
          retryTimer = setTimeout(connect, 3000);
        }
      };
    };

    const appStateSubscription = AppState.addEventListener(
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

    if (appState === "active") connect();

    return () => {
      closed = true;
      appStateSubscription.remove();
      stopSocket();
    };
  }, [userId]);

  return null;
}
