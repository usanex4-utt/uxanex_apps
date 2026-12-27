import { View, Animated } from "react-native";
import { getGlowShadow } from "./helpers";

// ==================================================
// ELECTRIC LIGHTNING EFFECT
// ==================================================
export const ElectricSide = ({ side, glow }) => {
  const isLeft = side === "left";

  const segments = [
    { top: 25, offset: 3, width: 24, rotate: isLeft ? "-24deg" : "24deg" },
    { top: 36, offset: 9, width: 17, rotate: isLeft ? "32deg" : "-32deg" },
    { top: 48, offset: 2, width: 25, rotate: isLeft ? "-30deg" : "30deg" },
    { top: 61, offset: 9, width: 17, rotate: isLeft ? "28deg" : "-28deg" },
    { top: 73, offset: 2, width: 24, rotate: isLeft ? "-22deg" : "22deg" },
    { top: 84, offset: 10, width: 15, rotate: isLeft ? "30deg" : "-30deg" },
  ];

  return (
    <View
      style={{
        pointerEvents: "none",
        position: "absolute",
        top: 0,
        bottom: 0,
        width: 34,
        [isLeft ? "left" : "right"]: 0,
      }}
    >
      {segments.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            top: s.top,
            [isLeft ? "left" : "right"]: s.offset,
            width: s.width,
            height: i % 2 === 0 ? 3 : 2,
            borderRadius: 5,
            backgroundColor: i % 2 === 0 ? "#38bdf8" : "#bfdbfe",

            ...getGlowShadow(9),

            opacity: glow,
            transform: [
              { rotate: s.rotate },
              {
                scaleX: glow.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.25, 1.35],
                }),
              },
            ],
          }}
        />
      ))}

      {/* Bright electric sparks */}

      {[0, 1, 2, 3].map((i) => (
        <Animated.View
          key={`spark-${i}`}
          style={{
            position: "absolute",
            top: 30 + i * 16,
            [isLeft ? "left" : "right"]: i % 2 === 0 ? 0 : 20,
            width: i % 2 === 0 ? 5 : 3,
            height: i % 2 === 0 ? 5 : 3,
            borderRadius: 10,
            backgroundColor: "#e0f2fe",

            ...getGlowShadow(10),

            opacity: glow,
            transform: [
              {
                scale: glow.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.2, 1.8],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
};
