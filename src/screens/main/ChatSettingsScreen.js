import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function ChatSettingsScreen({ navigation, onBack }) {
  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: "rgba(26, 26, 26, 0.90)" }}
      edges={["top"]}
    >
      <View className="h-16 flex-row items-center px-4">
        <Pressable
          onPress={onBack || (() => navigation?.goBack())}
          hitSlop={10}
          className="w-10 h-10 items-center justify-center rounded-full active:bg-white/10"
        >
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>
        <Text
          className="ml-3 text-white text-[20px]"
          style={{ fontWeight: "300", letterSpacing: 1.25 }}
        >
          Chat settings
        </Text>
      </View>

      <View className="flex-1 px-[18px] pt-[22px]">
        <Text className="text-[13px] font-medium text-[#A7A7A7] mb-3">
          Who can see my chat experience
        </Text>
        {[
          { label: "Last seen", icon: "time-outline" },
          { label: "Online", icon: "radio-button-on-outline" },
          { label: "Calls", icon: "call-outline" },
          { label: "Chat lock", icon: "lock-closed-outline" },
          { label: "Read receipts", icon: "checkmark-done-outline" },
          { label: "Block chat", icon: "ban-outline" },
          { label: "Default message timer", icon: "timer-outline" },
        ].map((item) => (
          <View key={item.label} className="min-h-[54px] flex-row items-center">
            <Ionicons name={item.icon} size={20} color="#BDBDBD" />
            <Text
              className="ml-4 text-[15px] text-white"
              style={{ fontWeight: "300", letterSpacing: 0.25 }}
            >
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}
