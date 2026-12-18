import React, { useEffect, useRef } from "react";
import { View, Animated, Easing } from "react-native";
import { BlurView } from "expo-blur";

const COLORS = [
  ["rgba(255,75,170,0.42)", "rgba(255,75,170,0.08)"],
  ["rgba(55,145,255,0.40)", "rgba(55,145,255,0.07)"],
  ["rgba(255,75,85,0.36)", "rgba(255,75,85,0.06)"],
  ["rgba(55,210,145,0.36)", "rgba(55,210,145,0.06)"],
  ["rgba(255,195,55,0.38)", "rgba(255,195,55,0.06)"],
];

function SmokeBlob({ colors, left, top, size, delay = 0 }) {
  const phase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(phase, { toValue: 1, duration: 5200, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        Animated.timing(phase, { toValue: 0, duration: 5200, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [phase, delay]);

  const backgroundColor = phase.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [colors[0], colors[1], colors[0], colors[1], colors[0]] });
  const opacity = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.58, 1, 0.58] });
  const translateY = phase.interpolate({ inputRange: [0, 1], outputRange: [12, -34] });
  const translateX = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-12, 18, -12] });
  const scale = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.88, 1.18, 0.88] });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", left, top, width: size, height: size,
        borderRadius: size / 2, backgroundColor, opacity,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    />
  );
}

export default function CoupleSmokeBackground() {
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(255,255,255,0.10)" }} />
      <SmokeBlob colors={COLORS[0]} left={-70} top={90} size={230} />
      <SmokeBlob colors={COLORS[1]} left="48%" top={210} size={210} delay={900} />
      <SmokeBlob colors={COLORS[2]} left="68%" top={30} size={190} delay={1700} />
      <SmokeBlob colors={COLORS[3]} left="12%" top="58%" size={220} delay={2400} />
      <SmokeBlob colors={COLORS[4]} left="72%" top="68%" size={230} delay={3100} />
      <BlurView intensity={22} tint="light" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
    </View>
  );
}