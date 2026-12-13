import React from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AiOrb from "./AiOrb";

export default function AiChatBubble({
  item,
  assistantName = "AI",
  accentColor = "#6366f1",
  onRetry,
}) {
  const isUser = item?.role === "user";
  const isError = Boolean(item?.error || item?.isError);
  const canRetry = Boolean(item?.canRetry && onRetry);
  const content = item?.content ?? item?.text ?? "";

  return (
    <View
      style={{
        width: "100%",
        flexDirection: "row",
        justifyContent: isUser ? "flex-end" : "flex-start",
        alignItems: "flex-end",
        marginBottom: 12,
        paddingHorizontal: 2,
      }}
    >
      {!isUser && (
        <View style={{ marginRight: 8, marginBottom: 4 }}>
          <AiOrb size={30} backgroundColor="#17152d" />
        </View>
      )}

      <View
        style={{
          maxWidth: "86%",
          borderRadius: 20,
          borderBottomRightRadius: isUser ? 5 : 20,
          borderBottomLeftRadius: isUser ? 20 : 5,
          backgroundColor: isUser
            ? accentColor
            : isError
              ? "#351c29"
              : "#151f32",
          borderWidth: isUser ? 0 : 1,
          borderColor: isError ? "#7f3345" : "#293449",
          paddingHorizontal: 15,
          paddingVertical: 11,
        }}
      >
        {!isUser && (
          <Text
            style={{
              color: accentColor === "#4f8cff" ? "#8db9ff" : "#c4b5fd",
              fontSize: 11,
              fontWeight: "700",
              marginBottom: 5,
            }}
          >
            {assistantName}
          </Text>
        )}

        <Text
          selectable
          style={{
            color: isError ? "#fca5a5" : "#f3f6ff",
            fontSize: 14,
            lineHeight: 22,
          }}
        >
          {content}
        </Text>

        {canRetry && (
          <Pressable
            onPress={onRetry}
            style={{
              marginTop: 10,
              paddingHorizontal: 13,
              paddingVertical: 8,
              borderRadius: 10,
              backgroundColor: accentColor,
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <Ionicons name="refresh" size={14} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700", marginLeft: 6 }}>
              Tap to Retry
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}