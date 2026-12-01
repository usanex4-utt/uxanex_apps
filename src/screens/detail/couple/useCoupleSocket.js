
import { useCallback, useEffect, useRef } from "react";
import { loadSession, openSocket } from "../../../api/client";

// ======================================================
// HELPERS
// ======================================================

const getSenderId = (message) =>
  message?.sender_id ??
  message?.sender?.id ??
  message?.sender?.user_id ??
  message?.user_id ??
  null;

const getMessageId = (message) =>
  message?.id ?? message?.message_id ?? null;

const getMessageKey = (message) => {
  const id = getMessageId(message);

  if (id != null) return `id:${id}`;

  if (message?.client_message_id) {
    return `cid:${message.client_message_id}`;
  }

  return null;
};

const getMessageText = (incoming) => {
  if (incoming?.content?.trim()) {
    return incoming.content;
  }

  const type = String(
    incoming?.media_type || ""
  ).toLowerCase();

  if (type.includes("image")) return "📷 Photo";
  if (type.includes("video")) return "🎥 Video";
  if (type.includes("audio")) return "🎵 Audio";

  if (incoming?.media_url) return "📎 Attachment";

  return "Sent you a message";
};

// ======================================================
// NOTIFICATION HELPER
// ======================================================

const notifyIncomingMessage = (incoming, peer) => {
  try {
    const emitter =
      globalThis.chatNotificationEmitter;

    if (typeof emitter?.notify !== "function") {
      return;
    }

    const senderName =
      incoming?.sender?.name ||
      incoming?.sender?.username ||
      peer?.full_name ||
      peer?.name ||
      peer?.username ||
      "Your partner";

    emitter.notify({
      type: "couple",
      senderName,
      message: getMessageText(incoming),
      messageContent: getMessageText(incoming),
      peer,
      messageId: getMessageId(incoming),
    });
  } catch (error) {
    console.warn(
      "Couple notification error:",
      error?.message || error
    );
  }
};

// ======================================================
// COUPLE SOCKET
// ======================================================

