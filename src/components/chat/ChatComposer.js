import { View, Text, TextInput, Pressable, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { mmss } from "./chatUtils";

export default function ChatComposer({
  text,
  onChange,
  onSend,
  canSend,
  sending,
  recording,
  recMs,
  emojiOpen,
  attachOpen,
  onToggleEmoji,
  onToggleAttach,
  onCloseAttach,
  onCamera,
  onStartRec,
  onStopRec,
  onPickMedia,
  onPickDocument,
  onPickAudio,
  replyingTo,
  replyingToName,
  onCancelReply,
  inputRef,
  editingMessage,
  onCancelEdit,
}) {
  return (
    <View
      className="px-3 pt-1 pb-1"
      style={{ backgroundColor: "transparent", zIndex: attachOpen ? 40 : 1 }}
    >
      {editingMessage ? (
        <View className="mb-2 rounded-2xl bg-[#151515] border border-white/10 overflow-hidden">
          <View className="flex-row items-center px-3 py-2">
            <Ionicons name="create-outline" size={18} color="#60A5FA" />
            <View className="flex-1 ml-2">
              <Text className="text-[#60A5FA] text-sm font-bold">Editing message</Text>
              <Text className="text-[#d5deea] text-xs" numberOfLines={1}>
                {editingMessage.content}
              </Text>
            </View>
            <Pressable onPress={onCancelEdit} hitSlop={12} className="px-2 py-1">
              <Ionicons name="close" size={22} color="#c4d2ea" />
            </Pressable>
          </View>
        </View>
      ) : replyingTo ? (
        <View className="mb-2 rounded-2xl bg-[#151515] border border-white/10 overflow-hidden">
          <View className="flex-row items-stretch">
            <View className="w-1 bg-[#8bb8ff]" />
            <View className="flex-1 px-3 py-2">
              <Text className="text-[#8bb8ff] text-sm font-bold mb-1">
                {replyingToName || replyingTo.sender_name || replyingTo.sender?.name || "Message"}
              </Text>
              <Text className="text-[#d5deea] text-sm" numberOfLines={2} ellipsizeMode="tail">
                {replyingTo.content ||
                  (replyingTo.media_type === "image"
                    ? "📷 Photo"
                    : replyingTo.media_type === "video"
                      ? "🎥 Video"
                      : replyingTo.media_type === "audio"
                        ? "🎤 Voice message"
                        : "📎 File")}
              </Text>
            </View>
            <Pressable
              onPress={onCancelReply}
              hitSlop={12}
              className="px-3 items-center justify-center"
            >
              <Ionicons name="close" size={22} color="#c4d2ea" />
            </Pressable>
          </View>
        </View>
      ) : null}
      {recording ? (
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => onStopRec(false)}
            className="w-10 h-10 rounded-full border border-white/40 bg-[#151515] items-center justify-center active:opacity-70"
          >
            <Ionicons name="trash-outline" size={20} color="#ffffff" />
          </Pressable>
          <View className="flex-1 min-h-[42px] rounded-full bg-[#151515] border border-white/10 flex-row items-center px-4">
            <View className="w-2.5 h-2.5 rounded-full bg-[#ff5f6d] mr-3" />
            <Text className="text-white text-[15px] font-medium">{mmss(recMs)}</Text>
            <Text className="text-[#9299a5] text-[12px] ml-3">Recording…</Text>
          </View>
          <Pressable
            onPress={() => onStopRec(true)}
            className="w-10 h-10 rounded-full border border-white/40 bg-[#151515] items-center justify-center active:opacity-70"
          >
            <Ionicons name="arrow-up" size={22} color="#60A5FA" />
          </Pressable>
        </View>
      ) : (
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={onToggleAttach}
            hitSlop={6}
            className="w-10 h-10 rounded-full border border-white/40 bg-[#151515] items-center justify-center active:opacity-70"
          >
            <Ionicons name="add" size={29} color="#f2f2f2" />
          </Pressable>
          <View className="flex-1 flex-row items-center rounded-full bg-[#151515] border border-white/10 pl-3 pr-3 min-h-[42px]">
            <TextInput
              ref={inputRef}
              value={text}
              onChangeText={onChange}
              multiline
              maxLength={10000}
              placeholder="Message…"
              placeholderTextColor="#9299a5"
              className="flex-1 max-h-[110px] py-2 pl-1 text-white text-[15px]"
            />
            {!text.trim() ? (
              <Pressable
                onPress={onToggleEmoji}
                hitSlop={6}
                className="w-8 h-9 items-center justify-center active:opacity-70"
              >
                <Ionicons
                  name={emojiOpen ? "keypad-outline" : "happy-outline"}
                  size={22}
                  color="#f2f2f2"
                />
              </Pressable>
            ) : null}
          </View>
          {text.trim() ? (
            <Pressable
              onPress={onSend}
              disabled={!canSend || !!sending}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              className="w-10 h-10 rounded-full bg-[#151515] border border-white/40 items-center justify-center active:opacity-70"
            >
              <Ionicons name="send" size={22} color={canSend ? "#60A5FA" : "#777777"} />
            </Pressable>
          ) : (
            <Pressable
              onPress={onStartRec}
              disabled={!onStartRec}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Record voice message"
              className="w-10 h-10 rounded-full border border-white/40 bg-[#151515] items-center justify-center active:opacity-70"
            >
              <Ionicons name="mic-outline" size={23} color="#f2f2f2" />
            </Pressable>
          )}
        </View>
      )}
      <Modal
        visible={!!attachOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onCloseAttach}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            onPress={onCloseAttach}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0,0,0,0.18)",
            }}
          />
          <View
            className="rounded-xl overflow-hidden"
            style={{
              position: "absolute",
              left: 12,
              bottom: 82,
              width: 160,
              elevation: 30,
              zIndex: 30,
              backgroundColor: "rgba(21,21,21,0.86)",
            }}
          >
            {[
              ["Camera", onCamera],
              ["Document", onPickDocument],
              ["Gallery", onPickMedia],
              ["Audio", onPickAudio],
            ].map(([label, action]) => (
              <Pressable
                key={label}
                onPress={() => action?.()}
                className="px-4 py-3.5 active:bg-white/10"
                android_ripple={{ color: "rgba(255,255,255,0.12)" }}
                accessibilityRole="button"
                accessibilityLabel={label}
              >
                <Text className="text-[#EEEEEE] text-[14px] font-medium">{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}
