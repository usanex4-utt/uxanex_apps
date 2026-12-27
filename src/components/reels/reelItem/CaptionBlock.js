import { memo } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { parseTags } from "./helpers";

// ========================================
// CAPTION BLOCK
// ========================================
export const CaptionBlock = memo(function CaptionBlock({
  caption,
  hashtags,
  category,
  expanded,
  onToggleMore,
  onInterested,
  onNotInterested,
}) {
  if (!caption && !hashtags && !category) return null;

  const chips = parseTags(hashtags);
  const isLong = (caption || "").length > 80;
  const showMore = isLong || chips.length > 0 || !!category;

  return (
    <View className="w-full">
      {caption ? (
        <Text
          numberOfLines={expanded ? undefined : 2}
          className="text-white/95 text-[12.5px] leading-[18px] sm:text-[13px] sm:leading-5 lg:text-[14px] lg:leading-[21px]"
        >
          {caption}

          {showMore ? (
            <Text onPress={onToggleMore} suppressHighlighting className="text-white font-bold">
              {expanded ? "  see less" : "  more"}
            </Text>
          ) : null}
        </Text>
      ) : showMore ? (
        <Pressable onPress={onToggleMore} hitSlop={8}>
          <Text className="text-white/80 text-[12px] sm:text-[13px] font-semibold">
            {expanded ? "see less" : "more"}
          </Text>
        </Pressable>
      ) : null}

      {expanded ? (
        <View className="mt-1">
          {category ? (
            <View className="self-start px-2.5 py-1 rounded-full bg-white/10 border border-white/15 mb-2">
              <Text className="text-white/85 text-[11px] sm:text-[12px] font-semibold capitalize">
                {String(category).replace(/_/g, " ")}
              </Text>
            </View>
          ) : null}

          {chips.length > 0 ? (
            <View className="flex-row flex-wrap gap-1.5 mb-2.5">
              {chips.map((tag, i) => (
                <View
                  key={`${tag}-${i}`}
                  className="px-2 py-0.5 rounded-full bg-white/10 border border-white/10 max-w-full"
                >
                  <Text
                    numberOfLines={1}
                    className="text-[#9ec4ff] text-[11px] sm:text-[12px] font-semibold"
                  >
                    {tag}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <View className="flex-row gap-2 mt-2">
        <Pressable
          onPress={onNotInterested}
          className="flex-1 flex-row items-center justify-center h-9 sm:h-10 lg:h-11 px-2 rounded-full bg-black/35 border border-white/25 active:opacity-70"
        >
          <Ionicons name="close" size={15} color="#fff" />

          <Text
            numberOfLines={1}
            className="text-white text-[11px] sm:text-[12px] lg:text-[13px] font-semibold ml-1.5 flex-shrink"
          >
            Not interested
          </Text>
        </Pressable>

        <Pressable
          onPress={onInterested}
          className="flex-1 flex-row items-center justify-center h-9 sm:h-10 lg:h-11 px-2 rounded-full bg-black/35 border border-white/25 active:opacity-70"
        >
          <Ionicons name="checkmark" size={15} color="#fff" />

          <Text
            numberOfLines={1}
            className="text-white text-[11px] sm:text-[12px] lg:text-[13px] font-semibold ml-1.5 flex-shrink"
          >
            Interested
          </Text>
        </Pressable>
      </View>
    </View>
  );
});
