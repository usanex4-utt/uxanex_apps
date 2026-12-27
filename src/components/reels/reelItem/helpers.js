import { memo } from "react";
import { Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fmt } from "../../../lib/fmt";
import { textShadow } from "../../../theme/textShadow";

// ========================================
// HELPERS
// ========================================
export const likeCount = (reel) =>
  (Number(reel.two_star_count) || 0) +
  (Number(reel.three_star_count) || 0) +
  (Number(reel.like_count) || 0) +
  (Number(reel.likes_count) || 0);

export const parseTags = (value) => {
  if (!value) return [];

  const list = Array.isArray(value) ? value : String(value).split(/[\s,]+/);

  return list
    .map((tag) => String(tag).trim())
    .filter(Boolean)
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`));
};

export const fmtTime = (ms) => {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(total / 60);
  const sec = String(total % 60).padStart(2, "0");

  return `${m}:${sec}`;
};

export const textShadowStyle = {
  ...textShadow("rgba(0,0,0,0.65)", 3, 0, 1),
};

// ========================================
// RIGHT RAIL BUTTON
// ========================================
export const RailBtn = memo(function RailBtn({
  icon,
  color = "#fff",
  label,
  onPress,
  scale = 1,
  iconSize = 28,
}) {
  return (
    <Pressable
      onPress={onPress}
      className="items-center justify-center min-w-[40px] sm:min-w-[44px] lg:min-w-[48px] active:opacity-70"
      hitSlop={10}
      style={{ transform: [{ scale }] }}
    >
      <Ionicons name={icon} size={iconSize} color={color} />

      {label !== undefined && label !== null ? (
        <Text
          numberOfLines={1}
          className="text-white text-[10.5px] sm:text-[11.5px] lg:text-[12.5px] font-semibold mt-0.5"
          style={textShadowStyle}
        >
          {fmt(label)}
        </Text>
      ) : null}
    </Pressable>
  );
});
