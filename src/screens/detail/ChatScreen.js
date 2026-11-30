import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View, Text, Pressable, FlatList, KeyboardAvoidingView,
  Platform, Alert, Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { EMOJIS } from "../../components/chat/chatUtils";

import ChatHeader from "../../components/chat/ChatHeader";
import ChatMessage from "../../components/chat/ChatMessage";
import ChatComposer from "../../components/chat/ChatComposer";
import ChatSkeleton from "../../components/chat/ChatSkeleton";
import {
  CallSheet, PrivacySheet, MediaSheet, MenuList,
} from "../../components/chat/ChatSheets";

import { useChatSocket } from "./chat/useChatSocket";
import { useChatMedia } from "./chat/useChatMedia";
import { useChatMessageList } from "./chat/useChatMessageList";

export default function ChatScreen({ navigation, route }) {
  const [peer, setPeer] = useState(route.params?.user || {});
  const { user } = useAuth();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [selectedMessages, setSelectedMessages] = useState([]);
  const isSelectionMode = selectedMessages.length > 0;
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);
  const [typing, setTyping] = useState(false);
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
  const shareTypingRef = useRef(true);
  shareTypingRef.current = shareTyping;

  const closeAll = useCallback(() => {
    setAttachOpen(false);
    setMenuOpen(false);
    setMoreOpen(false);
  }, []);

  // ── Load chat history ────────────────────────────────────
  const load = useCallback(async () => {
    if (!peer.user_id) return;
    try {
      const d = await api(EP.chatHistory(peer.user_id));
      if (d.user) setPeer((p) => ({ ...p, ...d.user }));

      setMessages((prev) => {
        const backendMsgs = d.messages || [];
        const now = Date.now();
        const mergedMessages = backendMsgs.map((message) => {
          const existing = prev.find((item) => item.id === message.id);
          if (!existing) {
            return {
              ...message,
              _media_url_cached_at: message.media_url ? now : null,
            };
          }
          const cachedAt = existing._media_url_cached_at || now;
          const keepOldUrl =
            !!existing.media_url && now - cachedAt < 50 * 60 * 1000;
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
        const pendingMsgs = prev.filter((m) => m.pending);
        const uniquePending = pendingMsgs.filter(
          (p) =>
            !backendMsgs.some(
              (b) =>
                b.content === p.content && b.sender_id === p.sender_id
            )
        );
        return [...mergedMessages, ...uniquePending];
      });
      setError("");
    } catch (e) {
      setError(e.message || "Unable to load messages.");
    } finally {
      setLoading(false);
    }
  }, [peer.user_id]);

  // ── Socket ───────────────────────────────────────────────
  const { wsConnected, send: wsSend } = useChatSocket({
    peerUserId: peer.user_id,
    callbacks: {
      onPresence: (m) => {
        setOnline(!!m.online);
        setLastSeen(m.last_seen || null);
        if (!m.online) setTyping(false);
      },
      onTyping: (m) => setTyping(!!m.typing),
      onMessage: (incoming, ws) => {
        setMessages((prev) => {
          if (prev.some((x) => x.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "delivered", message_id: incoming.id }));
          ws.send(JSON.stringify({ type: "read", message_id: incoming.id }));
        }
      },
      onDelivered: (id) =>
        setMessages((prev) =>
          prev.map((x) => (x.id === id ? { ...x, is_delivered: true } : x))
        ),
      onRead: (id) =>
        setMessages((prev) =>
          prev.map((x) => (x.id === id ? { ...x, is_read: true } : x))
        ),
    },
  });

  // ── Focus + fallback polling ─────────────────────────────
  useFocusEffect(
    useCallback(() => {
      let active = true;
      load();
      if (wsConnected) return () => { active = false; };
      const timer = setInterval(() => active && load(), 5000);
      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [load, wsConnected])
  );

  // ── Auto scroll ──────────────────────────────────────────
  useEffect(() => {
    if (searchOpen && query) return;
    const t = setTimeout(
      () => listRef.current?.scrollToEnd({ animated: true }),
      80
    );
    return () => clearTimeout(t);
  }, [messages.length, searchOpen, query]);

  // ── Cleanup ──────────────────────────────────────────────
  useEffect(() => {
    return () => {
      clearTimeout(typingTimer.current);
    };
  }, []);

  // ── Typing broadcast ─────────────────────────────────────
  const sendTyping = useCallback(
    (on) => {
      if (!shareTypingRef.current) return;
      wsSend({ type: "typing", typing: on });
    },
    [wsSend]
  );

  const onChange = (v) => {
    setText(v);
    const now = Date.now();
    if (v && now - lastTypingSent.current > 2500) {
      lastTypingSent.current = now;
      sendTyping(true);
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      lastTypingSent.current = 0;
      sendTyping(false);
    }, 2000);
  };

  // ── Send ─────────────────────────────────────────────────
  const send = async (file) => {
    const body = text.trim();
    if ((!body && !file) || sending) return;

    const tmp = {
      id: `tmp${Date.now()}`,
      sender_id: user?.id,
      content: body,
      pending: true,
      created_at: new Date().toISOString(),
    };

    setMessages((m) => [...m, tmp]);
    setText("");
    sendTyping(false);
    setSending(true);
    setEmojiOpen(false);

    try {
      const fd = new FormData();
      fd.append("receiver_id", String(peer.user_id));
      fd.append("content", body);
      if (replyingTo?.id && !String(replyingTo.id).startsWith("tmp")) {
        fd.append("reply_to_message_id", String(replyingTo.id));
      }
      if (file) {
        if (Platform.OS === "web") {
          const response = await fetch(file.uri);
          const blob = await response.blob();
          fd.append(
            "file",
            new File([blob], file.name || "upload.bin", {
              type: file.type || blob.type || "application/octet-stream",
            })
          );
        } else {
          fd.append("file", file);
        }
      }
      const d = await api(EP.chatSend, { method: "POST", form: fd });
      setMessages((m) => m.map((x) => (x.id === tmp.id ? d.message : x)));
      setReplyingTo(null);
    } catch (e) {
      Alert.alert("Not sent", e.message);
      setMessages((m) => m.filter((x) => x.id !== tmp.id));
      if (body) setText(body);
    } finally {
      setSending(false);
    }
  };

<<<<<<< Updated upstream
  // MESSAGE SELECTION
  const toggleMessageSelection = useCallback((message) => {
    setSelectedMessages((prev) => {
      const exists = prev.some(
        (item) => String(item.id) === String(message.id)
      );

      return exists
        ? prev.filter((item) => String(item.id) !== String(message.id))
        : [...prev, message];
    });
  }, []);

  // DELETE MESSAGE
=======
  // ── Delete ───────────────────────────────────────────────
>>>>>>> Stashed changes
  const del = useCallback(
    (m) => {
      if (m.sender_id !== user?.id || m.pending) return;
      Alert.alert("Delete message", "Delete this message for everyone?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api(EP.chatDelete(m.id), { method: "POST" });
              setMessages((l) => l.filter((x) => x.id !== m.id));
            } catch (e) {
              Alert.alert("Could not delete", e.message);
            }
          },
        },
      ]);
    },
    [user?.id]
  );

  // ── Media ────────────────────────────────────────────────
  const media = useChatMedia({ send });

  // ── Derived list ─────────────────────────────────────────
  const {
    displayMessages,
    jumpToMessage,
    highlightedMessageId,
  } = useChatMessageList({ messages, query, listRef });

  // O(1) reply lookup
  const messageById = React.useMemo(() => {
    const map = new Map();
    for (const msg of messages) {
      if (msg?.id != null) map.set(String(msg.id), msg);
    }
    return map;
  }, [messages]);

  const name = peer.name || peer.username || "Chat";
  const status = error
    ? "Offline"
    : typing
    ? "typing…"
    : online
    ? "Online"
    : "Private chat";
  const live = !error && (typing || online);
  const canSend = text.trim().length > 0 && !sending;

  // ── Render ───────────────────────────────────────────────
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
          setMenuOpen((v) => !v);
        }}
        onCall={() => {
          closeAll();
          setCallOpen(true);
        }}
        onCouple={() => navigation.navigate("CoupleChat", { user: peer })}
        onBack={() => navigation.goBack()}
        onProfile={() =>
          navigation.navigate("UserProfile", { userId: peer.user_id })
        }
      />

      {error ? (
        <View className="flex-row items-center px-4 py-2.5 bg-danger/10 border-b border-danger/20">
          <Ionicons name="cloud-offline-outline" size={16} color="#ff6b6b" />
          <Text className="text-danger text-xs flex-1 mx-2.5" numberOfLines={2}>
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
            keyExtractor={(m, i) => String(m.id ?? i)}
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
            renderItem={({ item: m }) =>
              m._dateSeparator ? (
                <ChatMessage.DateSeparator label={m.label} />
              ) : (
                <ChatMessage
                  message={m}
                  replyMessage={
                    m.reply_to_message_id != null
                      ? messageById.get(String(m.reply_to_message_id))
                      : undefined
                  }
                  me={user}
                  onDelete={del}
                  onReply={(message) => {
                    setReplyingTo(message);
                    setEmojiOpen(false);
                    inputRef.current?.focus();
                  }}
                  onJumpToMessage={jumpToMessage}
<<<<<<< Updated upstream
                  onSelect={toggleMessageSelection}
                  isSelected={selectedMessages.some(
                   (item) => String(item.id) === String(m.id)
                  )}
                  isSelectionMode={isSelectionMode}
                  highlighted={
                    String(m.id) === String(highlightedMessageId)
                  }
=======
                  highlighted={String(m.id) === String(highlightedMessageId)}
>>>>>>> Stashed changes
                />
              )
            }
          />
        )}

        {typing && !error ? <ChatMessage.TypingIndicator /> : null}

        {emojiOpen ? (
          <ChatMessage.EmojiPicker
            emojis={EMOJIS}
            onPick={(e) => setText((t) => t + e)}
          />
        ) : null}

        <ChatComposer
          text={text}
          replyingTo={replyingTo}
          replyingToName={
            replyingTo
              ? String(replyingTo.sender_id) === String(user?.id)
                ? "You"
                : name
              : ""
          }
          inputRef={inputRef}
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
            setEmojiOpen((v) => !v);
          }}
          onToggleAttach={() => {
            setMenuOpen(false);
            Keyboard.dismiss();
            setEmojiOpen(false);
            setAttachOpen((v) => !v);
          }}
          onCamera={() => media.openCamera(closeAll)}
          onStartRec={() => media.startRec(closeAll)}
          onStopRec={media.stopRec}
          onPickMedia={() => media.pickMedia(() => setAttachOpen(false))}
          onPickDocument={() => media.pickDocument(() => setAttachOpen(false))}
          onPickAudio={() => media.pickAudio(() => setAttachOpen(false))}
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

      <CallSheet visible={callOpen} onClose={() => setCallOpen(false)} me={user} peer={peer} />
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