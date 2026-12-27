import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function renderHomeHeader({ isNarrow, setMenu, navigation, unreadCount, setCreate }) {
  return (
    <View className={`h-16 flex-row items-center justify-between ${isNarrow ? "px-3" : "px-4"}`}>
      <Pressable
        onPress={() => setMenu(true)}
        className="w-10 h-10 items-center justify-center active:opacity-70"
      >
        <View
          style={{
            width: 22,
            height: 18,
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          {[22, 16, 11].map((lineWidth) => (
            <View
              key={lineWidth}
              style={{
                width: lineWidth,
                height: 2,
                borderRadius: 2,
                backgroundColor: "#fff",
              }}
            />
          ))}
        </View>
      </Pressable>

      <Text
        maxFontSizeMultiplier={1.2}
        style={{
          marginLeft: isNarrow ? 24 : 32,
          fontSize: isNarrow ? 19 : 22,
          fontWeight: "800",
          letterSpacing: -0.5,
        }}
      >
        <Text className="text-brand">UTA</Text>
        <Text className="text-white">NEXA</Text>
      </Text>

      <View className="flex-row items-center gap-2">
        {/* NOTIFICATION BELL */}
        <Pressable
          onPress={() => navigation.navigate("Notifications")}
          className="w-10 h-10 rounded-full bg-white/5 border border-white/10 items-center justify-center active:opacity-70"
        >
          <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />

          {unreadCount > 0 ? (
            <View
              style={{
                position: "absolute",
                top: -3,
                right: -3,
                minWidth: 18,
                height: 18,
                borderRadius: 10,
                backgroundColor: "#EF4444",
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 4,
                borderWidth: 1.5,
                borderColor: "#05070b",
              }}
            >
              <Text
                allowFontScaling={false}
                style={{
                  color: "#FFFFFF",
                  fontSize: 10,
                  fontWeight: "800",
                }}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>

        {/* CREATE BUTTON */}
        <Pressable
          onPress={() => setCreate(true)}
          className="w-10 h-10 rounded-full bg-brand items-center justify-center active:opacity-80"
        >
          <Ionicons name="add" size={24} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}
