import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ImageBackground,
  Pressable,
  StatusBar,
  useWindowDimensions,
  Animated,
  Easing,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const PAGES = [
  { image: require("../../../assets/IMG-20261210-WA9111.jpg") },
  { image: require("../../../assets/IMG-20261210-WA0434.jpg") },
  { image: require("../../../assets/IMG-20261210-WA5266.jpg") },
];

export default function OnboardingScreen({ onComplete }) {
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const { width, height } = useWindowDimensions();
  const slideX = useRef(new Animated.Value(0)).current;

  const goNext = () => setPage((value) => (value + 1) % PAGES.length);
  const goBack = () => setPage((value) => (value - 1 + PAGES.length) % PAGES.length);
  const startNow = () => onComplete?.();

  useEffect(() => {
    slideX.setValue(width);
    Animated.timing(slideX, {
      toValue: 0,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [page, width, slideX]);

  useEffect(() => {
    if (paused) return undefined;
    const timer = setTimeout(goNext, 5000);
    return () => clearTimeout(timer);
  }, [page, paused]);

  return (
    <View style={{ flex: 1, backgroundColor: "#000000", overflow: "hidden" }}>
      <StatusBar hidden />
      <Animated.View style={{ flex: 1, width, height, transform: [{ translateX: slideX }] }}>
        <ImageBackground
          source={PAGES[page].image}
          resizeMode="stretch"
          style={{ width, height, backgroundColor: "#000000" }}
          fadeDuration={0}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
          onTouchCancel={() => setPaused(false)}
        >
          <View
            pointerEvents="box-none"
            style={{
              position: "absolute",
              top: 12,
              left: 14,
              right: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Pressable
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Previous page"
              hitSlop={10}
              style={{
                width: 42,
                height: 42,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(5,10,20,0.58)",
                borderRadius: 21,
              }}
            >
              <Ionicons name="arrow-back" size={25} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={startNow}
              accessibilityRole="button"
              accessibilityLabel="Skip onboarding and go to login"
              hitSlop={12}
              style={{ paddingHorizontal: 8, paddingVertical: 10 }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>
                Skip
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={startNow}
            accessibilityRole="button"
            accessibilityLabel="Start Now - go to login"
            style={{
              position: "absolute",
              left: "9%",
              width: "82%",
              bottom: "20.5%",
              height: "6.5%",
            }}
          />
        </ImageBackground>
      </Animated.View>
    </View>
  );
}
