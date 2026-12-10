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
  const [autoPlay, setAutoPlay] = useState(true);
  const { width, height } = useWindowDimensions();

  const goNext = () => {
    if (page === PAGES.length - 1) {
      onComplete?.();
    } else {
      setPage((value) => Math.min(PAGES.length - 1, value + 1));
    }
  };

  const goBack = () => {
    setPage((value) => Math.max(0, value - 1));
  };

  const skip = () => onComplete?.();

  useEffect(() => {
    if (!autoPlay || page === PAGES.length - 1) return undefined;
    const timer = setTimeout(() => {
      setPage((value) => Math.min(PAGES.length - 1, value + 1));
    }, 8000);
    return () => clearTimeout(timer);
  }, [autoPlay, page]);

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar hidden />
      <ImageBackground
        source={PAGES[page].image}
        resizeMode="stretch"
        style={{ width, height, backgroundColor: "#000000" }}
        fadeDuration={0}
      >
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: 12,
            left: 12,
            right: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Pressable
            onPress={() => setAutoPlay((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={autoPlay ? "Turn auto scroll off" : "Turn auto scroll on"}
            style={{
              minHeight: 36,
              paddingHorizontal: 12,
              borderRadius: 20,
              backgroundColor: "rgba(10,18,35,0.78)",
              borderWidth: 1,
              borderColor: "rgba(130,190,255,0.55)",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Ionicons name={autoPlay ? "pause" : "play"} size={15} color="#FFFFFF" />
            <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "700" }}>
              Auto {autoPlay ? "On" : "Off"}
            </Text>
          </Pressable>

          <Pressable
            onPress={skip}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
            hitSlop={8}
            style={{
              minHeight: 36,
              paddingHorizontal: 14,
              borderRadius: 20,
              backgroundColor: "rgba(10,18,35,0.78)",
              borderWidth: 1,
              borderColor: "rgba(130,190,255,0.55)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "700" }}>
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

        {page > 0 && (
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Go to previous page"
            hitSlop={10}
            style={{
              position: "absolute",
              left: 18,
              bottom: 18,
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "rgba(10,18,35,0.86)",
              borderWidth: 1,
              borderColor: "rgba(130,190,255,0.65)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
          </Pressable>
        )}
      </ImageBackground>
    </View>
  );
}
