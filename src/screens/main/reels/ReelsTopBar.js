
import React from "react";
import {
  View,
  Pressable,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

/**
 * Floating top bar:
 * + (upload) on left
 * mute toggle on right
 */
export default function ReelsTopBar({
  top = 0,
  muted = false,
  onAdd,
  onToggleMute,
}) {
  return (
    <View
      style={{
        position: "absolute",
        top,
        left: 0,
        right: 0,
        zIndex: 10,
        pointerEvents: "box-none",
      }}
      className="px-4 flex-row items-center justify-between"
    >
      {/* Add Reel Button */}
      <Pressable
        onPress={onAdd}
        hitSlop={8}
        className="w-10 h-10 items-center justify-center"
      >
        <Ionicons
          name="add"
          size={24}
          color="#fff"
        />
      </Pressable>

      {/* Mute / Unmute Button */}
      <Pressable
        onPress={onToggleMute}
        hitSlop={8}
        className="w-10 h-10 items-center justify-center"
      >
        <Ionicons
          name={muted ? "volume-mute" : "volume-high"}
          size={20}
          color="#fff"
        />
      </Pressable>
    </View>
  );
}
