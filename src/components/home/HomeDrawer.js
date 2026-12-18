import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const SECTIONS = [
  {
    title: "ACCOUNT",
    items: [
      { icon: "person-circle-outline", label: "Profile Settings", screen: "Profile" },
      { icon: "settings-outline", label: "Account Settings" },
      { icon: "shield-checkmark-outline", label: "Privacy & Security" },
      { icon: "person-remove-outline", label: "Blocked Users" },
      { icon: "checkmark-done-circle-outline", label: "Account Verification" },
      { icon: "megaphone-outline", label: "Ad Profile" },
    ],
  },
  {
    title: "APP SETTINGS",
    items: [
      { icon: "notifications-outline", label: "Notification Settings" },
      { icon: "chatbubble-ellipses-outline", label: "Chat Settings" },
      { icon: "heart-outline", label: "Couple Settings" },
      { icon: "people-outline", label: "Connection Settings" },
      { icon: "time-outline", label: "Moment Settings", screen: "MomentSettings" },
      { icon: "videocam-outline", label: "Reels Settings" },
      { icon: "analytics-outline", label: "Analysis", screen: "ReelAnalysis" },
    ],
  },
  {
    title: "AI",
    items: [
      { icon: "sparkles-outline", label: "Spirit AI Settings", screen: "AiSpirit" },
    ],
  },
  {
    title: "HELP & INFORMATION",
    items: [
      { icon: "headset-outline", label: "Help & Support" },
      { icon: "document-text-outline", label: "Policies" },
      { icon: "information-circle-outline", label: "About UtaNexa" },
    ],
  },
];

const DrawerRow = ({ icon, label, onPress }) => (
  <Pressable
    onPress={onPress}
    className="min-h-[48px] flex-row items-center px-2 rounded-xl mb-1 active:bg-white/5"
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <View className="w-8 h-8 items-center justify-center mr-3">
      <Ionicons name={icon} size={21} color="#FFFFFF" />
    </View>
    <Text className="flex-1 text-[14px] font-medium text-white">{label}</Text>
    <Ionicons name="chevron-forward" size={16} color="#AAB0B5" />
  </Pressable>
);

export default function HomeDrawer({ visible, onClose, navigation, onSignOut }) {
  const [confirmLogout, setConfirmLogout] = useState(false);

  const navigateTo = (screen, params) => {
    onClose?.();
    navigation.navigate(screen, params);
  };

  const handleRowPress = (item) => {
    if (item.screen === "AiSpirit") {
      navigateTo("AiSpirit", { isOwner: true });
      return;
    }
    if (item.screen) {
      navigateTo(item.screen, item.screen === "Profile" ? { me: true } : undefined);
      return;
    }
    onClose?.();
    Alert.alert(item.label, "This setting will be available soon.");
  };

  const handleSignOut = () => {
    setConfirmLogout(true);
  };

  const confirmAndLogout = () => {
    setConfirmLogout(false);
    onClose?.();
    if (typeof onSignOut === "function") {
      onSignOut();
    } else {
      console.error("[Logout] onSignOut callback is missing.");
    }
  };

  const handleDeleteAccount = () => {
    onClose?.();
    Alert.alert(
      "Delete Account",
      "Account deletion is not available from this menu yet. Your account will not be changed.",
      [{ text: "OK" }]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable className="flex-1 bg-black/65 flex-row" onPress={onClose}>
        <Pressable
          className="w-[250px] max-w-[76%] h-[92%] mt-6 mb-6 self-start rounded-[28px] bg-[#1A1E21] border border-[#41474B] px-3 pt-5 pb-4 overflow-hidden"
          onPress={() => {}}
        >
          <View className="flex-row items-center px-1 pb-4 border-b border-[#41474B]">
            <Pressable
              onPress={onClose}
              hitSlop={10}
              className="w-9 h-9 rounded-full items-center justify-center bg-white/5 mr-2"
            >
              <Ionicons name="arrow-back" size={21} color="#FFFFFF" />
            </Pressable>
            <Text className="text-white text-[18px] font-bold">Settings</Text>
          </View>

          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 14, paddingBottom: 18 }}
          >
            {SECTIONS.map((section) => (
              <View key={section.title} className="mb-4">
                <Text className="text-[#929BA2] text-[10px] font-bold tracking-[1.4px] px-2 mb-2">
                  {section.title}
                </Text>
                {section.items.map((item) => (
                  <DrawerRow
                    key={item.label}
                    icon={item.icon}
                    label={item.label}
                    onPress={() => handleRowPress(item)}
                  />
                ))}
              </View>
            ))}

            <View className="border-t border-[#41474B] pt-3 mt-1">
              <DrawerRow
                icon="log-out-outline"
                label="Logout Account"
                onPress={handleSignOut}
              />
              <Pressable
                onPress={handleDeleteAccount}
                className="min-h-[48px] flex-row items-center px-2 rounded-xl active:bg-red-500/10"
              >
                <View className="w-8 h-8 items-center justify-center mr-3">
                  <Ionicons name="trash-outline" size={21} color="#FF6262" />
                </View>
                <Text className="flex-1 text-[14px] font-medium text-[#FF6262]">Delete Account</Text>
                <Ionicons name="chevron-forward" size={16} color="#FF7777" />
              </Pressable>
            </View>
            <Text className="text-[#778188] text-[10px] text-center mt-3">UtaNexa Settings</Text>
          </ScrollView>

          {confirmLogout && (
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
                backgroundColor: "rgba(0,0,0,0.78)",
                alignItems: "center",
                justifyContent: "center",
                padding: 18,
              }}
            >
              <View className="w-full rounded-2xl bg-[#252B2F] border border-[#596168] p-4">
                <Ionicons name="log-out-outline" size={28} color="#FFFFFF" />
                <Text className="text-white text-[17px] font-bold mt-3">Logout Account?</Text>
                <Text className="text-[#C5CDD2] text-[13px] mt-2">Are you sure you want to logout from UtaNexa?</Text>
                <View className="flex-row mt-5" style={{ gap: 10 }}>
                  <Pressable
                    onPress={() => setConfirmLogout(false)}
                    className="flex-1 items-center justify-center rounded-xl py-3 bg-[#41494F]"
                    accessibilityRole="button"
                  >
                    <Text className="text-white font-semibold">Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={confirmAndLogout}
                    className="flex-1 items-center justify-center rounded-xl py-3 bg-[#FFFFFF]"
                    accessibilityRole="button"
                  >
                    <Text className="text-[#111619] font-bold">Logout</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
