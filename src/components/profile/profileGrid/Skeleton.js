import { useEffect, useRef, useState } from "react";
import { View, Animated, Easing } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { GAP, TILE_ASPECT } from "./helpers";

// =========================================================
// LOADING SKELETON
// =========================================================
export function Skeleton({ columns }) {
  const [width, setWidth] = useState(0);

  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1300,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    loop.start();

    return () => loop.stop();
  }, [progress]);

  const bandWidth = width * 0.6;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-bandWidth, width],
  });

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        margin: -GAP / 2,
        marginTop: 0,
      }}
      className="overflow-hidden bg-[#06070B]"
    >
      <View className="flex-row flex-wrap">
        {Array.from({ length: columns * 3 }, (_, i) => (
          <View
            key={i}
            style={{
              width: `${100 / columns}%`,
              aspectRatio: TILE_ASPECT,
              padding: GAP / 2,
            }}
          >
            <View className="flex-1 bg-[#0D111A]" />
          </View>
        ))}
      </View>

      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: bandWidth,
            transform: [{ translateX }],
          }}
        >
          <LinearGradient
            colors={["rgba(148,163,184,0)", "rgba(148,163,184,0.08)", "rgba(148,163,184,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
    </View>
  );
}
