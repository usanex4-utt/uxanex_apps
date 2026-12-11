// src/screens/detail/CallScreen.web.js
import React from "react";
import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function CallScreenWeb({ navigation }) {
  return (
    <SafeAreaView className="flex-1 bg-[#05070b] items-center justify-center px-6">
      <View className="w-24 h-24 rounded-full bg-brand/10 items-center justify-center mb-6">
        <Ionicons name="phone-portrait-outline" size={48} color="#4aa8ff" />
      </View>
      <Text className="text-white text-[22px] font-extrabold text-center">
        Mobile App Required
      </Text>
      <Text className="text-[#8493ab] text-[14px] mt-3 text-center leading-6">
        Voice and video calls are currently only supported on the UtaNexa mobile app (Android & iOS). Please open the app on your phone.
      </Text>
      <Pressable
        onPress={() => navigation.goBack()}
        className="mt-8 px-8 h-12 rounded-full bg-brand items-center justify-center active:opacity-80"
      >
        <Text className="text-white font-bold">Go Back</Text>
      </Pressable>
    </SafeAreaView>
  );
}