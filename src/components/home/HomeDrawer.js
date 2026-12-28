import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  Alert,
  Animated,
  Easing,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

/* ----------------------------- DATA ----------------------------- */

const SECTIONS = [
  {
    title: "ACCOUNT",
    items: [
      { icon: "person-circle-outline", label: "Profile Settings", route: "Profile" },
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
      { icon: "chatbubble-ellipses-outline", label: "Chat Settings", route: "ChatSettings" },
      { icon: "heart-outline", label: "Couple Settings" },
      { icon: "people-outline", label: "Connection Settings" },
      { icon: "time-outline", label: "Moment Settings", route: "MomentSettings" },
      { icon: "videocam-outline", label: "Reels Settings" },
      { icon: "analytics-outline", label: "Analysis", route: "ReelAnalysis" },
    ],
  },
  {
    title: "AI",
    items: [{ icon: "sparkles-outline", label: "Spirit AI Settings", route: "AiSpirit" }],
  },
  {
    title: "SUPPORT",
    items: [
      { icon: "help-circle-outline", label: "Help & Support" },
      { icon: "document-text-outline", label: "Policies" },
      { icon: "information-circle-outline", label: "About UtaNexa" },
    ],
  },
];

/* ----------------------------- ROW ----------------------------- */

function SettingRow({ icon, label, danger = false, onPress }) {
  const content = (
    <>
      <Ionicons name={icon} size={21} color={danger ? "#F87171" : "#E5E7EB"} />
      <Text
        numberOfLines={1}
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
    return <View className="min-h-[56px] flex-row items-center px-2 gap-4">{content}</View>;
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

/* ----------------------------- DRAWER ----------------------------- */

export default function HomeDrawer({ visible, onClose, navigation, onRequestLogoutConfirm }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(progress, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible]);

  // Full-screen slide-in from left (Instagram-style)
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-width, 0],
  });

  /* ----------------------------- HANDLERS ----------------------------- */

  function handleRowPress(item) {
    if (item.route === "AiSpirit") {
      onClose?.();
      navigation.navigate("AiSpirit", { isOwner: true });
      return;
    }

    if (item.label === "Notification Settings") {
      onClose?.();

      const target = navigation?.getParent?.() || navigation;

      requestAnimationFrame(() => {
        target?.navigate("Settings");
      });

      return;
    }
    if (item.route) {
      onClose?.();
      const params = item.route === "Profile" ? { me: true } : undefined;
      const target = navigation?.getParent?.() || navigation;
      requestAnimationFrame(() => target?.navigate(item.route, params));
      return;
    }

    onClose?.();
    Alert.alert(item.label, "This setting will be available soon.");
  }

  function handleSignOut() {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: () => {
          onClose?.();
          requestAnimationFrame(() => onRequestLogoutConfirm?.());
        },
      },
    ]);
  }

  function handleDeleteAccount() {
    Alert.alert(
      "Delete Account",
      "Account deletion is not available from this menu yet. Your account will not be changed.",
      [{ text: "OK" }],
    );
  }

  if (!mounted) return null;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1">
        {/* Full-screen animated panel */}
        <Animated.View
          style={{
            position: "absolute",
            inset: 0,
            width: width,
            height: "100%",
            transform: [{ translateX }],
          }}
        >
          <View
            className="flex-1 bg-[#000000] overflow-hidden"
            style={{
              paddingTop: Math.max(insets.top, Platform.OS === "android" ? 24 : 12),
              paddingBottom: Math.max(insets.bottom, 12),
            }}
          >
            {/* Header */}
            <View className="h-16 flex-row items-center px-4 border-b border-white/10">
              <Pressable
                onPress={onClose}
                hitSlop={10}
                className="w-10 h-10 items-center justify-center rounded-full active:bg-white/10"
              >
                <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
              </Pressable>
              <Text className="ml-3 text-white text-[20px] font-bold">Settings</Text>
            </View>

            {/* Content */}
            <ScrollView
              className="flex-1"
              contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 22, paddingBottom: 36 }}
              showsVerticalScrollIndicator={false}
            >
              {SECTIONS.map((section) => (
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
                        onPress={() => handleRowPress(item)}
                      />
                    ))}
                  </View>
                </View>
              ))}

              {/* Account action */}
              <View className="mb-7">
                <Text className="mb-3 ml-2 text-[12px] font-extrabold tracking-[1.5px] text-[#A7A7A7]">
                  ACCOUNT ACTION
                </Text>
                <View className="rounded-2xl bg-[#292929] px-3 py-1">
                  <SettingRow
                    icon="log-out-outline"
                    label="Logout"
                    danger
                    onPress={handleSignOut}
                  />
                  <View className="h-px bg-white/10 mx-2" />
                  <SettingRow
                    icon="trash-outline"
                    label="Delete account"
                    danger
                    onPress={handleDeleteAccount}
                  />
                </View>
              </View>
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
