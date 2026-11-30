import { useCallback, useEffect, useRef, useState } from "react";
import { openSocket } from "../../../api/client";
import { EP } from "../../../api/endpoints";

/**
 * Owns the WebSocket lifecycle for a 1-to-1 chat.
 * Returns a `send` function and connection state.
 *
 * Callbacks are read from a ref so they can change identity freely
 * without reconnecting the socket.
 */
export function useChatSocket({ peerUserId, callbacks }) {
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);
  const cbRef = useRef(callbacks);
  cbRef.current = callbacks;

  useEffect(() => {
    if (!peerUserId) return;

    let closed = false;
    let retry = null;
    let hideTyping = null;

    const connect = () => {
      if (closed) return;

      let ws;
      try {
        ws = openSocket(EP.chatWs(peerUserId));
      } catch {
        setWsConnected(false);
        if (!closed) retry = setTimeout(connect, 4000);
        return;
      }

      wsRef.current = ws;

      ws.onopen = () => {
        if (closed) {
          ws.close();
          return;
        }
        setWsConnected(true);
      };

      if (ws.readyState === WebSocket.OPEN) setWsConnected(true);
      else setWsConnected(false);

      ws.onmessage = (e) => {
        let m;
        try {
          m = JSON.parse(e.data);
        } catch {
          return;
        }
        const cb = cbRef.current || {};

        if (m.type === "presence") {
          cb.onPresence?.(m);
          if (!m.online) cb.onTyping?.({ typing: false });
        } else if (m.type === "typing") {
          cb.onTyping?.(m);
          clearTimeout(hideTyping);
          if (m.typing) {
            hideTyping = setTimeout(
              () => cb.onTyping?.({ typing: false }),
              6000
            );
          }
        } else if (m.type === "message" && m.message) {
          cb.onMessage?.(m.message, ws);
        } else if (m.type === "delivered") {
          cb.onDelivered?.(m.message_id);
        } else if (m.type === "read") {
          cb.onRead?.(m.message_id);
        }
      };

      ws.onerror = () => {};

      ws.onclose = (e) => {
        if (wsRef.current === ws) wsRef.current = null;
        setWsConnected(false);
        if (!closed && ![4401, 4403, 4404].includes(e.code)) {
          retry = setTimeout(connect, 4000);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      clearTimeout(retry);
      clearTimeout(hideTyping);
      setWsConnected(false);
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        ws?.close();
      } catch {}
    };
  }, [peerUserId]);

  const send = useCallback((obj) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }, []);

  return { wsConnected, send };
}