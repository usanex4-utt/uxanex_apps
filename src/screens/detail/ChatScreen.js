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
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Keyboard,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  useFocusEffect,
  useIsFocused,
} from "@react-navigation/native";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useDispatch } from "react-redux";
import {
  bumpConnectionActivity,
  clearUnreadCount,
} from "../../store/slices/connectionsSlice";
import { EMOJIS, seen } from "../../components/chat/chatUtils";

import ChatHeader from "../../components/chat/ChatHeader";
import ChatMessage from "../../components/chat/ChatMessage";
import ChatComposer from "../../components/chat/ChatComposer";
import ChatSkeleton from "../../components/chat/ChatSkeleton";

import {
  CallSheet,
  PrivacySheet,
  MediaSheet,
  MenuList,
} from "../../components/chat/ChatSheets";

import { useChatSocket } from "./chat/useChatSocket";
import { useChatMedia } from "./chat/useChatMedia";
import { useChatMessageList } from "./chat/useChatMessageList";

// =====================================================
// ID HELPERS
// =====================================================

const getUserIds = (user) => {
  if (!user) return [];

  const values = [
    user.id,
    user.db_id,
    user.user_id,
    user.uid,
  ];

  return [
    ...new Set(
      values
        .filter(
          (id) =>
            id !== null &&
            id !== undefined &&
            id !== ""
        )
        .map(String)
    ),
  ];
};

const getPrimaryUserId = (user) => {
  if (!user) return null;

  return (
    user.user_id ??
    user.id ??
    user.db_id ??
    user.uid ??
    null
  );
};

const getMessageSenderIds = (message) => {
  if (!message) return [];

  const values = [
    message.sender_id,
    message.sender?.id,
    message.sender?.db_id,
    message.sender?.user_id,
    message.sender?.uid,
    message.user_id,
    message.user?.id,
    message.user?.user_id,
  ];

  return [
    ...new Set(
      values
        .filter(
          (id) =>
            id !== null &&
            id !== undefined &&
            id !== ""
        )
        .map(String)
    ),
  ];
};
// App-level chat messages cache
const CHAT_MESSAGES_CACHE = new Map();
const sameId = (a, b) => {
  if (
    a === null ||
    a === undefined ||
    b === null ||
    b === undefined
  ) {
    return false;
  }

  return String(a) === String(b);
};

const isMyMessage = (message, currentUserIds) => {
  if (!message || !currentUserIds?.length) {
    return false;
  }

  const senderIds = getMessageSenderIds(message);

  return senderIds.some((senderId) =>
    currentUserIds.some((myId) =>
      sameId(senderId, myId)
    )
  );
};

// =====================================================
// NOTIFICATION HELPER
// =====================================================

const notifyIncomingMessage = (incoming, peer) => {
  try {
    const emitter = global.chatNotificationEmitter;

    if (!emitter || typeof emitter.notify !== "function") {
      return;
    }

    const senderName =
      peer?.name ||
      peer?.username ||
      incoming?.sender?.name ||
      incoming?.sender?.username ||
      "New Message";

    let messageText = incoming?.content || "";

    if (!messageText.trim()) {
      if (incoming?.media_type === "image") {
        messageText = "📷 Photo";
      } else if (incoming?.media_type === "video") {
        messageText = "🎥 Video";
      } else if (incoming?.media_type === "audio") {
        messageText = "🎵 Audio";
      } else if (incoming?.media_type === "document") {
        messageText = "📎 Document";
      } else if (incoming?.media_url) {
        messageText = "📎 Media";
      } else {
        messageText = "Sent you a message";
      }
    }

    emitter.notify({
      type: "chat",
      senderName,
      message: messageText,
      peer,
      messageId: incoming?.id,
    });
  } catch (error) {
    console.warn(
      "Chat notification error:",
      error?.message || error
    );
  }
};

// =====================================================
// CHAT SCREEN
// =====================================================

