import { View, Text, Pressable, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function AccountSettingsScreen({ navigation }) {
  return (
    <SafeAreaView className="flex-1 bg-black" edges={["top"]}>
      <View className="h-16 flex-row items-center px-4 border-b border-white/10">
        <Pressable onPress={() => navigation.goBack()} className="w-10 h-10 items-center justify-center">
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>
        <Text className="ml-3 text-white text-[20px] font-bold">Account Settings</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18 }}>
        <Text className="text-[#9B9B9B] text-xs font-bold tracking-widest mb-3">SECURITY</Text>
        <Pressable
          onPress={() => navigation.navigate("TwoFactorSettings")}
          className="min-h-[72px] flex-row items-center rounded-2xl bg-[#202020] px-4"
        >
          <View className="w-11 h-11 rounded-xl bg-white/10 items-center justify-center mr-3">
            <Ionicons name="shield-checkmark-outline" size={23} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-white text-[15px] font-semibold">Two-Step Verification</Text>
            <Text className="text-[#A3A3A3] text-xs mt-1">Protect your account with an authenticator app</Text>
          </View>
          <Ionicons name="chevron-forward" size={19} color="#888888" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
