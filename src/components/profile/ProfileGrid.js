import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  View,
  Text,
  Image,
  Animated,
  Easing,
  Pressable,
  PanResponder,
  Modal,
  useWindowDimensions,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";

import { absUrl } from "../../api/client";
import { fmt } from "../../lib/fmt";

// =========================================================
// PROFILE TABS
// =========================================================

const TABS = {
  posts: {
    label: "Posts",
    icon: "grid-outline",
    active: "grid",
    empty: "Photos and posts will appear here.",
  },

  reels: {
    label: "Reels",
    icon: "film-outline",
    active: "film",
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

const DEFAULT_TABS = ["posts", "reels", "reposts", "saved"];

const MAX_WIDTH = 935;
const TILE_ASPECT = 3 / 4;
const GAP = 2;

const getColumns = (width) =>
  width >= 900 ? 5 : width >= 600 ? 4 : 3;

// =========================================================
// SAFE TAB CONFIGURATION
// =========================================================

const getValidTabs = (tabs) => {
  if (!Array.isArray(tabs)) {
    return DEFAULT_TABS;
  }

  const validTabs = tabs.filter(
    (item) =>
      typeof item === "string" &&
      Object.prototype.hasOwnProperty.call(TABS, item)
  );

  return validTabs.length ? validTabs : DEFAULT_TABS;
};

const getTabConfig = (tab) => {
  if (
    typeof tab === "string" &&
    Object.prototype.hasOwnProperty.call(TABS, tab)
  ) {
    return TABS[tab];
  }

  return TABS.posts;
};

// =========================================================
// MEDIA HELPERS
// =========================================================

const getMedia = (item) => {
  const type = String(item?.media_type || "");

  const media =
    typeof item?.media_url === "string"
      ? item.media_url
      : "";

  const video =
    typeof item?.video_url === "string" && item.video_url
      ? item.video_url
      : type.startsWith("video")
        ? media
        : "";

  const thumb =
    typeof item?.thumbnail_url === "string" &&
    item.thumbnail_url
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

function VideoPoster({ uri }) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
  });

  return (
    <View
      pointerEvents="none"
      className="h-full w-full"
    >
      <VideoView
        player={player}
        style={{
          width: "100%",
          height: "100%",
        }}
        contentFit="cover"
        nativeControls={false}
        surfaceType="textureView"
      />
    </View>
  );
}

// =========================================================
// PROFILE GRID TILE
// =========================================================

const Tile = memo(function Tile({
  item,
  tab,
  columns,
  onPress,
  onLongPress,
}) {
  const { videoUrl, thumbUrl } = getMedia(item);

  const isPost = tab === "posts";

  const caption = item?.caption || item?.content;

  const views =
    item?.views_count ??
    item?.view_count ??
    item?.views ??
    0;

  const tabConfig = getTabConfig(tab);

  return (
    <Pressable
      onPress={() => onPress?.(item)}
      onLongPress={() => onLongPress?.(item)}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={
        caption || `${tabConfig.label} item`
      }
      style={{
        width: `${100 / columns}%`,
        aspectRatio: TILE_ASPECT,
        padding: GAP / 2,
      }}
      className="active:opacity-70"
    >
      <View className="flex-1 overflow-hidden bg-[#121212]">

        {thumbUrl ? (
          <Image
            source={{ uri: thumbUrl }}
            className="h-full w-full"
            resizeMode="cover"
          />
        ) : videoUrl ? (
          <VideoPoster uri={videoUrl} />
        ) : (
          <View className="flex-1 items-center justify-center bg-[#1c1c1e] p-3">

            {caption ? (
              <Text
                className="text-center text-xs leading-4 text-[#f5f5f5]"
                numberOfLines={5}
              >
                {caption}
              </Text>
            ) : (
              <Ionicons
                name="image-outline"
                size={24}
                color="#737373"
              />
            )}

          </View>
        )}

        {isPost && videoUrl && (
          <View className="absolute right-1.5 top-1.5">
            <Ionicons
              name="play"
              size={18}
              color="#fff"
            />
          </View>
        )}

        {!isPost && (
          <View className="absolute bottom-1.5 left-1.5 flex-row items-center rounded-full bg-black/45 px-1.5 py-0.5">

            <Ionicons
              name="play-outline"
              size={13}
              color="#fff"
            />

            <Text className="ml-1 text-xs font-semibold text-white">
              {fmt(views)}
            </Text>

          </View>
        )}

      </View>
    </Pressable>
  );
});

// =========================================================
// LOADING SKELETON
// =========================================================

function Skeleton({ columns }) {
  const [width, setWidth] = useState(0);

  const progress = useRef(
    new Animated.Value(0)
  ).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1300,
        easing: Easing.linear,
        useNativeDriver: true,
      })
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
      onLayout={(e) =>
        setWidth(e.nativeEvent.layout.width)
      }
      style={{
        margin: -GAP / 2,
        marginTop: 0,
      }}
      className="overflow-hidden bg-[#06070B]"
    >

      <View className="flex-row flex-wrap">

        {Array.from(
          { length: columns * 3 },
          (_, i) => (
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
          )
        )}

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
            colors={[
              "rgba(148,163,184,0)",
              "rgba(148,163,184,0.08)",
              "rgba(148,163,184,0)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}

    </View>
  );
}

