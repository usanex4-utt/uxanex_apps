import { View, Text } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
// expo-av, not expo-video: expo-video 1.1 posts an Android media notification per player.
import { Video, ResizeMode } from "expo-av";
import { absUrl } from "../../../api/client";

// =========================================================
// PROFILE TABS
// =========================================================
export const TABS = {
  posts: {
    label: "Posts",
    icon: "grid-outline",
    active: "grid",
    empty: "Photos and posts will appear here.",
  },

  reels: {
    label: "Reels",
    icon: "play-box-outline",
    active: "play-box",
    empty: "Short videos will appear here.",
  },

  reposts: {
    label: "Reposts",
    icon: "repeat-outline",
    active: "repeat",
    empty: "Reposted content will appear here.",
  },

  saved: {
    label: "Saved",
    icon: "bookmark-outline",
    active: "bookmark",
    empty: "Saved items will appear here.",
  },
};

export const DEFAULT_TABS = ["posts", "reels", "reposts", "saved"];

export const MAX_WIDTH = 935;

export const TILE_ASPECT = 3 / 4;

export const GAP = 2;

export const getColumns = (width) => (width >= 900 ? 5 : width >= 600 ? 4 : 3);

// =========================================================
// SAFE TAB CONFIGURATION
// =========================================================
export const getValidTabs = (tabs) => {
  if (!Array.isArray(tabs)) {
    return DEFAULT_TABS;
  }

  const validTabs = tabs.filter(
    (item) => typeof item === "string" && Object.prototype.hasOwnProperty.call(TABS, item),
  );

  return validTabs.length ? validTabs : DEFAULT_TABS;
};

export const getTabConfig = (tab) => {
  if (typeof tab === "string" && Object.prototype.hasOwnProperty.call(TABS, tab)) {
    return TABS[tab];
  }

  return TABS.posts;
};

// =========================================================
// MEDIA HELPERS
// =========================================================
export const getMedia = (item) => {
  const type = String(item?.media_type || "");

  const media = typeof item?.media_url === "string" ? item.media_url : "";

  const video =
    typeof item?.video_url === "string" && item.video_url
      ? item.video_url
      : type.startsWith("video")
        ? media
        : "";

  const thumb =
    typeof item?.thumbnail_url === "string" && item.thumbnail_url
      ? item.thumbnail_url
      : type.startsWith("image")
        ? media
        : "";

  return {
    videoUrl: video ? absUrl(video) : null,
    thumbUrl: thumb ? absUrl(thumb) : null,
  };
};

// =========================================================
// VIDEO POSTER
// =========================================================
export function VideoPoster({ uri }) {
  return (
    <View pointerEvents="none" className="h-full w-full">
      <Video
        source={{ uri }}
        style={{ width: "100%", height: "100%" }}
        resizeMode={ResizeMode.COVER}
        shouldPlay={false}
        isMuted
        useNativeControls={false}
      />
    </View>
  );
}

// =========================================================
// EMPTY STATE
// =========================================================
export function EmptyState({ tab, minHeight }) {
  const config = getTabConfig(tab);

  return (
    <View style={{ minHeight }} className="w-full items-center justify-center px-8 py-8">
      <View className="h-20 w-20 items-center justify-center rounded-full border-2 border-white">
        {tab === "reels" ? (
          <MaterialCommunityIcons name="play-box-outline" size={36} color="#fff" />
        ) : (
          <Ionicons name={config.icon} size={36} color="#fff" />
        )}
      </View>

      <Text className="mt-4 text-2xl font-extrabold text-white">
        No {config.label.toLowerCase()} yet
      </Text>

      <Text style={{ color: "#a8a8a8" }} className="mt-2 text-center text-sm">
        {config.empty}
      </Text>
    </View>
  );
}
