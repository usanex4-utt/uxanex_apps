
import React from "react";
import { View, Text, Pressable, Modal } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const DrawerRow = ({ icon, label, onPress, danger }) => (
  <Pressable
    onPress={onPress}
    className="h-12 flex-row items-center px-3 rounded-2xl mb-1 active:opacity-70"
  >
    <View
      className={`w-8 h-8 rounded-xl items-center justify-center ${
        danger ? "bg-red-500/12" : "bg-white/6"
      }`}
    >
      <Ionicons
        name={icon}
        size={17}
        color={danger ? "#ff6b6b" : "#bec8d5"}
      />
    </View>

    <Text
      className={`ml-3 text-[14px] font-medium ${
        danger ? "text-danger" : "text-[#bec8d5]"
      }`}
    >
      {label}
    </Text>
  </Pressable>
);

export default function HomeDrawer({
  visible,
  onClose,
  navigation,
  onSignOut,
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 bg-black/65 flex-row"
        onPress={onClose}
      >
        <Pressable
          className="w-[290px] max-w-[84%] h-full bg-[#090e15] border-r border-white/8 px-4 pt-14 pb-8"
          onPress={() => {}}
        >
          {/* Header */}
          <View className="flex-row justify-between items-center mb-8">
            <Text className="text-[20px] font-extrabold tracking-tight">
              <Text className="text-brand">UTA</Text>
              <Text className="text-white">NEXA</Text>
            </Text>

            <Pressable
              onPress={onClose}
              className="w-9 h-9 rounded-full bg-white/6 border border-white/10 items-center justify-center active:opacity-70"
            >
              <Ionicons
                name="close"
                size={18}
                color="#d9e1eb"
              />
            </Pressable>
          </View>

          {/* Explore */}
          <Text className="text-[#5d6a80] text-[12px] font-semibold px-3 mt-2 mb-2">
            Explore
          </Text>

          <DrawerRow
            icon="settings-outline"
            label="Moment Settings"
            onPress={() => {
              onClose();
              navigation.navigate("MomentSettings");
            }}
          />

          {/* Creator Hub */}
          <Text className="text-[#5d6a80] text-[12px] font-semibold px-3 mt-5 mb-2">
            Creator Hub
          </Text>

          <DrawerRow
            icon="medal-outline"
            label="Badges"
            onPress={() => {
              onClose();
              navigation.navigate("BadgesComingSoon");
            }}
          />

          <DrawerRow
            icon="wallet-outline"
            label="Monetization"
            onPress={() => {
              onClose();
              navigation.navigate("MonetizationComingSoon");
            }}
          />

          {/* Logout */}
          <View className="h-px bg-white/8 my-4" />

          <DrawerRow
            icon="log-out-outline"
            label="Log out"
            danger
            onPress={() => {
              onClose();
              onSignOut?.();
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