// =========================================================
// EMPTY STATE
// =========================================================

function EmptyState({ tab, minHeight }) {
  const config = getTabConfig(tab);

  return (
    <View
      style={{ minHeight }}
      className="w-full items-center justify-center px-8 py-8"
    >

      <View className="h-20 w-20 items-center justify-center rounded-full border-2 border-white">

        <Ionicons
          name={config.icon}
          size={36}
          color="#fff"
        />

      </View>

      <Text className="mt-4 text-2xl font-extrabold text-white">
        No {config.label.toLowerCase()} yet
      </Text>

      <Text
        style={{ color: "#a8a8a8" }}
        className="mt-2 text-center text-sm"
      >
        {config.empty}
      </Text>

    </View>
  );
}

// =========================================================
// MAIN PROFILE GRID
// =========================================================

export default function ProfileGrid({
  tabs = DEFAULT_TABS,
  tab,
  setTab,
  grid = [],
  setPlayer,
  onPressPost,
  onLongPressItem,
  loading = false,
}) {
  const window = useWindowDimensions();

  const [measured, setMeasured] = useState(0);
  const [selectedPost, setSelectedPost] = useState(null);
  const [postMenuVisible, setPostMenuVisible] = useState(false);

  // Normalize incoming tabs.
  const validTabs = useMemo(
    () => getValidTabs(tabs),
    [tabs]
  );

  // Ensure selected tab exists.
  const activeTab = validTabs.includes(tab)
    ? tab
    : validTabs[0];

  useEffect(() => {
    if (activeTab !== "posts") {
      setSelectedPost(null);
      setPostMenuVisible(false);
    }
  }, [activeTab]);

  const width =
    measured ||
    Math.min(window.width, MAX_WIDTH);

  const columns = getColumns(width);

  const index = Math.max(
    validTabs.indexOf(activeTab),
    0
  );

  const tabWidth = width / validTabs.length;

  const slideX = useRef(
    new Animated.Value(0)
  ).current;

  const indicatorX = useRef(
    new Animated.Value(index * tabWidth)
  ).current;

  const previousIndex = useRef(index);

  // =====================================================
  // PAGE SLIDE ANIMATION
  // =====================================================

  useLayoutEffect(() => {
    const previous = previousIndex.current;

    if (previous === index) {
      return;
    }

    previousIndex.current = index;

    slideX.stopAnimation();

    slideX.setValue(
      index > previous ? width : -width
    );

    Animated.timing(slideX, {
      toValue: 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [index, width, slideX]);

  // =====================================================
  // TAB INDICATOR ANIMATION
  // =====================================================

  useEffect(() => {
    Animated.spring(indicatorX, {
      toValue: index * tabWidth,
      speed: 20,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  }, [index, tabWidth, indicatorX]);

  // =====================================================
  // SWIPE NAVIGATION
  // =====================================================

  const swipe = useMemo(() => {
    const canGo = (dx) => {
      const next =
        index + (dx < 0 ? 1 : -1);

      return (
        next >= 0 &&
        next < validTabs.length
      );
    };

    const snapBack = () => {
      Animated.spring(slideX, {
        toValue: 0,
        speed: 22,
        bounciness: 0,
        useNativeDriver: true,
      }).start();
    };

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 10 &&
        Math.abs(gesture.dx) >
          Math.abs(gesture.dy) * 1.4 &&
        canGo(gesture.dx),

      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: () => {
        slideX.stopAnimation();
      },

      onPanResponderMove: (_, gesture) => {
        slideX.setValue(
          canGo(gesture.dx)
            ? gesture.dx
            : 0
        );
      },

      onPanResponderRelease: (_, gesture) => {
        const passed =
          Math.abs(gesture.dx) > width * 0.2 ||
          Math.abs(gesture.vx) > 0.45;

        if (!passed || !canGo(gesture.dx)) {
          return snapBack();
        }

        const nextIndex =
          index + (gesture.dx < 0 ? 1 : -1);

        Animated.timing(slideX, {
          toValue:
            gesture.dx < 0 ? -width : width,
          duration: 140,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) {
            setTab?.(validTabs[nextIndex]);
          }
        });
      },

      onPanResponderTerminate: snapBack,
    });
  }, [
    index,
    validTabs,
    width,
    setTab,
    slideX,
  ]);

  // =====================================================
  // ITEM PRESS
  // =====================================================

  const onPressItem = useCallback(
    (item) => {
      if (activeTab === "posts") {
        setSelectedPost(item);
        setPostMenuVisible(false);
        onPressPost?.(item);
      } else {
        setPlayer?.(item);
      }
    },
    [activeTab, onPressPost, setPlayer]
  );

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <View
      onLayout={(e) =>
        setMeasured(e.nativeEvent.layout.width)
      }
      style={{ maxWidth: MAX_WIDTH }}
      className="mt-3 w-full self-center overflow-hidden"
    >

      {/* TAB BAR */}

      <View className="flex-row border-b border-[#262626]">

        {validTabs.map((t) => {
          const config = getTabConfig(t);

          const selected = t === activeTab;

          return (
            <Pressable
              key={t}
              onPress={() => setTab?.(t)}
              accessibilityRole="tab"
              accessibilityLabel={config.label}
              accessibilityState={{ selected }}
              className="h-12 flex-1 flex-row items-center justify-center active:opacity-60"
            >

              <Ionicons
                name={
                  selected
                    ? config.active
                    : config.icon
                }
                size={24}
                color={
                  selected
                    ? "#fff"
                    : "#737373"
                }
              />

              {width >= 600 && (
                <Text
                  className={`ml-2 text-sm font-semibold ${
                    selected
                      ? "text-white"
                      : "text-[#737373]"
                  }`}
                >
                  {config.label}
                </Text>
              )}

            </Pressable>
          );
        })}

        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              width: tabWidth,
              height: 2,
              backgroundColor: "#fff",
              transform: [
                { translateX: indicatorX },
              ],
            }}
          />
        )}

      </View>

      {/* SWIPEABLE CONTENT */}

      <Animated.View
        {...swipe.panHandlers}
        style={{
          transform: [{ translateX: slideX }],
          minHeight: window.height * 0.5,
        }}
      >

        {loading ? (
          <Skeleton columns={columns} />
        ) : !Array.isArray(grid) ||
          grid.length === 0 ? (
          <EmptyState
            tab={activeTab}
            minHeight={window.height * 0.45}
          />
        ) : (
          <View
            style={{
              margin: -GAP / 2,
              marginTop: 0,
            }}
            className="flex-row flex-wrap"
          >

            {grid
              .filter(
                (item) =>
                  item &&
                  typeof item === "object"
              )
              .map((item, i) => (
                <Tile
                  key={
                    item.id != null
                      ? `${activeTab}-${item.id}`
                      : `${activeTab}-${i}`
                  }
                  item={item}
                  tab={activeTab}
                  columns={columns}
                  onPress={onPressItem}
                  onLongPress={onLongPressItem}
                />
              ))}

          </View>
        )}

      </Animated.View>

      <Modal
        visible={!!selectedPost && activeTab === "posts"}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => { setSelectedPost(null); setPostMenuVisible(false); }}
      >
        <Pressable
          className="flex-1 justify-end bg-black/65"
          onPress={() => { setSelectedPost(null); setPostMenuVisible(false); }}
        >
          <Pressable
            onPress={() => {}}
            className="w-full self-center rounded-t-[26px] px-5 pt-4 pb-8 bg-[#1A1A1A] border-t border-white/10"
            style={{ maxWidth: MAX_WIDTH }}
          >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="flex-1 text-white text-[16px] font-bold mr-3" numberOfLines={2}>
                {selectedPost?.title || selectedPost?.caption || selectedPost?.content || selectedPost?.description || "Post"}
              </Text>
              <Pressable
                onPress={() => setPostMenuVisible((value) => !value)}
                hitSlop={10}
                className="w-9 h-9 items-center justify-center"
                accessibilityLabel="Post options"
              >
                <Ionicons name="ellipsis-vertical" size={21} color="#FFFFFF" />
              </Pressable>
            </View>

            {postMenuVisible && (
              <View className="mb-3 rounded-xl bg-white/10 px-4 py-2">
                <Pressable onPress={() => { setSelectedPost(null); setPostMenuVisible(false); }} className="py-2">
                  <Text className="text-white text-sm font-semibold">Close post details</Text>
                </Pressable>
              </View>
            )}

            <View className="flex-row items-center justify-between">
              {[
                ["heart-outline", "Like", selectedPost?.likes_count ?? selectedPost?.like_count ?? selectedPost?.total_likes],
                ["paper-plane-outline", "Share", selectedPost?.share_count],
                ["chatbubble-outline", "Comment", selectedPost?.comments_count ?? selectedPost?.comment_count ?? selectedPost?.total_comments],
                ["repeat-outline", "Repost", selectedPost?.repost_count],
                ["bookmark-outline", "Save", selectedPost?.save_count ?? selectedPost?.saved_count],
              ].map(([icon, label, count]) => (
                <View key={label} className="items-center flex-1">
                  <Ionicons name={icon} size={21} color="#FFFFFF" />
                  <Text className="text-white text-[10px] font-semibold mt-1">{label}</Text>
                  <Text className="text-[#A3A3A3] text-[11px] mt-0.5">{Number(count ?? 0).toLocaleString("en-IN")}</Text>
                </View>
              ))}
            </View>
            <Pressable onPress={() => { setSelectedPost(null); setPostMenuVisible(false); }} className="mt-5 h-10 items-center justify-center rounded-xl bg-white/10">
              <Text className="text-white text-sm font-semibold">Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

    </View>
  );
}
