
import React, { memo, useRef, useEffect, useState } from "react";

import {
  View,
  Text,
  Pressable,
  Animated,
  Image,
  PanResponder,
  StyleSheet,
  Platform,
} from "react-native";

import ReposterAvatar from "./ReposterAvatar";
import { Video, ResizeMode } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../api/client";
import { Avatar } from "../ui";
import { fmt } from "../../lib/fmt";
import useResponsive from "../../hooks/useResponsive";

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

const fmtTime = (ms) => {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(total / 60);
  const sec = String(total % 60).padStart(2, "0");

  return `${m}:${sec}`;
};

const textShadowStyle = {
  textShadowColor: "rgba(0,0,0,0.65)",
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 3,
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
    <View className="w-full">
      {caption ? (
        <Text
          numberOfLines={expanded ? undefined : 2}
          className="text-white/95 text-[12.5px] leading-[18px] sm:text-[13px] sm:leading-5 lg:text-[14px] lg:leading-[21px]"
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

// ========================================
// SEEKABLE PROGRESS BAR
// ========================================

const ProgressBar = memo(function ProgressBar({
  isActive,
  itemId,
  progressAnim,
  progress,
  videoRefs,
  scrubbingRef,
  bottom = 0,
}) {
  const [dragging, setDragging] = useState(false);
  const [label, setLabel] = useState("");

  const widthRef = useRef(1);
  const startXRef = useRef(0);
  const fracRef = useRef(0);

  const latest = useRef({});
  latest.current = {
    isActive,
    itemId,
    progress,
    videoRefs,
    progressAnim,
  };

  const frac = (x) =>
    Math.max(0, Math.min(1, x / (widthRef.current || 1)));

  const updateAt = (x) => {
    const {
      itemId: id,
      progress: pr,
      progressAnim: anim,
    } = latest.current;

    const f = frac(x);

    fracRef.current = f;
    anim.setValue(f);

    const dur = pr.current?.[id]?.dur || 0;

    setLabel(
      dur
        ? `${fmtTime(f * dur)} / ${fmtTime(dur)}`
        : ""
    );
  };

  const finish = () => {
    const {
      itemId: id,
      progress: pr,
      videoRefs: refs,
    } = latest.current;

    const dur = pr.current?.[id]?.dur || 0;
    const ref = refs.current?.[id];

    if (ref && dur) {
      const pos = fracRef.current * dur;

      ref.setPositionAsync(pos).catch(() => { });

      if (pr.current) {
        pr.current[id] = { pos, dur };
      }
    }

    scrubbingRef.current = false;
    setDragging(false);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () =>
        !!latest.current.isActive,

      onMoveShouldSetPanResponder: () =>
        !!latest.current.isActive,

      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: (e) => {
        scrubbingRef.current = true;
        setDragging(true);

        startXRef.current = e.nativeEvent.locationX;

        updateAt(startXRef.current);
      },

      onPanResponderMove: (_, g) => {
        updateAt(startXRef.current + g.dx);
      },

      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    })
  ).current;

  const fillWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
    extrapolate: "clamp",
  });

  const trackHeight = dragging ? 6 : 4;

  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: Math.max(0, bottom),
        zIndex: 9999,
        elevation: 20,
      }}
      pointerEvents={isActive ? "auto" : "none"}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
      {...(isActive ? pan.panHandlers : {})}
    >
      {/* TIME LABEL */}
      {dragging && label ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 28,
            alignSelf: "center",
            paddingHorizontal: 12,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: "rgba(0,0,0,0.85)",
          }}
        >
          <Text
            style={{
              color: "#fff",
              fontSize: 12,
              fontWeight: "600",
            }}
          >
            {label}
          </Text>
        </View>
      ) : null}

      {/* PROGRESS TRACK */}
      <View
        pointerEvents="none"
        style={{
          width: "100%",
          height: 8,
          justifyContent: "center",
          position: "relative",
        }}
      >
        <View
          style={{
            width: "100%",
            height: trackHeight,
            backgroundColor: "rgba(255,255,255,0.5)",
            borderRadius: trackHeight / 2,
            overflow: "hidden",
          }}
        >
          {isActive ? (
            <Animated.View
              style={{
                width: fillWidth,
                height: "100%",
                backgroundColor: "#fff",
              }}
            />
          ) : null}
        </View>

        {/* THUMB */}
        {isActive && dragging ? (
          <Animated.View
            style={{
              position: "absolute",
              left: fillWidth,
              marginLeft: -8,
              width: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: "#fff",
              shadowColor: "#000",
              shadowOffset: {
                width: 0,
                height: 1,
              },
              shadowOpacity: 0.4,
              shadowRadius: 3,
              elevation: 4,
            }}
          />
        ) : null}
      </View>
    </View>
  );
});

