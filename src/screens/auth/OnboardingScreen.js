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
  const [nextPage, setNextPage] = useState(null);
  const [paused, setPaused] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const { width, height } = useWindowDimensions();
  const currentX = useRef(new Animated.Value(0)).current;
  const incomingX = useRef(new Animated.Value(width)).current;
  const busy = useRef(false);

  const changePage = (target, direction) => {
    if (busy.current || target === page) return;
    busy.current = true;
    setNextPage(target);
    setTransitioning(true);
    currentX.setValue(0);
    incomingX.setValue(-direction * width);

    Animated.parallel([
      Animated.timing(currentX, {
        toValue: direction * width,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(incomingX, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setPage(target);
        currentX.setValue(0);
        incomingX.setValue(width);
        setNextPage(null);
        setTransitioning(false);
        busy.current = false;
      } else {
        busy.current = false;
      }
    });
  };

  const goNext = () => changePage((page + 1) % PAGES.length, -1);
  const goBack = () => changePage((page - 1 + PAGES.length) % PAGES.length, 1);
  const startNow = () => onComplete?.();

  useEffect(() => {
    if (paused || transitioning) return undefined;
    const timer = setTimeout(() => {
      changePage((page + 1) % PAGES.length, -1);
    }, 5000);
    return () => clearTimeout(timer);
  }, [page, paused, transitioning, width]);

  return (
    <View
      style={{ flex: 1, backgroundColor: "#000000", overflow: "hidden" }}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onTouchCancel={() => setPaused(false)}
    >
      <StatusBar hidden />
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height,
          transform: [{ translateX: currentX }],
        }}
      >
        <ImageBackground
          source={PAGES[page].image}
          resizeMode="stretch"
          style={{ width, height, backgroundColor: "#000000" }}
          fadeDuration={0}
        />
      </Animated.View>

      {nextPage !== null && (
        <Animated.View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width,
            height,
            transform: [{ translateX: incomingX }],
          }}
        >
          <ImageBackground
            source={PAGES[nextPage].image}
            resizeMode="stretch"
            style={{ width, height, backgroundColor: "#000000" }}
            fadeDuration={0}
          />
        </Animated.View>
      )}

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
        onPress={page === 2 ? startNow : goNext}
        accessibilityRole="button"
        accessibilityLabel={page === 2 ? "Start Now - go to login" : "Next onboarding page"}
        style={{
          position: "absolute",
          left: "9%",
          width: "82%",
          bottom: "20.5%",
          height: "6.5%",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>
          {page === 2 ? "Start Now" : "Next"}
        </Text>
      </Pressable>
    </View>
  );
}
