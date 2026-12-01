
import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";

import {
  View,
  Text,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Pressable,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

import PartnerPicker from "../../components/couple/PartnerPicker";
import CoupleHeader from "../../components/couple/CoupleHeader";
import CoupleMessage from "../../components/couple/CoupleMessage";
import CoupleComposer from "../../components/couple/CoupleComposer";

import {
  SuggestionsStrip,
  CoupleAssistantModal,
} from "../../components/couple/CoupleSuggestions";

import ChatSkeleton from "../../components/chat/ChatSkeleton";

import {
  MOODS,
  BY_MOOD,
  GENERIC,
  QUESTIONS,
  GAMES,
  pick3,
} from "../../components/couple/coupleUtils";

import { useCoupleSocket } from "./couple/useCoupleSocket";
import { useCoupleMedia } from "./couple/useCoupleMedia";
import { useCoupleSend } from "./couple/useCoupleSend";

// =====================================================
// HELPERS
// =====================================================

const MEDIA_CACHE_TTL_MS = 50 * 60 * 1000;
const PENDING_MAX_AGE_MS = 30000;

const messageKey = (x, i) => {
  if (x?.id != null) {
    return `id:${String(x.id)}`;
  }

  if (x?.client_message_id) {
    return `cid:${String(x.client_message_id)}`;
  }

  return `message:${i}`;
};

const getCoupleSenderId = (message) =>
  message?.sender_id ??
  message?.sender?.id ??
  message?.sender?.user_id ??
  message?.user_id ??
  null;

const buildIdSet = (u) => {
  const set = new Set();

  [u?.id, u?.db_id, u?.user_id, u?.uid].forEach((x) => {
    if (x != null) set.add(String(x));
  });

  return set;
};

const getMessageIdentity = (message) => {
  if (message?.id != null) {
    return `id:${message.id}`;
  }

  if (message?.client_message_id) {
    return `cid:${message.client_message_id}`;
  }

  return null;
};

const getMessageTime = (message) => {
  const time = new Date(
    message?.created_at || 0
  ).getTime();

  return Number.isFinite(time) ? time : 0;
};

// =====================================================
// SCREEN
// =====================================================

export default function CoupleChatScreen({
  navigation,
  route,
}) {
  const isFocused = useIsFocused();

  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  const { user } = useAuth();

  // =====================================================
  // CURRENT USER
  // =====================================================

  const currentUserId = useMemo(
    () =>
      user?.id ??
      user?.db_id ??
      user?.user_id ??
      user?.uid ??
      null,
    [user]
  );

  const myIds = useMemo(
    () => buildIdSet(user),
    [user]
  );

  const currentUserIdSet = useMemo(
    () => Array.from(myIds),
    [myIds]
  );

  const isMine = useCallback(
    (senderId) =>
      senderId != null &&
      myIds.has(String(senderId)),
    [myIds]
  );

  // =====================================================
  // STATE
  // =====================================================

  const [partner, setPartner] = useState(
    route.params?.user || null
  );

  const [connections, setConnections] = useState([]);
  const [messages, setMessages] = useState([]);
  const [initialLoad, setInitialLoad] = useState(true);

  const [text, setText] = useState("");
  const [mood, setMood] = useState("calm");

  const [aiModal, setAiModal] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  const [conn, setConn] = useState("connecting");
  const [online, setOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);
  const [typing, setTyping] = useState(false);

  const [notice, setNotice] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  // =====================================================
  // REFS
  // =====================================================

  const listRef = useRef(null);

  const typingTimer = useRef(null);
  const typingOn = useRef(false);
  const noticeTimer = useRef(null);

  const lastMessageAt = useRef(Date.now());
  const lastCount = useRef(0);

  const notifiedMessageIdsRef = useRef(new Set());
  const notificationReadyRef = useRef(false);

  const historyRequestRef = useRef(false);
  const partnerIdRef = useRef(partner?.user_id);

  // =====================================================
  // MOOD COLORING
  // =====================================================

  const m =
    MOODS.find((x) => x[0] === mood) ||
    MOODS[MOODS.length - 1];

  const accent = m[2];
  const bg = m[3];

  // =====================================================
  // NOTICE
  // =====================================================

  const flash = useCallback((msg, ms = 3000) => {
    if (noticeTimer.current) {
      clearTimeout(noticeTimer.current);
    }

    setNotice(msg);

    noticeTimer.current = setTimeout(() => {
      setNotice("");
      noticeTimer.current = null;
    }, ms);
  }, []);

  const closePickers = useCallback(() => {
    setAttachOpen(false);
    setEmojiOpen(false);
  }, []);

  // =====================================================
  // CLEANUP
  // =====================================================

  useEffect(() => {
    return () => {
      if (typingTimer.current) {
        clearTimeout(typingTimer.current);
      }

      if (noticeTimer.current) {
        clearTimeout(noticeTimer.current);
      }
    };
  }, []);

  // =====================================================
  // PARTNER CHANGE
  // =====================================================

  useEffect(() => {
    const id = partner?.user_id;

    if (partnerIdRef.current !== id) {
      partnerIdRef.current = id;

      setMessages([]);
      setInitialLoad(true);

      notifiedMessageIdsRef.current.clear();
      notificationReadyRef.current = false;
    }
  }, [partner?.user_id]);

  // =====================================================
  // PARTNER CONNECTIONS
  // =====================================================

  useEffect(() => {
    let active = true;

    if (partner?.user_id) {
      setConnections([]);

      return () => {
        active = false;
      };
    }

    api(EP.connections)
      .then((d) => {
        if (!active) return;

        setConnections(
          d?.connections || d?.users || []
        );
      })
      .catch((error) => {
        if (active) {
          console.log(
            "Couple connections error:",
            error
          );
        }
      });

    return () => {
      active = false;
    };
  }, [partner?.user_id]);

  // =====================================================
  // COUPLE SOCKET
  // =====================================================

  const { wsSendNow } = useCoupleSocket({
    partnerUserId: partner?.user_id,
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
  });

  // =====================================================
  // SEND MESSAGE
  // =====================================================

  const {
    send: _send,
    uploadAndSend,
  } = useCoupleSend({
    wsSendNow,
    setMessages,
    setText,
    setSuggestions,
    uploading,
    setUploading,
    conn,
    currentUserId,
    flash,

    setTypingOff: () => {
      typingOn.current = false;

      wsSendNow({
        type: "typing_stop",
      });
    },
  });

  // =====================================================
  // LAST MESSAGE TRACKING
  // =====================================================

  useEffect(() => {
    if (messages.length !== lastCount.current) {
      lastCount.current = messages.length;
      lastMessageAt.current = Date.now();
    }
  }, [messages.length]);

  // =====================================================
  // HISTORY SYNC
  // =====================================================

  const syncHistory = useCallback(async () => {
    if (!partner?.user_id) return;

    if (historyRequestRef.current) return;

    historyRequestRef.current = true;

    try {
      const d = await api(
        EP.coupleMessages(partner.user_id)
      );

      if (!Array.isArray(d?.messages)) return;

      const server = d.messages;
      const now = Date.now();

      setMessages((prev = []) => {
        const mergedServer = server.map((message) => {
          const existing = prev.find(
            (item) =>
              (
                item.id != null &&
                message.id != null &&
                String(item.id) === String(message.id)
              ) ||
              (
                item.client_message_id &&
                message.client_message_id &&
                item.client_message_id ===
                  message.client_message_id
              )
          );

          if (!existing) {
            return {
              ...message,
              pending: false,
              status: "sent",
              _media_url_cached_at: message.media_url
                ? now
                : null,
            };
          }

          const cachedAt =
            existing._media_url_cached_at || now;

          const keepOldUrl =
            !!existing.media_url &&
            now - cachedAt < MEDIA_CACHE_TTL_MS;

          return {
            ...message,
            pending: false,
            status: "sent",

            media_url: keepOldUrl
              ? existing.media_url
              : message.media_url,

            _media_url_cached_at: keepOldUrl
              ? cachedAt
              : message.media_url
                ? now
                : null,
          };
        });

        const recentPending = prev.filter((p) => {
          if (!p.pending) return false;

          const createdAt = getMessageTime(p);
          const age = now - createdAt;

          if (
            !createdAt ||
            age > PENDING_MAX_AGE_MS ||
            age < 0
          ) {
            return false;
          }

          const matched = server.some(
            (s) =>
              (
                p.client_message_id &&
                s.client_message_id &&
                p.client_message_id ===
                  s.client_message_id
              ) ||
              (
                p.id != null &&
                s.id != null &&
                String(p.id) === String(s.id)
              )
          );

          return !matched;
        });

        const combined = [
          ...mergedServer,
          ...recentPending,
        ];

        combined.sort(
          (a, b) =>
            getMessageTime(a) -
            getMessageTime(b)
        );

        return combined;
      });

      lastMessageAt.current = now;

    } catch (error) {
      console.log(
        "Couple chat sync error:",
        error
      );
    } finally {
      historyRequestRef.current = false;
      setInitialLoad(false);
    }
  }, [partner?.user_id]);

  // =====================================================
  // HISTORY POLLING
  // =====================================================

  useEffect(() => {
    if (!partner?.user_id) return;

    let active = true;

    const intervalMs =
      conn === "open" ? 10000 : 4000;

    const runSync = async () => {
      if (!active) return;

      await syncHistory();
    };

    runSync();

    const timer = setInterval(
      runSync,
      intervalMs
    );

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [
    partner?.user_id,
    conn,
    syncHistory,
  ]);

  // =====================================================
  // INCOMING NOTIFICATIONS
  // =====================================================

  useEffect(() => {
    if (initialLoad) return;

    if (!notificationReadyRef.current) {
      messages.forEach((message) => {
        const key = getMessageIdentity(message);

        if (key) {
          notifiedMessageIdsRef.current.add(key);
        }
      });

      notificationReadyRef.current = true;
      return;
    }

    messages.forEach((message) => {
      const senderId = getCoupleSenderId(message);

      if (senderId == null) return;
      if (isMine(senderId)) return;

      const key = getMessageIdentity(message);

      if (!key) return;

      if (notifiedMessageIdsRef.current.has(key)) {
        return;
      }

      notifiedMessageIdsRef.current.add(key);

      if (isFocusedRef.current) return;

      const emitter =
        globalThis.chatNotificationEmitter;

      if (!emitter?.notify) return;

      const senderName =
        partner?.full_name ||
        partner?.name ||
        partner?.username ||
        "Your partner";

      const content =
        message.content ||
        (
          message.media_type?.startsWith("image/")
            ? "📷 Photo"
            : message.media_type?.startsWith("video/")
              ? "🎥 Video"
              : message.media_url
                ? "📎 Attachment"
                : "New message"
        );

      try {
        emitter.notify({
          type: "couple",
          senderName,
          message: content,
          messageContent: content,
          messageId: message.id,
          peer: partner,
        });
      } catch (error) {
        console.log(
          "Couple notification error:",
          error
        );
      }
    });
  }, [
    messages,
    initialLoad,
    partner,
    isMine,
  ]);

  // =====================================================
  // MEDIA
  // =====================================================

  const media = useCoupleMedia({
    uploadAndSend,

    closeAttach: () => {
      setAttachOpen(false);
    },
  });

  // =====================================================
  // AUTO SCROLL
  // =====================================================

  useEffect(() => {
    const t = setTimeout(() => {
      listRef.current?.scrollToEnd({
        animated: true,
      });
    }, 80);

    return () => clearTimeout(t);
  }, [messages.length]);

  // =====================================================
  // TYPING
  // =====================================================

  const onChange = useCallback(
    (v) => {
      setText(v);

      if (v && !typingOn.current) {
        typingOn.current = true;

        wsSendNow({
          type: "typing_start",
        });
      }

      if (typingTimer.current) {
        clearTimeout(typingTimer.current);
      }

      typingTimer.current = setTimeout(() => {
        if (typingOn.current) {
          typingOn.current = false;

          wsSendNow({
            type: "typing_stop",
          });
        }

        typingTimer.current = null;
      }, 1800);
    },
    [wsSendNow]
  );

  // =====================================================
  // AI SUGGESTIONS
  // =====================================================

  const askAi = useCallback(
    (action) => {
      setAiModal(false);

      if (action === "question") {
        setSuggestions(pick3(QUESTIONS));
      } else if (action === "game") {
        setSuggestions(pick3(GAMES));
      } else {
        setSuggestions(
          pick3([
            ...(BY_MOOD[mood] || []),
            ...GENERIC,
          ])
        );
      }
    },
    [mood]
  );

  // =====================================================
  // PARTNER PICKER
  // =====================================================

  if (!partner || !partner.user_id) {
    return (
      <PartnerPicker
        connections={connections}
        navigation={navigation}
        onPick={setPartner}
      />
    );
  }

  // =====================================================
  // SEND VALIDATION
  // =====================================================

  const canSend =
    text.trim().length > 0 &&
    conn === "open" &&
    !uploading;

  // =====================================================
  // UI
  // =====================================================

  return (
    <SafeAreaView
      style={{ backgroundColor: bg }}
      className="flex-1"
    >
      <CoupleHeader
        partner={partner}
        onBack={() => navigation.goBack()}
        conn={conn}
        typing={typing}
        online={online}
        lastSeen={lastSeen}
        mood={m}
        accent={accent}
      />

      <View className="flex-row items-center mx-3.5 mt-2.5 mb-1.5 gap-2">
        <Pressable
          onPress={() =>
            navigation.navigate("HeartFusion", {
              partner,
            })
          }
          style={{
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: "#35152f",
            borderWidth: 1,
            borderColor: "#d9468f",
            alignItems: "center",
          }}
        >
          <Text
            style={{
              color: "#fff",
              fontWeight: "700",
              fontSize: 13.5,
            }}
          >
            💎 Send Two Hearts One Love ❤️
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setAiModal(true)}
          style={{
            paddingVertical: 12,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: "#ffffff",
            borderWidth: 1,
            borderColor: `${accent}55`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons
            name="sparkles"
            size={18}
            color={accent}
          />
        </Pressable>
      </View>

      {notice ? (
        <View className="flex-row items-center px-4 py-2.5 bg-[#ffe3e3]">
          <Ionicons
            name="alert-circle-outline"
            size={16}
            color="#c92a2a"
          />

          <Text className="text-[#c92a2a] text-xs ml-2 flex-1">
            {notice}
          </Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
        className="flex-1"
      >
        {initialLoad && messages.length === 0 ? (
          <ChatSkeleton isCouple={true} />
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={messageKey}
            contentContainerClassName="px-3.5 pt-4 pb-3 gap-2"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onScrollBeginDrag={() => {
              closePickers();
              Keyboard.dismiss();
            }}
            ListHeaderComponent={
              messages.length > 0 ? (
                <View className="items-center pb-3">
                  <View className="flex-row items-center px-3.5 py-1.5 rounded-full bg-white/80 border border-black/5">
                    <Ionicons
                      name="heart"
                      size={12}
                      color={accent}
                    />

                    <Text className="text-[#968b98] text-[11px] ml-1.5">
                      Your private space, just for two
                    </Text>
                  </View>
                </View>
              ) : null
            }
            ListEmptyComponent={
              conn === "connecting" ? null : (
                <View className="items-center pt-10 px-8">
                  <View
                    className="w-16 h-16 rounded-full bg-white items-center justify-center mb-3"
                    style={{
                      borderWidth: 1,
                      borderColor: `${accent}33`,
                    }}
                  >
                    <Ionicons
                      name="heart"
                      size={28}
                      color={accent}
                    />
                  </View>

                  <Text className="text-[#382b3b] text-[16px] font-bold">
                    Say something sweet
                  </Text>

                  <Text className="text-[#968b98] text-[12px] text-center mt-1">
                    {conn === "denied"
                      ? "You can only chat after your connection request is accepted."
                      : "Send the first message, or tap a quick action above."}
                  </Text>
                </View>
              )
            }
            renderItem={({ item }) => {
              const mine = isMine(
                getCoupleSenderId(item)
              );

              return (
                <View
                  style={{
                    width: "100%",
                    flexDirection: "row",
                    justifyContent: mine
                      ? "flex-end"
                      : "flex-start",
                    alignItems: "flex-end",
                  }}
                >
                  <CoupleMessage
                    item={item}
                    user={user}
                    accent={accent}
                    isMine={mine}
                  />
                </View>
              );
            }}
          />
        )}

        {typing && conn === "open" ? (
          <View className="px-4 pb-2">
            <View className="self-start flex-row items-center px-3 py-1.5 rounded-full bg-white border border-black/5">
              <View className="flex-row gap-1">
                <View
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: accent }}
                />

                <View
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: `${accent}AA` }}
                />

                <View
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: `${accent}55` }}
                />
              </View>

              <Text className="text-[#968b98] text-[11px] ml-2">
                typing
              </Text>
            </View>
          </View>
        ) : null}

        <SuggestionsStrip
          suggestions={suggestions}
          accent={accent}
          onPick={(v) => _send(v)}
          onClose={() => setSuggestions([])}
        />

        <CoupleComposer
          text={text}
          onChange={onChange}
          onSend={() => _send(text)}
          accent={accent}
          canSend={canSend}
          uploading={uploading}
          recording={media.recording}
          recMs={media.recMs}
          emojiOpen={emojiOpen}
          attachOpen={attachOpen}
          onToggleEmoji={() => {
            setAttachOpen(false);
            Keyboard.dismiss();
            setEmojiOpen((v) => !v);
          }}
          onToggleAttach={() => {
            Keyboard.dismiss();
            setEmojiOpen(false);
            setAttachOpen((v) => !v);
          }}
          onCamera={media.openCamera}
          onStartRec={media.startRec}
          onStopRec={media.stopRec}
          onPickMedia={media.pickMedia}
          onPickDocument={media.pickDocument}
          onPickAudio={media.pickAudio}
          conn={conn}
        />
      </KeyboardAvoidingView>

      <CoupleAssistantModal
        visible={aiModal}
        onClose={() => setAiModal(false)}
        accent={accent}
        onAction={askAi}
      />
    </SafeAreaView>
  );
}
