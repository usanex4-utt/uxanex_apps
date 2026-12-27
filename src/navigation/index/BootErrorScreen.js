import { View, Text, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

// =====================================================
// BOOT ERROR
// =====================================================
export function BootErrorScreen({ onRetry }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#05070b",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        paddingTop: Math.max(insets.top, 12) + 12,
        paddingBottom: Math.max(insets.bottom, 12) + 12,
      }}
    >
      <Ionicons name="cloud-offline-outline" size={48} color="#ff6b6b" />

      <Text
        style={{
          color: "#fff",
          fontSize: 18,
          fontWeight: "700",
          marginTop: 18,
        }}
      >
        Connection Problem
      </Text>

      <Text
        style={{
          color: "#9ca3af",
          fontSize: 14,
          marginTop: 10,
          textAlign: "center",
          lineHeight: 22,
        }}
      >
        Please check your internet connection. Your session has not been intentionally cleared.
      </Text>

      <Pressable
        onPress={onRetry}
        style={({ pressed }) => ({
          marginTop: 24,
          paddingHorizontal: 32,
          paddingVertical: 13,
          backgroundColor: pressed ? "#145dcc" : "#247cff",
          borderRadius: 12,
        })}
      >
        <Text
          style={{
            color: "#fff",
            fontSize: 15,
            fontWeight: "700",
          }}
        >
          Retry
        </Text>
      </Pressable>
    </View>
  );
}
