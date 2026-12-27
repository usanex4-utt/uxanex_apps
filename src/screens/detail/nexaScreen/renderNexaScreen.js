import {
  View,
  Text,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import AiChatBubble from "../../../components/ai/AiChatBubble";
import AiOrb from "../../../components/ai/AiOrb";

export function renderNexaScreen({
  handleBack,
  isSpirit,
  toggleSpeak,
  autoSpeak,
  recording,
  stopRecording,
  setMessages,
  setLastUserMessage,
  setText,
  listRef,
  messages,
  assistantName,
  accentColor,
  handleRetry,
  ownerName,
  user,
  loading,
  startRecording,
  text,
  submitMessage,
  canSend,
}) {
  return (
    <SafeAreaView className="flex-1 bg-[#070d18]">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        {/* HEADER */}

        <View className="flex-row items-center px-4 py-3 border-b border-white/8">
          <Pressable
            onPress={handleBack}
            className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={23} color="#fff" />
          </Pressable>

          <View className="ml-3 mr-2">
            <AiOrb size={40} backgroundColor="#17152d" />
          </View>

          <View className="flex-1">
            <Text className="text-white font-extrabold text-[15px]">AI Spirit</Text>

            <Text className="text-[#b49af5] text-[11px] mt-0.5">
              {isSpirit ? "Your AI Spirit Conversation" : "Your AI Assistant"}
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={toggleSpeak}
              className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
            >
              <Ionicons
                name={autoSpeak ? "volume-high" : "volume-mute"}
                size={18}
                color="#b49af5"
              />
            </Pressable>

            <Pressable
              onPress={() => {
                if (recording) stopRecording();

                setMessages([]);
                setLastUserMessage("");
                setText("");
                Speech.stop();
              }}
              className="w-10 h-10 rounded-full bg-white/5 items-center justify-center"
            >
              <Ionicons name="refresh" size={19} color="#9aa9c2" />
            </Pressable>
          </View>
        </View>

        {/* CHAT */}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <AiChatBubble
              item={item}
              assistantName={assistantName}
              accentColor={accentColor}
              onRetry={!isSpirit ? handleRetry : undefined}
            />
          )}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 18,
            paddingBottom: 18,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-7">
              <AiOrb size={100} backgroundColor="#17152d" />

              <Text className="text-white text-[20px] font-extrabold mt-5 text-center">
                {isSpirit
                  ? `Meet ${ownerName}'s AI Spirit`
                  : `Namaste${user?.name ? `, ${user.name}` : ""}!`}
              </Text>

              <Text className="text-[#8290a8] text-[13px] text-center leading-6 mt-3">
                {isSpirit
                  ? "Start a conversation with this AI Spirit. You can type or speak your message."
                  : "Meet AI Spirit, your personal AI assistant. Ask questions, explore ideas and get help with your tasks."}
              </Text>

              <View className="mt-6 px-4 py-3 rounded-2xl bg-white/5 border border-white/8">
                <Text className="text-[#c4b5fd] text-[12px] text-center">
                  {isSpirit
                    ? "You are chatting with AI Spirit, not directly with the profile owner."
                    : "Your AI Spirit is ready to help you."}
                </Text>
              </View>
            </View>
          }
          ListFooterComponent={
            loading ? (
              <View className="flex-row items-center px-1 pb-2">
                <AiOrb size={32} backgroundColor="#17152d" />

                <Text className="text-[#a78bfa] text-[12px] ml-2">AI Spirit is thinking...</Text>
              </View>
            ) : null
          }
        />

        {/* RECORDING INDICATOR */}

        {recording && (
          <View className="flex-row items-center px-5 py-2 bg-red-500/10">
            <View className="w-2 h-2 rounded-full bg-red-500" />

            <Text className="text-red-300 text-[12px] ml-2">Listening... tap mic to stop</Text>
          </View>
        )}

        {/* INPUT */}

        <View className="px-3 py-3 border-t border-white/8 bg-[#0b1424]">
          <View className="flex-row items-end rounded-[24px] bg-[#152036] border border-white/10 px-3 py-2">
            <Pressable
              onPress={recording ? stopRecording : startRecording}
              disabled={loading}
              className={`w-10 h-10 rounded-full items-center justify-center mb-0.5 ${
                recording ? "bg-red-500" : "bg-white/5"
              }`}
            >
              <Ionicons
                name={recording ? "stop" : "mic"}
                size={19}
                color={recording ? "#fff" : "#b49af5"}
              />
            </Pressable>

            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Message AI Spirit..."
              placeholderTextColor="#71809a"
              multiline
              maxLength={isSpirit ? 4000 : 5000}
              editable={!loading}
              className="flex-1 text-white text-[14px] px-2 py-2 max-h-28"
              style={{
                minHeight: 40,
                textAlignVertical: "center",
              }}
            />

            <Pressable
              onPress={() => submitMessage()}
              disabled={!canSend}
              className={`w-10 h-10 rounded-full items-center justify-center mb-0.5 ${
                canSend ? "bg-[#7950d8]" : "bg-white/10"
              }`}
            >
              <Ionicons name="send" size={17} color={canSend ? "#fff" : "#71809a"} />
            </Pressable>
          </View>

          <Text className="text-[#64748b] text-[10px] text-center mt-2">
            {isSpirit
              ? "AI-generated responses may not always be accurate."
              : "AI Spirit can sometimes make mistakes."}
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
