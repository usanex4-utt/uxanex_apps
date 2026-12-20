import React, { useEffect, useRef, useState } from "react";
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

/* -------------------------------------------------------------------------- */
/*  DATA                                                                      */
/* -------------------------------------------------------------------------- */

const SECTIONS = [
  {
    title: "Account",
    items: [
      { icon: "person-circle-outline", label: "Profile Settings", screen: "Profile", tint: "#7C9CFF" },
      { icon: "settings-outline", label: "Account Settings", tint: "#7C9CFF" },
      { icon: "shield-checkmark-outline", label: "Privacy & Security", tint: "#7C9CFF" },
      { icon: "person-remove-outline", label: "Blocked Users", tint: "#7C9CFF" },
      { icon: "checkmark-done-circle-outline", label: "Account Verification", tint: "#7C9CFF" },
      { icon: "megaphone-outline", label: "Ad Profile", tint: "#7C9CFF" },
    ],
  },
  {
    title: "App Settings",
    items: [
      { icon: "notifications-outline", label: "Notification Settings", tint: "#FFB86B" },
      { icon: "chatbubble-ellipses-outline", label: "Chat Settings", screen: "ChatSettings", tint: "#FFB86B" },
      { icon: "heart-outline", label: "Couple Settings", tint: "#FF7AA8" },
      { icon: "people-outline", label: "Connection Settings", tint: "#FFB86B" },
      { icon: "time-outline", label: "Moment Settings", screen: "MomentSettings", tint: "#FFB86B" },
      { icon: "videocam-outline", label: "Reels Settings", tint: "#FFB86B" },
      { icon: "analytics-outline", label: "Analysis", screen: "ReelAnalysis", tint: "#FFB86B" },
    ],
  },
  {
    title: "AI",
    items: [
      { icon: "sparkles-outline", label: "Spirit AI Settings", screen: "AiSpirit", tint: "#B58CFF" },
    ],
  },
  {
    title: "Help & Information",
    items: [
      { icon: "headset-outline", label: "Help & Support", tint: "#5EE0B0" },
      { icon: "document-text-outline", label: "Policies", tint: "#5EE0B0" },
      { icon: "information-circle-outline", label: "About UtaNexa", tint: "#5EE0B0" },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/*  ROW                                                                       */
/* -------------------------------------------------------------------------- */

const DrawerRow = ({ icon, label, tint = "#FFFFFF", soon, isLast, onPress }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    android_ripple={{ color: "rgba(255,255,255,0.06)" }}
    className={`min-h-[52px] flex-row items-center px-3 active:bg-white/5 ${
      isLast ? "" : "border-b border-white/5"
    }`}
  >
    <View
      className="w-9 h-9 rounded-xl items-center justify-center mr-3"
      style={{ backgroundColor: `${tint}1F` }}
    >
      <Ionicons name={icon} size={19} color={tint} />
    </View>

    <Text
      numberOfLines={1}
      className="flex-1 text-[14.5px] font-medium text-white/90"
    >
      {label}
    </Text>

    {soon ? (
      <View className="px-2 py-[2px] rounded-full bg-white/10 mr-2">
        <Text className="text-[9px] font-bold tracking-wider text-white/50">SOON</Text>
      </View>
    ) : null}

    <Ionicons name="chevron-forward" size={16} color="#6B747B" />
  </Pressable>
);

/* -------------------------------------------------------------------------- */
/*  SECTION CARD                                                              */
/* -------------------------------------------------------------------------- */

const Section = ({ title, items, onItemPress }) => (
  <View className="mb-5">
    <Text className="text-[#8A949C] text-[11px] font-bold tracking-[1.6px] uppercase px-2 mb-2">
      {title}
    </Text>
    <View className="rounded-2xl bg-white/[0.04] border border-white/[0.07] overflow-hidden">
      {items.map((item, index) => (
        <DrawerRow
          key={item.label}
          icon={item.icon}
          label={item.label}
          tint={item.tint}
          soon={!item.screen}
          isLast={index === items.length - 1}
          onPress={() => onItemPress(item)}
        />
      ))}
    </View>
  </View>
);

/* -------------------------------------------------------------------------- */
/*  DRAWER                                                                    */
/* -------------------------------------------------------------------------- */

export default function HomeDrawer({ visible, onClose, navigation, onRequestLogoutConfirm }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // Responsive width: 84% of screen, capped for tablets / landscape
  const drawerWidth = Math.min(width * 0.84, 360);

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

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth, 0],
  });

  const backdropOpacity = progress;

  /* ------------------------------ handlers ------------------------------ */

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
      onClose?.();
      const params = item.screen === "Profile" ? { me: true } : undefined;
      const targetNavigation = navigation?.getParent?.() || navigation;
      requestAnimationFrame(() => {
        targetNavigation?.navigate(item.screen, params);
      });
      return;
    }
    onClose?.();
    Alert.alert(item.label, "This setting will be available soon.");
  };

  const handleSignOut = () => {
    onClose?.();
    requestAnimationFrame(() => onRequestLogoutConfirm?.());
  };

  const handleDeleteAccount = () => {
    onClose?.();
    Alert.alert(
      "Delete Account",
      "Account deletion is not available from this menu yet. Your account will not be changed.",
      [{ text: "OK" }]
    );
  };

  if (!mounted) return null;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 flex-row">
        {/* Backdrop */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.65)",
            opacity: backdropOpacity,
          }}
        />
        <Pressable className="absolute inset-0" onPress={onClose} />

        {/* Drawer panel */}
        <Animated.View
          style={{
            width: drawerWidth,
            height: "100%",
            transform: [{ translateX }],
          }}
        >
          <View
            className="flex-1 bg-[#14171A] border-r border-white/[0.08] rounded-r-[32px] overflow-hidden"
            style={{
              paddingTop: Math.max(insets.top, Platform.OS === "android" ? 24 : 12),
              paddingBottom: Math.max(insets.bottom, 12),
            }}
          >
            {/* Header */}
            <View className="flex-row items-center px-4 pb-4 border-b border-white/[0.07]">
              <View className="w-11 h-11 rounded-2xl bg-[#7C9CFF]/15 items-center justify-center mr-3">
                <Ionicons name="options-outline" size={22} color="#7C9CFF" />
              </View>

              <View className="flex-1">
                <Text className="text-white text-[19px] font-bold">Settings</Text>
              </View>

              <Pressable
                onPress={onClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close settings"
                className="w-9 h-9 rounded-full items-center justify-center bg-white/[0.06] active:bg-white/10"
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </Pressable>
            </View>

            {/* Content */}
            <ScrollView
              className="flex-1 px-3"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingTop: 18, paddingBottom: 12 }}
            >
              {SECTIONS.map((section) => (
                <Section
                  key={section.title}
                  title={section.title}
                  items={section.items}
                  onItemPress={handleRowPress}
                />
              ))}

              {/* Session / danger zone */}
              <View className="mb-2">
                <Text className="text-[#8A949C] text-[11px] font-bold tracking-[1.6px] uppercase px-2 mb-2">
                  Session
                </Text>
                <View className="rounded-2xl bg-white/[0.04] border border-white/[0.07] overflow-hidden">
                  <DrawerRow
                    icon="log-out-outline"
                    label="Logout Account"
                    tint="#FFFFFF"
                    onPress={handleSignOut}
                  />
                  <Pressable
                    onPress={handleDeleteAccount}
                    accessibilityRole="button"
                    accessibilityLabel="Delete Account"
                    className="min-h-[52px] flex-row items-center px-3 border-t border-white/5 active:bg-red-500/10"
                  >
                    <View className="w-9 h-9 rounded-xl items-center justify-center mr-3 bg-[#FF6262]/15">
                      <Ionicons name="trash-outline" size={19} color="#FF6262" />
                    </View>
                    <Text className="flex-1 text-[14.5px] font-medium text-[#FF6262]">
                      Delete Account
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#FF7777" />
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}