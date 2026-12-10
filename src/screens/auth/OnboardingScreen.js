import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ImageBackground,
  Pressable,
  StatusBar,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const PAGES = [
  {
    image: require("../../../assets/IMG-20261210-WA9111.jpg"),
    button: "Get Started",
  },
  {
    image: require("../../../assets/IMG-20261210-WA0434.jpg"),
    button: "Get Started",
  },
  {
    image: require("../../../assets/IMG-20261210-WA5266.jpg"),
    button: "Next",
  },
];

export default function OnboardingScreen({ onComplete }) {
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const { width, height } = useWindowDimensions();

  const goNext = () => {
    setPage((value) => (value + 1) % PAGES.length);
  };

  const goBack = () => {
    setPage((value) => (value - 1 + PAGES.length) % PAGES.length);
  };

  const skip = () => onComplete?.();

  useEffect(() => {
    if (paused) return undefined;
    const timer = setTimeout(() => {
      setPage((value) => (value + 1) % PAGES.length);
    }, 2000);
    return () => clearTimeout(timer);
  }, [page, paused]);

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar hidden />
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
            onPress={skip}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
            hitSlop={12}
            style={{ paddingHorizontal: 8, paddingVertical: 10 }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>
              Skip
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={goNext}
          accessibilityRole="button"
          accessibilityLabel={PAGES[page].button}
          style={{
            position: "absolute",
            left: "9%",
            width: "82%",
            bottom: "20.5%",
            height: "6.5%",
          }}
        />
      </ImageBackground>
    </View>
  );
}
