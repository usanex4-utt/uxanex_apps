import React, { useEffect } from "react";
import { View, Text, ActivityIndicator, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";
import * as Speech from "expo-speech";

import { useAuth } from "../context/AuthContext";
import { fetchNotifications } from "../store/slices/notificationsSlice";
import { clearJustLoggedIn, bootstrapAuth } from "../store/slices/authSlice";
import { selectUnreadCount } from "../store/selectors";

import useGlobalNotificationSocket from "../hooks/useGlobalNotificationSocket";

// Auth Screens
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import ForgotPasswordScreen from "../screens/auth/ForgotPasswordScreen";

// Main Screens
import HomeScreen from "../screens/main/HomeScreen";
import ReelsScreen from "../screens/main/ReelsScreen";
import SearchScreen from "../screens/main/SearchScreen";
import NotificationsScreen from "../screens/main/NotificationsScreen";
import ProfileScreen from "../screens/main/ProfileScreen";

import ProfileReelsViewerScreen from "../screens/main/ProfileReelsViewerScreen";
import MyReelEditorScreen from "../screens/main/MyReelEditorScreen";
import ReelAnalysisScreen from "../screens/main/ReelAnalysisScreen";
import CreatorComingSoonScreen from "../screens/main/CreatorComingSoonScreen";

// Detail Screens
import ChatScreen from "../screens/detail/ChatScreen";
import CoupleChatScreen from "../screens/detail/CoupleChatScreen";
import HeartFusionScreen from "../screens/detail/HeartFusionScreen";
import ReelUploadScreen from "../screens/detail/ReelUploadScreen";
import NexaScreen from "../screens/detail/NexaScreen";

// Moment Screens
import MomentEditorScreen from "../components/moments/MomentEditorScreen";
import MomentArchiveScreen from "../components/moments/MomentArchiveScreen";
import MomentSettingsScreen from "../components/moments/MomentSettingsScreen";

const Stack = createNativeStackNavigator();
const linking = {
  prefixes: ["https://uxanexapps.vercel.app"],
  config: {
    screens: {
      Chat: "chat/:user_id",
    },
  },
};
const Tab = createBottomTabNavigator();

// =====================================================
// THEME
// =====================================================
const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: "#05070b",
    card: "#070a0f",
    border: "#121923",
    primary: "#247cff",
  },
};

// =====================================================
// TAB ICONS
// =====================================================
const ICONS = {
  Home: ["home", "home-outline"],
  Reels: ["play-circle", "play-circle-outline"],
  Search: ["search", "search-outline"],
  Alerts: ["notifications", "notifications-outline"],
  Profile: ["person", "person-outline"],
};

