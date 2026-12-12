
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  Animated,
  Pressable,
  Image,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Video, ResizeMode } from "expo-av";
import { absUrl } from "../../api/client";
import { Empty } from "../ui";
import { fmt } from "../../lib/fmt";

const TAB_ICONS = {
  reels: "videocam-outline",
  reposts: "repeat-outline",
  saved: "bookmark-outline",
  posts: "grid-outline",
};

const LABEL = {
  reels: "Reels",
  reposts: "Reposts",
  saved: "Saved",
  posts: "Posts",
};

const TILE_RATIO = 1.33;
const GRID_COLS = 3;
const TILE_GAP = 2;



// No video autoplay inside profile grid.
// Videos are opened in ReelPlayerModal on tap.
const ReelCell = memo(function ReelCell({
  item,
  width,
  height,
  onPress,
  onLongPress,
  isPost,
  autoPlayVideo = false,
}) {
  const videoUrl = typeof item?.video_url === "string" && item.video_url
    ? absUrl(item.video_url)
    : typeof item?.media_url === "string" && String(item.media_type || "").startsWith("video")
      ? absUrl(item.media_url)
      : null;
  const thumb =
    typeof item?.thumbnail_url === "string" && item.thumbnail_url
      ? absUrl(item.thumbnail_url)
      : typeof item?.media_url === "string" &&
          String(item.media_type || "").startsWith("image")
        ? absUrl(item.media_url)
        : null;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={450}
      style={{
        width,
        height,
        padding: TILE_GAP / 2,
      }}
      className="active:opacity-80"
    >
      <View className="flex-1 bg-[#0d1729] overflow-hidden">

        {/* Reels tab: play the actual reel silently; no thumbnail required. */}
        {!isPost && autoPlayVideo && videoUrl ? (
          <Video
            source={{ uri: videoUrl }}
            style={{ width: "100%", height: "100%" }}
            resizeMode={ResizeMode.COVER}
            shouldPlay
            isMuted
            isLooping
            useNativeControls={false}
          />
        ) : thumb ? (
          <Image
            source={{ uri: thumb }}
            style={{
              width: "100%",
              height: "100%",
            }}
            resizeMode="cover"
          />
        ) : (
          <View className="flex-1 items-center justify-center px-2">
            {isPost && (item.caption || item.content) ? (
              <Text
                className="text-[#dce5f2] text-[11px] text-center"
                numberOfLines={6}
              >
                {item.caption || item.content}
              </Text>
            ) : (
              <Ionicons
                name="film-outline"
                size={24}
                color="#5d6a80"
              />
            )}
          </View>
        )}

        {/* Views count */}
        {!isPost && (
          <View className="absolute bottom-1.5 left-1.5 right-1.5 flex-row items-center">
            <Ionicons
              name="play"
              size={12}
              color="#fff"
            />

            <Text className="text-white text-[11px] font-bold ml-1">
              {fmt(
                item.views_count ||
                item.view_count ||
                item.views ||
                0
              )}
            </Text>
          </View>
        )}

      </View>
    </Pressable>
  );
});