export default function ChatScreen({ navigation, route }) {
  const isFocused = useIsFocused();

  const [peer, setPeer] = useState(() => {
    if (route.params?.user) {
      return route.params.user;
    }

    if (route.params?.user_id) {
      return { user_id: String(route.params.user_id) };
    }

    return {};
  });

  const { user } = useAuth();
  const dispatch = useDispatch();

  const currentUserIds = useMemo(
    () => getUserIds(user),
    [user]
  );

  const currentUserId = getPrimaryUserId(user);
  const peerId = getPrimaryUserId(peer);
  const activePeerIdRef = useRef(
  route.params?.user_id ??
  getPrimaryUserId(route.params?.user) ??
  peerId
);

activePeerIdRef.current =
  route.params?.user_id ??
  getPrimaryUserId(route.params?.user) ??
  peerId;

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [selectedMessages, setSelectedMessages] = useState([]);

  const isSelectionMode = selectedMessages.length > 0;

  const [error, setError] = useState("");

  const [online, setOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);
  const [typing, setTyping] = useState(false);
    // Update chat when another person is selected
  useEffect(() => {
    const nextPeer = route.params?.user
      ? route.params.user
      : route.params?.user_id
        ? { user_id: route.params.user_id }
        : null;

    if (!nextPeer) return;

    setPeer(nextPeer);

const nextPeerId =
  route.params?.user_id ?? getPrimaryUserId(nextPeer);

const cacheKey =
  nextPeerId != null ? String(nextPeerId) : null;

const hasCachedMessages =
  cacheKey != null && CHAT_MESSAGES_CACHE.has(cacheKey);

setMessages(
  hasCachedMessages
    ? CHAT_MESSAGES_CACHE.get(cacheKey)
    : []
);

setLoading(!hasCachedMessages);
        setError("");
    setOnline(false);
    setLastSeen(null);
    setTyping(false);
  }, [route.params?.user, route.params?.user_id]);

  useEffect(() => {
    if (peerId == null) return;

    const key = String(peerId);

    CHAT_MESSAGES_CACHE.set(key, messages);

    if (CHAT_MESSAGES_CACHE.size > 20) {
      const oldestKey = CHAT_MESSAGES_CACHE.keys().next().value;
      CHAT_MESSAGES_CACHE.delete(oldestKey);
    }
  }, [peerId, messages]);
  const [sending, setSending] = useState(false);

  const [attachOpen, setAttachOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const [callOpen, setCallOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);

  const [emojiOpen, setEmojiOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [muted, setMuted] = useState(false);
  const [shareTyping, setShareTyping] = useState(true);

  const listRef = useRef(null);
  const inputRef = useRef(null);

  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);

  const shareTypingRef = useRef(shareTyping);
  shareTypingRef.current = shareTyping;

  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  const notifiedMessageIds = useRef(new Set());

  const closeAll = useCallback(() => {
    setAttachOpen(false);
    setMenuOpen(false);
    setMoreOpen(false);
  }, []);

  const load = useCallback(async () => {
    if (peerId == null) {
      setLoading(false);
      return;
    }

        const requestedPeerId = peerId;

    try {
      const response = await api(EP.chatHistory(peerId));
      if (!sameId(requestedPeerId, activePeerIdRef.current)) return;

      dispatch(
        clearUnreadCount({
          userId: String(requestedPeerId),
        })
      );

      if (response.user) {
        setPeer((previous) => ({
          ...previous,
          ...response.user,
        }));
      }

      const backendMessages = response.messages || [];

      setMessages((previous) => {
        const now = Date.now();

        const mergedMessages = backendMessages.map((message) => {
          const existing = previous.find((item) =>
            sameId(item.id, message.id)
          );

          if (!existing) {
            return {
              ...message,
              _media_url_cached_at: message.media_url ? now : null,
            };
          }

          const cachedAt = existing._media_url_cached_at || now;

          const keepOldUrl =
            !!existing.media_url &&
            now - cachedAt < 50 * 60 * 1000;

          return {
            ...message,
            media_url: keepOldUrl ? existing.media_url : message.media_url,
            _media_url_cached_at: keepOldUrl
              ? cachedAt
              : message.media_url
                ? now
                : null,
          };
        });

        const pendingMessages = previous.filter((message) => message.pending);

        const uniquePending = pendingMessages.filter(
          (pending) =>
            !backendMessages.some(
              (backend) =>
                (backend.content || "") === (pending.content || "") &&
                isMyMessage(backend, currentUserIds)
            )
        );

        return [...mergedMessages, ...uniquePending];
      });

      setError("");
        } catch (e) {
      if (sameId(requestedPeerId, activePeerIdRef.current)) {
        setError(e.message || "Unable to load messages.");
      }
    } finally {
      if (sameId(requestedPeerId, activePeerIdRef.current)) {
        setLoading(false);
      }
    }
  }, [peerId, currentUserIds]);

  const { wsConnected, send: wsSend } = useChatSocket({
    peerUserId: peerId,

    callbacks: {
      onPresence: (message) => {
        setOnline(!!message.online);
        setLastSeen(message.last_seen || null);
        if (!message.online) {
          setTyping(false);
        }
      },

      onTyping: (message) => {
        setTyping(!!message.typing);
      },

      onMessage: (incoming, ws) => {
                dispatch(
          bumpConnectionActivity({
            userId: peerId,
            lastMessageAt:
              incoming?.created_at || new Date().toISOString(),
          })
        );
        const mine = isMyMessage(incoming, currentUserIds);
        const messageId = incoming?.id;

        const alreadyNotified =
          messageId != null &&
          notifiedMessageIds.current.has(String(messageId));

        // ✅ Notification trigger
        if (!mine && !isFocusedRef.current && !alreadyNotified) {
          notifyIncomingMessage(incoming, peer);

          if (messageId != null) {
            notifiedMessageIds.current.add(String(messageId));

            if (notifiedMessageIds.current.size > 500) {
              const firstId = notifiedMessageIds.current.values().next().value;
              notifiedMessageIds.current.delete(firstId);
            }
          }
        }

        setMessages((previous) => {
          const existingIndex = previous.findIndex((item) =>
            sameId(item.id, incoming.id)
          );

          if (existingIndex >= 0) {
            const updated = [...previous];
            updated[existingIndex] = {
              ...updated[existingIndex],
              ...incoming,
              pending: false,
            };
            return updated;
          }

          const pendingIndex = previous.findIndex(
            (item) =>
              item.pending &&
              isMyMessage(item, currentUserIds) &&
              (item.content || "") === (incoming.content || "")
          );

          if (pendingIndex >= 0) {
            const updated = [...previous];
            updated[pendingIndex] = {
              ...updated[pendingIndex],
              ...incoming,
              pending: false,
            };
            return updated;
          }

          return [...previous, incoming];
        });

        if (
          ws &&
          typeof WebSocket !== "undefined" &&
          ws.readyState === WebSocket.OPEN
        ) {
          ws.send(
            JSON.stringify({
              type: "delivered",
              message_id: incoming.id,
            })
          );
          ws.send(
            JSON.stringify({
              type: "read",
              message_id: incoming.id,
            })
          );
        }
      },

      onMessageUpdated: (updatedMessage) => {
        setMessages((previous) =>
          previous.map((message) =>
            sameId(message.id, updatedMessage.id)
              ? {
                  ...message,
                  ...updatedMessage,
                  pending: false,
                }
              : message
          )
        );
      },

      onDelivered: (id) => {
        setMessages((previous) =>
          previous.map((message) =>
            sameId(message.id, id)
              ? { ...message, is_delivered: true }
              : message
          )
        );
      },

      onRead: (id) => {
        setMessages((previous) =>
          previous.map((message) =>
            sameId(message.id, id)
              ? { ...message, is_read: true }
              : message
          )
        );
      },
    },
  });

  useFocusEffect(
    useCallback(() => {
      let active = true;

      load();

      const intervalMs = wsConnected ? 10000 : 4000;

      const timer = setInterval(() => {
        if (active) load();
      }, intervalMs);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [load, wsConnected])
  );

  useEffect(() => {
    if (searchOpen && query) return;

    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);

    return () => clearTimeout(timer);
  }, [messages.length, searchOpen, query]);

  useEffect(() => {
    return () => clearTimeout(typingTimer.current);
  }, []);

  const sendTyping = useCallback(
    (enabled) => {
      if (!shareTypingRef.current) return;
      wsSend({ type: "typing", typing: enabled });
    },
    [wsSend]
  );

  const onChange = useCallback(
    (value) => {
      setText(value);

      const now = Date.now();

      if (value && now - lastTypingSent.current > 2500) {
        lastTypingSent.current = now;
        sendTyping(true);
      }

      clearTimeout(typingTimer.current);

      typingTimer.current = setTimeout(() => {
        lastTypingSent.current = 0;
        sendTyping(false);
      }, 2000);
    },
    [sendTyping]
  );

    const onEditMessage = useCallback(
    (message) => {
      if (
        !message ||
        !isMyMessage(message, currentUserIds) ||
        message.pending ||
        !message.content ||
        message.media_url ||
        message.media_type
      ) {
        return;
      }

      setEditingMessage(message);
      setReplyingTo(null);
      setText(message.content);
      setEmojiOpen(false);

      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    },
    [currentUserIds]
  );

  const cancelEdit = useCallback(() => {
    setEditingMessage(null);
    setText("");
  }, []);

  const send = useCallback(
    async (file) => {
      const body = text.trim();

      if ((!body && !file) || sending) return;

      if (currentUserId == null) {
        Alert.alert(
          "Authentication error",
          "Current user ID is missing. Please login again."
        );
        return;
      }

      if (peerId == null) {
        Alert.alert("Chat error", "Receiver ID is missing.");
        return;
      }

            // EDIT EXISTING MESSAGE
      if (editingMessage) {
        if (file) {
          Alert.alert("Edit message", "Media editing is not supported.");
          return;
        }

        setSending(true);

        try {
          const result = await api(
            EP.chatEdit(editingMessage.id),
            {
              method: "PATCH",
              body: { content: body },
            }
          );

          if (!result.message) {
            throw new Error("Updated message was not returned.");
          }

          setMessages((previous) =>
            previous.map((message) =>
              sameId(message.id, editingMessage.id)
                ? { ...message, ...result.message, pending: false }
                : message
            )
          );

          setEditingMessage(null);
          setReplyingTo(null);
          setText("");
          sendTyping(false);
        } catch (e) {
          Alert.alert("Edit failed", e.message);
        } finally {
          setSending(false);
        }

        return;
      }

      const replyId =
        replyingTo?.id && !String(replyingTo.id).startsWith("tmp")
          ? String(replyingTo.id)
          : undefined;

      const temporaryId = `tmp${Date.now()}`;

      const temporaryMessage = {
        id: temporaryId,
        sender_id: currentUserId,
        content: body,
        pending: true,
        created_at: new Date().toISOString(),
        reply_to_message_id: replyId,
      };

      setMessages((previous) => [...previous, temporaryMessage]);

      setText("");
      sendTyping(false);
      setSending(true);
      setEmojiOpen(false);

      try {
        const formData = new FormData();

        formData.append("receiver_id", String(peerId));
        formData.append("content", body);

        if (replyId) {
          formData.append("reply_to_message_id", replyId);
        }

        if (file) {
          if (Platform.OS === "web") {
            const response = await fetch(file.uri);
            const blob = await response.blob();

            formData.append(
              "file",
              new File([blob], file.name || "upload.bin", {
                type:
                  file.type || blob.type || "application/octet-stream",
              })
            );
          } else {
            formData.append("file", file);
          }
        }

        const result = await api(EP.chatSend, {
          method: "POST",
          form: formData,
        });

        if (!result.message) {
          throw new Error("Server did not return the sent message.");
        }

                dispatch(
          bumpConnectionActivity({
            userId: peerId,
            lastMessageAt:
              result.message.created_at || new Date().toISOString(),
          })
        );

        setMessages((previous) =>
          previous.map((message) =>
            sameId(message.id, temporaryId)
              ? { ...result.message, pending: false }
              : message
          )
        );

        setReplyingTo(null);
      } catch (e) {
        Alert.alert("Not sent", e.message);

        setMessages((previous) =>
          previous.filter((message) => !sameId(message.id, temporaryId))
        );

        if (body) setText(body);
      } finally {
        setSending(false);
      }
    },
    [text, sending, currentUserId, peerId, replyingTo, editingMessage, sendTyping]
  );

  const toggleMessageSelection = useCallback((message) => {
    setSelectedMessages((previous) => {
      const exists = previous.some((item) => sameId(item.id, message.id));

      if (exists) {
        return previous.filter((item) => !sameId(item.id, message.id));
      }

      return [...previous, message];
    });
  }, []);

  const del = useCallback(
    (message) => {
      if (!isMyMessage(message, currentUserIds) || message.pending) return;

      Alert.alert(
        "Delete message",
        "Delete this message for everyone?",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              try {
                await api(EP.chatDelete(message.id), { method: "POST" });

                setMessages((previous) =>
                  previous.filter((item) => !sameId(item.id, message.id))
                );
              } catch (e) {
                Alert.alert("Could not delete", e.message);
              }
            },
          },
        ]
      );
    },
    [currentUserIds]
  );

  const media = useChatMedia({ send });

  const {
    displayMessages,
    jumpToMessage,
    highlightedMessageId,
  } = useChatMessageList({
    messages,
    query,
    listRef,
  });

  const messageById = useMemo(() => {
    const map = new Map();

    for (const message of messages) {
      if (message?.id != null) {
        map.set(String(message.id), message);
      }
    }

    return map;
  }, [messages]);

  const name = peer.name || peer.username || "Chat";

  const status = error
  ? ""
  : typing
    ? "typing…"
    : online
      ? "Online"
      : seen(lastSeen).replace(/^Last seen\s*/, "");

  const live = !error && (typing || online);

  const canSend = text.trim().length > 0 && !sending;

  return (
    <SafeAreaView className="flex-1 bg-[#080c16]">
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
          setMoreOpen(false);
          setMenuOpen((value) => !value);
        }}
        onCall={() => {
          closeAll();
          setCallOpen(true);
        }}
        onCouple={() => navigation.navigate("CoupleChat", { user: peer })}
        onBack={() => {
         if (navigation.canGoBack()) {
           navigation.goBack();
         } else {
           navigation.navigate("Tabs");
          }
         }}
        onProfile={() => navigation.navigate("UserProfile", { userId: peerId })}
      />

      {error ? (
        <View className="flex-row items-center px-4 py-2.5 bg-danger/10 border-b border-danger/20">
          <Ionicons name="cloud-offline-outline" size={16} color="#ff6b6b" />
          <Text
            className="text-danger text-xs flex-1 mx-2.5"
            numberOfLines={2}
          >
            {error}
          </Text>
          <Pressable
            onPress={load}
            className="px-3 py-1 rounded-full bg-white/10 active:opacity-70"
          >
            <Text className="text-white text-xs font-bold">Retry</Text>
          </Pressable>
        </View>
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
            data={displayMessages}
            keyExtractor={(message, index) =>
              String(message.id ?? `row-${index}`)
            }
            initialNumToRender={15}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScrollBeginDrag={() => {
              closeAll();
              Keyboard.dismiss();
            }}
            onScrollToIndexFailed={(info) => {
              setTimeout(() => {
                listRef.current?.scrollToIndex({
                  index: info.index,
                  animated: true,
                  viewPosition: 0.5,
                });
              }, 500);
            }}
            contentContainerClassName="px-3.5 pb-3 gap-1.5"
            ListHeaderComponent={<ChatMessage.Header peer={peer} name={name} />}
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
                    flexDirection: "row",
                    justifyContent: isMine ? "flex-end" : "flex-start",
                    alignItems: "flex-end",
                  }}
                >
                  <ChatMessage
                    message={message}
                    me={user}
                    isMine={isMine}
                    replyMessage={
                      message.reply_to_message_id != null
                        ? messageById.get(
                            String(message.reply_to_message_id)
                          )
                        : undefined
                    }
                    onDelete={del}
                     onReply={(replyMessage) => {
                      setEditingMessage(null);
                      setReplyingTo(replyMessage);
                      setEmojiOpen(false);
                      inputRef.current?.focus();
                    }}
                    onEdit={onEditMessage}
                    onJumpToMessage={jumpToMessage}
                    onSelect={toggleMessageSelection}
                    isSelected={selectedMessages.some((item) =>
                      sameId(item.id, message.id)
                    )}
                    isSelectionMode={isSelectionMode}
                    highlighted={sameId(message.id, highlightedMessageId)}
                  />
                </View>
              );
            }}
          />
        )}

        {typing && !error ? <ChatMessage.TypingIndicator /> : null}

        {emojiOpen ? (
          <ChatMessage.EmojiPicker
            emojis={EMOJIS}
            onPick={(emoji) => setText((previous) => previous + emoji)}
          />
        ) : null}

        <ChatComposer
          text={text}
          replyingTo={replyingTo}
          replyingToName={
            replyingTo
              ? isMyMessage(replyingTo, currentUserIds)
                ? "You"
                : name
              : ""
          }
          inputRef={inputRef}
          editingMessage={editingMessage}
          onCancelEdit={cancelEdit}
          onCancelReply={() => setReplyingTo(null)}
          onChange={onChange}
          onSend={() => send()}
          canSend={canSend}
          recording={media.recording}
          recMs={media.recMs}
          emojiOpen={emojiOpen}
          attachOpen={attachOpen}
          onToggleEmoji={() => {
            closeAll();
            Keyboard.dismiss();
            setEmojiOpen((value) => !value);
          }}
          onToggleAttach={() => {
            setMenuOpen(false);
            Keyboard.dismiss();
            setEmojiOpen(false);
            setAttachOpen((value) => !value);
          }}
          onCamera={() => media.openCamera(closeAll)}
          onStartRec={() => media.startRec(closeAll)}
          onStopRec={media.stopRec}
          onPickMedia={() =>
            media.pickMedia(() => setAttachOpen(false))
          }
          onPickDocument={() =>
            media.pickDocument(() => setAttachOpen(false))
          }
          onPickAudio={() =>
            media.pickAudio(() => setAttachOpen(false))
          }
        />
      </KeyboardAvoidingView>

      {menuOpen || moreOpen ? (
        <>
          <Pressable className="absolute inset-0" onPress={closeAll} />
          <MenuList
            moreOpen={moreOpen}
            setMoreOpen={setMoreOpen}
            muted={muted}
            setMuted={setMuted}
            closeAll={closeAll}
            navigation={navigation}
            peer={peer}
            name={name}
            onPrivacy={() => {
              closeAll();
              setPrivacyOpen(true);
            }}
            onSearch={() => {
              closeAll();
              setSearchOpen(true);
            }}
            onMedia={() => {
              closeAll();
              setMediaOpen(true);
            }}
            onRefresh={load}
            listRef={listRef}
          />
        </>
      ) : null}

      {muted ? (
        <View className="absolute top-[72px] self-center px-3 py-1 rounded-full bg-[#121b2d] border border-white/8 flex-row items-center">
          <Ionicons name="notifications-off" size={11} color="#9fb0c9" />
          <Text className="text-[#9fb0c9] text-[11px] ml-1.5">Muted</Text>
        </View>
      ) : null}

      <CallSheet
        visible={callOpen}
        onClose={() => setCallOpen(false)}
        me={user}
        peer={peer}
      />

      <PrivacySheet
        visible={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        shareTyping={shareTyping}
        setShareTyping={setShareTyping}
        online={online}
        lastSeen={lastSeen}
        name={name}
      />

      <MediaSheet
        visible={mediaOpen}
        onClose={() => setMediaOpen(false)}
        messages={messages}
      />
    </SafeAreaView>
  );
}