// ========================================
// MAIN REEL ITEM
// ========================================

function ReelItem(props) {
  const { isSmall, isLarge, sc } = useResponsive();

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
    bottomInset,
  } = props;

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

  const c = item.creator || {};
  const hideCounts = !!c.hide_reel_counts;

  const isLiked = !!liked?.[item.id];
  const isSaved = !!saved?.[item.id];

  const isSelf =
    c.user_id && c.user_id === user?.user_id;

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

  const username = c.username || "user";

  const expanded = !!expandedCaptions?.[item.id];

  const toggleMore = () =>
    setExpandedCaptions((prev) => ({
      ...prev,
      [item.id]: !prev[item.id],
    }));

  const handleRepeat = onRepeat || share;
  const handleShare = onShare || share;

  const isActive = index === active;
  const isVisible = isActive && focused;

  const shouldLoadVideo =
    index >= active - 1 && index <= active + 1;

  // CONTAINER HEIGHT
  const containerHeight = h > 0 ? h : 546;

  // BOTTOM CLEARANCE FOR OVERLAY CONTENT
  const tabBarSpace =
    typeof bottomInset === "number"
      ? bottomInset
      : isSmall
        ? 64
        : isLarge
          ? 80
          : 72;

  // PROGRESS BAR AT REEL BOTTOM
  const progressBottom = 0;

