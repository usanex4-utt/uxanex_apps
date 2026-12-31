import { View, Text, Image } from "react-native";
import { Video, ResizeMode } from "expo-av";
import { Ionicons } from "@expo/vector-icons";

export function renderReelMedia({
  videoUrl,
  shouldLoadVideo,
  videoRefs,
  item,
  thumbnailUrl,
  isActive,
  muted,
  hasMusic,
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
}) {
  return (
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
          posterSource={thumbnailUrl ? { uri: thumbnailUrl } : undefined}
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
          // Repeat the current Reel while Auto Scroll is off.
          // When Auto Scroll is on, finish the video once and advance to the next Reel.
          isLooping={!autoScroll}
          rate={playbackSpeed || 1}
          isMuted={!isActive || muted || hasMusic}
          volume={hasMusic ? 0 : 1}
          shouldPlay={isVisible && !paused}
          progressUpdateIntervalMillis={500}
          onPlaybackStatusUpdate={(status) => {
            if (!status.isLoaded) return;
            // Web ignores `volume`, so keep the video muted while an added song plays.
            if (hasMusic && !status.isMuted) videoRefs.current[item.id]?.setIsMutedAsync(true);

            if (!progress.current) {
              progress.current = {};
            }

            const duration = status.durationMillis || progress.current[item.id]?.dur || 0;

            const position = status.positionMillis || 0;

            progress.current[item.id] = {
              pos: position,
              dur: duration,
            };

            if (position < 500 && lastAutoAdvanceId.current === item.id) {
              lastAutoAdvanceId.current = null;
            }

            if (activeRef.current?.id === item.id && duration && !scrubbingRef.current) {
              progressAnim.setValue(Math.min(1, position / duration));
            }

            if (
              status.didJustFinish &&
              activeRef.current?.id === item.id &&
              lastAutoAdvanceId.current !== item.id
            ) {
              lastAutoAdvanceId.current = item.id;

              if (autoScroll && typeof goToNext === "function") {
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
          <Ionicons name="videocam-off-outline" size={45} color="#888" />

          <Text className="text-white/60 mt-2 text-sm sm:text-base">Video unavailable</Text>
        </View>
      )}
    </View>
  );
}
