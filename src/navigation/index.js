// src/navigation/index.js
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Animated,
  Pressable,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  NavigationContainer,
  DarkTheme,
  useNavigationContainerRef,
} from "@react-navigation/native";

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import { Ionicons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";
import * as Speech from "expo-speech";

import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";

import { fetchNotifications } from "../store/slices/notificationsSlice";
import {
  clearJustLoggedIn,
  bootstrapAuth,
} from "../store/slices/authSlice";
import { selectUnreadCount } from "../store/selectors";
import { setMyUserId } from "../store/slices/chatSlice";

// ✅ Node chat integration
import {
  chatController,
  bindNotificationEmitter,
} from "../store/controllers/chatController";
import { USE_NODE_CHAT } from "../config";

// AUTH SCREENS
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import ForgotPasswordScreen from "../screens/auth/ForgotPasswordScreen";

// MAIN SCREENS
import HomeScreen from "../screens/main/HomeScreen";
import ReelsScreen from "../screens/main/ReelsScreen";
import SearchScreen from "../screens/main/SearchScreen";
import NotificationsScreen from "../screens/main/NotificationsScreen";
import ProfileScreen from "../screens/main/ProfileScreen";

import ProfileReelsViewerScreen from "../screens/main/ProfileReelsViewerScreen";
import MyReelEditorScreen from "../screens/main/MyReelEditorScreen";
import ReelAnalysisScreen from "../screens/main/ReelAnalysisScreen";
import CreatorComingSoonScreen from "../screens/main/CreatorComingSoonScreen";

// DETAIL SCREENS
import ChatScreen from "../screens/detail/ChatScreen";
import CoupleChatScreen from "../screens/detail/CoupleChatScreen";
import HeartFusionScreen from "../screens/detail/HeartFusionScreen";
import ReelUploadScreen from "../screens/detail/ReelUploadScreen";
import NexaScreen from "../screens/detail/NexaScreen";

// MOMENT SCREENS
import MomentEditorScreen from "../components/moments/MomentEditorScreen";
import MomentArchiveScreen from "../components/moments/MomentArchiveScreen";
import MomentSettingsScreen from "../components/moments/MomentSettingsScreen";

// =====================================================
// NAVIGATORS
// =====================================================

const MainStack = createNativeStackNavigator();
const AuthStackNavigator = createNativeStackNavigator();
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
// LINKING
// =====================================================

const linking = {
  prefixes: ["https://uxanexapps.vercel.app"],
  config: {
    screens: {
      Tabs: {
        screens: {
          Home: "home",
        },
      },
      Chat: "chat/:user_id",
    },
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
// BOTTOM TABS (design unchanged)
// =====================================================

function Tabs() {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  const unreadCount = useSelector(selectUnreadCount);

  useEffect(() => {
    dispatch(fetchNotifications());

    const intervalId = setInterval(() => {
      dispatch(fetchNotifications());
    }, 60000);

    return () => clearInterval(intervalId);
  }, [dispatch]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,

        tabBarActiveTintColor:
          route.name === "Reels" ? "#247cff" : "#ffffff",

        tabBarInactiveTintColor:
          route.name === "Reels" ? "#687486" : "#f1f3f5",

        tabBarShowLabel: route.name === "Reels",

        tabBarStyle:
          route.name !== "Reels"
            ? {
              position: "absolute",
              left: 14,
              right: 14,
              bottom: Math.max(insets.bottom, 10),
              height: 62,
              backgroundColor: "#171a1f",
              borderTopWidth: 0,
              borderRadius: 48,
              paddingTop: 4,
              paddingBottom: 4,
              elevation: 12,
              shadowColor: "#000000",
              shadowOffset: { width: 0, height: 5 },
              shadowOpacity: 0.3,
              shadowRadius: 10,
            }
            : {
              backgroundColor: "#070a0f",
              borderTopColor: "#121923",
              height: 56 + insets.bottom,
              paddingBottom: Math.max(insets.bottom, 6),
              paddingTop: 6,
            },

        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "500",
        },

        tabBarItemStyle:
          route.name !== "Reels"
            ? {
              flex: 1,
              marginHorizontal: 4,
              marginVertical: 5,
              borderRadius: 40,
              justifyContent: "center",
              alignItems: "center",
            }
            : undefined,

        tabBarActiveBackgroundColor:
          route.name !== "Reels" ? "#252a32" : "transparent",

        tabBarHideOnKeyboard: true,
        lazy: true,

        tabBarIcon: ({ focused, color }) => {
          const icons = ICONS[route.name] || ICONS.Home;
          const iconName = icons[focused ? 0 : 1];

          const icon = (
            <Ionicons name={iconName} size={22} color={color} />
          );

          if (route.name === "Alerts" && unreadCount > 0) {
            return (
              <View>
                {icon}

                <View
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -8,
                    minWidth: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: "#ff3b5c",
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 3,
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontSize: 9,
                      fontWeight: "800",
                    }}
                  >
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
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        initialParams={{ me: true }}
      />
    </Tab.Navigator>
  );
}

// =====================================================
// MAIN NAVIGATION
// =====================================================

function MainNavigation() {
  const dispatch = useDispatch();
  const navRef = useNavigationContainerRef();
  const { user } = useAuth();
  const { showToast } = useNotification();

  // ✅ Node chat bootstrap — replaces useGlobalNotificationSocket
  useEffect(() => {
    if (!USE_NODE_CHAT) return;
    if (!user?.id) return;

    dispatch(setMyUserId(user.id));

    chatController.start({
      dispatch,
      userId: user.id,
      navigationRef: navRef,
    });

    bindNotificationEmitter(showToast);

    return () => chatController.stop();
  }, [user?.id, dispatch, showToast, navRef]);

  return (
    <MainStack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#05070b" },
        animation: "slide_from_right",
      }}
    >
      <MainStack.Screen name="Tabs" component={Tabs} />
      <MainStack.Screen name="UserProfile" component={ProfileScreen} />
      <MainStack.Screen name="ProfileReelsViewer" component={ProfileReelsViewerScreen} />
      <MainStack.Screen name="MyReelEditor" component={MyReelEditorScreen} />
      <MainStack.Screen name="ReelAnalysis" component={ReelAnalysisScreen} />

      <MainStack.Screen
        name="ReelUpload"
        component={ReelUploadScreen}
        options={{
          animation: "slide_from_bottom",
          presentation: "modal",
        }}
      />

      <MainStack.Screen name="Chat" component={ChatScreen} />
      <MainStack.Screen name="CoupleChat" component={CoupleChatScreen} />
      <MainStack.Screen name="HeartFusion" component={HeartFusionScreen} />
      <MainStack.Screen name="Nexa" component={NexaScreen} />

      <MainStack.Screen
        name="MomentCreate"
        component={MomentEditorScreen}
        options={{
          animation: "slide_from_bottom",
          presentation: "modal",
        }}
      />

      <MainStack.Screen name="MomentArchive" component={MomentArchiveScreen} />
      <MainStack.Screen name="MomentSettings" component={MomentSettingsScreen} />

      <MainStack.Screen
        name="BadgesComingSoon"
        component={CreatorComingSoonScreen}
        initialParams={{ title: "Badges" }}
      />
      <MainStack.Screen
        name="MonetizationComingSoon"
        component={CreatorComingSoonScreen}
        initialParams={{ title: "Monetization" }}
      />
    </MainStack.Navigator>
  );
}

// =====================================================
// AUTH NAVIGATION
// =====================================================

function AuthNavigation() {
  return (
    <AuthStackNavigator.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#05070b" },
        animation: "slide_from_right",
      }}
    >
      <AuthStackNavigator.Screen name="Login" component={LoginScreen} />
      <AuthStackNavigator.Screen name="Register" component={RegisterScreen} />
      <AuthStackNavigator.Screen
        name="ForgotPassword"
        component={ForgotPasswordScreen}
      />
    </AuthStackNavigator.Navigator>
  );
}

