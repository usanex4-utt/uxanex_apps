import React, { useEffect, useRef } from "react";
import { View, Animated, Easing } from "react-native";

function SmokeBlob({ color, left, top, size, delay = 0 }) {
  const phase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(phase, {
          toValue: 1,
          duration: 6500,
          delay,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(phase, {
          toValue: 0,
          duration: 6500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [phase, delay]);

  const opacity = phase.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.22, 0.42, 0.22],
  });
  const translateY = phase.interpolate({
    inputRange: [0, 1],
    outputRange: [10, -24],
  });
  const translateX = phase.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-8, 12, -8],
  });
  const scale = phase.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.92, 1.08, 0.92],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left,
        top,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
        transform: [{ translateX }, { translateY }, { scale }],
      }}
    />
  );
}

export default function CoupleSmokeBackground() {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: "hidden",
        backgroundColor: "#fff7fb",
      }}
    >
      <SmokeBlob color="#ff75bd" left={-85} top={100} size={230} />
      <SmokeBlob color="#75b9ff" left="55%" top="58%" size={210} delay={900} />
    </View>
  );
}
