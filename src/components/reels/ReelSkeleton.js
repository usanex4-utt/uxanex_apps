// src/components/reels/ReelGridSkeleton.js
import React from "react";
import { Animated, View } from "react-native";
import { usePulse } from "../../hooks/usePulse";

const TILE_GAP = 2;
const SKELETON_COUNT = 12;
const GRID_COLS = 3;

export default function ReelGridSkeleton({ tileWidth, tileHeight }) {
  const pulse = usePulse(0.3, 0.7, 800);

  return (
    <View
      style={{
        width: "100%",
        flexDirection: "row",
        flexWrap: "wrap",
        paddingTop: 10,
      }}
    >
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <View
          key={index}
          style={{
            width: tileWidth,
            height: tileHeight,
            padding: TILE_GAP / 2,
          }}
        >
          <Animated.View
            style={{
              flex: 1,
              width: "100%",
              backgroundColor: "#151c28",
              borderRadius: 4,
              opacity: pulse,
            }}
          />
        </View>
      ))}
    </View>
  );
}