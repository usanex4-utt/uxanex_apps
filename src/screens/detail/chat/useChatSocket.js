
import { useCallback, useEffect, useRef, useState } from "react";
import { openSocket } from "../../../api/client";

const AUTH_OR_PERMISSION_CLOSE_CODES = [4401, 4403, 4404];

export function useChatSocket({ peerUserId, callbacks }) {
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef = useRef(null);
  const callbacksRef = useRef(callbacks);

  callbacksRef.current = callbacks;

  useEffect(() => {
    if (peerUserId == null || peerUserId === "") {
      wsRef.current = null;
      setWsConnected(false);
      return undefined;
    }

    let closed = false;
    let retryTimer = null;
    let typingTimer = null;
    let currentSocket = null;
    let attempts = 0;

    const clearTypingTimer = () => {
      if (typingTimer !== null) {
        clearTimeout(typingTimer);
        typingTimer = null;
      }
    };

    const connect = () => {
      if (closed) return;

      let socket;

      try {
        const path = `/api/chat/ws/${encodeURIComponent(
          String(peerUserId)
        )}`;

        socket = openSocket(path);

        if (!socket || typeof socket.addEventListener !== "function") {
          throw new Error("Invalid WebSocket connection.");
        }

        currentSocket = socket;
        wsRef.current = socket;
      } catch (error) {
        setWsConnected(false);

        if (!closed) {
          retryTimer = setTimeout(connect, 4000);
        }
        return;
      }

      socket.onopen = () => {
        if (closed) {
          socket.close();
          return;
        }

        attempts = 0;
        setWsConnected(true);
      };

      socket.onmessage = (event) => {
        if (closed) return;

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
              clearTypingTimer();
              cb.onTyping?.({ typing: false });
            }
            break;

          case "typing":
            cb.onTyping?.(message);
            clearTypingTimer();

            if (message.typing) {
              typingTimer = setTimeout(() => {
                if (!closed) {
                  callbacksRef.current?.onTyping?.({
                    typing: false,
                  });
                }
                typingTimer = null;
              }, 6000);
            }
            break;

          case "message":
            if (message.message) {
              cb.onMessage?.(message.message, socket);
            }
            break;

          case "message_updated":
            if (message.message) {
              cb.onMessageUpdated?.(message.message);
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

      socket.onerror = () => {
        // onclose handles reconnection.
        // Never log the socket URL because it contains the token.
      };

      socket.onclose = (event) => {
        if (currentSocket === socket) {
          currentSocket = null;
          wsRef.current = null;
          setWsConnected(false);
        }

        clearTypingTimer();

        if (closed) return;

        if (AUTH_OR_PERMISSION_CLOSE_CODES.includes(event.code)) {
          return;
        }

        attempts += 1;
        const delay = Math.min(1000 * 2 ** attempts, 15000);

        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      closed = true;

      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }

      clearTypingTimer();

      const socket = currentSocket;
      currentSocket = null;

      if (wsRef.current === socket) {
        wsRef.current = null;
      }

      try {
        socket?.close();
      } catch {
        // Ignore cleanup errors.
      }
    };
  }, [peerUserId]);

  const send = useCallback((data) => {
    const socket = wsRef.current;

    if (
      !socket ||
      typeof WebSocket === "undefined" ||
      socket.readyState !== WebSocket.OPEN
    ) {
      return false;
    }

    try {
      socket.send(JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    wsConnected,
    send,
  };
}
