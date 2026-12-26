import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  View,
  Text,
  Pressable,
  Image,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Keyboard,
  Share,
  Modal,
} from "react-native";

import { useCall } from "../../context/CallContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";

import { api, getSessionToken, absUrl } from "../../api/client";
import { EP } from "../../api/endpoints";
import { WS_BASE_URL } from "../../config";
import { getChatSocket } from "../../lib/socket/socketClient";
import { useAuth } from "../../context/AuthContext";

import {
  bumpConnectionActivity,
  clearUnreadCount,
} from "../../store/slices/connectionsSlice";

import { EMOJIS, seen } from "../../components/chat/chatUtils";

import ChatHeader from "../../components/chat/ChatHeader";
import ChatMessage from "../../components/chat/ChatMessage";
import ChatComposer from "../../components/chat/ChatComposer";
import PrivateChatCamera from "../../components/chat/PrivateChatCamera";
import { usePrivateChatMedia } from "./usePrivateChatMedia";
import ChatSkeleton from "../../components/chat/ChatSkeleton";

import { MediaSheet, MenuList } from "../../components/chat/ChatSheets";

import { chatController } from "../../store/controllers/chatController";
import {
  chatHistoryLoaded,
  chatMessageDeleted,
  chatPinUpdated,
  chatReactionDeleted,
  chatTypingUpdate,
  chatPresenceUpdate,
} from "../../store/slices/chatSlice";
import {
  selectAllConnections,
  selectChatByPeer,
  selectChatTyping,
  selectChatPresence,
  selectChatConnected,
} from "../../store/selectors";

// =====================================================
// ID HELPERS
// =====================================================
const EMPTY_ARRAY = [];
const EMPTY_PRESENCE = { online: false, lastSeen: null };

const getUserIds = (user) => {
  if (!user) return [];
  const values = [user.id, user.db_id, user.user_id, user.uid];
  return [
    ...new Set(
      values
        .filter((id) => id !== null && id !== undefined && id !== "")
        .map(String)
    ),
  ];
};

const getPrimaryUserId = (user) => {
  if (!user) return null;
  return user.user_id ?? user.id ?? user.db_id ?? user.uid ?? null;
};

/**
 * DB integer id (for socket messages, calls, Redux keys).
 * PREFER numeric fields first — `id` may be a string like "USR123".
 * Returns a finite Number or null.
 */
const getDbUserId = (user) => {
  if (!user) return null;

  const candidates = [
    user.db_id,
    user.numeric_id,
    user.user_id,
    user.id,
    user.uid,
  ];

  for (const candidate of candidates) {
    if (candidate === null || candidate === undefined || candidate === "") continue;
    const n = Number(candidate);
    if (Number.isFinite(n)) return n;
  }

  console.warn("🎯 peerForCall: could not resolve numeric id from peer:", user);
  return null;
};

const getMessageSenderIds = (message) => {
  if (!message) return [];
  const values = [
    message.sender_id,
    message.sender?.id,
    message.sender?.db_id,
    message.sender?.user_id,
    message.user_id,
    message.user?.id,
    message.user?.user_id,
  ];
  return [
    ...new Set(
      values
        .filter((id) => id !== null && id !== undefined && id !== "")
        .map(String)
    ),
  ];
};

const sameId = (a, b) => {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return String(a) === String(b);
};

const isMyMessage = (message, currentUserIds) => {
  if (!message || !currentUserIds?.length) return false;
  const senderIds = getMessageSenderIds(message);
  return senderIds.some((senderId) =>
    currentUserIds.some((myId) => sameId(senderId, myId))
  );
};

// =====================================================
// CHAT SCREEN
// =====================================================