export default function ProfileGrid({
  tabs,
  tab,
  setTab,
  grid,
  setPlayer,
  onLongPressItem,
  loading = false,
}) {
  const { width } = useWindowDimensions();
  const slideX = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const tabIndicatorX = useRef(new Animated.Value(0)).current;
  const previousTabIndex = useRef(Array.isArray(tabs) ? tabs.indexOf(tab) : 0);

  // Slide the new section in from the direction of navigation.
  useEffect(() => {
    if (!Array.isArray(tabs)) return;
    const nextIndex = tabs.indexOf(tab);
    if (nextIndex < 0) return;
    const previousIndex = previousTabIndex.current;
    previousTabIndex.current = nextIndex;
    if (previousIndex === nextIndex) return;

    slideX.stopAnimation();
    contentOpacity.stopAnimation();
    slideX.setValue(nextIndex > previousIndex ? width * 0.22 : -width * 0.22);
    contentOpacity.setValue(0.72);
    Animated.parallel([
      Animated.timing(slideX, {
        toValue: 0,
        duration: 230,
        useNativeDriver: true,
      }),
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 230,
        useNativeDriver: true,
      }),
    ]).start();
  }, [tab, tabs, width, slideX, contentOpacity]);

  // Animate the selected background beneath the matching top icon.
  useEffect(() => {
    if (!Array.isArray(tabs) || !tabs.length || !tabBarWidth) return;
    const index = tabs.indexOf(tab);
    if (index < 0) return;
    Animated.spring(tabIndicatorX, {
      toValue: index * ((tabBarWidth - 8) / tabs.length),
      speed: 22,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  }, [tab, tabs, tabBarWidth, tabIndicatorX]);

  // Follow the finger while swiping; only claim gestures when a tab exists
  // in that direction so an edge swipe cannot pull the whole screen.
  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => {
          if (!Array.isArray(tabs) || !tabs.length) return false;
          if (Math.abs(gesture.dx) <= 8 || Math.abs(gesture.dx) <= Math.abs(gesture.dy) * 1.35) return false;
          const currentIndex = tabs.indexOf(tab);
          const nextIndex = gesture.dx < 0 ? currentIndex + 1 : currentIndex - 1;
          return currentIndex >= 0 && nextIndex >= 0 && nextIndex < tabs.length;
        },
        onPanResponderGrant: () => {
          slideX.stopAnimation();
          contentOpacity.stopAnimation();
          slideX.setValue(0);
        },
        onPanResponderMove: (_, gesture) => {
          const currentIndex = tabs.indexOf(tab);
          const nextIndex = gesture.dx < 0 ? currentIndex + 1 : currentIndex - 1;
          if (nextIndex >= 0 && nextIndex < tabs.length) {
            slideX.setValue(gesture.dx);
            contentOpacity.setValue(Math.max(0.72, 1 - Math.abs(gesture.dx) / Math.max(width, 1) * 0.28));
          }
        },
        onPanResponderRelease: (_, gesture) => {
          const currentIndex = tabs.indexOf(tab);
          const nextIndex = gesture.dx < 0 ? currentIndex + 1 : currentIndex - 1;
          const shouldSwitch = Math.abs(gesture.dx) >= 55 || Math.abs(gesture.vx) >= 0.45;
          if (shouldSwitch && nextIndex >= 0 && nextIndex < tabs.length) {
            Animated.timing(slideX, {
              toValue: gesture.dx < 0 ? -width : width,
              duration: 100,
              useNativeDriver: true,
            }).start(() => {
              slideX.setValue(0);
              contentOpacity.setValue(1);
              setTab(tabs[nextIndex]);
            });
          } else {
            Animated.parallel([
              Animated.spring(slideX, { toValue: 0, speed: 22, bounciness: 3, useNativeDriver: true }),
              Animated.timing(contentOpacity, { toValue: 1, duration: 140, useNativeDriver: true }),
            ]).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.parallel([
            Animated.spring(slideX, { toValue: 0, speed: 22, bounciness: 3, useNativeDriver: true }),
            Animated.timing(contentOpacity, { toValue: 1, duration: 140, useNativeDriver: true }),
          ]).start();
        },
      }),
    [tabs, tab, setTab, slideX, contentOpacity, width]
  );

  const tileW = Math.floor(width / GRID_COLS);
  const tileH = Math.floor(tileW * TILE_RATIO);

  // Open ReelPlayerModal when tapping a reel.
  const onPressItem = useCallback(
    (item) => {
      if (tab === "posts") return;

      setPlayer?.(item);
    },
    [tab, setPlayer]
  );

  return (
    <View className="mt-4" {...swipeResponder.panHandlers}>

      {/* Profile tabs */}
      <View onLayout={(event) => setTabBarWidth(event.nativeEvent.layout.width)} className="mx-4 flex-row p-1 rounded-2xl bg-[#171a1f] relative">
        {tabBarWidth > 0 && tabs.length > 0 && (
          <Animated.View pointerEvents="none" style={{ position: "absolute", left: 4, top: 4, bottom: 4, width: (tabBarWidth - 8) / tabs.length, borderRadius: 12, backgroundColor: "#252a32", transform: [{ translateX: tabIndicatorX }] }} />
        )}
        {tabs.map((t) => {
          const on = tab === t;

          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityLabel={LABEL[t]}
              className="flex-1 h-12 rounded-xl flex-row items-center justify-center" style={{ zIndex: 1 }}
            >
              <Ionicons
                name={TAB_ICONS[t]}
                size={24}
                color={on ? "#fff" : "#a0a0a0"}
              />
            </Pressable>
          );
        })}
      </View>

      <Animated.View
        style={{ transform: [{ translateX: slideX }], opacity: contentOpacity }}
      >
      {/* Loading skeleton */}
      {loading ? (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            marginTop: 8,
          }}
        >
          {Array.from({ length: 9 }, (_, i) => (
            <View
              key={i}
              style={{
                width: tileW,
                height: tileH,
                padding: TILE_GAP / 2,
              }}
            >
              <View
                style={{
                  flex: 1,
                  backgroundColor: "#151c28",
                  borderRadius: 2,
                }}
              />
            </View>
          ))}
        </View>
      ) : grid.length === 0 ? (

        /* Empty state */
        <View className="items-center pt-12 pb-6">
          <View className="w-16 h-16 rounded-full bg-white/5 border border-white/10 items-center justify-center mb-3">
            <Ionicons
              name={TAB_ICONS[tab]}
              size={26}
              color="#64748a"
            />
          </View>

          <Empty
            text={`No ${LABEL[tab].toLowerCase()} yet.`}
          />
        </View>
      ) : (

        /* Profile grid */
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            marginTop: 8,
          }}
        >
          {grid.map((item) => (
            <ReelCell
              key={`${tab}-${item.id}`}
              item={item}
              width={tileW}
              height={tileH}
              isPost={tab === "posts"}
              autoPlayVideo={tab === "reels"}
              onPress={() => onPressItem(item)}
              onLongPress={() => onLongPressItem?.(item)}
            />
          ))}
        </View>
      )}
      </Animated.View>

    </View>
  );
}
