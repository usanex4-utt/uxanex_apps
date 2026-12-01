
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
    let retryTimer = null;
    let typingTimer = null;
    let currentSocket = null;
    let attempts = 0;

    const connect = () => {
      if (closed) return;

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
        retryTimer = setTimeout(connect, 4000);
        return;
      }

      ws.onopen = () => {
        if (closed) {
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
        if (wsRef.current === ws) {
          wsRef.current = null;
        }

        setWsConnected(false);

        if (typingTimer) {
          clearTimeout(typingTimer);
          typingTimer = null;
        }

        // Authentication, permission or missing-user errors
        // should not retry continuously.
        if ([4401, 4403, 4404].includes(event.code)) {
          return;
        }

        if (!closed) {
          attempts += 1;
          const delay = Math.min(1000 * 2 ** attempts, 15000);
          retryTimer = setTimeout(connect, delay);
        }
      };
    };

    connect();

    return () => {
      closed = true;

      if (retryTimer) clearTimeout(retryTimer);
      if (typingTimer) clearTimeout(typingTimer);

      setWsConnected(false);

      if (wsRef.current === currentSocket) {
        wsRef.current = null;
      }

      try {
        currentSocket?.close();
      } catch {
        // Ignore cleanup errors.
      }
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
