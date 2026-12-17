
import React from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

// Reusable Drawer Row
const DrawerRow = ({ icon, label, onPress, danger = false }) => (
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
        danger ? "text-red-400" : "text-[#bec8d5]"
      }`}
    >
      {label}
    </Text>

    <View className="flex-1" />

    <Ionicons
      name="chevron-forward"
      size={15}
      color="#64748b"
    />
  </Pressable>
);

// AI Spirit Drawer Row
const AiSpiritRow = ({ onPress }) => (
  <Pressable
    onPress={onPress}
    className="h-12 flex-row items-center px-3 rounded-2xl mb-1 active:opacity-70"
  >
    <View className="w-8 h-8 rounded-xl items-center justify-center bg-[#7950d8]/15">
      <Image
        source={require("../../../assets/loading.gif")}
        style={{
          width: 27,
          height: 27,
        }}
        resizeMode="contain"
      />
    </View>

    <Text className="ml-3 text-[14px] font-medium text-[#c4b5fd]">
      AI Spirit Settings
    </Text>

    <View className="flex-1" />

    <Ionicons
      name="chevron-forward"
      size={16}
      color="#8290a8"
    />
  </Pressable>
);

export default function HomeDrawer({
  visible,
  onClose,
  navigation,
  onSignOut,
}) {
  const navigateTo = (screen, params) => {
    onClose?.();
    navigation.navigate(screen, params);
  };

  const handleSignOut = () => {
    onClose?.();
    onSignOut?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        className="flex-1 bg-black/65 flex-row"
        onPress={onClose}
      >
        {/* Drawer */}
        <Pressable
          className="w-[290px] max-w-[84%] h-[92%] mt-6 mb-6 self-start rounded-[28px] bg-[#292929] border border-[#414141] px-4 pt-10 pb-8 overflow-hidden"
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
            onPress={() => navigateTo("MomentSettings")}
          />

          {/* AI Spirit */}
          <AiSpiritRow
            onPress={() =>
              navigateTo("AiSpirit", {
                isOwner: true,
              })
            }
          />

          {/* Creator Hub */}
          <Text className="text-[#5d6a80] text-[12px] font-semibold px-3 mt-5 mb-2">
            Creator Hub
          </Text>

          <DrawerRow
            icon="medal-outline"
            label="Badges"
            onPress={() =>
              navigateTo("BadgesComingSoon")
            }
          />

          <DrawerRow
            icon="wallet-outline"
            label="Monetization"
            onPress={() =>
              navigateTo("MonetizationComingSoon")
            }
          />

          {/* Logout */}
          <View className="h-px bg-white/8 my-4" />

          <DrawerRow
            icon="log-out-outline"
            label="Log out"
            danger
            onPress={handleSignOut}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
