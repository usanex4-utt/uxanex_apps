import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  View,
  Text,
  Animated,
  Pressable,
  PanResponder,
  Modal,
  useWindowDimensions,
} from "react-native";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import {
  DEFAULT_TABS,
  MAX_WIDTH,
  GAP,
  getColumns,
  getValidTabs,
  getTabConfig,
  EmptyState,
} from "./profileGrid/helpers";
import { Tile } from "./profileGrid/Tile";
import { Skeleton } from "./profileGrid/Skeleton";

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
  const validTabs = useMemo(() => getValidTabs(tabs), [tabs]);

  // Ensure selected tab exists.
  const activeTab = validTabs.includes(tab) ? tab : validTabs[0];

  useEffect(() => {
    if (activeTab !== "posts") {
      setSelectedPost(null);
      setPostMenuVisible(false);
    }
  }, [activeTab]);

  const width = measured || Math.min(window.width, MAX_WIDTH);

  const columns = getColumns(width);

  const index = Math.max(validTabs.indexOf(activeTab), 0);

  const tabWidth = width / validTabs.length;

  const slideX = useRef(new Animated.Value(0)).current;

  const indicatorX = useRef(new Animated.Value(index * tabWidth)).current;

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

    slideX.setValue(index > previous ? width : -width);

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
      const next = index + (dx < 0 ? 1 : -1);

      return next >= 0 && next < validTabs.length;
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
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4 &&
        canGo(gesture.dx),

      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: () => {
        slideX.stopAnimation();
      },

      onPanResponderMove: (_, gesture) => {
        slideX.setValue(canGo(gesture.dx) ? gesture.dx : 0);
      },

      onPanResponderRelease: (_, gesture) => {
        const passed = Math.abs(gesture.dx) > width * 0.2 || Math.abs(gesture.vx) > 0.45;

        if (!passed || !canGo(gesture.dx)) {
          return snapBack();
        }

        const nextIndex = index + (gesture.dx < 0 ? 1 : -1);

        Animated.timing(slideX, {
          toValue: gesture.dx < 0 ? -width : width,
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
  }, [index, validTabs, width, setTab, slideX]);

  // =====================================================
  // ITEM PRESS
  // =====================================================

  const onPressItem = useCallback(
    (item) => {
      if (activeTab === "posts") {
        setSelectedPost(null);
        setPostMenuVisible(false);
        onPressPost?.(item);
      } else {
        setPlayer?.(item);
      }
    },
    [activeTab, onPressPost, setPlayer],
  );

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <View
      onLayout={(e) => setMeasured(e.nativeEvent.layout.width)}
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
              {t === "reels" ? (
                <MaterialCommunityIcons
                  name={selected ? "play-box" : "play-box-outline"}
                  size={24}
                  color={selected ? "#fff" : "#737373"}
                />
              ) : (
                <Ionicons
                  name={selected ? config.active : config.icon}
                  size={24}
                  color={selected ? "#fff" : "#737373"}
                />
              )}

              {width >= 600 && (
                <Text
                  className={`ml-2 text-sm font-semibold ${
                    selected ? "text-white" : "text-[#737373]"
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
              transform: [{ translateX: indicatorX }],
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
        ) : !Array.isArray(grid) || grid.length === 0 ? (
          <EmptyState tab={activeTab} minHeight={window.height * 0.45} />
        ) : (
          <View
            style={{
              margin: -GAP / 2,
              marginTop: 0,
            }}
            className="flex-row flex-wrap"
          >
            {grid
              .filter((item) => item && typeof item === "object")
              .map((item, i) => (
                <Tile
                  key={item.id != null ? `${activeTab}-${item.id}` : `${activeTab}-${i}`}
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
        onRequestClose={() => {
          setSelectedPost(null);
          setPostMenuVisible(false);
        }}
      >
        <Pressable
          className="flex-1 justify-end bg-black/65"
          onPress={() => {
            setSelectedPost(null);
            setPostMenuVisible(false);
          }}
        >
          <Pressable
            onPress={() => {}}
            className="w-full self-center rounded-t-[26px] px-5 pt-4 pb-8 bg-[#1A1A1A] border-t border-white/10"
            style={{ maxWidth: MAX_WIDTH }}
          >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="flex-1 text-white text-[16px] font-bold mr-3" numberOfLines={2}>
                {selectedPost?.title ||
                  selectedPost?.caption ||
                  selectedPost?.content ||
                  selectedPost?.description ||
                  "Post"}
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
                <Pressable
                  onPress={() => {
                    setSelectedPost(null);
                    setPostMenuVisible(false);
                  }}
                  className="py-2"
                >
                  <Text className="text-white text-sm font-semibold">Close post details</Text>
                </Pressable>
              </View>
            )}

            <View className="flex-row items-center justify-between">
              {[
                [
                  "heart-outline",
                  "Like",
                  selectedPost?.likes_count ??
                    selectedPost?.like_count ??
                    selectedPost?.total_likes,
                ],
                ["paper-plane-outline", "Share", selectedPost?.share_count],
                [
                  "chatbubble-outline",
                  "Comment",
                  selectedPost?.comments_count ??
                    selectedPost?.comment_count ??
                    selectedPost?.total_comments,
                ],
                ["repeat-outline", "Repost", selectedPost?.repost_count],
                ["bookmark-outline", "Save", selectedPost?.save_count ?? selectedPost?.saved_count],
              ].map(([icon, label, count]) => (
                <View key={label} className="items-center flex-1">
                  <Ionicons name={icon} size={21} color="#FFFFFF" />
                  <Text className="text-white text-[10px] font-semibold mt-1">{label}</Text>
                  <Text className="text-[#A3A3A3] text-[11px] mt-0.5">
                    {Number(count ?? 0).toLocaleString("en-IN")}
                  </Text>
                </View>
              ))}
            </View>
            <Pressable
              onPress={() => {
                setSelectedPost(null);
                setPostMenuVisible(false);
              }}
              className="mt-5 h-10 items-center justify-center rounded-xl bg-white/10"
            >
              <Text className="text-white text-sm font-semibold">Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
