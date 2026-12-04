
import { AppState } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { openSocket } from "../../../api/client";

export function useChatSocket({ peerUserId, callbacks }) {
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef = useRef(null);
  const callbacksRef = useRef(callbacks);
  const sendRef = useRef(null);

  callbacksRef.current = callbacks;

  useEffect(() => {
    if (!peerUserId) {
      setWsConnected(false);
      return;
    }

    let closed = false;
    let appState = AppState.currentState;
    let retryTimer = null;
    let typingTimer = null;
    let currentSocket = null;
    let attempts = 0;

    const clearTimers = () => {
      if (retryTimer) clearTimeout(retryTimer);
      if (typingTimer) clearTimeout(typingTimer);

      retryTimer = null;
      typingTimer = null;
    };

    const stopSocket = () => {
      clearTimers();
      setWsConnected(false);

      const ws = currentSocket;
      currentSocket = null;

      if (wsRef.current === ws) {
        wsRef.current = null;
      }

      if (ws) {
        ws.onclose = null;

        try {
          ws.close(1000, "App background");
        } catch {
          // Ignore socket cleanup errors.
        }
      }
    };

    const connect = () => {
      if (
        closed ||
        appState !== "active" ||
        currentSocket?.readyState === WebSocket.OPEN ||
        currentSocket?.readyState === WebSocket.CONNECTING
      ) {
        return;
      }

      let ws;

      try {
        const path = `/api/chat/ws/${encodeURIComponent(
          String(peerUserId)
        )}`;

        ws = openSocket(path);
        currentSocket = ws;
        wsRef.current = ws;
      } catch (error) {
        setWsConnected(false);

        if (!closed && appState === "active") {
          retryTimer = setTimeout(connect, 4000);
        }
        return;
      }

      ws.onopen = () => {
        if (closed || appState !== "active") {
          ws.close();
          return;
        }

        attempts = 0;
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        let message;

        try {
          message = JSON.parse(event.data);
        } catch {
          return;
        }

        const cb = callbacksRef.current || {};

        switch (message.type) {
          case "presence":
            cb.onPresence?.(message);

            if (!message.online) {
              cb.onTyping?.({ typing: false });
            }
            break;

          case "typing":
            cb.onTyping?.(message);

            if (typingTimer) clearTimeout(typingTimer);

            if (message.typing) {
              typingTimer = setTimeout(() => {
                callbacksRef.current?.onTyping?.({ typing: false });
              }, 6000);
            }
            break;

          case "message":
            if (message.message) {
              cb.onMessage?.(message.message, ws);
            }
            break;

          case "delivered":
            cb.onDelivered?.(message.message_id);
            break;

          case "read":
            cb.onRead?.(message.message_id);
            break;

          default:
            break;
        }
      };

      ws.onerror = () => {
        // Do not log the complete URL because it contains the session token.
      };

      ws.onclose = (event) => {
        if (currentSocket === ws) {
          currentSocket = null;
        }

        if (wsRef.current === ws) {
          wsRef.current = null;
        }

        setWsConnected(false);

        if (typingTimer) {
          clearTimeout(typingTimer);
          typingTimer = null;
        }

        if ([4401, 4403, 4404].includes(event.code)) {
          return;
        }

        if (!closed && appState === "active") {
          attempts += 1;
          const delay = Math.min(1000 * 2 ** attempts, 15000);
          retryTimer = setTimeout(connect, delay);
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

    if (appState === "active") {
      connect();
    }

    return () => {
      closed = true;
      appStateSubscription.remove();
      stopSocket();
    };
  }, [peerUserId]);

  const send = useCallback((data) => {
    const ws = wsRef.current;

    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return false;
    }

    try {
      ws.send(JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }, []);

  return { wsConnected, send };
}
