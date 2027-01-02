import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function AccountSettingsScreen({ navigation, onBack }) {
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
          Account Settings
        </Text>
      </View>

      <View className="flex-1 px-[18px] pt-[22px]">
        <Text className="text-[13px] font-medium text-[#A7A7A7] mb-3">
          SECURITY
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Two-Step Verification"
          onPress={() => navigation?.navigate("TwoFactorSettings")}
          className="min-h-[72px] flex-row items-center rounded-2xl bg-[#202020] px-4"
        >
          <View className="w-11 h-11 rounded-xl bg-white/10 items-center justify-center mr-3">
            <Ionicons name="shield-checkmark-outline" size={23} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-white text-[15px] font-semibold">
              Two-Step Verification
            </Text>
            <Text className="text-[#A3A3A3] text-xs mt-1">
              Protect your account with an authenticator app
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={19} color="#888888" />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