// =====================================================
// BOTTOM TABS
// =====================================================
function Tabs() {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const unreadCount = useSelector(selectUnreadCount);

  useEffect(() => {
    dispatch(fetchNotifications());
    const intervalId = setInterval(() => dispatch(fetchNotifications()), 60000);
    return () => clearInterval(intervalId);
  }, [dispatch]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: "#247cff",
        tabBarInactiveTintColor: "#687486",
        tabBarStyle: {
          backgroundColor: "#070a0f",
          borderTopColor: "#121923",
          height: 56 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "500" },
        tabBarHideOnKeyboard: true,
        lazy: true,
        tabBarIcon: ({ focused, color }) => {
          const icons = ICONS[route.name] || ICONS.Home;
          const iconName = icons[focused ? 0 : 1];
          const icon = <Ionicons name={iconName} size={22} color={color} />;

          if (route.name === "Alerts" && unreadCount > 0) {
            return (
              <View>
                {icon}
                <View style={{
                  position: "absolute", top: -4, right: -8,
                  minWidth: 16, height: 16, borderRadius: 8,
                  backgroundColor: "#ff3b5c", alignItems: "center",
                  justifyContent: "center", paddingHorizontal: 3,
                }}>
                  <Text style={{ color: "#fff", fontSize: 9, fontWeight: "800" }}>
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </Text>
                </View>
              </View>
            );
          }
          return icon;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Reels" component={ReelsScreen} />
      <Tab.Screen name="Search" component={SearchScreen} />
      <Tab.Screen name="Alerts" component={NotificationsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} initialParams={{ me: true }} />
    </Tab.Navigator>
  );
}

// =====================================================
// ✅ NAVIGATION CONTENT (Inside NavigationContainer)
// ✅ useGlobalNotificationSocket must be here
// =====================================================
function NavigationContent() {
  useGlobalNotificationSocket();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#05070b" },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="Tabs" component={Tabs} />
      <Stack.Screen name="UserProfile" component={ProfileScreen} />
      <Stack.Screen name="ProfileReelsViewer" component={ProfileReelsViewerScreen} />
      <Stack.Screen name="MyReelEditor" component={MyReelEditorScreen} />
      <Stack.Screen name="ReelAnalysis" component={ReelAnalysisScreen} />
      <Stack.Screen name="ReelUpload" component={ReelUploadScreen} options={{ animation: "slide_from_bottom", presentation: "modal" }} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="CoupleChat" component={CoupleChatScreen} />
      <Stack.Screen name="HeartFusion" component={HeartFusionScreen} />
      <Stack.Screen name="Nexa" component={NexaScreen} />
      <Stack.Screen name="MomentCreate" component={MomentEditorScreen} options={{ animation: "slide_from_bottom", presentation: "modal" }} />
      <Stack.Screen name="MomentArchive" component={MomentArchiveScreen} />
      <Stack.Screen name="MomentSettings" component={MomentSettingsScreen} />
      <Stack.Screen name="BadgesComingSoon" component={CreatorComingSoonScreen} initialParams={{ title: "Badges" }} />
      <Stack.Screen name="MonetizationComingSoon" component={CreatorComingSoonScreen} initialParams={{ title: "Monetization" }} />
    </Stack.Navigator>
  );
}

// =====================================================
// AUTH STACK
// =====================================================
function AuthStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#05070b" },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </Stack.Navigator>
  );
}

// =====================================================
// MAIN NAVIGATION
// =====================================================
export default function Navigation() {
  const { user, booting } = useAuth();
  const dispatch = useDispatch();
  const justLoggedIn = useSelector((state) => state.auth.justLoggedIn);
  const bootError = useSelector((state) => state.auth.bootError);

  useEffect(() => {
    if (!justLoggedIn || !user) return;
    let rawName = user.name || user.username || "Friend";
    let cleanName = rawName.split("@")[0].replace(/[0-9]/g, "").trim();
    if (!cleanName) cleanName = "Friend";
    cleanName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
    const message = `Hi ${cleanName}, welcome to the Usanexa social media platform`;
    let cancelled = false;
    const speakWelcome = async () => {
      try {
        await Speech.stop();
        if (cancelled) return;
        await Speech.speak(message, { language: "en-IN", rate: 0.95, pitch: 1.05 });
      } catch (error) {
        console.log("Speech error:", error);
      }
    };
    speakWelcome();
    dispatch(clearJustLoggedIn());
    return () => { cancelled = true; };
  }, [justLoggedIn, user, dispatch]);

  if (booting) {
    return (
      <View style={{ flex: 1, backgroundColor: "#05070b", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#247cff" />
      </View>
    );
  }

  if (bootError && !user) {
    return (
      <View style={{ flex: 1, backgroundColor: "#05070b", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Ionicons name="cloud-offline-outline" size={48} color="#ff6b6b" />
        <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700", marginTop: 18 }}>Connection Problem</Text>
        <Text style={{ color: "#9ca3af", fontSize: 14, marginTop: 10, textAlign: "center", lineHeight: 22 }}>
          Please check your internet connection. Your session has not been intentionally cleared.
        </Text>
        <Pressable
          onPress={() => dispatch(bootstrapAuth())}
          disabled={booting}
          style={({ pressed }) => ({
            marginTop: 24, paddingHorizontal: 32, paddingVertical: 13,
            backgroundColor: pressed ? "#145dcc" : "#247cff",
            borderRadius: 12, opacity: booting ? 0.6 : 1,
          })}
        >
          <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <NavigationContainer linking={linking} theme={theme}>
      {user ? <NavigationContent /> : <AuthStack />}
    </NavigationContainer>
  );
}
