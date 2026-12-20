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
  const list = Array.isArray(value) ? value : String(value).split(/[\s,]+/);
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
  iconSize = 28,
}) {
  return (
    <Pressable
      onPress={onPress}
      className="items-center active:opacity-70"
      hitSlop={8}
      style={{ transform: [{ scale }] }}
    >
      <Ionicons name={icon} size={iconSize} color={color} />
      {label !== undefined && label !== null ? (
        <Text
          className="text-white text-[11px] sm:text-[12px] font-semibold mt-0.5"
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
    <View className="w-full">
      {caption ? (
        <Text
          numberOfLines={expanded ? undefined : 2}
          className="text-white/95 text-[12.5px] leading-[18px] sm:text-[13px] sm:leading-5"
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
                  className="px-2 py-0.5 rounded-full bg-white/12 border border-white/12 max-w-full"
                >
                  <Text
                    numberOfLines={1}
                    className="text-[#9ec4ff] text-[11px] font-semibold"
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
          className="flex-1 flex-row items-center justify-center h-9 px-2 rounded-full bg-black/35 border border-white/25 active:opacity-70"
        >
          <Ionicons name="close" size={15} color="#fff" />
          <Text
            numberOfLines={1}
            className="text-white text-[11px] sm:text-[12px] font-semibold ml-1.5 flex-shrink"
          >
            Not interested
          </Text>
        </Pressable>

        <Pressable
          onPress={onInterested}
          className="flex-1 flex-row items-center justify-center h-9 px-2 rounded-full bg-black/35 border border-white/25 active:opacity-70"
        >
          <Ionicons name="checkmark" size={15} color="#fff" />
          <Text
            numberOfLines={1}
            className="text-white text-[11px] sm:text-[12px] font-semibold ml-1.5 flex-shrink"
          >
            Interested
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

// ========================================
// SEEKABLE PROGRESS BAR — FIXED
// ========================================

const fmtTime = (ms) => {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(total / 60);
  const sec = String(total % 60).padStart(2, "0");
  return `${m}:${sec}`;
};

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
  latest.current = { isActive, itemId, progress, videoRefs, progressAnim };

  const frac = (x) => Math.max(0, Math.min(1, x / (widthRef.current || 1)));

  const updateAt = (x) => {
    const { itemId: id, progress: pr, progressAnim: anim } = latest.current;
    const f = frac(x);
    fracRef.current = f;
    anim.setValue(f);
    const dur = pr.current?.[id]?.dur || 0;
    setLabel(dur ? `${fmtTime(f * dur)} / ${fmtTime(dur)}` : "");
  };

  const finish = () => {
    const { itemId: id, progress: pr, videoRefs: refs } = latest.current;
    const dur = pr.current?.[id]?.dur || 0;
    const ref = refs.current?.[id];
    if (ref && dur) {
      const pos = fracRef.current * dur;
      ref.setPositionAsync(pos).catch(() => {});
      pr.current[id] = { pos, dur };
    }
    scrubbingRef.current = false;
    setDragging(false);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !!latest.current.isActive,
      onMoveShouldSetPanResponder: () => !!latest.current.isActive,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        scrubbingRef.current = true;
        setDragging(true);
        startXRef.current = e.nativeEvent.locationX;
        updateAt(startXRef.current);
      },
      onPanResponderMove: (_, g) => updateAt(startXRef.current + g.dx),
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    })
  ).current;

  const fillWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View
      className="absolute left-0 right-0 justify-end px-0"
      style={{
        bottom,
        zIndex: 999,
        elevation: 999,
        position: "absolute",
        paddingTop: 14, // easier to grab/scrub
      }}
      pointerEvents={isActive ? "auto" : "none"}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
      {...(isActive ? pan.panHandlers : {})}
    >
      {dragging && label ? (
        <View className="absolute bottom-8 self-center px-3 py-1 rounded-full bg-black/80">
          <Text className="text-white text-[12px] font-semibold">{label}</Text>
        </View>
      ) : null}

      <View
        pointerEvents="none"
        className={`w-full bg-white/30 overflow-hidden ${
          dragging ? "h-[6px]" : "h-[3px]"
        }`}
        style={{ borderRadius: 0 }}
      >
        {isActive ? (
          <>
            <Animated.View
              style={{
                width: fillWidth,
                height: "100%",
                backgroundColor: "#fff",
              }}
            />
            {dragging ? (
              <Animated.View
                style={{
                  position: "absolute",
                  left: fillWidth,
                  top: -5,
                  marginLeft: -8,
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: "#fff",
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.4,
                  shadowRadius: 3,
                  elevation: 4,
                }}
              />
            ) : null}
          </>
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
  } = props;

  useEffect(() => {
    const reelId = item.id;
    return () => {
      if (progress?.current) delete progress.current[reelId];
      if (videoRefs?.current) delete videoRefs.current[reelId];
    };
  }, [item.id, progress, videoRefs]);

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

  const videoUrl = item.video_url ? absUrl(item.video_url) : null;
  const thumbnailUrl = item.thumbnail_url ? absUrl(item.thumbnail_url) : null;

  const username = c.username || "user";
  const expanded = !!expandedCaptions[item.id];

  const toggleMore = () =>
    setExpandedCaptions((prev) => ({ ...prev, [item.id]: !prev[item.id] }));

  const handleRepeat = onRepeat || share;
  const handleShare = onShare || share;

  const isActive = index === active;
  const isVisible = isActive && focused;
  const shouldLoadVideo = index >= active && index <= active + 3;

  // ✅ FIX: Consistent container & video height
  const containerHeight = typeof h === "number" && h > 0 ? h : 547;

  // ✅ FIX: Clearance for bottom tab bar / safe area
  const tabBarSpace = isSmall ? 64 : isLarge ? 80 : 72;

  // ✅ FIX: All bottom UI moved UP above the tab bar
  const progressBottom = tabBarSpace;
  const captionBottom = tabBarSpace + (isSmall ? 18 : 24);
  const railBottom = tabBarSpace + (isSmall ? 20 : 26);

  // RESPONSIVE SIZING — based on column width, not screen width
  const railIcon = isSmall ? 24 : isLarge ? 30 : 27;
  const railGap = isSmall ? 10 : isLarge ? 18 : 14;
  const creatorAvatar = sc(36);
  const reposterAvatar = sc(34);

  const mediaStyle = {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  };

  const videoInnerStyle = {
    width: "100%",
    height: "100%",
    ...(Platform.OS === "web" ? { objectFit: "cover" } : {}),
  };

  const lastLongPressAt = useRef(0);
  const scrubbingRef = useRef(false);

  const handleLongPress = () => {
    lastLongPressAt.current = Date.now();
    if (typeof setSheet === "function") setSheet({ type: "menu", reel: item });
  };

  const handlePress = (event) => {
    if (Date.now() - lastLongPressAt.current < 500) return;
    if (typeof handleVideoTap === "function") handleVideoTap(event, item);
  };

  return (
    <View
      style={{ height: containerHeight }}
      className="w-full bg-black overflow-hidden relative"
    >
      {/* VIDEO WRAPPER */}
      <View style={{ height: "100%", zIndex: 0 }} className="w-full bg-black">
        {videoUrl && shouldLoadVideo ? (
          <Video
            ref={(ref) => {
              if (ref) videoRefs.current[item.id] = ref;
              else delete videoRefs.current[item.id];
            }}
            source={{ uri: videoUrl }}
            posterSource={thumbnailUrl ? { uri: thumbnailUrl } : undefined}
            usePoster={!!thumbnailUrl}
            style={mediaStyle}
            videoStyle={videoInnerStyle}
            resizeMode={ResizeMode.COVER}
            isLooping={false}
            isMuted={!isActive || muted}
            shouldPlay={isVisible && !paused}
            progressUpdateIntervalMillis={500}
            onPlaybackStatusUpdate={(status) => {
              if (!status.isLoaded) return;

              if (!progress.current) progress.current = {};

              const duration =
                status.durationMillis || progress.current[item.id]?.dur || 0;
              const position = status.positionMillis || 0;

              progress.current[item.id] = { pos: position, dur: duration };

              if (position < 500 && lastAutoAdvanceId.current === item.id) {
                lastAutoAdvanceId.current = null;
              }

              if (
                activeRef.current?.id === item.id &&
                duration &&
                !scrubbingRef.current
              ) {
                progressAnim.setValue(Math.min(1, position / duration));
              }

              if (
                status.didJustFinish &&
                activeRef.current?.id === item.id &&
                lastAutoAdvanceId.current !== item.id
              ) {
                lastAutoAdvanceId.current = item.id;
                if (typeof goToNext === "function") goToNext(index);
              }
            }}
          />
        ) : videoUrl && thumbnailUrl ? (
          <Image
            source={{ uri: thumbnailUrl }}
            style={mediaStyle}
            resizeMode="cover"
          />
        ) : videoUrl ? (
          <View className="flex-1 bg-black" />
        ) : (
          <View className="flex-1 bg-neutral-900 items-center justify-center">
            <Ionicons name="videocam-off-outline" size={45} color="#888" />
            <Text className="text-white/60 mt-2">Video unavailable</Text>
          </View>
        )}

        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handlePress}
          onLongPress={handleLongPress}
          delayLongPress={450}
        />
      </View>

      {/* PAUSE / PLAY ANIMATION */}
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
          <View className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-black/55 border border-white/20 items-center justify-center">
            <Ionicons
              name={pauseIcon === "play" ? "play" : "pause"}
              size={isSmall ? 32 : 40}
              color="#fff"
            />
          </View>
        </Animated.View>
      ) : null}

      {/* DOUBLE TAP HEART ANIMATION */}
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
          <Ionicons name="heart" size={isSmall ? 74 : 90} color="#ff2d55" />
        </Animated.View>
      ) : null}

      {/* BOTTOM CAPTION AND CREATOR — MOVED UP */}
      <View
        className="absolute left-3 right-[64px] sm:right-[72px]"
        style={{ bottom: captionBottom, zIndex: 70 }}
      >
        {item?.is_repost && item?.reposted_by ? (
          <Pressable
            onPress={() => openUser(item.reposted_by.user_id)}
            className="flex-row items-center mb-3 self-start max-w-full"
          >
            <ReposterAvatar
              uri={item.reposted_by.profile_photo}
              name={item.reposted_by.username || item.reposted_by.name}
              size={reposterAvatar}
            />
            <Text
              numberOfLines={1}
              className="text-white text-[11px] sm:text-[12px] ml-2 font-semibold flex-shrink"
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
              <Pressable onPress={() => openUser(c.user_id)}>
                <Text
                  className="text-white font-bold text-[13px] sm:text-[14px]"
                  numberOfLines={1}
                >
                  @{username}
                </Text>
              </Pressable>
              {c.user_id ? (
                <Pressable onPress={() => openUser(c.user_id)}>
                  <Text
                    className="text-white/55 text-[10px] sm:text-[11px]"
                    numberOfLines={1}
                  >
                    ID {c.user_id}
                  </Text>
                </Pressable>
              ) : c.name && c.name !== c.username ? (
                <Text
                  className="text-white/60 text-[10px] sm:text-[11px]"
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
              className={`ml-2 h-8 sm:h-9 px-3 rounded-[12px] border-[1.5px] items-center justify-center shrink-0 active:opacity-80 ${
                fState === "following"
                  ? "bg-transparent border-gray-100"
                  : "bg-[#247DFE] border-[#247DFE]"
              }`}
            >
              <Text className="text-white text-[11px] sm:text-[12px] font-semibold">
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
            setExpandedCaptions((prev) => ({ ...prev, [item.id]: false }))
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

      {/* RIGHT ACTION RAIL — MOVED UP */}
      <View
        className="absolute right-2 sm:right-2.5 items-center"
        style={{ bottom: railBottom, gap: railGap, zIndex: 70 }}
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
            if (typeof handleRepeat === "function") handleRepeat(item);
          }}
          scale={railButtonScale}
          iconSize={railIcon}
        />
        <RailBtn
          icon="paper-plane-outline"
          label={!hideCounts ? item.share_count ?? 0 : undefined}
          onPress={() => {
            if (typeof handleShare === "function") handleShare(item);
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
              setSheet({ type: "menu", reel: item });
            }
          }}
          scale={railButtonScale}
          iconSize={railIcon}
        />
      </View>

      {/* SEEKABLE VIDEO PROGRESS BAR — MOVED UP ABOVE TAB BAR */}
      <ProgressBar
        isActive={isActive}
        itemId={item.id}
        progressAnim={progressAnim}
        progress={progress}
        videoRefs={videoRefs}
        scrubbingRef={scrubbingRef}
        bottom={progressBottom}
      />
    </View>
  );
}

export default memo(ReelItem);