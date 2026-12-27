import { useState } from "react";
import { View, Text, Pressable, TextInput, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// =====================================================
// EMOJI PICKER
// =====================================================
export const EmojiPicker = ({ emojis = [], onPick, onClose, onSwapPosition }) => {
  const [activeTab, setActiveTab] = useState("emoji");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");

  const filteredEmojis = searchText.trim()
    ? emojis.filter((emoji) => String(emoji).includes(searchText.trim()))
    : emojis;

  return (
    <View
      style={{
        backgroundColor: "#101010",
        borderColor: "#292929",
        borderWidth: 1,
        borderRadius: 18,
        marginHorizontal: 8,
        marginVertical: 4,
        overflow: "hidden",
        maxHeight: 214,
      }}
    >
      <View
        style={{
          minHeight: 38,
          paddingHorizontal: 9,
          flexDirection: "row",
          alignItems: "center",
          borderBottomWidth: 1,
          borderBottomColor: "#252525",
          backgroundColor: "#151515",
        }}
      >
        <Pressable
          onPress={() => setSearchOpen((value) => !value)}
          hitSlop={8}
          style={{ width: 30, alignItems: "flex-start", justifyContent: "center" }}
        >
          <Ionicons name="search-outline" size={18} color="#B8B8B8" />
        </Pressable>

        {searchOpen ? (
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search emoji"
            placeholderTextColor="#777777"
            autoFocus
            style={{ flex: 1, color: "#FFFFFF", fontSize: 12, paddingVertical: 5 }}
          />
        ) : (
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 19,
            }}
          >
            <Pressable
              onPress={() => setActiveTab("emoji")}
              style={{ alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons
                name="happy-outline"
                size={19}
                color={activeTab === "emoji" ? "#FFFFFF" : "#777777"}
              />
              {activeTab === "emoji" ? (
                <View
                  style={{
                    height: 2,
                    width: 17,
                    borderRadius: 2,
                    backgroundColor: "#D0D0D0",
                    marginTop: 2,
                  }}
                />
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => setActiveTab("gif")}
              style={{ alignItems: "center", justifyContent: "center" }}
            >
              <Text
                style={{
                  color: activeTab === "gif" ? "#FFFFFF" : "#777777",
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                GIF
              </Text>
              {activeTab === "gif" ? (
                <View
                  style={{
                    height: 2,
                    width: 17,
                    borderRadius: 2,
                    backgroundColor: "#D0D0D0",
                    marginTop: 2,
                  }}
                />
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => setActiveTab("sticker")}
              style={{ alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons
                name="sticker-outline"
                size={18}
                color={activeTab === "sticker" ? "#FFFFFF" : "#777777"}
              />
              {activeTab === "sticker" ? (
                <View
                  style={{
                    height: 2,
                    width: 17,
                    borderRadius: 2,
                    backgroundColor: "#D0D0D0",
                    marginTop: 2,
                  }}
                />
              ) : null}
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={onSwapPosition}
          hitSlop={8}
          style={{ width: 29, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="swap-vertical-outline" size={19} color="#B8B8B8" />
        </Pressable>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          style={{ width: 25, alignItems: "flex-end", justifyContent: "center" }}
        >
          <Ionicons name="close" size={20} color="#B8B8B8" />
        </Pressable>
      </View>

      {activeTab === "emoji" ? (
        <ScrollView
          style={{ maxHeight: 166 }}
          contentContainerStyle={{
            paddingHorizontal: 7,
            paddingVertical: 5,
            flexDirection: "row",
            flexWrap: "wrap",
          }}
          showsVerticalScrollIndicator={true}
          nestedScrollEnabled
          keyboardShouldPersistTaps="always"
        >
          {filteredEmojis.map((emoji, index) => (
            <Pressable
              key={`${emoji}-${index}`}
              onPress={() => onPick?.(emoji)}
              style={{ width: "12.5%", alignItems: "center", paddingVertical: 5 }}
            >
              <Text style={{ fontSize: 32 }}>{emoji}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={{ height: 112, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#888888", fontSize: 12 }}>
            {activeTab === "gif" ? "GIFs" : "Stickers"}
          </Text>
        </View>
      )}
    </View>
  );
};