// =====================================================
// LOADING
// =====================================================


function LoadingScreen() {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.05,
          duration: 900,
          useNativeDriver: false,
        }),
        Animated.timing(scale, {
          toValue: 0.95,
          duration: 900,
          useNativeDriver: false,
        }),
      ])
    );

    Animated.timing(opacity, {
      toValue: 1,
      duration: 500,
      useNativeDriver: false,
    }).start();

    pulse.start();

    return () => pulse.stop();
  }, [opacity, scale]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#05070b",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View
        style={{
          opacity,
          transform: [{ scale }],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Image
          source={require("../../assets/logo.jpeg")}
          resizeMode="contain"
          style={{
            width: 90,
            height: 90,
            borderRadius: 18,
          }}
        />
      </Animated.View>
    </View>
  );
}

// =====================================================
// BOOT ERROR
// =====================================================

function BootErrorScreen({ onRetry }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#05070b",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <Ionicons name="cloud-offline-outline" size={48} color="#ff6b6b" />

      <Text
        style={{
          color: "#fff",
          fontSize: 18,
          fontWeight: "700",
          marginTop: 18,
        }}
      >
        Connection Problem
      </Text>

      <Text
        style={{
          color: "#9ca3af",
          fontSize: 14,
          marginTop: 10,
          textAlign: "center",
          lineHeight: 22,
        }}
      >
        Please check your internet connection.
        Your session has not been intentionally cleared.
      </Text>

      <Pressable
        onPress={onRetry}
        style={({ pressed }) => ({
          marginTop: 24,
          paddingHorizontal: 32,
          paddingVertical: 13,
          backgroundColor: pressed ? "#145dcc" : "#247cff",
          borderRadius: 12,
        })}
      >
        <Text
          style={{
            color: "#fff",
            fontSize: 15,
            fontWeight: "700",
          }}
        >
          Retry
        </Text>
      </Pressable>
    </View>
  );
}

// =====================================================
// ROOT NAVIGATION
// =====================================================

export default function Navigation() {
  const { user, booting } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSplashDone(true);
    }, 1800);

    return () => clearTimeout(timer);
  }, []);
  const dispatch = useDispatch();

  const justLoggedIn = useSelector((state) => state.auth?.justLoggedIn);
  const bootError = useSelector((state) => state.auth?.bootError);

  useEffect(() => {
    if (!justLoggedIn || !user) return;

    let cancelled = false;

    const rawName = user.name || user.username || "Friend";

    let cleanName = rawName.split("@")[0].replace(/[0-9]/g, "").trim();

    if (!cleanName) cleanName = "Friend";

    cleanName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);

    const message = `Hi ${cleanName}, welcome to the Usanexa social media platform`;

    const speakWelcome = async () => {
      try {
        await Speech.stop();

        if (cancelled) return;

        await Speech.speak(message, {
          language: "en-IN",
          rate: 0.95,
          pitch: 1.05,
        });
      } catch (error) {
        console.log("Speech error:", error);
      }
    };

    speakWelcome();

    dispatch(clearJustLoggedIn());

    return () => {
      cancelled = true;
      Speech.stop().catch(() => { });
    };
  }, [justLoggedIn, user, dispatch]);

  if (booting || !splashDone) return <LoadingScreen />;

  if (bootError && !user) {
    return <BootErrorScreen onRetry={() => dispatch(bootstrapAuth())} />;
  }

  return (
    <NavigationContainer linking={linking} theme={theme}>
      {user ? <MainNavigation /> : <AuthNavigation />}
    </NavigationContainer>
  );
}