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
import CoupleHeader from "../../../components/couple/CoupleHeader";
import CoupleMessage from "../../../components/couple/CoupleMessage";
import CoupleComposer from "../../../components/couple/CoupleComposer";
import CoupleSmokeBackground from "../../../components/couple/CoupleSmokeBackground";
import {
  SuggestionsStrip,
  CoupleAssistantModal,
} from "../../../components/couple/CoupleSuggestions";
import ChatSkeleton from "../../../components/chat/ChatSkeleton";
import { messageKey, getCoupleSenderId } from "./helpers";

export function renderCoupleChat({
  bg,
  partner,
  navigation,
  conn,
  typing,
  online,
  lastSeen,
  m,
  accent,
  setAiModal,
  notice,
  initialLoad,
  messages,
  listRef,
  closePickers,
  isMine,
  user,
  suggestions,
  send,
  setSuggestions,
  text,
  onChange,
  canSend,
  uploading,
  media,
  emojiOpen,
  attachOpen,
  setAttachOpen,
  setEmojiOpen,
  aiModal,
  askAi,
}) {
  return (
    <SafeAreaView style={{ backgroundColor: bg }} className="flex-1">
      <CoupleSmokeBackground />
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

      <View className="flex-row items-center mx-3.5 mt-[86px] mb-1.5 gap-2">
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
          <Ionicons name="sparkles" size={18} color={accent} />
        </Pressable>
      </View>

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
                  <Text className="text-[#382b3b] text-[16px] font-bold">Say something sweet</Text>
                  <Text className="text-[#968b98] text-[12px] text-center mt-1">
                    Send the first message, or tap a quick action above.
                  </Text>
                </View>
              )
            }
            renderItem={({ item }) => {
              const mine = isMine(getCoupleSenderId(item));
              return (
                <View
                  style={{
                    width: "100%",
                    flexDirection: "row",
                    justifyContent: mine ? "flex-end" : "flex-start",
                    alignItems: "flex-end",
                  }}
                >
                  <CoupleMessage item={item} user={user} accent={accent} isMine={mine} />
                </View>
              );
            }}
          />
        )}

        {typing && conn === "open" ? (
          <View className="px-4 pb-2">
            <View className="self-start flex-row items-center px-3 py-1.5 rounded-full bg-white border border-black/5">
              <View className="flex-row gap-1">
                <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                <View
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: `${accent}AA` }}
                />
                <View
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: `${accent}55` }}
                />
              </View>
              <Text className="text-[#968b98] text-[11px] ml-2">typing</Text>
            </View>
          </View>
        ) : null}

        <SuggestionsStrip
          suggestions={suggestions}
          accent={accent}
          onPick={(v) => send(v)}
          onClose={() => setSuggestions([])}
        />

        <CoupleComposer
          text={text}
          onChange={onChange}
          onSend={() => send(text)}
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