const captionBottom = isSmall ? 18 : isLarge ? 24 : 20;
const railBottom = isSmall ? 20 : isLarge ? 26 : 22;

  const railIcon = isSmall ? 24 : isLarge ? 32 : 27;

  const creatorAvatar = sc(36);
  const reposterAvatar = sc(34);

  const pauseIconSize = isSmall ? 32 : isLarge ? 48 : 40;
  const heartSize = isSmall ? 74 : isLarge ? 110 : 90;

  const lastLongPressAt = useRef(0);
  const scrubbingRef = useRef(false);

  const handleLongPress = () => {
    lastLongPressAt.current = Date.now();

    if (typeof setSheet === "function") {
      setSheet({
        type: "menu",
        reel: item,
      });
    }
  };

  const handlePress = (event) => {
    if (Date.now() - lastLongPressAt.current < 500) {
      return;
    }

    if (typeof handleVideoTap === "function") {
      handleVideoTap(event, item);
    }
  };

  return (
    <View
      style={{
        height: containerHeight,
        width: "100%",
        backgroundColor: "#000",
        overflow: "hidden",
        position: "relative",
      }}
    >
      {/* ================================= */}
      {/* VIDEO WRAPPER */}
      {/* ================================= */}

      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: "100%",
          height: "100%",
          backgroundColor: "#000",
        }}
      >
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
              thumbnailUrl
                ? { uri: thumbnailUrl }
                : undefined
            }
            usePoster={!!thumbnailUrl}
            style={{
              width: "100%",
              height: "100%",
            }}
            videoStyle={{
              width: "100%",
              height: "100%",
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

              if (
                activeRef.current?.id === item.id &&
                duration &&
                !scrubbingRef.current
              ) {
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
        ) : thumbnailUrl ? (
          <Image
            source={{ uri: thumbnailUrl }}
            style={{
              width: "100%",
              height: "100%",
            }}
            resizeMode="cover"
          />
        ) : (
          <View className="flex-1 bg-neutral-900 items-center justify-center">
            <Ionicons
              name="videocam-off-outline"
              size={45}
              color="#888"
            />

            <Text className="text-white/60 mt-2 text-sm sm:text-base">
              Video unavailable
            </Text>
          </View>
        )}
      </View>

      {/* ================================= */}
      {/* VIDEO PRESS AREA */}
      {/* ================================= */}

      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={handlePress}
        onLongPress={handleLongPress}
        delayLongPress={450}
      />

      {/* ================================= */}
      {/* PAUSE / PLAY ANIMATION */}
      {/* ================================= */}

      {isActive && pauseIcon ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: pauseAnim,
              alignItems: "center",
              justifyContent: "center",
              zIndex: 50,
            },
          ]}
        >
          <View className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full bg-black/55 border border-white/20 items-center justify-center">
            <Ionicons
              name={pauseIcon === "play" ? "play" : "pause"}
              size={pauseIconSize}
              color="#fff"
            />
          </View>
        </Animated.View>
      ) : null}

      {/* ================================= */}
      {/* DOUBLE TAP HEART ANIMATION */}
      {/* ================================= */}

      {isActive ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              alignItems: "center",
              justifyContent: "center",
              opacity: heartOpacity,
              transform: [{ scale: heartScale }],
              zIndex: 60,
            },
          ]}
        >
          <Ionicons
            name="heart"
            size={heartSize}
            color="#ff2d55"
          />
        </Animated.View>
      ) : null}

      {/* ================================= */}
      {/* BOTTOM CAPTION AND CREATOR */}
      {/* ================================= */}

      <View
        className="absolute left-3 sm:left-4 lg:left-5 right-[60px] sm:right-[72px] lg:right-[88px]"
        style={{
          bottom: captionBottom,
          zIndex: 70,
        }}
      >
        {item?.is_repost && item?.reposted_by ? (
          <Pressable
            onPress={() => openUser(item.reposted_by.user_id)}
            className="flex-row items-center mb-3 self-start max-w-full"
          >
            <ReposterAvatar
              uri={item.reposted_by.profile_photo}
              name={
                item.reposted_by.username ||
                item.reposted_by.name
              }
              size={reposterAvatar}
            />

            <Text
              numberOfLines={1}
              className="text-white text-[11px] sm:text-[12px] lg:text-[13px] ml-2 font-semibold flex-shrink"
            >
              Reposted by @{item.reposted_by.username || "User"}
            </Text>
          </Pressable>
        ) : null}

        <View className="flex-row items-center mb-2">
          <Pressable
            onPress={() => openUser(c.user_id)}
            className="flex-row items-center flex-1 min-w-0 active:opacity-80"
          >
            <View className="p-0.5 rounded-full bg-white/20 border border-white/40">
              <Avatar
                uri={c.profile_photo}
                name={c.username || c.name}
                size={creatorAvatar}
              />
            </View>

            <View className="ml-2 flex-1 min-w-0">
              <Text
                className="text-white font-bold text-[13px] sm:text-[14px] lg:text-[15px]"
                numberOfLines={1}
                style={textShadowStyle}
              >
                @{username}
              </Text>

              {c.user_id ? (
                <Text
                  className="text-white/55 text-[10px] sm:text-[11px] lg:text-[12px]"
                  numberOfLines={1}
                >
                  ID {c.user_id}
                </Text>
              ) : c.name && c.name !== c.username ? (
                <Text
                  className="text-white/60 text-[10px] sm:text-[11px] lg:text-[12px]"
                  numberOfLines={1}
                >
                  {c.name}
                </Text>
              ) : null}
            </View>
          </Pressable>

          {!isSelf && c.user_id ? (
            <Pressable
              onPress={() => toggleFollow(c.user_id)}
              className={`ml-2 h-8 sm:h-9 lg:h-10 px-3 sm:px-4 rounded-[12px] border-[1.5px] items-center justify-center shrink-0 active:opacity-80 ${fState === "following"
                ? "bg-transparent border-gray-100"
                : "bg-[#247DFE] border-[#247DFE]"
                }`}
            >
              <Text className="text-white text-[11px] sm:text-[12px] lg:text-[13px] font-semibold">
                {followLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>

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
              setSheet({
                type: "menu",
                reel: item,
              });
            }
          }}
        />
      </View>

      {/* ================================= */}
      {/* RIGHT ACTION RAIL */}
      {/* ================================= */}

      <View
        className="absolute right-1.5 sm:right-3 lg:right-4 items-center gap-2.5 sm:gap-3.5 lg:gap-5"
        style={{
          bottom: railBottom,
          zIndex: 70,
        }}
      >
        <RailBtn
          icon={isLiked ? "heart" : "heart-outline"}
          color={isLiked ? "#ff2d55" : "#fff"}
          label={!hideCounts ? likeCount(item) : undefined}
          onPress={() => toggleLike(item)}
          scale={railButtonScale}
          iconSize={railIcon}
        />

        <RailBtn
          icon="chatbubble-outline"
          label={!hideCounts ? item.comment_count || 0 : undefined}
          onPress={() => openComments(item)}
          scale={railButtonScale}
          iconSize={railIcon}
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
          iconSize={railIcon}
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
          iconSize={railIcon}
        />

        <RailBtn
          icon={isSaved ? "bookmark" : "bookmark-outline"}
          color={isSaved ? "#72b0ff" : "#fff"}
          label={!hideCounts ? item.save_count || 0 : undefined}
          onPress={() => toggleSave(item)}
          scale={railButtonScale}
          iconSize={railIcon}
        />

        <RailBtn
          icon="ellipsis-horizontal"
          onPress={() => {
            if (typeof setSheet === "function") {
              setSheet({
                type: "menu",
                reel: item,
              });
            }
          }}
          scale={railButtonScale}
          iconSize={railIcon}
        />
      </View>

      {/* ================================= */}
      {/* SEEKABLE VIDEO PROGRESS BAR */}
      {/* ================================= */}

      <ProgressBar
        isActive={isActive}
        itemId={item.id}
        progressAnim={progressAnim}
        progress={progress}
        videoRefs={videoRefs}
        scrubbingRef={scrubbingRef}
        bottom={0}
        containerHeight={containerHeight}
      />
    </View>
  );
}

export default memo(ReelItem);
