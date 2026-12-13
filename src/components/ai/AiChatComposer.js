import React from "react";
import { View, TextInput, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function AiChatComposer({
  value,
  onChangeText,
  onSend,
  placeholder = "Message...",
  loading = false,
  accentColor = "#6366f1",
}) {
  const canSend = Boolean(value?.trim()) && !loading;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: "#090e18",
        borderTopWidth: 1,
        borderTopColor: "#202938",
      }}
    >
      <View
        style={{
          flex: 1,
          minHeight: 48,
          borderRadius: 25,
          backgroundColor: "#151d2a",
          justifyContent: "center",
          paddingHorizontal: 17,
          marginRight: 10,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#788397"
          multiline
          maxLength={4000}
          style={{
            color: "#ffffff",
            fontSize: 14,
            maxHeight: 110,
            paddingVertical: 11,
          }}
        />
      </View>

      <Pressable
        onPress={onSend}
        disabled={!canSend}
        style={{
          width: 46,
          height: 46,
          borderRadius: 23,
          backgroundColor: canSend ? accentColor : "#303847",
          alignItems: "center",
          justifyContent: "center",
          opacity: canSend ? 1 : 0.65,
        }}
      >
        <Ionicons name="send" size={19} color="#ffffff" />
      </Pressable>
    </View>
  );
}
