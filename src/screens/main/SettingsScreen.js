import { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { registerForWebPushNotifications } from "../../services/webPushNotifications";

const SECTIONS = [
  {
    title: "ACCOUNT",
    items: [
      { icon: "settings-outline", label: "Account settings" },
      { icon: "person-remove-outline", label: "Blocked users" },
      { icon: "shield-checkmark-outline", label: "Privacy & security" },
      { icon: "checkmark-done-circle-outline", label: "Account verification" },
    ],
  },
  {
    title: "CHAT",
    items: [
      {
        icon: "chatbubble-ellipses-outline",
        label: "Chat settings",
        route: "ChatSettings",
      },
    ],
  },
  {
    title: "PERFORMANCE",
    items: [
      { icon: "notifications-outline", label: "Notifications" },
    ],
  },
  {
    title: "SUPPORT",
    items: [
      { icon: "help-circle-outline", label: "Help & support" },
      { icon: "document-text-outline", label: "Policies" },
      { icon: "information-circle-outline", label: "About UtaNexa" },
    ],
  },
];

function SettingRow({ icon, label, danger = false, onPress }) {
  const content = (
    <>
      <Ionicons
        name={icon}
        size={21}
        color={danger ? "#F87171" : "#E5E7EB"}
      />
      <Text
        className={
          danger
            ? "flex-1 text-[15px] font-semibold text-[#F87171]"
            : "flex-1 text-[15px] font-medium text-white"
        }
      >
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={18} color="#858585" />
    </>
  );

  if (!onPress) {
    return (
      <View className="min-h-[56px] flex-row items-center px-2 gap-4">
        {content}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      className="min-h-[56px] flex-row items-center px-2 gap-4 active:opacity-70"
    >
      {content}
    </Pressable>
  );
}

export default function SettingsScreen({ navigation }) {
  const { signOut } = useAuth();
  const [notificationStatus, setNotificationStatus] = useState("");

  const handleEnableNotifications = async () => {
    if (Platform.OS !== "web") {
      Alert.alert(
        "Notifications",
        "Mobile push notifications are managed by your device settings."
      );
      return;
    }

    setNotificationStatus("Enabling browser notifications...");

    try {
      const token = await registerForWebPushNotifications();

      if (token) {
        setNotificationStatus("Browser notifications enabled successfully.");
      } else {
        setNotificationStatus(
          "Notifications not enabled. Allow browser notifications and try again."
        );
      }
    } catch (error) {
      console.error("[WEB PUSH] Registration failed:", error);
      setNotificationStatus("Could not enable notifications. Please try again.");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#000000]" edges={["top"]}>
      <View className="h-16 flex-row items-center px-4 border-b border-white/10">
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          className="w-10 h-10 items-center justify-center rounded-full active:bg-white/10"
        >
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>

        <Text className="ml-3 text-white text-[20px] font-bold">
          Settings
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 22,
          paddingBottom: 36,
        }}
        showsVerticalScrollIndicator={false}
      >
        {SECTIONS.map((section, index) => (
          <View key={section.title} className="mb-7">
            <Text className="mb-3 ml-2 text-[12px] font-extrabold tracking-[1.5px] text-[#A7A7A7]">
              {section.title}
            </Text>

            <View className="rounded-2xl bg-[#292929] px-3 py-1">
              {section.items.map((item) => (
                <SettingRow
                  key={item.label}
                  icon={item.icon}
                  label={item.label}
                  onPress={
                    item.route === "ChatSettings"
                      ? () => navigation.navigate("ChatSettings")
                      : item.label === "Account settings"
                        ? () => navigation.navigate("AccountSettings")
                        : item.label === "Notifications"
                        ? handleEnableNotifications
                        : undefined
                  }
                />
              ))}
            </View>

            {section.title === "PERFORMANCE" && notificationStatus ? (
              <Text className="mt-2 px-2 text-[13px] text-[#A7A7A7]">
                {notificationStatus}
              </Text>
            ) : null}
          </View>
        ))}

        <View className="mb-7">
          <Text className="mb-3 ml-2 text-[12px] font-extrabold tracking-[1.5px] text-[#A7A7A7]">
            ACCOUNT ACTION
          </Text>

          <View className="rounded-2xl bg-[#292929] px-3 py-1">
            <SettingRow
              icon="log-out-outline"
              label="Logout"
              danger
              onPress={() =>
                Alert.alert("Logout", "Are you sure you want to logout?", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Logout",
                    style: "destructive",
                    onPress: () => signOut?.(),
                  },
                ])
              }
            />
            <View className="h-px bg-white/10 mx-2" />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
