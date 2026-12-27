import { View, Text, Pressable, Modal, Share } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { absUrl } from "../../../api/client";
import { EMOJIS } from "../chatUtils";
import { EmojiPicker } from "./EmojiPicker";

export function renderReactionPopupOpenModal({
  reactionPopupOpen,
  fullEmojiPickerOpen,
  setReactionPopupOpen,
  setFullEmojiPickerOpen,
  onReactionPickerClose,
  reactionPopupPosition,
  onReact,
  m,
  windowWidth,
  isMine,
  onReply,
  onPin,
  onDelete,
}) {
  return (
    <Modal
      visible={reactionPopupOpen || fullEmojiPickerOpen}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        setReactionPopupOpen(false);
        setFullEmojiPickerOpen(false);
        onReactionPickerClose?.();
      }}
    >
      <View style={{ flex: 1 }} pointerEvents="box-none">
        <Pressable
          onPress={() => {
            setReactionPopupOpen(false);
            setFullEmojiPickerOpen(false);
            onReactionPickerClose?.();
          }}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: "rgba(0,0,0,0.10)",
            zIndex: 0,
            elevation: 0,
          }}
        />
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: reactionPopupPosition.top,
            left: reactionPopupPosition.left,
            width: reactionPopupPosition.width,
            zIndex: 1000,
            elevation: 1000,
          }}
        >
          {fullEmojiPickerOpen ? (
            <EmojiPicker
              emojis={EMOJIS}
              onPick={(emoji) => {
                onReact?.(m, emoji);
                setFullEmojiPickerOpen(false);
                setReactionPopupOpen(false);
                onReactionPickerClose?.();
              }}
              onClose={() => setFullEmojiPickerOpen(false)}
              onSwapPosition={() => {}}
            />
          ) : (
            <>
              <View
                style={{
                  width: "100%",
                  minHeight: 62,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 30,
                  backgroundColor: "rgba(26,26,26,0.97)",
                  flexDirection: "row",
                  flexWrap: "nowrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 7,
                }}
              >
                {["❤️", "😂", "😍", "😮", "😢", "👍"].map((emoji) => (
                  <Pressable
                    key={emoji}
                    onPress={() => {
                      onReact?.(m, emoji);
                      setReactionPopupOpen(false);
                      onReactionPickerClose?.();
                    }}
                    hitSlop={6}
                    style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ fontSize: 28 }}>{emoji}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => setFullEmojiPickerOpen(true)}
                  hitSlop={7}
                  style={{ width: 30, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="add-outline" size={27} color="#FFFFFF" />
                </Pressable>
              </View>
              <View
                style={{
                  width: Math.min(220, windowWidth - 20),
                  backgroundColor: "rgba(26,26,26,0.97)",
                  borderRadius: 17,
                  paddingHorizontal: 5,
                  paddingVertical: 4,
                }}
              >
                <View
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 9,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{ color: "#BDBDBD", fontSize: 11, fontWeight: "500", flex: 1 }}
                  >
                    {isMine ? "Sent" : "Received"} ·{" "}
                    {m.created_at && !Number.isNaN(new Date(m.created_at).getTime())
                      ? new Date(m.created_at).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                          hour12: true,
                        })
                      : "Time unavailable"}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setReactionPopupOpen(false);
                      setFullEmojiPickerOpen(false);
                      onReactionPickerClose?.();
                    }}
                    hitSlop={8}
                    style={{
                      width: 28,
                      height: 30,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name="close" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>
                {[
                  { label: "Reply", icon: "arrow-undo-outline", action: () => onReply?.(m) },
                  {
                    label: "Forward",
                    icon: "arrow-redo-outline",
                    action: () =>
                      Share.share({ message: String(m.content || m.media_url || "Message") }),
                  },
                  {
                    label: "Copy",
                    icon: "copy-outline",
                    action: async () => {
                      if (m.content) await Clipboard.setStringAsync(String(m.content));
                      else if (m.media_url)
                        await Clipboard.setStringAsync(String(absUrl(m.media_url)));
                    },
                  },
                  {
                    label: m.is_pinned ? "Unpin" : "Pin",
                    icon: m.is_pinned ? "pin" : "pin-outline",
                    action: () => onPin?.(m),
                  },
                  {
                    label: "Delete",
                    icon: "trash-outline",
                    danger: true,
                    action: () => onDelete?.(m),
                  },
                ].map((item) => (
                  <Pressable
                    key={item.label}
                    onPress={async () => {
                      setReactionPopupOpen(false);
                      setFullEmojiPickerOpen(false);
                      onReactionPickerClose?.();
                      try {
                        await item.action();
                      } catch (error) {
                        console.warn("Message action failed:", error);
                      }
                    }}
                    android_ripple={{ color: "rgba(255,255,255,0.12)" }}
                    style={{
                      height: 55,
                      paddingHorizontal: 13,
                      flexDirection: "row",
                      alignItems: "center",
                      zIndex: 1001,
                      elevation: 2,
                    }}
                  >
                    <Ionicons
                      name={item.icon}
                      size={23}
                      color={item.danger ? "#E58A8A" : "#E5E5E5"}
                      style={{ width: 34 }}
                    />
                    <Text
                      style={{
                        color: item.danger ? "#E58A8A" : "#F2F2F2",
                        fontSize: 17,
                        fontWeight: "500",
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
