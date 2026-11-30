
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
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Audio } from "expo-av";

import { useFocusEffect } from "@react-navigation/native";

import { api, openSocket } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

import {
  parseTime,
  chatDateLabel,
  seen,
  EMOJIS,
} from "../../components/chat/chatUtils";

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

  const [wsConnected, setWsConnected] = useState(false);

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
  const [recording, setRecording] = useState(false);
  const [recMs, setRecMs] = useState(0);

  const recRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const wsRef = useRef(null);

  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);
  const shareTypingRef = useRef(true);
  const highlightTimer = useRef(null);

  const [highlightedMessageId, setHighlightedMessageId] =
    useState(null);

  shareTypingRef.current = shareTyping;

  // CLOSE MENUS
  const closeAll = useCallback(() => {
    setAttachOpen(false);
    setMenuOpen(false);
    setMoreOpen(false);
  }, []);

  // LOAD CHAT HISTORY
  const load = useCallback(async () => {
    if (!peer.user_id) return;

    try {
      const d = await api(EP.chatHistory(peer.user_id));

      if (d.user) {
        setPeer((p) => ({ ...p, ...d.user }));
      }

      setMessages((prev) => {
        const backendMsgs = d.messages || [];
        const now = Date.now();

        const mergedMessages = backendMsgs.map((message) => {
          const existing = prev.find(
            (item) => item.id === message.id
          );

          if (!existing) {
            return {
              ...message,
              _media_url_cached_at: message.media_url ? now : null,
            };
          }

          const cachedAt =
            existing._media_url_cached_at || now;

          const keepOldUrl =
            !!existing.media_url &&
            now - cachedAt < 50 * 60 * 1000;

          return {
            ...message,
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

        const pendingMsgs = prev.filter((m) => m.pending);

        const uniquePending = pendingMsgs.filter(
          (p) =>
            !backendMsgs.some(
              (b) =>
                b.content === p.content &&
                b.sender_id === p.sender_id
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

  // LOAD ON FOCUS + FALLBACK POLLING
  useFocusEffect(
    useCallback(() => {
      let active = true;

      // Always load once when screen becomes active.
      load();

      // WebSocket connected: no polling required.
      if (wsConnected) {
        return () => {
          active = false;
        };
      }

      // WebSocket disconnected: fallback polling.
      const timer = setInterval(() => {
        if (active) {
          load();
        }
      }, 5000);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [load, wsConnected])
  );

  // AUTO SCROLL
  useEffect(() => {
    if (searchOpen && query) return;

    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);

    return () => clearTimeout(timer);
  }, [messages.length, searchOpen, query]);

  // WEBSOCKET CONNECTION
  useEffect(() => {
    let closed = false;
    let retry = null;
    let hide = null;

    const connect = () => {
      if (closed) return;

      let ws;

      try {
        ws = openSocket(EP.chatWs(peer.user_id));
      } catch (e) {
        setWsConnected(false);

        if (!closed) {
          retry = setTimeout(connect, 4000);
        }

        return;
      }

      wsRef.current = ws;

      // CONNECTED
      ws.onopen = () => {
        if (closed) {
          ws.close();
          return;
        }

        setWsConnected(true);
      };

      // HANDLE ALREADY OPEN SOCKET
      if (ws.readyState === WebSocket.OPEN) {
        setWsConnected(true);
      } else {
        setWsConnected(false);
      }

      ws.onmessage = (e) => {
        try {
          const m = JSON.parse(e.data);

          // PRESENCE
          if (m.type === "presence") {
            setOnline(!!m.online);
            setLastSeen(m.last_seen || null);

            if (!m.online) {
              setTyping(false);
            }
          }

          // TYPING
          else if (m.type === "typing") {
            setTyping(!!m.typing);

            clearTimeout(hide);

            if (m.typing) {
              hide = setTimeout(() => {
                setTyping(false);
              }, 6000);
            }
          }

          // NEW MESSAGE
          else if (m.type === "message" && m.message) {
            const incoming = m.message;

            setMessages((prev) => {
              const exists = prev.some(
                (item) => item.id === incoming.id
              );

              if (exists) return prev;

              return [...prev, incoming];
            });

            if (ws.readyState === WebSocket.OPEN) {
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
          }

          // DELIVERED
          else if (m.type === "delivered") {
            setMessages((prev) =>
              prev.map((item) =>
                item.id === m.message_id
                  ? { ...item, is_delivered: true }
                  : item
              )
            );
          }

          // READ
          else if (m.type === "read") {
            setMessages((prev) =>
              prev.map((item) =>
                item.id === m.message_id
                  ? { ...item, is_read: true }
                  : item
              )
            );
          }
        } catch (e) {
          console.warn("WebSocket message error:", e);
        }
      };

      ws.onerror = () => {
        // Reconnection is handled by onclose.
      };

      // DISCONNECTED
      ws.onclose = (e) => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }

        setWsConnected(false);

        if (
          !closed &&
          ![4401, 4403, 4404].includes(e.code)
        ) {
          retry = setTimeout(connect, 4000);
        }
      };
    };

    if (peer.user_id) {
      connect();
    }

    return () => {
      closed = true;

      clearTimeout(retry);
      clearTimeout(hide);

      setWsConnected(false);

      const ws = wsRef.current;
      wsRef.current = null;

      try {
        ws?.close();
      } catch {}
    };
  }, [peer.user_id]);

  // CLEANUP RECORDING AND TYPING TIMER
  useEffect(() => {
    return () => {
      clearTimeout(typingTimer.current);
      clearTimeout(highlightTimer.current);

      recRef.current?.stopAndUnloadAsync?.().catch(() => {});
    };
  }, []);

  // SEND TYPING STATUS
  const sendTyping = useCallback((on) => {
    if (!shareTypingRef.current) return;

    const ws = wsRef.current;

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "typing",
          typing: on,
        })
      );
    }
  }, []);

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

  // SEND MESSAGE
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

      if (
        replyingTo?.id &&
        !String(replyingTo.id).startsWith("tmp")
      ) {
        fd.append(
          "reply_to_message_id",
          String(replyingTo.id)
        );
      }

      if (file) {
        if (Platform.OS === "web") {
          const response = await fetch(file.uri);
          const blob = await response.blob();

          fd.append(
            "file",
            new File(
              [blob],
              file.name || "upload.bin",
              {
                type:
                  file.type ||
                  blob.type ||
                  "application/octet-stream",
              }
            )
          );
        } else {
          fd.append("file", file);
        }
      }

      const d = await api(EP.chatSend, {
        method: "POST",
        form: fd,
      });

      setMessages((m) =>
        m.map((x) => (x.id === tmp.id ? d.message : x))
      );

      setReplyingTo(null);
    } catch (e) {
      Alert.alert("Not sent", e.message);

      setMessages((m) =>
        m.filter((x) => x.id !== tmp.id)
      );

      if (body) {
        setText(body);
      }
    } finally {
      setSending(false);
    }
  };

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
  const del = useCallback(
    (m) => {
      if (m.sender_id !== user?.id || m.pending) return;

      Alert.alert(
        "Delete message",
        "Delete this message for everyone?",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              try {
                await api(EP.chatDelete(m.id), {
                  method: "POST",
                });

                setMessages((l) =>
                  l.filter((x) => x.id !== m.id)
                );
              } catch (e) {
                Alert.alert("Could not delete", e.message);
              }
            },
          },
        ]
      );
    },
    [user?.id]
  );

  // PICK MEDIA
  const pickMedia = async () => {
    setAttachOpen(false);

    try {
      const p =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!p.granted) {
        return Alert.alert(
          "Permission needed",
          "Allow photo library access."
        );
      }

      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.85,
      });

      if (r.canceled) return;

      const a = r.assets[0];
      const vid = a.type === "video";

      send({
        uri: a.uri,
        name: a.fileName || (vid ? "video.mp4" : "photo.jpg"),
        type:
          a.mimeType ||
          (vid ? "video/mp4" : "image/jpeg"),
      });
    } catch (e) {
      Alert.alert("Unable to select media", e.message);
    }
  };

  // PICK DOCUMENT
  const pickDocument = async () => {
    setAttachOpen(false);

    try {
      const r = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
      });

      if (r.canceled) return;

      const a = r.assets[0];

      if (!a.name) {
        return Alert.alert(
          "Invalid file",
          "File name is missing. Please select another file."
        );
      }

      send({
        uri: a.uri,
        name: a.name,
        type: a.mimeType || "application/octet-stream",
      });
    } catch (e) {
      Alert.alert("Unable to select file", e.message);
    }
  };

  // PICK AUDIO
  const pickAudio = async () => {
    setAttachOpen(false);

    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        copyToCacheDirectory: true,
      });

      if (r.canceled) return;

      const a = r.assets[0];

      if (!a.name) {
        return Alert.alert(
          "Invalid audio",
          "Audio file name is missing. Please select another file."
        );
      }

      send({
        uri: a.uri,
        name: a.name,
        type: a.mimeType || "audio/mpeg",
      });
    } catch (e) {
      Alert.alert("Unable to select audio", e.message);
    }
  };

  // OPEN CAMERA
  const openCamera = async () => {
    closeAll();

    try {
      const p = await ImagePicker.requestCameraPermissionsAsync();

      if (!p.granted) {
        return Alert.alert(
          "Permission needed",
          "Allow camera access."
        );
      }

      const r = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.85,
      });

      if (r.canceled) return;

      const a = r.assets[0];
      const vid = a.type === "video";

      send({
        uri: a.uri,
        name: a.fileName || (vid ? "video.mp4" : "photo.jpg"),
        type:
          a.mimeType ||
          (vid ? "video/mp4" : "image/jpeg"),
      });
    } catch (e) {
      Alert.alert("Camera error", e.message);
    }
  };

  // START VOICE RECORDING
  const startRec = async () => {
    closeAll();
    setEmojiOpen(false);

    try {
      const p = await Audio.requestPermissionsAsync();

      if (!p.granted) {
        return Alert.alert(
          "Permission needed",
          "Allow microphone access."
        );
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: rec } =
        await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY,
          (s) => setRecMs(s.durationMillis || 0),
          250
        );

      recRef.current = rec;
      setRecMs(0);
      setRecording(true);
    } catch (e) {
      Alert.alert("Could not record", e.message);
    }
  };

  // STOP VOICE RECORDING
  const stopRec = async (shouldSend) => {
    const rec = recRef.current;

    recRef.current = null;
    setRecording(false);

    if (!rec) return;

    try {
      await rec.stopAndUnloadAsync();

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      const uri = rec.getURI();

      if (shouldSend && uri && recMs > 600) {
        send({
          uri,
          name: `voice-${Date.now()}.m4a`,
          type: "audio/m4a",
        });
      }
    } catch (e) {
      console.warn("Recording stop error:", e);
    }
  };

  // FILTER MESSAGES
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return q
      ? messages.filter((m) =>
          (m.content || "").toLowerCase().includes(q)
        )
      : messages;
  }, [messages, query]);

  // DATE SEPARATORS
  const displayMessages = useMemo(() => {
    const out = [];
    let prev = "";

    filtered.forEach((m) => {
      const d = parseTime(m.created_at);

      const key = d
        ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
        : "unknown";

      if (key !== prev) {
        out.push({
          _dateSeparator: true,
          id: `date-${key}`,
          label: chatDateLabel(m.created_at),
        });

        prev = key;
      }

      out.push(m);
    });

    return out;
  }, [filtered]);

  // JUMP TO MESSAGE
  const jumpToMessage = useCallback(
    (targetMessage) => {
      const index = displayMessages.findIndex(
        (item) =>
          !item._dateSeparator &&
          String(item.id) === String(targetMessage.id)
      );

      if (index < 0) return;

      setHighlightedMessageId(String(targetMessage.id));

      listRef.current?.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.5,
      });

      clearTimeout(highlightTimer.current);

      highlightTimer.current = setTimeout(() => {
        setHighlightedMessageId(null);
      }, 1200);
    },
    [displayMessages]
  );

  const name = peer.name || peer.username || "Chat";

  const status = error
    ? "Offline"
    : typing
    ? "typing…"
    : online
    ? "Online"
    : seen(lastSeen) || "Private chat";

  const live = !error && (typing || online);
  const canSend = text.trim().length > 0 && !sending;

  // UI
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
        onCouple={() =>
          navigation.navigate("CoupleChat", { user: peer })
        }
        onBack={() => navigation.goBack()}
        onProfile={() =>
          navigation.navigate("UserProfile", {
            userId: peer.user_id,
          })
        }
      />

      {error ? (
        <View className="flex-row items-center px-4 py-2.5 bg-danger/10 border-b border-danger/20">
          <Ionicons
            name="cloud-offline-outline"
            size={16}
            color="#ff6b6b"
          />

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
            <Text className="text-white text-xs font-bold">
              Retry
            </Text>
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
            ListHeaderComponent={
              <ChatMessage.Header peer={peer} name={name} />
            }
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
                  replyMessage={messages.find(
                    (x) =>
                      String(x.id) ===
                      String(m.reply_to_message_id)
                  )}
                  me={user}
                  onDelete={del}
                  onReply={(message) => {
                    setReplyingTo(message);
                    setEmojiOpen(false);
                    inputRef.current?.focus();
                  }}
                  onJumpToMessage={jumpToMessage}
                  onSelect={toggleMessageSelection}
                  isSelected={selectedMessages.some(
                   (item) => String(item.id) === String(m.id)
                  )}
                  isSelectionMode={isSelectionMode}
                  highlighted={
                    String(m.id) === String(highlightedMessageId)
                  }
                />
              )
            }
          />
        )}

        {typing && !error ? (
          <ChatMessage.TypingIndicator />
        ) : null}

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
          recording={recording}
          recMs={recMs}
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
          onCamera={openCamera}
          onStartRec={startRec}
          onStopRec={stopRec}
          onPickMedia={pickMedia}
          onPickDocument={pickDocument}
          onPickAudio={pickAudio}
        />
      </KeyboardAvoidingView>

      {menuOpen || moreOpen ? (
        <>
          <Pressable
            className="absolute inset-0"
            onPress={closeAll}
          />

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
          <Ionicons
            name="notifications-off"
            size={11}
            color="#9fb0c9"
          />
          <Text className="text-[#9fb0c9] text-[11px] ml-1.5">
            Muted
          </Text>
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
