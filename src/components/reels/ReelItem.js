import React, { memo, useRef, useEffect } from "react";

import {
  View,
  Text,
  Pressable,
  Animated,
  useWindowDimensions,
  Image,
} from "react-native";

import ReposterAvatar from "./ReposterAvatar";
import { Video, ResizeMode } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../api/client";
import { Avatar } from "../ui";
import { fmt } from "../../lib/fmt";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// ========================================
// HELPERS
// ========================================

const likeCount = (reel) =>
  (Number(reel.two_star_count) || 0) +
  (Number(reel.three_star_count) || 0) +
  (Number(reel.like_count) || 0) +
  (Number(reel.likes_count) || 0);

const parseTags = (value) => {
  if (!value) return [];

  const list = Array.isArray(value)
    ? value
    : String(value).split(/[\s,]+/);

  return list
    .map((tag) => String(tag).trim())
    .filter(Boolean)
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`));
};

// ========================================
// RIGHT RAIL BUTTON
// ========================================

const RailBtn = memo(function RailBtn({
  icon,
  color = "#fff",
  label,
  onPress,
  scale = 1,
}) {
  return (
    <Pressable
      onPress={onPress}
      className="items-center active:opacity-70"
      hitSlop={8}
      style={{ transform: [{ scale }] }}
    >
      <Ionicons name={icon} size={28} color={color} />

      {label !== undefined && label !== null ? (
        <Text
          className="text-white text-[12px] font-semibold mt-0.5"
          // ✅ FIX: textShadow* → single textShadow string
          style={{ textShadow: "0px 1px 3px rgba(0,0,0,0.65)" }}
        >
          {fmt(label)}
        </Text>
      ) : null}
    </Pressable>
  );
});

// ========================================
// CAPTION BLOCK
// ========================================

const CaptionBlock = memo(function CaptionBlock({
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
    <View>
      {caption ? (
        <Text
          numberOfLines={expanded ? undefined : 2}
          className="text-white/95 text-[13px] leading-5"
        >
          {caption}
          {showMore ? (
            <Text
              onPress={onToggleMore}
              suppressHighlighting
              className="text-white font-bold"
            >
              {expanded ? "  see less" : "  more"}
            </Text>
          ) : null}
        </Text>
      ) : showMore ? (
        <Pressable onPress={onToggleMore} hitSlop={8}>
          <Text className="text-white/80 text-[12px] font-semibold">
            {expanded ? "see less" : "more"}
          </Text>
        </Pressable>
      ) : null}

      {expanded ? (
        <View className="mt-1">
          {category ? (
            <View className="self-start px-2.5 py-1 rounded-full bg-white/12 border border-white/15 mb-2">
              <Text className="text-white/85 text-[11px] font-semibold capitalize">
                {String(category).replace(/_/g, " ")}
              </Text>
            </View>
          ) : null}

          {chips.length > 0 ? (
            <View className="flex-row flex-wrap gap-1.5 mb-2.5">
              {chips.map((tag, i) => (
                <View
                  key={`${tag}-${i}`}
                  className="px-2 py-0.5 rounded-full bg-white/12 border border-white/12"
                >
                  <Text className="text-[#9ec4ff] text-[11px] font-semibold">
                    {tag}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <View className="flex-row gap-2 mt-2" style={{ transform: [{ translateY: 10 }] }}>
        <Pressable
          onPress={onNotInterested}
          className="flex-1 flex-row items-center justify-center h-9 px-2 rounded-full bg-black/35 border border-white/25 active:opacity-70"
        >
          <Ionicons name="close" size={15} color="#fff" />
          <Text className="text-white text-[12px] font-semibold ml-1.5">
            Not interested
          </Text>
        </Pressable>

        <Pressable
          onPress={onInterested}
          className="flex-1 flex-row items-center justify-center h-9 px-2 rounded-full bg-black/35 border border-white/25 active:opacity-70"
        >
          <Ionicons name="checkmark" size={15} color="#fff" />
          <Text className="text-white text-[12px] font-semibold ml-1.5">
            Interested
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

// ========================================
// MAIN REEL ITEM
// ========================================

function ReelItem(props) {
  const insets = useSafeAreaInsets();
  const {
    item,
    index,
    active,
    focused,
    muted,
    paused,
    user,
    liked,
    saved,
    followStates,
    expandedCaptions,
    setExpandedCaptions,
    progressAnim,
    pauseAnim,
    pauseIcon,
    heartScale,
    heartOpacity,
    h,
    videoRefs,
    progress,
    activeRef,
    lastAutoAdvanceId,
    goToNext,
    handleVideoTap,
    toggleLike,
    openComments,
    toggleSave,
    share,
    onRepeat,
    onShare,
    openUser,
    toggleFollow,
    setSheet,
    notInterested,
    railButtonScale = 1,
  } = props;

  // ========================================
  // MEMORY CLEANUP
  // ========================================

  useEffect(() => {
    const reelId = item.id;

    return () => {
      if (progress?.current) {
        delete progress.current[reelId];
      }

      if (videoRefs?.current) {
        delete videoRefs.current[reelId];
      }
    };
  }, [item.id, progress, videoRefs]);

  // ========================================
  // REEL DATA
  // ========================================

  const c = item.creator || {};
  const hideCounts = !!c.hide_reel_counts;

  const isLiked = !!liked[item.id];
  const isSaved = !!saved[item.id];

  const isSelf = c.user_id && c.user_id === user?.user_id;

  const fState = followStates?.[c.user_id];

  const followLabel =
    fState === "following"
      ? "Following"
      : fState === "pending"
      ? "Requested"
      : "Follow";

  const videoUrl = item.video_url
    ? absUrl(item.video_url)
    : null;

  const thumbnailUrl = item.thumbnail_url
    ? absUrl(item.thumbnail_url)
    : null;

  const { width } = useWindowDimensions();
  const isSmall = width < 380;

  const username = c.username || "user";

  const expanded = !!expandedCaptions[item.id];

  const toggleMore = () =>
    setExpandedCaptions((prev) => ({
      ...prev,
      [item.id]: !prev[item.id],
    }));

  const handleRepeat = onRepeat || share;
  const handleShare = onShare || share;

  const isActive = index === active;
  const isVisible = isActive && focused;

  const shouldLoadVideo = index >= active && index <= active + 3;

  const lastLongPressAt = useRef(0);

  const handleLongPress = () => {
    lastLongPressAt.current = Date.now();

    if (typeof setSheet === "function") {
      setSheet({ type: "menu", reel: item });
    }
  };

  const handlePress = (event) => {
    if (Date.now() - lastLongPressAt.current < 500) return;

    if (typeof handleVideoTap === "function") {
      handleVideoTap(event, item);
    }
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <View style={{ height: h }} className="bg-black">
      <View style={{ flex: 1 }}>
        {videoUrl && shouldLoadVideo ? (
          <Video
            ref={(ref) => {
              if (ref) {
                videoRefs.current[item.id] = ref;
              } else {
                delete videoRefs.current[item.id];
              }
            }}
            source={{ uri: videoUrl }}
            posterSource={
              thumbnailUrl ? { uri: thumbnailUrl } : undefined
            }
            usePoster={!!thumbnailUrl}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
            }}
            resizeMode={ResizeMode.COVER}
            isLooping={false}
            isMuted={!isActive || muted}
            shouldPlay={isVisible && !paused}
            progressUpdateIntervalMillis={500}
            onPlaybackStatusUpdate={(status) => {
              if (!status.isLoaded) return;

              if (!progress.current) {
                progress.current = {};
              }

              const duration =
                status.durationMillis ||
                progress.current[item.id]?.dur ||
                0;

              const position = status.positionMillis || 0;

              progress.current[item.id] = {
                pos: position,
                dur: duration,
              };

              if (
                position < 500 &&
                lastAutoAdvanceId.current === item.id
              ) {
                lastAutoAdvanceId.current = null;
              }

              if (activeRef.current?.id === item.id && duration) {
                progressAnim.setValue(
                  Math.min(1, position / duration)
                );
              }

              if (
                status.didJustFinish &&
                activeRef.current?.id === item.id &&
                lastAutoAdvanceId.current !== item.id
              ) {
                lastAutoAdvanceId.current = item.id;

                if (typeof goToNext === "function") {
                  goToNext(index);
                }
              }
            }}
          />
        ) : videoUrl && thumbnailUrl ? (
          <Image
            source={{ uri: thumbnailUrl }}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              width: "100%",
              height: "100%",
            }}
            resizeMode="cover"
          />
        ) : videoUrl ? (
          <View className="flex-1 bg-black" />
        ) : (
          <View className="flex-1 bg-neutral-900 items-center justify-center">
            <Ionicons
              name="videocam-off-outline"
              size={45}
              color="#888"
            />

            <Text className="text-white/60 mt-2">
              Video unavailable
            </Text>
          </View>
        )}

        {/* VIDEO TAP / LONG PRESS AREA */}
        <Pressable
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
          }}
          onPress={handlePress}
          onLongPress={handleLongPress}
          delayLongPress={450}
        />
      </View>

      {/* PAUSE / PLAY ANIMATION */}
      {isActive && pauseIcon ? (
        <Animated.View
          style={{
            pointerEvents: "none",
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            opacity: pauseAnim,
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
          }}
        >
          <View className="w-20 h-20 rounded-full bg-black/55 border border-white/20 items-center justify-center">
            <Ionicons
              name={pauseIcon === "play" ? "play" : "pause"}
              size={40}
              color="#fff"
            />
          </View>
        </Animated.View>
      ) : null}

      {/* DOUBLE TAP HEART ANIMATION */}
      {isActive ? (
        <Animated.View
          style={{
            pointerEvents: "none",
            position: "absolute",
            left: "50%",
            top: "50%",
            marginLeft: -45,
            marginTop: -45,
            opacity: heartOpacity,
            transform: [{ scale: heartScale }],
          }}
        >
          <Ionicons
            name="heart"
            size={90}
            color="#ff2d55"
          />
        </Animated.View>
      ) : null}

      {/* BOTTOM CAPTION AND CREATOR */}
      <View
        className="absolute left-3 right-[72px]"
        style={{
          bottom: insets.bottom + (isSmall ? 100 : 106),
        }}
      >
        {/* REPOSTED BY */}
        {item?.is_repost && item?.reposted_by ? (
          <Pressable
            onPress={() => openUser(item.reposted_by.user_id)}
            className="flex-row items-center mb-3 self-start"
          >
            <ReposterAvatar
              uri={item.reposted_by.profile_photo}
              name={
                item.reposted_by.username ||
                item.reposted_by.name
              }
              size={38}
            />

            <Text className="text-white text-[12px] ml-2 font-semibold">
              Reposted by @{item.reposted_by.username || "User"}
            </Text>
          </Pressable>
        ) : null}

        {/* CREATOR INFORMATION */}
        <View className="flex-row items-center mb-2">
          <Pressable
            onPress={() => openUser(c.user_id)}
            className="flex-row items-center flex-1 active:opacity-80"
          >
            <View className="p-0.5 rounded-full bg-white/20 border border-white/40">
              <Avatar
                uri={c.profile_photo}
                name={c.username || c.name}
                size={isSmall ? 34 : 38}
              />
            </View>

            <View className="ml-2 flex-1">
              <Pressable onPress={() => openUser(c.user_id)}>
                <Text
                  className="text-white font-bold text-[14px]"
                  numberOfLines={1}
                >
                  @{username}
                </Text>
              </Pressable>

              {c.user_id ? (
                <Pressable onPress={() => openUser(c.user_id)}>
                  <Text
                    className="text-white/55 text-[11px]"
                    numberOfLines={1}
                  >
                    ID {c.user_id}
                  </Text>
                </Pressable>
              ) : c.name && c.name !== c.username ? (
                <Text
                  className="text-white/60 text-[11px]"
                  numberOfLines={1}
                >
                  {c.name}
                </Text>
              ) : null}
            </View>
          </Pressable>

          {/* FOLLOW BUTTON */}
          {!isSelf && c.user_id ? (
            <Pressable
              onPress={() => toggleFollow(c.user_id)}
              className="ml-2 min-w-0 h-9 px-3 rounded-[12px] items-center justify-center flex-shrink-0 active:opacity-80"
              style={
                fState === "following"
                  ? {
                      backgroundColor: "transparent",
                      borderWidth: 1.5,
                      borderColor: "#F3F4F6",
                    }
                  : {
                      backgroundColor: "#247DFE",
                      borderWidth: 1.5,
                      borderColor: "#247DFE",
                    }
              }
            >
              <Text className="text-white text-[12px] font-semibold">
                {followLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* CAPTION */}
        <CaptionBlock
          caption={item.caption}
          hashtags={item.hashtags}
          category={item.category}
          expanded={expanded}
          onToggleMore={toggleMore}
          onInterested={() =>
            setExpandedCaptions((prev) => ({
              ...prev,
              [item.id]: false,
            }))
          }
          onNotInterested={() => {
            if (typeof notInterested === "function") {
              notInterested(item);
            } else if (typeof setSheet === "function") {
              setSheet({ type: "menu", reel: item });
            }
          }}
        />
      </View>

      {/* RIGHT ACTION RAIL */}
      <View
        className="absolute right-2.5 items-center"
        style={{
          bottom: insets.bottom + (isSmall ? 58 : 64),
          gap: isSmall ? 14 : 18,
        }}
      >
        <RailBtn
          icon={isLiked ? "heart" : "heart-outline"}
          color={isLiked ? "#ff2d55" : "#fff"}
          label={!hideCounts ? likeCount(item) : undefined}
          onPress={() => toggleLike(item)}
          scale={railButtonScale}
        />

        <RailBtn
          icon="chatbubble-outline"
          label={!hideCounts ? item.comment_count || 0 : undefined}
          onPress={() => openComments(item)}
          scale={railButtonScale}
        />

        <RailBtn
          icon="repeat-outline"
          label={!hideCounts ? item.repost_count || 0 : undefined}
          onPress={() => {
            if (typeof handleRepeat === "function") {
              handleRepeat(item);
            }
          }}
          scale={railButtonScale}
        />

        <RailBtn
          icon="paper-plane-outline"
          label={!hideCounts ? item.share_count ?? 0 : undefined}
          onPress={() => {
            if (typeof handleShare === "function") {
              handleShare(item);
            }
          }}
          scale={railButtonScale}
        />

        <RailBtn
          icon={isSaved ? "bookmark" : "bookmark-outline"}
          color={isSaved ? "#72b0ff" : "#fff"}
          label={!hideCounts ? item.save_count || 0 : undefined}
          onPress={() => toggleSave(item)}
          scale={railButtonScale}
        />

        <RailBtn
          icon="ellipsis-horizontal"
          onPress={() => {
            if (typeof setSheet === "function") {
              setSheet({ type: "menu", reel: item });
            }
          }}
          scale={railButtonScale}
        />
      </View>

      {/* VIDEO PROGRESS BAR */}
      <View
        style={{
          pointerEvents: "none",
        }}
        className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-white/15"
      >
        {isActive ? (
          <Animated.View
            className="h-full bg-white rounded-r-full"
            style={{
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ["0%", "100%"],
              }),
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

export default memo(ReelItem);