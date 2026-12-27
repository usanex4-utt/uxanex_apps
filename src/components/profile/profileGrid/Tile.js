import { memo } from "react";
import { View, Text, Image, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { fmt } from "../../../lib/fmt";
import { getMedia, getTabConfig, TILE_ASPECT, GAP, VideoPoster } from "./helpers";

// =========================================================
// PROFILE GRID TILE
// =========================================================
export const Tile = memo(function Tile({ item, tab, columns, onPress, onLongPress }) {
  const { videoUrl, thumbUrl } = getMedia(item);

  const isPost = tab === "posts";

  const caption = item?.caption || item?.content;

  const views = item?.views_count ?? item?.view_count ?? item?.views ?? 0;

  const tabConfig = getTabConfig(tab);

  return (
    <Pressable
      onPress={() => onPress?.(item)}
      onLongPress={() => onLongPress?.(item)}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={caption || `${tabConfig.label} item`}
      style={{
        width: `${100 / columns}%`,
        aspectRatio: TILE_ASPECT,
        padding: GAP / 2,
      }}
      className="active:opacity-70"
    >
      <View className="flex-1 overflow-hidden bg-[#121212]">
        {thumbUrl ? (
          <Image source={{ uri: thumbUrl }} className="h-full w-full" resizeMode="cover" />
        ) : videoUrl ? (
          <VideoPoster uri={videoUrl} />
        ) : (
          <View className="flex-1 items-center justify-center bg-[#1c1c1e] p-3">
            {caption ? (
              <Text className="text-center text-xs leading-4 text-[#f5f5f5]" numberOfLines={5}>
                {caption}
              </Text>
            ) : (
              <Ionicons name="image-outline" size={24} color="#737373" />
            )}
          </View>
        )}

        {isPost && videoUrl && (
          <View className="absolute right-1.5 top-1.5">
            <Ionicons name="play" size={18} color="#fff" />
          </View>
        )}

        {!isPost && (
          <View className="absolute bottom-1.5 left-1.5 flex-row items-center rounded-full bg-black/45 px-1.5 py-0.5">
            <Ionicons name="play-outline" size={13} color="#fff" />

            <Text className="ml-1 text-xs font-semibold text-white">{fmt(views)}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
});
