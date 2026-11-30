import React from "react";
import { View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

/**
 * Floating top bar: + (upload) on left, mute toggle on right.
 */
export default function ReelsTopBar({ top, muted, onAdd, onToggleMute }) {
  return (
    <View
      pointerEvents="box-none"
      style={{ top }}
      className="absolute left-0 right-0 z-10 px-4 flex-row items-center justify-between"
    >
      <Pressable
        onPress={onAdd}
        className="w-10 h-10 items-center justify-center"
        hitSlop={8}
      >
        <Ionicons name="add" size={24} color="#fff" />
      </Pressable>

      <Pressable
        onPress={onToggleMute}
        className="w-10 h-10 items-center justify-center"
        hitSlop={8}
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