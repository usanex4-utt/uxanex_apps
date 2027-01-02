import { useState } from "react";
import { View, Text, Pressable, ScrollView, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../context/AuthContext";
import { registerForWebPushNotifications } from "../../services/webPushNotifications";

const SECTIONS = [
  { title: "ACCOUNT", items: [
    { icon: "settings-outline", label: "Account settings", route: "AccountSettings" },
    { icon: "person-remove-outline", label: "Blocked users" },
    { icon: "shield-checkmark-outline", label: "Privacy & security" },
    { icon: "checkmark-done-circle-outline", label: "Account verification" },
  ]},
  { title: "CHAT", items: [{ icon: "chatbubble-ellipses-outline", label: "Chat settings", route: "ChatSettings" }] },
  { title: "PERFORMANCE", items: [{ icon: "notifications-outline", label: "Notifications", action: "notifications" }] },
  { title: "SUPPORT", items: [
    { icon: "help-circle-outline", label: "Help & support" },
    { icon: "document-text-outline", label: "Policies" },
    { icon: "information-circle-outline", label: "About UtaNexa" },
  ]},
];

function SettingRow({ icon, label, danger = false, onPress }) {
  const rowStyle = { minHeight: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: 8, gap: 16 };
  const content = <>
    <Ionicons name={icon} size={21} color={danger ? "#F87171" : "#E5E7EB"} />
    <Text style={{ flex: 1, color: danger ? "#F87171" : "#FFFFFF", fontSize: 15, fontWeight: danger ? "600" : "500" }}>{label}</Text>
    <Ionicons name="chevron-forward" size={18} color="#858585" />
  </>;
  return onPress
    ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [rowStyle, pressed && { opacity: 0.7 }]}>{content}</Pressable>
    : <View style={rowStyle}>{content}</View>;
}

export default function SettingsScreen({ navigation }) {
  const { signOut } = useAuth();
  const [notificationStatus, setNotificationStatus] = useState("");

  const handleEnableNotifications = async () => {
    if (Platform.OS !== "web") {
      Alert.alert("Notifications", "Mobile push notifications are managed by your device settings.");
      return;
    }
    setNotificationStatus("Enabling browser notifications...");
    try {
      const token = await registerForWebPushNotifications();
      setNotificationStatus(token ? "Browser notifications enabled successfully." : "Notifications not enabled. Allow browser notifications and try again.");
    } catch (error) {
      console.error("[WEB PUSH] Registration failed:", error);
      setNotificationStatus("Could not enable notifications. Please try again.");
    }
  };

  const handleItemPress = (item) => {
    if (item.route) {
      // Push the selected settings screen onto the current MainStack.
      // This avoids reusing an existing route instance and keeps Settings in history.
      navigation.push(item.route);
      return;
    }
    if (item.action === "notifications") handleEnableNotifications();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#000000" }} edges={["top"]}>
      <View style={{ height: 64, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.1)" }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 }}>
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>
        <Text style={{ marginLeft: 12, color: "#FFFFFF", fontSize: 20, fontWeight: "700" }}>Settings</Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 22, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
        {SECTIONS.map((section) => (
          <View key={section.title} style={{ marginBottom: 28 }}>
            <Text style={{ marginBottom: 12, marginLeft: 8, color: "#A7A7A7", fontSize: 12, fontWeight: "800", letterSpacing: 1.5 }}>{section.title}</Text>
            <View style={{ borderRadius: 16, backgroundColor: "#292929", paddingHorizontal: 12, paddingVertical: 4 }}>
              {section.items.map((item) => <SettingRow key={item.label} icon={item.icon} label={item.label} onPress={() => handleItemPress(item)} />)}
            </View>
            {section.title === "PERFORMANCE" && notificationStatus ? <Text style={{ marginTop: 8, paddingHorizontal: 8, color: "#A7A7A7", fontSize: 13 }}>{notificationStatus}</Text> : null}
          </View>
        ))}
        <View style={{ marginBottom: 28 }}>
          <Text style={{ marginBottom: 12, marginLeft: 8, color: "#A7A7A7", fontSize: 12, fontWeight: "800", letterSpacing: 1.5 }}>ACCOUNT ACTION</Text>
          <View style={{ borderRadius: 16, backgroundColor: "#292929", paddingHorizontal: 12, paddingVertical: 4 }}>
            <SettingRow icon="log-out-outline" label="Logout" danger onPress={() => Alert.alert("Logout", "Are you sure you want to logout?", [
              { text: "Cancel", style: "cancel" },
              { text: "Logout", style: "destructive", onPress: () => signOut?.() },
            ])} />
            <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.1)", marginHorizontal: 8 }} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
