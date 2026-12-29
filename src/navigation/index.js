// src/navigation/index.js
import { useEffect, useState } from "react";
import { getChatSocket } from "../lib/socket/socketClient";
import { Platform, AppState } from "react-native";

import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";

import { useDispatch, useSelector, useStore } from "react-redux";
import * as Speech from "expo-speech";
import * as SecureStore from "expo-secure-store";

import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";

import { clearJustLoggedIn, bootstrapAuth } from "../store/slices/authSlice";
import { setMyUserId } from "../store/slices/chatSlice";
import IncomingCall from "../../modules/incoming-call";

// ✅ Node chat integration
import { chatController, bindNotificationEmitter } from "../store/controllers/chatController";

// AUTH SCREENS
import OnboardingScreen from "../screens/auth/OnboardingScreen";

// MAIN SCREENS

// DETAIL SCREENS

// MOMENT SCREENS
import { theme, linking, AuthNavigation } from "./index/helpers";
import { MainNavigation } from "./index/MainNavigation";
import { LoadingScreen } from "./index/LoadingScreen";
import { BootErrorScreen } from "./index/BootErrorScreen";

// =====================================================
// ROOT NAVIGATION
// =====================================================

export default function Navigation() {
  const { user, booting } = useAuth();
  const [splashDone, setSplashDone] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(false);
  const dispatch = useDispatch();
  const store = useStore();
  const navRef = useNavigationContainerRef();
  const [navReady, setNavReady] = useState(false);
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
    // Pehle andar le jao; flag save hone ka wait mat karo.
    setOnboardingDone(true);
    try {
      if (Platform.OS === "web") {
        window.localStorage.setItem("utanexa_onboarding_complete", "yes");
      } else {
        await SecureStore.setItemAsync("utanexa_onboarding_complete", "yes");
      }
    } catch (error) {}
  };

  // =====================================================
  // ✅ NOTIFICATION SETUP — splash ke SAATH parallel
  // =====================================================
  useEffect(() => {
    if (!user?.id) {
      return;
    }

    const rawId = user.id ?? user.db_id;
    const numericId = Number(rawId);
    const chatUserId = Number.isFinite(numericId) ? numericId : rawId;

    dispatch(setMyUserId(chatUserId));
    chatController.start({
      dispatch,
      getState: store.getState,
      userId: chatUserId,
      navigationRef: navRef,
    });
    bindNotificationEmitter(showToast);

    const socket = getChatSocket();
    const onAppStateChange = (nextState) => {
      if (nextState === "active" && socket && !socket.connected) {
        socket.connect();
      }
    };
    const sub = AppState.addEventListener("change", onAppStateChange);

    return () => {
      sub.remove();
      chatController.stop();
    };
  }, [user?.id, dispatch, showToast, navRef]);
  // Android: open the chat whose notification was tapped.
  useEffect(() => {
    if (!user?.id || !navReady) return;

    const openChat = () => {
      const userId = IncomingCall.consumePendingChat();
      if (userId && navRef.isReady()) navRef.navigate("Chat", { user_id: userId });
    };

    openChat();
    const sub = IncomingCall.addChatOpenListener(openChat);
    return () => sub.remove();
  }, [user?.id, navReady, navRef]);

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
      } catch (error) {}
    };

    speakWelcome();

    dispatch(clearJustLoggedIn());

    return () => {
      cancelled = true;
      Speech.stop().catch(() => {});
    };
  }, [justLoggedIn, user, dispatch]);

  // Show first-launch onboarding as soon as its local flag is read.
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
      ref={navRef}
      onReady={() => setNavReady(true)}
      linking={linking}
      theme={theme}
      documentTitle={{
        formatter: (options, route) =>
          route?.name === "Nexa" ? "AI Spirit" : options?.title || "UtaNexa",
      }}
    >
      {user ? <MainNavigation /> : <AuthNavigation />}
    </NavigationContainer>
  );
}
