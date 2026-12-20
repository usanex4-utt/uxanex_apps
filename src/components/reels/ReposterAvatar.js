import React, { useEffect, useRef } from "react";
import { View, Animated, Easing, Platform } from "react-native";

import { Avatar } from "../ui";

// ========================================
// REPOSTER AVATAR
// ========================================

const SIDES = ["left", "right"];
const USE_NATIVE = Platform.OS !== "web";

export default function ReposterAvatar({ uri, name, size = 38 }) {
  const glow = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.timing(glow, {
          toValue: 0.35,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [glow]);

  const glowShadow =
    Platform.OS === "web"
      ? { boxShadow: "0px 0px 6px rgba(22, 133, 255, 0.9)" }
      : {
          shadowColor: "#1685ff",
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 1,
          shadowRadius: 6,
          elevation: 6,
        };

  // Only the avatar-dependent size stays inline; everything else is Tailwind.
  return (
    <View
      className="items-center justify-center"
      style={{ width: size + 26, height: size + 10 }}
    >
      {SIDES.map((side) => {
        const left = side === "left";

        return (
          <View
            key={side}
            pointerEvents="none"
            className={`absolute top-[5px] bottom-[5px] w-[13px] ${
              left ? "left-0" : "right-0"
            }`}
          >
            {[0, 1, 2, 3].map((i) => {
              const odd = i % 2 === 1;

              return (
                <Animated.View
                  key={i}
                  style={{
                    position: "absolute",
                    top: 3 + i * 10,
                    [left ? "left" : "right"]: odd ? 2 : 0,
                    width: odd ? 9 : 12,
                    height: 2,
                    borderRadius: 4,
                    backgroundColor: odd ? "#bfdbfe" : "#38bdf8",
                    ...glowShadow,
                    opacity: glow,
                    transform: [{ rotate: left ? "-25deg" : "25deg" }],
                  }}
                />
              );
            })}
          </View>
        );
      })}

      <Avatar uri={uri} name={name} size={size} />
    </View>
  );
}