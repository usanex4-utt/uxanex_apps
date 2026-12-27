import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Video, ResizeMode } from "expo-av";
import { absUrl } from "../../../api/client";
import { TILE_GAP, fmt } from "./helpers";

/* =====================================================
   REEL CELL
===================================================== */
export const ReelCell = React.memo(function ReelCell({ reel, width, height, shouldPlay, onPress }) {
  const videoRef = useRef(null);

  const [videoErr, setVideoErr] = useState(false);

  const thumb = typeof reel?.thumbnail_url === "string" ? absUrl(reel.thumbnail_url) : null;

  const videoUrl = typeof reel?.video_url === "string" ? absUrl(reel.video_url) : null;

  useEffect(() => {
    const ref = videoRef.current;

    if (!ref) return;

    if (shouldPlay && !videoErr) {
      ref.setIsMutedAsync(true).catch(() => {});
      ref.playAsync().catch(() => {});
    } else {
      ref.pauseAsync().catch(() => {});
    }

    return () => {
      ref.pauseAsync().catch(() => {});
    };
  }, [shouldPlay, videoErr]);

  return (
    <Pressable
      onPress={onPress}
      style={{
        width,
        height,
        padding: TILE_GAP / 2,
      }}
      className="active:opacity-80"
    >
      <View className="flex-1 bg-[#0d1729] overflow-hidden">
        {videoUrl && !videoErr && (shouldPlay || !thumb) ? (
          <Video
            ref={videoRef}
            source={{ uri: videoUrl }}
            posterSource={thumb ? { uri: thumb } : undefined}
            usePoster={!!thumb}
            style={{
              width: "100%",
              height: "100%",
            }}
            resizeMode={ResizeMode.COVER}
            isMuted
            isLooping
            shouldPlay={shouldPlay}
            progressUpdateIntervalMillis={800}
            onError={() => setVideoErr(true)}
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
          <View className="flex-1 items-center justify-center">
            <Ionicons name="film-outline" size={24} color="#5d6a80" />
          </View>
        )}

        <View className="absolute bottom-1.5 left-1.5 right-1.5 flex-row items-center">
          <Ionicons name="play" size={12} color="#fff" />

          <Text className="text-white text-[11px] font-bold ml-1">
            {fmt(reel?.views_count || 0)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});
