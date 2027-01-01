import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Image, Animated } from "react-native";
import { Video, ResizeMode } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../../api/client";
import { ActionButton } from "./helpers";
import Marquee from "../../../components/music/Marquee";
import { useContentSound } from "../../../components/music/useContentSound";
import { ProgressBar } from "../../../components/reels/reelItem/ProgressBar";

export function ProfileReelItem({
  item,
  active,
  near,
  height,
  profileUser,
  muted,
  paused,
  liked,
  saved,
  onVideoTap,
  onLike,
  onComment,
  onRepost,
  onShare,
  onSave,
  onMore,
  videoRef,
  hideCounts,
  fullScreen,
  autoScroll,
  onVideoEnd,
}) {
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const track = useContentSound("reel", item?.id, { active, muted, paused });
  const video = useRef(null);

  // Seek bar state for this Reel only
  const progressAnim = useRef(new Animated.Value(0)).current;
  const progress = useRef({});
  const barVideoRefs = useRef({});
  const scrubbingRef = useRef(false);

  useEffect(() => {
    if (!near) progressAnim.setValue(0);
  }, [near, progressAnim]);

  const captionText = String(item?.caption || "").trim();
  const captionWords = captionText ? captionText.split(/\s+/) : [];

  const hasExtraDetails = !!item?.hashtags || !!item?.category;

  const canExpandDetails = captionWords.length > 7 || hasExtraDetails;

  const visibleCaption =
    !detailsExpanded && captionWords.length > 7
      ? `${captionWords.slice(0, 7).join(" ")}...`
      : captionText;

  const creator = item?.creator || profileUser || {};

  const videoUrl = item?.video_url ? absUrl(item.video_url) : null;

  const thumbnailUrl = item?.thumbnail_url ? absUrl(item.thumbnail_url) : null;

  const username = creator.username || profileUser?.username || "User";

  const userId = creator.user_id || profileUser?.user_id || "";

  const likeCount = Number(item?.likes_count || 0) + Number(item?.like_count || 0);

  return (
    <View style={{ height }} className="bg-black">
      {/* Video */}
      {videoUrl && !near ? (
        // Far-off reels keep only a poster, so no video decoder is allocated
        thumbnailUrl ? (
          <Image
            source={{ uri: thumbnailUrl }}
            style={{ position: "absolute", width: "100%", height: "100%" }}
            resizeMode="cover"
          />
        ) : null
      ) : videoUrl ? (
        <Video
          ref={(ref) => {
            video.current = ref;
            barVideoRefs.current[item.id] = ref;
            if (typeof videoRef === "function") videoRef(ref);
            else if (videoRef) videoRef.current = ref;
          }}
          source={{ uri: videoUrl }}
          posterSource={thumbnailUrl ? { uri: thumbnailUrl } : undefined}
          usePoster={!!thumbnailUrl}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            width: "100%",
            height: "100%",
          }}
          resizeMode={ResizeMode.COVER}
          shouldPlay={active && !paused}
          isLooping={false}
          isMuted={muted || !!track}
          volume={track ? 0 : 1}
          progressUpdateIntervalMillis={250}
          onPlaybackStatusUpdate={(status) => {
            if (status.isLoaded && status.durationMillis && !scrubbingRef.current) {
              const pos = status.positionMillis || 0;
              const dur = status.durationMillis;

              progress.current[item.id] = { pos, dur };
              progressAnim.setValue(Math.min(1, pos / dur));
            }

            // Web ignores `volume`, so keep the video muted while an added song plays.
            if (track && status.isLoaded && !status.isMuted) video.current?.setIsMutedAsync(true);
            if (active && status.didJustFinish && autoScroll) {
              onVideoEnd?.(item.id);
            }
          }}
        />
      ) : (
        <View className="flex-1 items-center justify-center bg-[#111827]">
          <Ionicons name="videocam-off-outline" size={42} color="#888" />

          <Text className="text-white/60 mt-2">Video unavailable</Text>
        </View>
      )}

      {/* Video tap: Play / Pause */}
      <Pressable
        onPress={onVideoTap}
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
        }}
      />

      {/* Bottom user and caption details */}
      {!fullScreen && (
        <View
          style={{
            pointerEvents: "box-none",
          }}
          className="absolute left-3 right-[76px] bottom-24"
        >
          <View className="flex-row items-center mb-3">
            {creator.profile_photo ? (
              <Image
                source={{
                  uri: absUrl(creator.profile_photo),
                }}
                className="w-10 h-10 rounded-full border border-white/50"
              />
            ) : (
              <View className="w-10 h-10 rounded-full border border-white/50 bg-slate-700 items-center justify-center">
                <Text className="text-white font-bold">
                  {(creator.username || "U").charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            <View className="ml-2 flex-1">
              <Text className="text-white font-bold text-[14px]" numberOfLines={1}>
                @{username}
              </Text>

              {track ? (
                <Marquee text={`♫ ${track.title} · ${track.artist}`} style={{ color: "#fff", fontSize: 11 }} />
              ) : (
                !!userId && <Text className="text-white/65 text-[11px]">ID {userId}</Text>
              )}
            </View>
          </View>

          {(!!captionText || canExpandDetails) && (
            <Text className="text-white text-[13px] leading-5">
              {!!captionText && <Text>{visibleCaption}</Text>}

              {canExpandDetails && (
                <Text
                  className="text-white/75 font-bold"
                  onPress={() => setDetailsExpanded((prev) => !prev)}
                >
                  {detailsExpanded ? " Less" : " More"}
                </Text>
              )}
            </Text>
          )}

          {detailsExpanded && (
            <>
              {!!item?.hashtags && (
                <Text className="text-[#9ec4ff] text-[12px] mt-1">{item.hashtags}</Text>
              )}

              {!!item?.category && (
                <Text className="text-white/65 text-[11px] mt-1">{item.category}</Text>
              )}
            </>
          )}
        </View>
      )}

      {/* Right-side actions */}
      {!fullScreen && (
        <View className="absolute right-3 bottom-20 items-center">
          <ActionButton
            icon={liked ? "heart" : "heart-outline"}
            color={liked ? "#ff3158" : "#fff"}
            label={!hideCounts ? likeCount : undefined}
            onPress={onLike}
          />

          <ActionButton
            icon="chatbubble-outline"
            label={!hideCounts ? item?.comment_count || 0 : undefined}
            onPress={onComment}
          />

          <ActionButton
            icon={item?.is_reposted ? "repeat" : "repeat-outline"}
            color={item?.is_reposted ? "#72b0ff" : "#fff"}
            label={!hideCounts ? item?.repost_count || 0 : undefined}
            onPress={onRepost}
          />

          <ActionButton icon="paper-plane-outline" onPress={onShare} />

          <ActionButton
            icon={saved ? "bookmark" : "bookmark-outline"}
            color={saved ? "#72b0ff" : "#fff"}
            label={!hideCounts ? item?.save_count || 0 : undefined}
            onPress={onSave}
          />

          <ActionButton icon="ellipsis-horizontal" onPress={onMore} />
        </View>
      )}

      {/* Add comment */}
      {!fullScreen && (
        <Pressable
          onPress={onComment}
          className="absolute left-4 right-4 bottom-3 h-[52px] rounded-full bg-[#263448] flex-row items-center px-4"
        >
          <Ionicons name="happy-outline" size={21} color="#D5DCE8" />

          <Text className="text-white/70 text-[14px] flex-1 ml-3">Add a comment...</Text>

          <Ionicons name="paper-plane-outline" size={23} color="#79ABFF" />
        </Pressable>
      )}

      {/* Seekable progress bar */}
      {!!videoUrl && (
        <ProgressBar
          isActive={active}
          itemId={item.id}
          progressAnim={progressAnim}
          progress={progress}
          videoRefs={barVideoRefs}
          scrubbingRef={scrubbingRef}
        />
      )}

      {/* Pause indicator */}
      {active && paused && (
        <View
          style={{
            pointerEvents: "none",
          }}
          className="absolute inset-0 items-center justify-center"
        >
          <View className="w-16 h-16 rounded-full bg-black/55 items-center justify-center">
            <Ionicons name="play" size={35} color="#fff" />
          </View>
        </View>
      )}
    </View>
  );
}
