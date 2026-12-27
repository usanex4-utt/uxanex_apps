import { useCallback, useEffect } from "react";
import { Animated, Platform, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api, getSessionToken } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { WS_BASE_URL } from "../../../config";
import { getChatSocket } from "../../../lib/socket/socketClient";
import { clearUnreadCount } from "../../../store/slices/connectionsSlice";
import { chatController } from "../../../store/controllers/chatController";
import {
  chatHistoryLoaded,
  chatMessageDeleted,
  chatPinUpdated,
  chatReactionDeleted,
  chatTypingUpdate,
  chatPresenceUpdate,
} from "../../../store/slices/chatSlice";
import { sameId } from "./helpers";

export function useTogglePinMessage({
  peerNumericId,
  setLoading,
  peerId,
  dispatch,
  presenceSocketRef,
  presencePingRef,
  presenceReconnectRef,
  typingOn,
  messagesRef,
  currentDbId,
  user,
  setReactionToast,
  reactionToast,
  reactionToastTimer,
  reactionToastOpacity,
  searchOpen,
  query,
  didInitialScrollRef,
  isNearBottomRef,
  listRef,
  setShowLatestArrow,
  messages,
}) {
  // =====================================================
  // FOCUS → LOAD HISTORY + CLEAR UNREAD
  // =====================================================

  useFocusEffect(
    useCallback(() => {
      if (!peerNumericId) {
        setLoading(false);
        return;
      }

      setLoading(true);

      chatController.setFocusedPeer(peerNumericId);
      chatController.loadHistory(peerNumericId, 500);

      let cancelled = false;
      const loadAllHistory = async () => {
        try {
          const allMessages = [];
          const pageSize = 500;
          let offset = 0;
          while (!cancelled) {
            const data = await api(
              `${EP.chatHistory(encodeURIComponent(String(peerId)))}?limit=${pageSize}&offset=${offset}`,
            );
            const page = Array.isArray(data?.messages) ? data.messages : [];
            allMessages.push(...page);
            if (page.length < pageSize) break;
            offset += page.length;
          }
          if (!cancelled) {
            dispatch(
              chatHistoryLoaded({
                peerId: peerNumericId,
                messages: allMessages,
              }),
            );
          }
        } catch (historyError) {
          console.warn("[chat] Full REST history load failed:", historyError?.message);
        } finally {
          if (!cancelled) setLoading(false);
        }
      };
      loadAllHistory();

      dispatch(clearUnreadCount({ userId: String(peerNumericId) }));

      return () => {
        cancelled = true;
        chatController.setFocusedPeer(null);
      };
    }, [peerNumericId, peerId, dispatch]),
  );

  const togglePinMessage = useCallback(
    async (message) => {
      if (!message?.id) return;
      const wasPinned = !!message.is_pinned;
      try {
        const result = await api(wasPinned ? EP.chatUnpin(message.id) : EP.chatPin(message.id), {
          method: wasPinned ? "DELETE" : "POST",
        });
        if (result?.success !== true) {
          throw new Error(result?.detail || result?.message || "Pin update failed");
        }
        dispatch(chatPinUpdated({ message_id: message.id, is_pinned: !wasPinned }));
      } catch (pinError) {
        Alert.alert("Pin error", pinError?.message || "Could not update pinned message.");
      }
    },
    [dispatch],
  );

  // =====================================================
  // PRESENCE + TYPING WEBSOCKET
  // =====================================================

  useFocusEffect(
    useCallback(() => {
      if (!peerNumericId) return undefined;

      let cancelled = false;
      let socket = null;

      const connectPresence = async () => {
        try {
          const session = await getSessionToken();
          const token =
            typeof session === "string"
              ? session
              : session?.token || session?.session_token || null;

          const base = String(WS_BASE_URL || "").replace(new RegExp("/+$"), "");
          const path = EP.chatWs(peerNumericId);
          const url = base + path + (token ? `?token=${encodeURIComponent(token)}` : "");

          if (cancelled) return;
          socket = new WebSocket(url);
          presenceSocketRef.current = socket;

          socket.onmessage = (event) => {
            try {
              const payload = JSON.parse(event.data || "{}");
              if (payload.type === "message_deleted" && payload.message_id != null) {
                dispatch(
                  chatMessageDeleted({
                    peerId: peerNumericId,
                    message_id: payload.message_id,
                  }),
                );
                return;
              }
              if (payload.type === "message_pinned" || payload.type === "message_unpinned") {
                dispatch(
                  chatPinUpdated({
                    message_id: payload.message_id,
                    is_pinned: payload.type === "message_pinned",
                  }),
                );
                return;
              }
              if (Number(payload.user_id) !== Number(peerNumericId)) return;

              if (payload.type === "presence") {
                dispatch(
                  chatPresenceUpdate({
                    userId: payload.user_id,
                    online: payload.online === true,
                    lastSeen: payload.last_seen || null,
                  }),
                );
              } else if (payload.type === "typing") {
                dispatch(
                  chatTypingUpdate({
                    userId: payload.user_id,
                    isTyping: payload.typing === true,
                  }),
                );
              }
            } catch (eventError) {
              console.warn("[chat presence] Invalid event:", eventError?.message);
            }
          };

          socket.onerror = (event) => {
            console.warn("[chat presence] WebSocket error", event?.message || "");
          };

          socket.onopen = () => {
            if (cancelled) {
              socket?.close();
              return;
            }
            presencePingRef.current = setInterval(() => {
              if (socket?.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({ type: "ping" }));
              }
            }, 25000);
          };

          socket.onclose = () => {
            if (presencePingRef.current) {
              clearInterval(presencePingRef.current);
              presencePingRef.current = null;
            }
            if (presenceSocketRef.current === socket) {
              presenceSocketRef.current = null;
            }
            if (!cancelled && !presenceReconnectRef.current) {
              presenceReconnectRef.current = setTimeout(() => {
                presenceReconnectRef.current = null;
                connectPresence();
              }, 2500);
            }
          };
        } catch (presenceError) {
          console.warn("[chat presence] Connection setup failed:", presenceError?.message);
        }
      };

      connectPresence();

      return () => {
        cancelled = true;
        if (socket?.readyState === WebSocket.OPEN && typingOn.current) {
          socket.send(JSON.stringify({ type: "typing", typing: false }));
        }
        if (presencePingRef.current) {
          clearInterval(presencePingRef.current);
          presencePingRef.current = null;
        }
        if (presenceReconnectRef.current) {
          clearTimeout(presenceReconnectRef.current);
          presenceReconnectRef.current = null;
        }
        if (presenceSocketRef.current === socket) {
          presenceSocketRef.current = null;
        }
        socket?.close();
      };
    }, [peerNumericId, dispatch]),
  );

  // =====================================================
  // LIVE REACTION POPUP — shown to both users in this chat
  // =====================================================

  useEffect(() => {
    const socket = getChatSocket();
    if (!socket) return undefined;

    const handleReactionUpdate = (payload) => {
      const reaction = payload?.reaction;
      const messageId = payload?.message_id ?? reaction?.message_id;
      if (!reaction || messageId == null) return;

      const targetMessage = messagesRef.current.find(
        (item) => !item?._dateSeparator && sameId(item?.id, messageId),
      );
      if (!targetMessage) return;

      const actor = reaction.actor || {};
      const isMe = sameId(actor.id, currentDbId);
      const popupActor = isMe
        ? {
            ...actor,
            name: user?.name || user?.username || "You",
            profile_photo: user?.profile_photo || actor.profile_photo || null,
          }
        : actor;

      setReactionToast({
        actor: popupActor,
        message: targetMessage,
        emoji: reaction.emoji || "❤️",
      });
    };

    const handleReactionDeleted = (payload) => {
      dispatch(chatReactionDeleted(payload));
      if (sameId(reactionToast?.message?.id, payload?.message_id)) {
        setReactionToast(null);
      }
    };
    socket.on("chat:reaction:update", handleReactionUpdate);
    socket.on("chat:reaction:deleted", handleReactionDeleted);
    return () => {
      socket.off("chat:reaction:update", handleReactionUpdate);
      socket.off("chat:reaction:deleted", handleReactionDeleted);
    };
  }, [currentDbId, user, dispatch, reactionToast]);

  useEffect(() => {
    if (!reactionToast) return undefined;

    if (reactionToastTimer.current) clearTimeout(reactionToastTimer.current);
    reactionToastOpacity.setValue(0);
    Animated.timing(reactionToastOpacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: Platform.OS !== "web",
    }).start();

    reactionToastTimer.current = setTimeout(() => {
      Animated.timing(reactionToastOpacity, {
        toValue: 0,
        duration: 650,
        useNativeDriver: Platform.OS !== "web",
      }).start(({ finished }) => {
        if (finished) setReactionToast(null);
      });
    }, 2600);

    return () => {
      if (reactionToastTimer.current) clearTimeout(reactionToastTimer.current);
    };
  }, [reactionToast, reactionToastOpacity]);

  useEffect(
    () => () => {
      if (reactionToastTimer.current) clearTimeout(reactionToastTimer.current);
    },
    [],
  );

  const showReactionPopup = useCallback(
    (message, reaction) => {
      if (!message || !reaction?.emoji) return;
      const actor = reaction.actor || {};
      const isMe = sameId(actor.id, currentDbId);
      setReactionToast({
        actor: isMe
          ? {
              ...actor,
              name: user?.name || user?.username || "You",
              profile_photo: user?.profile_photo || actor.profile_photo || null,
            }
          : actor,
        message,
        emoji: reaction.emoji,
      });
    },
    [currentDbId, user],
  );

  // =====================================================
  // AUTO SCROLL
  // =====================================================

  useEffect(() => {
    if (searchOpen && query) return;
    if (!didInitialScrollRef.current || isNearBottomRef.current) {
      const t = setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: didInitialScrollRef.current });
        didInitialScrollRef.current = true;
        isNearBottomRef.current = true;
        setShowLatestArrow(false);
      }, 100);
      return () => clearTimeout(t);
    }
  }, [messages.length, searchOpen, query]);

  return { togglePinMessage, showReactionPopup };
}