export default function ChatScreen({ navigation, route }) {
  const { initiateCall } = useCall();
  const isFocused = useIsFocused();
  const { user } = useAuth();
  const dispatch = useDispatch();

  const currentUserIds = useMemo(() => getUserIds(user), [user]);
  const currentUserId = getPrimaryUserId(user);
  const currentDbId = getDbUserId(user);

  // =====================================================
  // PEER RESOLUTION (FIXED)
  // =====================================================

  // Connections list from Redux
  const connectionsList = useSelector(selectAllConnections) || EMPTY_ARRAY;

  // Route user ID (string or number, from any of the possible params)
  const routeUserId = useMemo(
    () =>
      route?.params?.userId ??
      route?.params?.user_id ??
      route?.params?.id ??
      null,
    [route?.params?.userId, route?.params?.user_id, route?.params?.id]
  );

  // Route param may be a real object OR a stringified object (web reload)
  const peerFromParam = useMemo(() => {
    const routeUser = route?.params?.user;

    if (routeUser && typeof routeUser === "object" && !Array.isArray(routeUser)) {
      return routeUser;
    }

    if (typeof routeUser === "string") {
      try {
        const parsed = JSON.parse(routeUser);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // not JSON — ignore
      }
    }

    return null;
  }, [route?.params?.user]);

  // Resolve peer from connections when no param object was passed
  const peerFromConnections = useMemo(() => {
    if (peerFromParam) return null;
    if (routeUserId == null) return null;
    if (!connectionsList.length) return null;

    return (
      connectionsList.find(
        (c) =>
          sameId(c?.id, routeUserId) ||
          sameId(c?.db_id, routeUserId) ||
          sameId(c?.user_id, routeUserId)
      ) || null
    );
  }, [peerFromParam, routeUserId, connectionsList]);

  // Single source of truth for peer
  const peer = useMemo(() => {
    if (peerFromParam) return peerFromParam;
    if (peerFromConnections) return peerFromConnections;
    if (routeUserId != null) return { user_id: String(routeUserId) };
    return {};
  }, [peerFromParam, peerFromConnections, routeUserId]);

  const peerId = getPrimaryUserId(peer);

  // =====================================================
  // PEER FOR CALL — FIXED
  // =====================================================
  const peerForCall = useMemo(() => {
    const rawPeer = peer && typeof peer === "object" ? peer : {};

    const candidates = [
      rawPeer.id,
      rawPeer.db_id,
      rawPeer.numeric_id,
      rawPeer.user_id,
    ];

    let numericPeerId = null;
    for (const candidate of candidates) {
      if (candidate === null || candidate === undefined || candidate === "") continue;
      const n = Number(candidate);
      if (Number.isFinite(n) && n > 0) {
        numericPeerId = n;
        break;
      }
    }

    if (numericPeerId === null) return null;

    return {
      id: numericPeerId,
      name: rawPeer.name || rawPeer.username || "User",
      photo: rawPeer.profile_photo || null,
    };
  }, [peer]);

  useEffect(() => {
    if (!peerForCall) {
      console.warn("🎯 peerForCall: invalid numeric id — call will fail", {
        peer,
        routeUserId,
      });
    }
  }, [peerForCall, peer, routeUserId]);

  // =====================================================
  // REDUX — Node chat state
  // =====================================================

  const peerNumericId = peerForCall?.id ?? null;

  const messages = useSelector((s) =>
    peerNumericId ? selectChatByPeer(s, peerNumericId) : EMPTY_ARRAY
  );
  const pinnedMessages = useMemo(
    () =>
      messages
        .filter((message) => message?.is_pinned && !message?.is_deleted)
        .sort((a, b) => new Date(b.pinned_at || b.created_at || 0).getTime() - new Date(a.pinned_at || a.created_at || 0).getTime()),
    [messages]
  );
  // O(1) reply lookup instead of scanning every message for every row
  const messagesById = useMemo(
    () => new Map(messages.map((m) => [String(m.id), m])),
    [messages]
  );
  const latestPinnedMessage = pinnedMessages[0] || null;

  const typing = useSelector((s) =>
    peerNumericId ? selectChatTyping(s, peerNumericId) : false
  );
  const presence = useSelector((s) =>
    peerNumericId ? selectChatPresence(s, peerNumericId) : EMPTY_PRESENCE
  );
  const wsConnected = useSelector(selectChatConnected);

  const online = presence.online;
  const lastSeen = presence.lastSeen;

  // =====================================================
  // LOCAL STATE
  // =====================================================

  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [selectedMessages, setSelectedMessages] = useState([]);
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);
  const isSelectionMode = selectedMessages.length > 0;
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const deletingMessageIdsRef = useRef(new Set());
  const [reactionToast, setReactionToast] = useState(null);
  const [reactionPickerActive, setReactionPickerActive] = useState(false);
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState(null);
  const [reactionPickerDismissSignal, setReactionPickerDismissSignal] = useState(0);
  const reactionToastOpacity = useRef(new Animated.Value(0)).current;
  const reactionToastTimer = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const [attachOpen, setAttachOpen] = useState(false);
  const [privateCameraOpen, setPrivateCameraOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiPanelAbove, setEmojiPanelAbove] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [muted, setMuted] = useState(false);
  const [shareTyping, setShareTyping] = useState(true);

  // =====================================================
  // REFS
  // =====================================================

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const typingOn = useRef(false);
  const presenceSocketRef = useRef(null);
  const presencePingRef = useRef(null);
  const presenceReconnectRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const didInitialScrollRef = useRef(false);
  const [showLatestArrow, setShowLatestArrow] = useState(false);
  const [deleteConfirmMessage, setDeleteConfirmMessage] = useState(null);
  const [pinnedListVisible, setPinnedListVisible] = useState(false);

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
              `${EP.chatHistory(encodeURIComponent(String(peerId)))}?limit=${pageSize}&offset=${offset}`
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
              })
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
    }, [peerNumericId, peerId, dispatch])
  );

  const togglePinMessage = useCallback(async (message) => {
    if (!message?.id) return;
    const wasPinned = !!message.is_pinned;
    try {
      const result = await api(
        wasPinned ? EP.chatUnpin(message.id) : EP.chatPin(message.id),
        { method: wasPinned ? "DELETE" : "POST" }
      );
      if (result?.success !== true) {
        throw new Error(result?.detail || result?.message || "Pin update failed");
      }
      dispatch(chatPinUpdated({ message_id: message.id, is_pinned: !wasPinned }));
    } catch (pinError) {
      Alert.alert("Pin error", pinError?.message || "Could not update pinned message.");
    }
  }, [dispatch]);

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
                dispatch(chatMessageDeleted({
                  peerId: peerNumericId,
                  message_id: payload.message_id,
                }));
                return;
              }
              if (payload.type === "message_pinned" || payload.type === "message_unpinned") {
                dispatch(chatPinUpdated({
                  message_id: payload.message_id,
                  is_pinned: payload.type === "message_pinned",
                }));
                return;
              }
              if (Number(payload.user_id) !== Number(peerNumericId)) return;

              if (payload.type === "presence") {
                dispatch(
                  chatPresenceUpdate({
                    userId: payload.user_id,
                    online: payload.online === true,
                    lastSeen: payload.last_seen || null,
                  })
                );
              } else if (payload.type === "typing") {
                dispatch(
                  chatTypingUpdate({
                    userId: payload.user_id,
                    isTyping: payload.typing === true,
                  })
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
    }, [peerNumericId, dispatch])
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
        (item) => !item?._dateSeparator && sameId(item?.id, messageId)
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

  useEffect(() => () => {
    if (reactionToastTimer.current) clearTimeout(reactionToastTimer.current);
  }, []);

  const showReactionPopup = useCallback((message, reaction) => {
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
  }, [currentDbId, user]);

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

  // =====================================================
  // CLEANUP
  // =====================================================

  useEffect(() => {
    return () => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, []);

  // =====================================================
  // TYPING
  // =====================================================

  const sendTyping = useCallback(
    (enabled) => {
      if (!shareTyping) return;
      if (!peerNumericId) return;
      const socket = presenceSocketRef.current;
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "typing", typing: !!enabled }));
      }
    },
    [shareTyping, peerNumericId]
  );

  const onChange = useCallback(
    (value) => {
      setText(value);
      if (!peerNumericId) return;

      if (value && !typingOn.current) {
        typingOn.current = true;
        sendTyping(true);
      }

      if (typingTimer.current) clearTimeout(typingTimer.current);

      typingTimer.current = setTimeout(() => {
        if (typingOn.current) {
          typingOn.current = false;
          sendTyping(false);
        }
        typingTimer.current = null;
      }, 2000);
    },
    [peerNumericId, sendTyping]
  );

  // =====================================================
  // SEND MESSAGE
  // =====================================================

  const send = useCallback(
    async (file) => {
      const body = text.trim();
      if ((!body && !file) || sending) return;

      if (!currentDbId) {
        Alert.alert("Auth error", "Please log in again.");
        return;
      }

      if (!peerNumericId) {
        Alert.alert("Chat error", "Receiver ID is missing.");
        return;
      }

      if (wsConnected === false) {
        Alert.alert("Offline", "Connecting to chat server… please retry.");
        return;
      }

      // EDIT EXISTING TEXT MESSAGE
      if (editingMessage) {
        if (file || !body) return;

        setSending(true);
        try {
          const result = await chatController.editMessage({
            peerId: peerNumericId,
            messageId: editingMessage.id,
            content: body,
          });

          if (!result?.success) {
            throw new Error(result?.error || "Message update failed");
          }

          setText("");
          setEditingMessage(null);
          setReplyingTo(null);
          typingOn.current = false;
          sendTyping(false);
        } catch (e) {
          Alert.alert("Edit failed", e.message || "Could not update message");
        } finally {
          setSending(false);
        }
        return;
      }

      const replyId =
        replyingTo?.id && !String(replyingTo.id).startsWith("tmp")
          ? String(replyingTo.id)
          : undefined;

      setSending(true);
      setEmojiOpen(false);

      try {
        if (file) {
          const formData = new FormData();

          if (Platform.OS === "web") {
            const response = await fetch(file.uri);
            const blob = await response.blob();
            formData.append(
              "file",
              new File([blob], file.name || "upload.bin", {
                type: file.type || blob.type || "application/octet-stream",
              })
            );
          } else {
            formData.append("file", file);
          }

          const upload = await api(EP.chatUpload, {
            method: "POST",
            form: formData,
          });

          if (!upload?.success || !upload?.media_url || !upload?.media_type) {
            throw new Error("Upload failed");
          }

          const sent = await chatController.sendMessage({
            peerId: peerNumericId,
            content: body || file.name || "",
            mediaUrl: upload.media_url,
            mediaType: upload.media_type,
            replyToMessageId: replyId,
          });
          if (!sent?.success) {
            throw new Error(sent?.error || "Message was not saved");
          }
        } else {
          const sent = await chatController.sendMessage({
            peerId: peerNumericId,
            content: body,
            replyToMessageId: replyId,
          });
          if (!sent?.success) {
            throw new Error(sent?.error || "Message was not saved");
          }
        }

        setText("");
        setReplyingTo(null);
        typingOn.current = false;
        sendTyping(false);

        dispatch(
          bumpConnectionActivity({
            userId: peerNumericId,
            lastMessageAt: new Date().toISOString(),
          })
        );
      } catch (e) {
        Alert.alert("Not sent", e.message || "Could not send");
      } finally {
        setSending(false);
      }
    },
    [
      text,
      sending,
      currentDbId,
      peerNumericId,
      wsConnected,
      replyingTo,
      editingMessage,
      sendTyping,
      dispatch,
    ]
  );


  const media = usePrivateChatMedia({
    uploadAndSend: (file) => send(file),
    closeAttach: () => setAttachOpen(false),
  });

  // =====================================================
  // SELECTION
  // =====================================================

  const toggleMessageSelection = useCallback((message) => {
    setSelectedMessages((previous) => {
      const exists = previous.some((item) => sameId(item.id, message.id));
      if (exists) {
        return previous.filter((item) => !sameId(item.id, message.id));
      }
      return [...previous, message];
    });
  }, []);

  // =====================================================
  // DELETE
  // =====================================================

  const del = useCallback((message) => {
    if (!message?.id) return;
    // Delete me is available for both sent and received messages.
    // Delete everyone remains restricted to messages sent by this account.
    setDeleteConfirmMessage(message);
  }, []);

  const confirmDeleteMe = useCallback(() => {
    const message = deleteConfirmMessage;
    if (!message?.id) return;

    // Delete me is a local-only action: remove this message from the
    // current user's chat state without calling the server or notifying
    // the other participant.
    dispatch(chatMessageDeleted({
      peerId: peerNumericId,
      message_id: message.id,
    }));
    setDeleteConfirmMessage(null);
  }, [deleteConfirmMessage, peerNumericId, dispatch]);

  const confirmDeleteEveryone = useCallback(async () => {
    const message = deleteConfirmMessage;
    if (!message?.id) return;
    const messageKey = String(message.id);
    if (deletingMessageIdsRef.current.has(messageKey)) return;
    deletingMessageIdsRef.current.add(messageKey);
    setDeleteConfirmMessage(null);
    try {
      const result = await api(EP.chatDelete(message.id), { method: "POST" });
      if (result?.success !== true) {
        throw new Error(result?.message || "Server could not delete this message.");
      }
      // Remove from the visible chat immediately. Do not reload the list here:
      // a concurrent cached history refresh can briefly bring the old item back.
      dispatch(chatMessageDeleted({
        peerId: peerNumericId,
        message_id: message.id,
      }));
    } catch (e) {
      Alert.alert("Delete failed", e?.message || "Message delete nahi ho paya. Internet connection check karke dobara try karein.");
    } finally {
      deletingMessageIdsRef.current.delete(messageKey);
    }
  }, [deleteConfirmMessage, peerNumericId, messages, dispatch]);

  // =====================================================
  // CLOSE MENUS
  // =====================================================

  const closeAll = useCallback(() => {
    setAttachOpen(false);
    setMenuOpen(false);
  }, []);

  // =====================================================
  // SEARCH / FILTER
  // =====================================================

  const displayMessages = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? messages.filter((m) => (m.content || "").toLowerCase().includes(q))
      : messages;

    const out = [];
    let prevDay = "";

    filtered.forEach((m) => {
      const d = m.created_at ? new Date(m.created_at) : null;
      const key = d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : "unknown";
      if (key !== prevDay) {
        out.push({
          _dateSeparator: true,
          id: `date-${key}`,
          label: formatDateLabel(m.created_at),
        });
        prevDay = key;
      }
      out.push(m);
    });

    return out;
  }, [messages, query]);

  const jumpToMessage = useCallback(
    (targetMessage) => {
      const targetId = String(targetMessage?.id ?? "");
      if (!targetId) return;

      const index = displayMessages.findIndex(
        (item) => !item._dateSeparator && String(item.id) === targetId
      );
      if (index < 0) return;

      setHighlightedMessageId(targetId);

      // Wait for the list to finish layout, then center the selected message
      // in the visible chat viewport (not at the top edge).
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          listRef.current?.scrollToIndex({
            index,
            animated: true,
            viewPosition: 0.5,
            viewOffset: 0,
          });
        });
      });

      setTimeout(() => setHighlightedMessageId(null), 2200);
    },
    [displayMessages]
  );

  useEffect(() => {
    const targetId = route?.params?.targetMessageId;
    if (!targetId || !displayMessages.length) return;
    const target = displayMessages.find(
      (item) => !item._dateSeparator && String(item.id) === String(targetId)
    );
    if (!target) return;
    jumpToMessage(target);
    const reactionNotificationId = route?.params?.reactionNotificationId;
    if (reactionNotificationId) {
      chatController.markReactionNotificationRead(reactionNotificationId);
      navigation.setParams({ reactionNotificationId: undefined });
    }
    navigation.setParams({ targetMessageId: undefined });
  }, [route?.params?.targetMessageId, displayMessages, jumpToMessage, navigation]);


  // =====================================================
  // STABLE ROW CALLBACKS (keeps memoized ChatMessage rows from re-rendering)
  // =====================================================

  const jumpRef = useRef(jumpToMessage);
  jumpRef.current = jumpToMessage;
  const onRowJump = useCallback((target) => jumpRef.current(target), []);

  const onRowReply = useCallback((replyMessage) => {
    setReplyingTo(replyMessage);
    setEmojiOpen(false);
    inputRef.current?.focus();
  }, []);

  const onRowEdit = useCallback((message) => {
    setEditingMessage(message);
    setReplyingTo(null);
    setText(message.content || "");
    setEmojiOpen(false);
    inputRef.current?.focus();
  }, []);

  const onRowReact = useCallback((targetMessage, emoji) => {
    chatController.sendReaction({
      peerId: peerNumericId,
      messageId: targetMessage?.id,
      emoji,
    }).then((result) => {
      if (!result?.success) {
        console.warn("[chat] reaction save failed:", result?.error);
      }
    });
  }, [peerNumericId]);

  const onRowPickerOpen = useCallback((message) => {
    setReactionPickerMessageId(String(message.id));
    setReactionPickerActive(true);
  }, []);

  const onRowPickerClose = useCallback(() => {
    setReactionPickerActive(false);
    setReactionPickerMessageId(null);
  }, []);

  // =====================================================
  // UI HELPERS
  // =====================================================

  const name = peer.name || peer.username || "Chat";
  const status = error
    ? ""
    : typing
      ? "typing…"
      : online
        ? "Online"
        : seen(lastSeen).replace(/^Last seen\s*/, "");
  const live = !error && (typing || online);

  const canSend = text.trim().length > 0 && !sending && wsConnected;

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <SafeAreaView className="flex-1 bg-[#000000]">
      <ChatHeader
        peer={peer}
        name={name}
        status={status}
        live={live}
        online={online}
        error={error}
        searchOpen={searchOpen}
        query={query}
        setQuery={setQuery}
        setSearchOpen={setSearchOpen}
        onMenu={() => {
          setAttachOpen(false);
          setMenuOpen((v) => !v);
        }}
        onCouple={() => navigation.navigate("CoupleChat", { user: peer })}
        onBack={() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.navigate("Tabs");
        }}
        onProfile={() => navigation.navigate("UserProfile", { userId: peerId })}
        onCallHistory={() =>
          navigation.navigate("CallHistory", { peerId })
        }
      />

      {error ? (
        <View className="flex-row items-center px-4 py-2.5 bg-danger/10 border-b border-danger/20">
          <Ionicons name="cloud-offline-outline" size={16} color="#ff6b6b" />
          <Text className="text-danger text-xs flex-1 mx-2.5" numberOfLines={2}>
            {error}
          </Text>
        </View>
      ) : null}

      {latestPinnedMessage ? (
        <Pressable
          onPress={() => {
            if (pinnedMessages.length > 1) setPinnedListVisible(true);
            else jumpToMessage(latestPinnedMessage);
          }}
          android_ripple={{ color: "rgba(255,255,255,0.10)" }}
          style={{ flexShrink: 0, marginHorizontal: 12, marginTop: -12, marginBottom: 6, paddingHorizontal: 13, paddingVertical: 10, minHeight: 54, borderRadius: 12, backgroundColor: "#202124", borderLeftWidth: 3, borderLeftColor: "#B8B8B8", flexDirection: "row", alignItems: "center" }}
        >
          <Ionicons name="pin" size={18} color="#E0E0E0" />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={{ color: "#BDBDBD", fontSize: 10, fontWeight: "700", letterSpacing: 0.4 }}>PINNED MESSAGE</Text>
            <Text numberOfLines={1} style={{ color: "#FFFFFF", fontSize: 13, marginTop: 3 }}>
              {latestPinnedMessage.content || (latestPinnedMessage.media_type ? latestPinnedMessage.media_type + " message" : "Message")}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#A0A0A0" />
        </Pressable>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >

        {loading && messages.length === 0 ? (
          <ChatSkeleton isCouple={false} />
        ) : (
          <FlatList
            ref={listRef}
            style={{ flex: 1, zIndex: 0, elevation: 0 }}
            removeClippedSubviews={false}
            data={displayMessages}
            keyExtractor={(m, i) => String(m.id ?? `row-${i}`)}
            initialNumToRender={15}
            maxToRenderPerBatch={10}
            windowSize={7}
            showsVerticalScrollIndicator={false}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              listRef.current?.scrollToOffset({
                offset: averageItemLength * index,
                animated: false,
              });

              setTimeout(() => {
                listRef.current?.scrollToIndex({
                  index,
                  animated: true,
                  viewPosition: 0.5,
                  viewOffset: 0,
                });
              }, 350);
            }}
            keyboardShouldPersistTaps="handled"
            onScroll={(event) => {
              const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
              const distanceFromBottom =
                contentSize.height - (contentOffset.y + layoutMeasurement.height);
              const nearBottom = distanceFromBottom < 100;
              isNearBottomRef.current = nearBottom;
              setShowLatestArrow(!nearBottom && messages.length > 0);
            }}
            onContentSizeChange={() => {
              if (!didInitialScrollRef.current) {
                requestAnimationFrame(() => {
                  listRef.current?.scrollToEnd({ animated: false });
                  didInitialScrollRef.current = true;
                  isNearBottomRef.current = true;
                  setShowLatestArrow(false);
                });
              }
            }}
            onScrollBeginDrag={() => {
              closeAll();
              Keyboard.dismiss();
            }}
            contentContainerClassName="px-3.5 pb-3 gap-1.5"
            ListHeaderComponent={
              <View>
                <ChatMessage.Header peer={peer} name={name} />
              </View>
            }
            ListEmptyComponent={
              query ? (
                <Text className="text-[#8493ab] text-center mt-10 text-[13px]">
                  No messages match "{query}"
                </Text>
              ) : null
            }
            renderItem={({ item: message }) => {
              if (message._dateSeparator) {
                return <ChatMessage.DateSeparator label={message.label} />;
              }

              const isMine = isMyMessage(message, currentUserIds);

              return (
                <View
                  style={{
                    width: "100%",
                    zIndex: reactionPickerMessageId === String(message.id) ? 1000 : 0,
                    elevation: reactionPickerMessageId === String(message.id) ? 20 : 0,
                    flexDirection: "row",
                    justifyContent: isMine ? "flex-end" : "flex-start",
                    alignItems: "flex-end",
                  }}
                >
                  <ChatMessage
                    message={message}
                    me={user}
                    peerName={peer?.name || peer?.username || "Chat"}
                    isMine={isMine}
                    replyMessage={
                      message.reply_to_message_id != null
                        ? messagesById.get(String(message.reply_to_message_id))
                        : undefined
                    }
                    onJumpToMessage={onRowJump}
                    highlighted={String(message.id) === highlightedMessageId}
                    onDelete={del}
                    onPin={togglePinMessage}
                    onReply={onRowReply}
                    onEdit={onRowEdit}
                    onReact={onRowReact}
                    onReactionPress={showReactionPopup}
                    onReactionPickerOpen={onRowPickerOpen}
                    onReactionPickerClose={onRowPickerClose}
                    reactionPickerDismissSignal={reactionPickerDismissSignal}
                    onSelect={toggleMessageSelection}
                    isSelected={selectedMessages.some((item) =>
                      sameId(item.id, message.id)
                    )}
                    isSelectionMode={isSelectionMode}
                  />
                </View>
              );
            }}
          />
        )}

        {reactionPickerActive ? (
          <Pressable
            onPress={() => {
              setReactionPickerActive(false);
              setReactionPickerDismissSignal((value) => value + 1);
            }}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 0,
              elevation: 0,
            }}
          />
        ) : null}

        {!searchOpen ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 150,
              zIndex: 10,
            }}
          >
            <LinearGradient
              colors={["rgba(0,0,0,0.88)", "rgba(0,0,0,0.52)", "rgba(0,0,0,0)"]}
              locations={[0, 0.48, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ flex: 1 }}
            />
          </View>
        ) : null}

        {showLatestArrow && !searchOpen ? (
          <Pressable
            onPress={() => {
              listRef.current?.scrollToEnd({ animated: true });
              isNearBottomRef.current = true;
              setShowLatestArrow(false);
            }}
            accessibilityRole="button"
            accessibilityLabel="Jump to latest message"
            className="absolute right-5 bottom-[88px] p-2 items-center justify-center"
          >
            <Ionicons name="arrow-down" size={27} color="#ffffff" />
          </Pressable>
        ) : null}

        {typing && !error ? <ChatMessage.TypingIndicator /> : null}

        {emojiOpen && emojiPanelAbove ? (
          <ChatMessage.EmojiPicker
            emojis={EMOJIS}
            onPick={(emoji) => setText((prev) => prev + emoji)}
            onClose={() => setEmojiOpen(false)}
            onSwapPosition={() => setEmojiPanelAbove(false)}
          />
        ) : null}

        {reactionToast ? (
          <Animated.View
            pointerEvents="box-none"
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              bottom: 78,
              alignItems: "center",
              opacity: reactionToastOpacity,
              zIndex: 30,
              elevation: 12,
            }}
          >
            <View
              style={{
                maxWidth: "94%",
                minWidth: 220,
                paddingHorizontal: 11,
                paddingVertical: 9,
                borderRadius: 24,
                backgroundColor: "rgba(41,43,50,0.82)",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {reactionToast.actor?.profile_photo ? (
                  <Image
                    source={{ uri: absUrl(reactionToast.actor.profile_photo) }}
                    style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#454B5B" }}
                  />
                ) : (
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#454B5B", alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>
                      {String(reactionToast.actor?.name || reactionToast.actor?.username || "?").slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
                <Text numberOfLines={1} style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700", flexShrink: 1 }}>
                  {reactionToast.actor?.name || reactionToast.actor?.username || "Someone"}
                </Text>
                <Pressable
                  onPress={async () => {
                    const result = await chatController.deleteReaction({
                      peerId: peerNumericId,
                      messageId: reactionToast.message?.id,
                    });
                    if (!result?.success) {
                      console.warn("[chat] reaction delete failed:", result?.error);
                    } else {
                      dispatch(chatReactionDeleted({
                        message_id: reactionToast.message?.id,
                        reaction_id: result?.data?.reaction_id ?? result?.data?.id,
                        actor_id: reactionToast.actor?.id,
                      }));
                      setReactionToast(null);
                    }
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove reaction"
                >
                  <Text style={{ fontSize: 23 }}>{reactionToast.emoji}</Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 5, marginLeft: 40, gap: 8 }}>
                <Text numberOfLines={2} style={{ color: "#E6E8ED", fontSize: 12, flex: 1 }}>
                  {reactionToast.message?.content || (reactionToast.message?.media_type === "image" ? "Photo" : reactionToast.message?.media_type === "video" ? "Video" : "Message")}
                </Text>
                {reactionToast.message?.created_at ? (
                  <Text style={{ color: "#AEB4C0", fontSize: 10, flexShrink: 0 }}>
                    {new Date(reactionToast.message.created_at).toLocaleTimeString("en-IN", {
                      hour: "numeric",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </Text>
                ) : null}
              </View>
            </View>
          </Animated.View>
        ) : null}

        <ChatComposer
          text={text}
          editingMessage={editingMessage}
          onCancelEdit={() => {
            setEditingMessage(null);
            setText("");
          }}
          replyingTo={replyingTo}
          replyingToName={
            replyingTo
              ? isMyMessage(replyingTo, currentUserIds)
                ? "You"
                : name
              : ""
          }
          inputRef={inputRef}
          onCancelReply={() => setReplyingTo(null)}
          onChange={onChange}
          onSend={() => send()}
          canSend={canSend}
          sending={sending}
          emojiOpen={emojiOpen}
          attachOpen={attachOpen}
          onToggleEmoji={() => {
            closeAll();
            Keyboard.dismiss();
            setEmojiOpen((v) => !v);
          }}
          onToggleAttach={() => {
            setMenuOpen(false);
            Keyboard.dismiss();
            setEmojiOpen(false);
            setAttachOpen(true);
          }}
          onCloseAttach={() => setAttachOpen(false)}
          onCamera={() => {
            setAttachOpen(false);
            setPrivateCameraOpen(true);
          }}
          onPickMedia={media.pickMedia}
          onPickDocument={media.pickDocument}
          onPickAudio={media.pickAudio}
          recording={media.recording}
          recMs={media.recMs}
          onStartRec={media.startRec}
          onStopRec={media.stopRec}
        />

        {emojiOpen && !emojiPanelAbove ? (
          <ChatMessage.EmojiPicker
            emojis={EMOJIS}
            onPick={(emoji) => setText((prev) => prev + emoji)}
            onClose={() => setEmojiOpen(false)}
            onSwapPosition={() => setEmojiPanelAbove(true)}
          />
        ) : null}
      </KeyboardAvoidingView>

      <PrivateChatCamera
        visible={privateCameraOpen}
        onClose={() => setPrivateCameraOpen(false)}
        onCapture={(file) => send(file)}
      />

      {menuOpen ? (
        <>
          <Pressable className="absolute inset-0" onPress={closeAll} />
          <MenuList
            muted={muted}
            setMuted={setMuted}
            closeAll={closeAll}
            name={name}
            peer={peer}
            onSearch={() => {
              closeAll();
              setSearchOpen(true);
            }}
            onMedia={() => {
              closeAll();
              setMediaOpen(true);
            }}
            onShareContact={async () => {
              closeAll();
              try {
                await Share.share({
                  message: `${name}${peer?.username ? " (@" + peer.username + ")" : ""} on UtaNexa`,
                });
              } catch { }
            }}
            onExportChat={async () => {
              closeAll();
              const exportText = (messages || []).map((m) => {
                const stamp = m.created_at ? new Date(m.created_at).toLocaleString() : "";
                const sender = isMyMessage(m, currentUserIds) ? "You" : name;
                return `[${stamp}] ${sender}: ${m.content || (m.media_type ? "[" + m.media_type + "] " + (m.media_url || "") : "")}`;
              }).join("\\n");
              try {
                await Share.share({
                  title: `UtaNexa chat with ${name}`,
                  message: exportText || "No messages to export.",
                });
              } catch { }
            }}
            onClearChat={() => {
              closeAll();
              Alert.alert(
                "Clear chat",
                "Chat clearing is not connected to a supported server action yet. Your messages have not been deleted."
              );
            }}
            onBlock={() => {
              closeAll();
              Alert.alert(
                "Block user",
                "Blocking is not connected to a supported server action yet. This user has not been blocked."
              );
            }}
          />
        </>
      ) : null}
      <Modal
        visible={pinnedListVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPinnedListVisible(false)}
      >
        <Pressable
          onPress={() => setPinnedListVisible(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.58)", justifyContent: "center", paddingHorizontal: 22 }}
        >
          <Pressable
            onPress={() => { }}
            style={{ width: "100%", maxHeight: "70%", borderRadius: 16, backgroundColor: "#1A1B1F", paddingTop: 15, paddingBottom: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
                <Ionicons name="pin" size={18} color="#E0E0E0" />
                <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>Pinned messages ({pinnedMessages.length})</Text>
              </View>
              <Pressable onPress={() => setPinnedListVisible(false)} hitSlop={10} style={{ padding: 3 }}>
                <Ionicons name="close" size={22} color="#D0D0D0" />
              </Pressable>
            </View>
            <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.08)" }} />
            <FlatList
              data={pinnedMessages}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item, index }) => (
                <Pressable
                  onPress={() => {
                    setPinnedListVisible(false);
                    requestAnimationFrame(() => jumpToMessage(item));
                  }}
                  android_ripple={{ color: "rgba(255,255,255,0.08)" }}
                  style={{ minHeight: 58, paddingHorizontal: 16, paddingVertical: 11, flexDirection: "row", alignItems: "center", borderBottomWidth: index === pinnedMessages.length - 1 ? 0 : 1, borderBottomColor: "rgba(255,255,255,0.06)" }}
                >
                  <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center", marginRight: 11 }}>
                    <Ionicons name="pin" size={15} color="#D8D8D8" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={2} style={{ color: "#F2F2F2", fontSize: 14 }}>
                      {item.content || (item.media_type ? item.media_type + " message" : "Message")}
                    </Text>
                    <Text style={{ color: "#999999", fontSize: 11, marginTop: 4 }}>
                      {item.created_at ? new Date(item.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) : "Pinned message"}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#999999" />
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
      <Modal
        visible={!!deleteConfirmMessage}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDeleteConfirmMessage(null)}
      >
        <Pressable
          onPress={() => setDeleteConfirmMessage(null)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.48)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 }}
        >
          <Pressable
            onPress={() => { }}
            style={{ width: "100%", maxWidth: 320, paddingHorizontal: 18, paddingTop: 13, paddingBottom: 10, borderRadius: 16, backgroundColor: "#17191D" }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 9 }}>
              <Text style={{ color: "#F2F2F2", fontSize: 17, fontWeight: "600" }}>Delete message?</Text>
              <Pressable onPress={() => setDeleteConfirmMessage(null)} hitSlop={10} style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="close-circle" size={27} color="#D8DCE3" />
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 }}>
              <Pressable onPress={confirmDeleteMe} style={{ flex: 1, minHeight: 42, justifyContent: "center", alignItems: "center", borderRadius: 10, backgroundColor: "rgba(255,255,255,0.07)" }}>
                <Text style={{ color: "#E5E5E5", fontSize: 14, fontWeight: "500" }}>Delete me</Text>
              </Pressable>
              {isMyMessage(deleteConfirmMessage, currentUserIds) ? (
                <Pressable onPress={confirmDeleteEveryone} style={{ flex: 1, minHeight: 42, justifyContent: "center", alignItems: "center", borderRadius: 10, backgroundColor: "rgba(255,255,255,0.07)" }}>
                  <Text style={{ color: "#E5E5E5", fontSize: 14, fontWeight: "500" }}>Delete everyone</Text>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <MediaSheet
        visible={mediaOpen}
        onClose={() => setMediaOpen(false)}
        messages={messages}
      />
    </SafeAreaView>
  );
}

// =====================================================
// UTIL
// =====================================================

function formatDateLabel(iso) {
  if (!iso) return "Earlier";
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z");
  if (isNaN(d)) return "Earlier";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(d, today)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}