export function useCoupleSocket({
  partnerUserId,
  partner,
  currentUserId,
  currentUserIdSet,
  isFocusedRef,

  setMessages,
  setMood,
  setOnline,
  setLastSeen,
  setTyping,
  setConn,
  setInitialLoad,
  setNotice,
  flash,
}) {
  const wsRef = useRef(null);

  const reconnectTimerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);

  const notifiedMessageIdsRef = useRef(new Set());
  const idsRef = useRef(new Set());

  const partnerRef = useRef(partner);
  const focusRef = useRef(isFocusedRef);

  const callbacksRef = useRef({});

  const connectionGenerationRef = useRef(0);

  callbacksRef.current = {
    setMessages,
    setMood,
    setOnline,
    setLastSeen,
    setTyping,
    setConn,
    setInitialLoad,
    setNotice,
    flash,
  };

  partnerRef.current = partner;
  focusRef.current = isFocusedRef;

  // ====================================================
  // USER IDS
  // ====================================================

  useEffect(() => {
    const ids = new Set();

    if (currentUserId != null) {
      ids.add(String(currentUserId));
    }

    (currentUserIdSet || []).forEach((id) => {
      if (id != null) ids.add(String(id));
    });

    idsRef.current = ids;
  }, [currentUserId, currentUserIdSet]);

  const isMySender = useCallback((senderId) => {
    if (senderId == null) return false;

    return idsRef.current.has(String(senderId));
  }, []);

  // ====================================================
  // NOTIFICATION DEDUPLICATION
  // ====================================================

  const rememberNotification = useCallback((message) => {
    const key = getMessageKey(message);

    if (!key) return false;

    const set = notifiedMessageIdsRef.current;

    if (set.has(key)) return false;

    set.add(key);

    if (set.size > 500) {
      const first = set.values().next().value;
      set.delete(first);
    }

    return true;
  }, []);

  // ====================================================
  // SEND SOCKET MESSAGE
  // ====================================================

  const wsSendNow = useCallback((payload) => {
    const socket = wsRef.current;

    if (
      !socket ||
      typeof WebSocket === "undefined" ||
      socket.readyState !== WebSocket.OPEN
    ) {
      return false;
    }

    try {
      socket.send(JSON.stringify(payload));
      return true;
    } catch (error) {
      console.error(
        "Couple socket send error:",
        error
      );

      return false;
    }
  }, []);

  // ====================================================
  // READ ACKNOWLEDGEMENT
  // ====================================================

  const ackIncomingMessage = useCallback((messageId) => {
    if (messageId == null) return;

    wsSendNow({
      type: "message_read",
      message_id: messageId,
    });
  }, [wsSendNow]);

  // ====================================================
  // NORMALIZE INCOMING MESSAGE
  // ====================================================

  const normalizeMessage = useCallback((raw) => {
    return {
      ...raw,
      id: getMessageId(raw),
      sender_id: getSenderId(raw),
      content: raw?.content || "",
      created_at:
        raw?.created_at ||
        new Date().toISOString(),
      pending: false,
      status: raw?.status || "sent",
    };
  }, []);

  // ====================================================
  // MERGE MESSAGE
  // ====================================================

  const mergeIncomingMessage = useCallback(
    (incoming) => {
      callbacksRef.current.setMessages?.(
        (previous = []) => {
          const index = previous.findIndex((item) => {
            if (
              incoming.id != null &&
              item.id != null &&
              String(item.id) === String(incoming.id)
            ) {
              return true;
            }

            return !!(
              incoming.client_message_id &&
              item.client_message_id &&
              incoming.client_message_id ===
                item.client_message_id
            );
          });

          if (index >= 0) {
            const updated = [...previous];

            updated[index] = {
              ...updated[index],
              ...incoming,
              pending: false,
              status: incoming.status || "sent",
            };

            return updated;
          }

          // Never match messages by text.
          return [...previous, incoming];
        }
      );
    },
    []
  );

  // ====================================================
  // UPDATE ACKNOWLEDGED MESSAGE
  // ====================================================

  const acknowledgeOutgoingMessage = useCallback(
    (data) => {
      const cid = data?.client_message_id;
      const serverId =
        data?.message_id ?? data?.id;

      if (!cid && serverId == null) return;

      callbacksRef.current.setMessages?.(
        (previous = []) =>
          previous.map((item) => {
            const matched =
              (
                cid &&
                item.client_message_id === cid
              ) ||
              (
                serverId != null &&
                item.id != null &&
                String(item.id) === String(serverId)
              );

            if (!matched) return item;

            return {
              ...item,
              ...(serverId != null
                ? { id: serverId }
                : {}),
              pending: false,
              status: "sent",
              sent_at:
                data?.created_at ||
                data?.sent_at ||
                new Date().toISOString(),
            };
          })
      );
    },
    []
  );

  // ====================================================
  // CONNECTION
  // ====================================================

  useEffect(() => {
    if (!partnerUserId) {
      callbacksRef.current.setInitialLoad?.(false);
      return undefined;
    }

    const generation =
      ++connectionGenerationRef.current;

    let active = true;
    let socket = null;
    let reconnectDelay = 2000;

    const isActive = () =>
      active &&
      generation === connectionGenerationRef.current;

    const clearHeartbeat = () => {
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    };

    const scheduleReconnect = () => {
      if (!isActive() || reconnectTimerRef.current) {
        return;
      }

      reconnectTimerRef.current = setTimeout(() => {
        reconnectTimerRef.current = null;

        reconnectDelay = Math.min(
          reconnectDelay * 1.5,
          15000
        );

        connect();
      }, reconnectDelay);
    };

    const connect = async () => {
      if (!isActive()) return;

      callbacksRef.current.setConn?.("connecting");

      try {
        await loadSession();

        if (!isActive()) return;

        const socketPath =
          `/ws/couple/${encodeURIComponent(partnerUserId)}`;

        socket = openSocket(socketPath);

        if (!isActive()) {
          socket.close();
          return;
        }

        wsRef.current = socket;
      } catch (error) {
        console.error(
          "Couple socket connection failed:",
          error
        );

        callbacksRef.current.setConn?.("disconnected");

        scheduleReconnect();
        return;
      }

      // ==================================================
      // OPEN
      // ==================================================

      socket.onopen = () => {
        if (!isActive()) return;

        reconnectDelay = 2000;

        callbacksRef.current.setConn?.("open");
        callbacksRef.current.setNotice?.("");

        clearHeartbeat();

        heartbeatTimerRef.current = setInterval(() => {
          if (
            socket?.readyState === WebSocket.OPEN
          ) {
            try {
              socket.send(JSON.stringify({
                type: "ping",
              }));
            } catch (error) {
              console.warn(
                "Couple heartbeat error:",
                error
              );
            }
          }
        }, 25000);
      };

      // ==================================================
      // MESSAGE
      // ==================================================

      socket.onmessage = (event) => {
        if (!isActive()) return;

        let ev;

        try {
          ev = JSON.parse(event.data);
        } catch (error) {
          console.error(
            "Invalid couple socket response:",
            error
          );
          return;
        }

        // ----------------------------------------------
        // CONNECTED
        // ----------------------------------------------

        if (ev.type === "connected") {
          callbacksRef.current.setOnline?.(
            !!ev.partner_online
          );

          if (ev.partner_last_seen) {
            callbacksRef.current.setLastSeen?.(
              ev.partner_last_seen
            );
          }

          if (ev.mood) {
            callbacksRef.current.setMood?.(ev.mood);
          }

          return;
        }

        // ----------------------------------------------
        // ERROR
        // ----------------------------------------------

        if (ev.type === "error") {
          const cid = ev.client_message_id;

          if (cid) {
            callbacksRef.current.setMessages?.(
              (previous = []) =>
                previous.map((item) =>
                  item.client_message_id === cid
                    ? {
                        ...item,
                        pending: false,
                        status: "failed",
                      }
                    : item
                )
            );
          }

          if (ev.message) {
            callbacksRef.current.flash?.(
              ev.message,
              3000
            );
          }

          return;
        }

        // ----------------------------------------------
        // HISTORY
        // ----------------------------------------------

        if (
          ev.type === "message_history" ||
          ev.type === "history"
        ) {
          const history = Array.isArray(ev.messages)
            ? ev.messages
            : [];

          history.forEach((item) => {
            const key = getMessageKey(item);
            if (key) {
              notifiedMessageIdsRef.current.add(key);
            }
          });

          callbacksRef.current.setMessages?.(
            (previous = []) => {
              const merged = [...history];

              previous.forEach((local) => {
                if (!local.pending) return;

                const exists = history.some(
                  (server) =>
                    (
                      local.client_message_id &&
                      server.client_message_id &&
                      local.client_message_id ===
                        server.client_message_id
                    ) ||
                    (
                      local.id != null &&
                      server.id != null &&
                      String(local.id) === String(server.id)
                    )
                );

                if (!exists) {
                  merged.push(local);
                }
              });

              return merged;
            }
          );

          callbacksRef.current.setInitialLoad?.(false);
          return;
        }

        // ----------------------------------------------
        // MESSAGE ACK
        // ----------------------------------------------

        if (
          ev.type === "message_ack" ||
          ev.type === "message_sent" ||
          ev.type === "ack"
        ) {
          acknowledgeOutgoingMessage(ev);

          return;
        }

        // ----------------------------------------------
        // NEW MESSAGE
        // ----------------------------------------------

        if (ev.type === "message") {
          const raw =
            ev.message &&
            typeof ev.message === "object"
              ? ev.message
              : ev;

          const incoming = normalizeMessage(raw);

          const mine = isMySender(
            incoming.sender_id
          );

          // Update or insert message.
          mergeIncomingMessage(incoming);

          // Notify only for a new incoming message.
          if (!mine) {
            const isNew = rememberNotification(
              incoming
            );

            if (
              isNew &&
              !focusRef.current?.current
            ) {
              notifyIncomingMessage(
                incoming,
                partnerRef.current || {}
              );
            }

            if (incoming.id != null) {
              ackIncomingMessage(incoming.id);
            }
          } else {
            // Own messages are server-confirmed here.
            acknowledgeOutgoingMessage(incoming);
          }

          return;
        }

        // ----------------------------------------------
        // RECEIPTS
        // ----------------------------------------------

        if (ev.type === "message_receipt") {
          const targetId =
            ev.message_id ?? ev.id;

          const targetCid =
            ev.client_message_id;

          const status = ev.status;

          callbacksRef.current.setMessages?.(
            (previous = []) =>
              previous.map((item) => {
                const matched =
                  (
                    targetId != null &&
                    item.id != null &&
                    String(item.id) === String(targetId)
                  ) ||
                  (
                    targetCid &&
                    item.client_message_id === targetCid
                  );

                if (!matched) return item;

                if (status === "delivered") {
                  return {
                    ...item,
                    pending: false,
                    is_delivered: true,
                    status: item.is_read
                      ? "seen"
                      : "delivered",
                  };
                }

                if (
                  status === "seen" ||
                  status === "read"
                ) {
                  return {
                    ...item,
                    pending: false,
                    is_delivered: true,
                    is_read: true,
                    status: "seen",
                  };
                }

                return item;
              })
          );

          return;
        }

        // ----------------------------------------------
        // TYPING
        // ----------------------------------------------

        if (ev.type === "typing") {
          callbacksRef.current.setTyping?.(
            !!(ev.is_typing ?? ev.typing)
          );
          return;
        }

        if (ev.type === "typing_start") {
          callbacksRef.current.setTyping?.(true);
          return;
        }

        if (ev.type === "typing_stop") {
          callbacksRef.current.setTyping?.(false);
          return;
        }

        // ----------------------------------------------
        // PRESENCE
        // ----------------------------------------------

        if (
          ev.type === "presence" ||
          ev.type === "user_status"
        ) {
          const online = !!(
            ev.online ??
            ev.is_online ??
            ev.status === "online"
          );

          callbacksRef.current.setOnline?.(online);

          if (!online) {
            callbacksRef.current.setTyping?.(false);
          }

          if (ev.last_seen) {
            callbacksRef.current.setLastSeen?.(
              ev.last_seen
            );
          }

          return;
        }

        // ----------------------------------------------
        // MOOD
        // ----------------------------------------------

        if (ev.type === "mood") {
          callbacksRef.current.setMood?.(
            ev.mood || null
          );
          return;
        }

        // ----------------------------------------------
        // DELIVERED
        // ----------------------------------------------

        if (
          ev.type === "delivered" ||
          ev.type === "message_delivered"
        ) {
          const targetId =
            ev.message_id ?? ev.id;

          callbacksRef.current.setMessages?.(
            (previous = []) =>
              previous.map((item) =>
                targetId != null &&
                item.id != null &&
                String(item.id) === String(targetId)
                  ? {
                      ...item,
                      pending: false,
                      is_delivered: true,
                      status: item.is_read
                        ? "seen"
                        : "delivered",
                    }
                  : item
              )
          );

          return;
        }

        // ----------------------------------------------
        // READ
        // ----------------------------------------------

        if (
          ev.type === "read" ||
          ev.type === "message_read"
        ) {
          const targetId =
            ev.message_id ?? ev.id;

          callbacksRef.current.setMessages?.(
            (previous = []) =>
              previous.map((item) =>
                targetId != null &&
                item.id != null &&
                String(item.id) === String(targetId)
                  ? {
                      ...item,
                      pending: false,
                      is_delivered: true,
                      is_read: true,
                      status: "seen",
                    }
                  : item
              )
          );

          return;
        }

        // ----------------------------------------------
        // PONG
        // ----------------------------------------------

        if (ev.type === "pong") return;
      };

      // ==================================================
      // ERROR
      // ==================================================

      socket.onerror = (error) => {
        if (!isActive()) return;

        console.error(
          "Couple WebSocket error:",
          error
        );

        callbacksRef.current.setConn?.("error");
      };

      // ==================================================
      // CLOSE
      // ==================================================

      socket.onclose = () => {
        clearHeartbeat();

        if (wsRef.current === socket) {
          wsRef.current = null;
        }

        if (!isActive()) return;

        callbacksRef.current.setConn?.("disconnected");
        scheduleReconnect();
      };
    };

    connect();

    // ==================================================
    // CLEANUP
    // ==================================================

    return () => {
      active = false;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      clearHeartbeat();

      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;

        try {
          socket.close();
        } catch (error) {
          console.warn(
            "Couple socket cleanup error:",
            error
          );
        }
      }

      if (wsRef.current === socket) {
        wsRef.current = null;
      }

      callbacksRef.current.setTyping?.(false);
    };
  }, [
    partnerUserId,
    isMySender,
    rememberNotification,
    acknowledgeOutgoingMessage,
    mergeIncomingMessage,
    normalizeMessage,
    ackIncomingMessage,
  ]);

  return {
    wsSendNow,
  };
}
