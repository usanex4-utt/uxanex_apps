// src/navigation/index.js
import React, { useEffect, useRef, useState } from "react";
import CallScreen from "../screens/detail/CallScreen";
import { getChatSocket } from "../lib/socket/socketClient";
import { Alert } from "react-native";    // merge into existing RN import
import {
  View,
  Text,
  Image,
  Animated,
  Pressable,
  Platform,
  Keyboard,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  NavigationContainer,
  DarkTheme,
  useNavigationContainerRef,
} from "@react-navigation/native";

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";

import { Ionicons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";
import * as Speech from "expo-speech";
import * as SecureStore from "expo-secure-store";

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
import OnboardingScreen from "../screens/auth/OnboardingScreen";
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import ProfileSetupScreen from "../screens/auth/ProfileSetupScreen";
import ForgotPasswordScreen from "../screens/auth/ForgotPasswordScreen";

// MAIN SCREENS
import HomeScreen from "../screens/main/HomeScreen";
import ReelsScreen from "../screens/main/ReelsScreen";
import SearchScreen from "../screens/main/SearchScreen";
import NotificationsScreen from "../screens/main/NotificationsScreen";
import ProfileScreen from "../screens/main/ProfileScreen";
import SettingsScreen from "../screens/main/SettingsScreen";
import FollowersScreen from "../screens/main/FollowersScreen";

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
import AiSpiritScreen from "../screens/detail/AiSpiritScreen";

// MOMENT SCREENS
import MomentEditorScreen from "../components/moments/MomentEditorScreen";
import MomentCameraScreen from "../components/moments/MomentCameraScreen";
import MomentArchiveScreen from "../components/moments/MomentArchiveScreen";
import MomentSettingsScreen from "../components/moments/MomentSettingsScreen";

// =====================================================
// 🔧 GLOBAL FLAGS
// =====================================================
const USE_NATIVE_DRIVER = Platform.OS !== "web";
const SPLASH_DURATION = 0; // No artificial splash delay

// =====================================================
// NAVIGATORS
// =====================================================

const MainStack = createNativeStackNavigator();
const AuthStackNavigator = createNativeStackNavigator();
const Tab = createMaterialTopTabNavigator();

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
      Nexa: "ai_spirit",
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
// BOTTOM TABS + FINGER-FOLLOWING SWIPE PAGER
// =====================================================

function Tabs() {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const unreadCount = useSelector(selectUnreadCount);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    dispatch(fetchNotifications());

    const intervalId = setInterval(() => {
      dispatch(fetchNotifications());
    }, 60000);

    return () => clearInterval(intervalId);
  }, [dispatch]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", () => {
      setKeyboardVisible(true);
    });
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  return (
    <Tab.Navigator
      tabBarPosition="bottom"
      tabBar={({ state, descriptors, navigation }) => {
        if (keyboardVisible) return null;

        const activeRoute = state.routes[state.index];
        const isReelsScreen = activeRoute?.name === "Reels";

        return (
          <View
            style={{
              position: "absolute",
              left: isReelsScreen ? 0 : 14,
              right: isReelsScreen ? 0 : 14,
              bottom: isReelsScreen ? 0 : Math.max(insets.bottom, 10),
              height: isReelsScreen ? 64 + insets.bottom : 62,
              flexDirection: "row",
              alignItems: "stretch",
              backgroundColor: isReelsScreen ? "#202630" : "#171a1f",
              borderTopWidth: isReelsScreen ? 1 : 0,
              borderTopColor: "#121923",
              borderRadius: isReelsScreen ? 0 : 48,
              paddingTop: isReelsScreen ? 6 : 4,
              paddingBottom: isReelsScreen ? Math.max(insets.bottom, 6) : 4,
              boxShadow: isReelsScreen ? undefined : "0px 5px 10px rgba(0,0,0,0.3)",
              zIndex: 20,
              elevation: 12,
            }}
          >
            {state.routes.map((route, index) => {
              const focused = state.index === index;
              const icons = ICONS[route.name] || ICONS.Home;
              const iconName = icons[focused ? 0 : 1];
              const color = focused ? "#ffffff" : "#f1f3f5";

              const onPress = () => {
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });

                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              };

              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={descriptors[route.key]?.options?.tabBarAccessibilityLabel}
                  style={
                    route.name !== "Reels"
                      ? {
                        flex: 1,
                        marginHorizontal: 4,
                        marginVertical: 5,
                        borderRadius: 40,
                        justifyContent: "center",
                        alignItems: "center",
                        backgroundColor: focused ? "#252a32" : "transparent",
                      }
                      : {
                        flex: 1,
                        justifyContent: "center",
                        alignItems: "center",
                      }
                  }
                >
                  <View>
                    <Ionicons name={iconName} size={22} color={color} />
                    {route.name === "Alerts" && unreadCount > 0 ? (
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
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      }}
      screenOptions={{
        headerShown: false,
        lazy: true,
        lazyPreloadDistance: 1,
        swipeEnabled: true,
      }}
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
// MAIN NAVIGATION
// =====================================================
// ⚠️ NOTE: chatController.start() aur bindNotificationEmitter()
// yahan se hata diya hai — ab ye Navigation component mein
// chalte hain (splash ke saath parallel) taaki notification
// 10 second wait na kare.

function MainNavigation() {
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
      <MainStack.Screen name="Settings" component={SettingsScreen} />
      <MainStack.Screen name="Followers" component={FollowersScreen} />

      <MainStack.Screen
        name="ReelUpload"
        component={ReelUploadScreen}
        options={{
          animation: "slide_from_bottom",
          presentation: "modal",
        }}
      />

      <MainStack.Screen name="Chat" component={ChatScreen} />
      <MainStack.Screen
        name="Call"
        component={CallScreen}
        options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }}
      />
      <MainStack.Screen name="CoupleChat" component={CoupleChatScreen} />
      <MainStack.Screen name="HeartFusion" component={HeartFusionScreen} />
      <MainStack.Screen name="Nexa" component={NexaScreen} options={{ title: "AI Spirit" }} />

      <MainStack.Screen
        name="AiSpirit"
        component={AiSpiritScreen}
        options={{ animation: "slide_from_right" }}
      />
      <MainStack.Screen
        name="MomentCreate"
        component={MomentEditorScreen}
        options={{
          animation: "slide_from_bottom",
          presentation: "modal",
        }}
      />

      <MainStack.Screen name="MomentCamera" component={MomentCameraScreen} options={{ animation: "slide_from_right" }} />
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
      <AuthStackNavigator.Screen name="ProfileSetup" component={ProfileSetupScreen} />
      <AuthStackNavigator.Screen
        name="ForgotPassword"
        component={ForgotPasswordScreen}
      />
    </AuthStackNavigator.Navigator>
  );
}

// =====================================================
// LOADING SCREEN
// =====================================================

function LoadingScreen({ onLoadingComplete }) {
  const insets = useSafeAreaInsets();
  const shine = useRef(new Animated.Value(-1)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  const onCompleteRef = useRef(onLoadingComplete);
  useEffect(() => {
    onCompleteRef.current = onLoadingComplete;
  }, [onLoadingComplete]);

  useEffect(() => {
    const shineLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shine, {
          toValue: 1,
          duration: 1050,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(shine, {
          toValue: -1,
          duration: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.delay(350),
      ])
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.07,
          duration: 850,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    shineLoop.start();
    pulseLoop.start();

    const loadingTimer = setTimeout(() => {
      onCompleteRef.current?.();
    }, SPLASH_DURATION);

    return () => {
      shineLoop.stop();
      pulseLoop.stop();
      clearTimeout(loadingTimer);
    };
  }, [shine, pulse]);

  const shineTranslate = shine.interpolate({
    inputRange: [-1, 1],
    outputRange: [-150, 150],
  });

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#05070b",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: 270,
          height: 270,
          borderRadius: 135,
          backgroundColor: "rgba(36,124,255,0.07)",
        }}
      />

      <Animated.View
        style={{
          width: 124,
          height: 124,
          borderRadius: 32,
          padding: 3,
          borderWidth: 1,
          borderColor: "rgba(80,155,255,0.8)",
          backgroundColor: "#101B2C",
          shadowColor: "#247cff",
          shadowOpacity: 0.75,
          shadowRadius: 28,
          elevation: 16,
          transform: [{ scale: pulse }],
        }}
      >
        <View
          style={{
            flex: 1,
            borderRadius: 28,
            overflow: "hidden",
            backgroundColor: "#0d1117",
          }}
        >
          <Image
            source={require("../../assets/logo.jpeg")}
            resizeMode="contain"
            style={{ width: "100%", height: "100%" }}
          />
          <Animated.View
            style={{
              position: "absolute",
              top: -12,
              bottom: -12,
              width: 38,
              backgroundColor: "rgba(255,255,255,0.32)",
              transform: [{ translateX: shineTranslate }, { skewX: "-25deg" }],
            }}
          />
        </View>
      </Animated.View>

      <Text
        style={{
          color: "#FFFFFF",
          fontSize: 27,
          fontWeight: "900",
          letterSpacing: 4,
          marginTop: 27,
        }}
      >
        UtaNexa
      </Text>

      <Text
        style={{
          color: "#8EA0B8",
          fontSize: 12,
          fontWeight: "600",
          letterSpacing: 2.2,
          marginTop: 9,
        }}
      >
        A HUMAN BASE AI
      </Text>

      <View
        style={{
          position: "absolute",
          bottom: Math.max(insets.bottom, 12) + 28,
          alignItems: "center",
        }}
      >
        <Image
          source={require("../../assets/loading.gif")}
          style={{ width: 86, height: 86 }}
          resizeMode="contain"
        />
        <Text
          style={{
            color: "#AAB6C8",
            fontSize: 12,
            fontWeight: "600",
            letterSpacing: 1.4,
            marginTop: 4,
          }}
        >
          GETTING THINGS READY
        </Text>
      </View>
    </View>
  );
}

// =====================================================
// BOOT ERROR
// =====================================================

function BootErrorScreen({ onRetry }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#05070b",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        paddingTop: Math.max(insets.top, 12) + 12,
        paddingBottom: Math.max(insets.bottom, 12) + 12,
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
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(false);
  const dispatch = useDispatch();
  const navRef = useNavigationContainerRef();
  const { showToast } = useNotification();

  const justLoggedIn = useSelector((state) => state.auth?.justLoggedIn);
  const bootError = useSelector((state) => state.auth?.bootError);

  // First-launch onboarding: SecureStore on native, localStorage on web.
  useEffect(() => {
    let active = true;

    const readOnboardingStatus = async () => {
      try {
        const value =
          Platform.OS === "web"
            ? window.localStorage.getItem("utanexa_onboarding_complete")
            : await SecureStore.getItemAsync("utanexa_onboarding_complete");

        if (active) setOnboardingDone(value === "yes");
      } catch (error) {
        console.log("Onboarding status read error:", error?.message || error);
        if (active) setOnboardingDone(false);
      } finally {
        if (active) setOnboardingChecked(true);
      }
    };

    readOnboardingStatus();
    return () => {
      active = false;
    };
  }, []);

  const completeOnboarding = async () => {
    try {
      if (Platform.OS === "web") {
        window.localStorage.setItem("utanexa_onboarding_complete", "yes");
      } else {
        await SecureStore.setItemAsync("utanexa_onboarding_complete", "yes");
      }
    } catch (error) {
      console.log("Onboarding status save error:", error?.message || error);
    }
    setOnboardingDone(true);
  };

  // =====================================================
  // ✅ NOTIFICATION SETUP — splash ke SAATH parallel
  // (pehle MainNavigation ke andar tha, isliye 10s delay hota tha)
  // =====================================================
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



  useEffect(() => {
    if (!user?.id) return;

    const socket = getChatSocket();
    socket.connect();

    const onIncoming = ({ fromUserId, mode, callerName, channel }) => {
      if (navRef.current?.getCurrentRoute()?.name === "Call") return;

      Alert.alert(
        mode === "video" ? "Incoming video call" : "Incoming voice call",
        `${callerName || "Someone"} is calling…`,
        [
          {
            text: "Decline",
            style: "cancel",
            onPress: () => socket.emit("call:reject", { toUserId: fromUserId }),
          },
          {
            text: "Accept",
            onPress: () =>
              navRef.current?.navigate("Call", {
                peerUserId: Number(fromUserId),
                peerName: callerName || "Caller",
                mode,
                isIncoming: true,
                channel,
                myUserId: user?.id,
              }),
          },
        ]
      );
    };
    socket.on("call:incoming", onIncoming);
    return () => socket.off("call:incoming", onIncoming);
  }, [user?.id, navRef]);


  // =====================================================
  // Welcome speech (unchanged)
  // =====================================================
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

  // Show first-launch onboarding as soon as its local flag is read.
  // Do not make a new user wait for the authentication bootstrap.
  if (onboardingChecked && !onboardingDone) {
    return <OnboardingScreen onComplete={completeOnboarding} />;
  }

  if (!onboardingChecked || booting || !splashDone) {
    return <LoadingScreen onLoadingComplete={() => setSplashDone(true)} />;
  }

  if (bootError && !user) {
    return <BootErrorScreen onRetry={() => dispatch(bootstrapAuth())} />;
  }

  return (
    <NavigationContainer
      linking={linking}
      theme={theme}
      documentTitle={{
        formatter: (options, route) =>
          route?.name === "Nexa"
            ? "AI Spirit"
            : options?.title || "UtaNexa",
      }}
    >
      {user ? <MainNavigation /> : <AuthNavigation />}
    </NavigationContainer>
  );
}