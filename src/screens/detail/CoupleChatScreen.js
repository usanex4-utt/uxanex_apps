import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  View, Text, FlatList, KeyboardAvoidingView, Platform,
  Alert, Keyboard, Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

import PartnerPicker from "../../components/couple/PartnerPicker";
import CoupleHeader from "../../components/couple/CoupleHeader";
import CoupleMessage from "../../components/couple/CoupleMessage";
import CoupleComposer from "../../components/couple/CoupleComposer";
import {
  SuggestionsStrip, CoupleAssistantModal,
} from "../../components/couple/CoupleSuggestions";
import ChatSkeleton from "../../components/chat/ChatSkeleton";
import {
  MOODS, BY_MOOD, GENERIC, QUESTIONS, GAMES, pick3,
} from "../../components/couple/coupleUtils";

import { useCoupleSocket } from "./couple/useCoupleSocket";
import { useCoupleMedia } from "./couple/useCoupleMedia";
import { useCoupleSend } from "./couple/useCoupleSend";

export default function CoupleChatScreen({ navigation, route }) {
  const { user } = useAuth();

  const [partner, setPartner] = useState(route.params?.user || null);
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

  const listRef = useRef(null);
  const typingTimer = useRef(null);
  const typingOn = useRef(false);
  const noticeTimer = useRef(null);

  const m = MOODS.find((x) => x[0] === mood) || MOODS[MOODS.length - 1];
  const accent = m[2];
  const bg = m[3];

  const flash = useCallback((msg, ms = 3000) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(msg);
    noticeTimer.current = setTimeout(() => setNotice(""), ms);
  }, []);

  // Partner picker
  useEffect(() => {
    if (partner) return;
    api(EP.connections)
      .then((d) => setConnections(d.connections || d.users || []))
      .catch(() => {});
  }, [partner]);

  // Socket
  const { wsSendNow } = useCoupleSocket({
    partnerUserId: partner?.user_id,
    currentUserId: user?.id,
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

  // Send paths
  const { send: _send, uploadAndSend, onMessagesChange } = useCoupleSend({
    wsSendNow,
    setMessages,
    setText,
    setSuggestions,
    uploading,
    setUploading,
    conn,
    currentUserId: user?.id,
    flash,
    setTypingOff: () => {
      typingOn.current = false;
      wsSendNow({ type: "typing_stop" });
    },
  });

  // Keep messages ref synced for watchdog
  useEffect(() => {
    onMessagesChange(messages);
  }, [messages, onMessagesChange]);

  // Media
  const media = useCoupleMedia({ uploadAndSend, closeAttach: () => setAttachOpen(false) });

  // Auto scroll
  useEffect(() => {
    const t = setTimeout(
      () => listRef.current?.scrollToEnd({ animated: true }),
      80
    );
    return () => clearTimeout(t);
  }, [messages.length]);

  const onChange = (v) => {
    setText(v);
    if (v && !typingOn.current) {
      typingOn.current = true;
      wsSendNow({ type: "typing_start" });
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      if (typingOn.current) {
        typingOn.current = false;
        wsSendNow({ type: "typing_stop" });
      }
    }, 1800);
  };

  const askAi = (action) => {
    setAiModal(false);
    if (action === "question") setSuggestions(pick3(QUESTIONS));
    else if (action === "game") setSuggestions(pick3(GAMES));
    else setSuggestions(pick3([...(BY_MOOD[mood] || []), ...GENERIC]));
  };

  if (!partner || !partner.user_id) {
    return (
      <PartnerPicker
        connections={connections}
        navigation={navigation}
        onPick={setPartner}
      />
    );
  }

  const canSend = text.trim().length > 0 && conn === "open" && !uploading;

  return (
    <SafeAreaView style={{ backgroundColor: bg }} className="flex-1">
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
      <Pressable
        onPress={() => navigation.navigate("HeartFusion", { partner })}
        style={{
          marginHorizontal: 14,
          marginTop: 10,
          marginBottom: 6,
          paddingVertical: 13,
          borderRadius: 14,
          backgroundColor: "#35152f",
          borderWidth: 1,
          borderColor: "#d9468f",
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
          💎 Send Two Hearts One Love ❤️
        </Text>
      </Pressable>

      {notice ? (
        <View className="flex-row items-center px-4 py-2.5 bg-[#ffe3e3]">
          <Ionicons name="alert-circle-outline" size={16} color="#c92a2a" />
          <Text className="text-[#c92a2a] text-xs ml-2 flex-1">{notice}</Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        {initialLoad && messages.length === 0 ? (
          <ChatSkeleton isCouple={true} />
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(x, i) => String(x.client_message_id || x.id || i)}
            contentContainerClassName="px-3.5 pt-4 pb-3 gap-2"
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              messages.length > 0 ? (
                <View className="items-center pb-3">
                  <View className="flex-row items-center px-3.5 py-1.5 rounded-full bg-white/80 border border-black/5">
                    <Ionicons name="heart" size={12} color={accent} />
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
                    style={{ borderWidth: 1, borderColor: `${accent}33` }}
                  >
                    <Ionicons name="heart" size={28} color={accent} />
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
            renderItem={({ item }) => (
              <CoupleMessage item={item} user={user} accent={accent} />
            )}
          />
        )}

        {typing && conn === "open" ? (
          <View className="px-4 pb-2">
            <View className="self-start flex-row items-center px-3 py-1.5 rounded-full bg-white border border-black/5">
              <View className="flex-row gap-1">
                <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: `${accent}AA` }} />
                <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: `${accent}55` }} />
              </View>
              <Text className="text-[#968b98] text-[11px] ml-2">typing</Text>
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