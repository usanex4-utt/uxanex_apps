import { View, Text, Pressable, FlatList, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function renderPinnedListVisibleModal({
  pinnedListVisible,
  setPinnedListVisible,
  pinnedMessages,
  jumpToMessage,
}) {
  return (
    <Modal
      visible={pinnedListVisible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => setPinnedListVisible(false)}
    >
      <Pressable
        onPress={() => setPinnedListVisible(false)}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.58)",
          justifyContent: "center",
          paddingHorizontal: 22,
        }}
      >
        <Pressable
          onPress={() => {}}
          style={{
            width: "100%",
            maxHeight: "70%",
            borderRadius: 16,
            backgroundColor: "#1A1B1F",
            paddingTop: 15,
            paddingBottom: 8,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 16,
              paddingBottom: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
              <Ionicons name="pin" size={18} color="#E0E0E0" />
              <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>
                Pinned messages ({pinnedMessages.length})
              </Text>
            </View>
            <Pressable
              onPress={() => setPinnedListVisible(false)}
              hitSlop={10}
              style={{ padding: 3 }}
            >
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
                style={{
                  minHeight: 58,
                  paddingHorizontal: 16,
                  paddingVertical: 11,
                  flexDirection: "row",
                  alignItems: "center",
                  borderBottomWidth: index === pinnedMessages.length - 1 ? 0 : 1,
                  borderBottomColor: "rgba(255,255,255,0.06)",
                }}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: "rgba(255,255,255,0.08)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 11,
                  }}
                >
                  <Ionicons name="pin" size={15} color="#D8D8D8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={2} style={{ color: "#F2F2F2", fontSize: 14 }}>
                    {item.content || (item.media_type ? item.media_type + " message" : "Message")}
                  </Text>
                  <Text style={{ color: "#999999", fontSize: 11, marginTop: 4 }}>
                    {item.created_at
                      ? new Date(item.created_at).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                          hour12: true,
                        })
                      : "Pinned message"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#999999" />
              </Pressable>
            )}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
