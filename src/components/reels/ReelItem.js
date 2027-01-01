import { memo, useRef, useEffect } from "react";

import { View, Pressable, Animated, StyleSheet } from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../api/client";
import useResponsive from "../../hooks/useResponsive";
import { likeCount, RailBtn } from "./reelItem/helpers";
import { ProgressBar } from "./reelItem/ProgressBar";
import { renderReelCaption } from "./reelItem/renderReelCaption";
import { renderReelMedia } from "./reelItem/renderReelMedia";
import { useContentSound } from "../music/useContentSound";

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
    autoScroll,
    playbackSpeed,
    captionsEnabled,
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

  const isSelf = c.user_id && c.user_id === user?.user_id;

  const fState = followStates?.[c.user_id];

  const followLabel =
    fState === "following" ? "Following" : fState === "pending" ? "Requested" : "Follow";

  const videoUrl = item.video_url ? absUrl(item.video_url) : null;

  const thumbnailUrl = item.thumbnail_url ? absUrl(item.thumbnail_url) : null;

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

  // An added song replaces the video's own sound and follows the Reel's mute and pause.
  const track = useContentSound("reel", item.id, { active: isVisible, muted, paused });

  // Keep only the active Reel and the immediate next Reel loaded.
  // Loading several full videos at once can saturate mobile bandwidth and
  // native decoders, delaying the currently playing Reel.
  const shouldLoadVideo = index >= active && index <= active + 1;

  // Every Reel owns its progress value, so the next Reel's bar fills on its own
  // instead of depending on one animation value shared by the whole list.
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!shouldLoadVideo) progressAnim.setValue(0);
  }, [shouldLoadVideo, progressAnim]);

  // CONTAINER HEIGHT
  const containerHeight = h > 0 ? h : 546;

  // BOTTOM CLEARANCE FOR OVERLAY CONTENT

  // PROGRESS BAR AT REEL BOTTOM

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

      {renderReelMedia({
        videoUrl,
        shouldLoadVideo,
        videoRefs,
        item,
        thumbnailUrl,
        isActive,
        muted,
        hasMusic: !!track,
        isVisible,
        paused,
        progress,
        lastAutoAdvanceId,
        activeRef,
        scrubbingRef,
        progressAnim,
        goToNext,
        index,
        autoScroll,
        playbackSpeed,
      })}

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
          <Ionicons name="heart" size={heartSize} color="#ff2d55" />
        </Animated.View>
      ) : null}

      {/* ================================= */}
      {/* BOTTOM CAPTION AND CREATOR */}
      {/* ================================= */}

      {captionsEnabled !== false && renderReelCaption({
        captionBottom,
        item,
        openUser,
        reposterAvatar,
        c,
        creatorAvatar,
        username,
        isSelf,
        toggleFollow,
        fState,
        followLabel,
        expanded,
        toggleMore,
        setExpandedCaptions,
        notInterested,
        setSheet,
        track,
      })}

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
          label={!hideCounts ? (item.share_count ?? 0) : undefined}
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
