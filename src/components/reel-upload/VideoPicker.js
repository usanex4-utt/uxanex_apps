
import React from "react";
import {
  View,
  Text,
  Pressable,
  Alert,
  Platform,
} from "react-native";

import { Video, ResizeMode } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

const MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_VIDEO_DURATION_S = 300;

const FORMATS = ["MP4", "MOV", "WebM", "MKV"];

/* =========================================================
   FORMAT DURATION
========================================================= */

const fmt = (ms) => {
  const seconds = Math.round((ms || 0) / 1000);

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
};

/* =========================================================
   VIDEO PICKER
========================================================= */

export default function VideoPicker({
  video,
  setVideo,
  busy,
}) {
  /* =======================================================
     PICK VIDEO
  ======================================================= */

  const pick = async () => {
    try {
      if (busy) return;

      // Request permission on native platforms
      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            "Permission needed",
            "Allow photo library access to choose a video."
          );
          return;
        }
      }

      // Open video library
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        quality: 1,
        videoMaxDuration: MAX_VIDEO_DURATION_S,
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];

      if (!asset?.uri) return;

      // Validate video size
      if (
        typeof asset.fileSize === "number" &&
        asset.fileSize > MAX_VIDEO_BYTES
      ) {
        Alert.alert(
          "Video too large",
          "Maximum allowed size is 2 GB. Please trim the clip and try again."
        );
        return;
      }

      // Validate video duration
      if (
        typeof asset.duration === "number" &&
        asset.duration > MAX_VIDEO_DURATION_S * 1000
      ) {
        Alert.alert(
          "Video too long",
          "Maximum video duration is 5 minutes."
        );
        return;
      }

      setVideo(asset);
    } catch (error) {
      console.log("Video picker error:", error);

      Alert.alert(
        "Could not pick video",
        error?.message || "Something went wrong. Please try again."
      );
    }
  };

  /* =======================================================
     VIDEO INFORMATION
  ======================================================= */

  const durationText = video
    ? fmt(video.duration)
    : null;

  const sizeText =
    typeof video?.fileSize === "number"
      ? `${(video.fileSize / (1024 * 1024)).toFixed(1)} MB`
      : null;

  /* =======================================================
     EMPTY STATE
  ======================================================= */

  if (!video) {
    return (
      <Pressable
        onPress={pick}
        disabled={busy}
        className="min-h-[300px] items-center justify-center px-6 py-8 rounded-[28px] border border-dashed border-[#168cff]/40 bg-[#0d1d2d]/70 active:opacity-80"
        style={{
          opacity: busy ? 0.6 : 1,
        }}
      >
        {/* Video icon */}
        <View className="w-24 h-24 rounded-full bg-[#168cff]/10 items-center justify-center">
          <View className="w-16 h-16 rounded-full bg-[#168cff]/20 border border-[#168cff]/40 items-center justify-center">
            <Ionicons
              name="videocam"
              size={30}
              color="#4aa8ff"
            />
          </View>
        </View>

        {/* Heading */}
        <Text className="text-white text-[22px] font-extrabold mt-5">
          Choose a video
        </Text>

        <Text className="text-[#91a5b8] text-[13px] text-center mt-1.5 mb-5">
          Pick a clip from your library to share with everyone.
        </Text>

        {/* Supported formats */}
        <View className="flex-row gap-2">
          {FORMATS.map((format) => (
            <View
              key={format}
              className="px-3 py-1 rounded-full bg-white/8 border border-white/10"
            >
              <Text className="text-[#9eafc0] text-[11px] font-semibold">
                {format}
              </Text>
            </View>
          ))}
        </View>

        {/* Open library button */}
        <View className="mt-6 h-12 px-6 rounded-full bg-[#168cff] flex-row items-center">
          <Ionicons
            name="images-outline"
            size={18}
            color="#fff"
          />

          <Text className="text-white font-bold ml-2">
            Open library
          </Text>
        </View>
      </Pressable>
    );
  }

  /* =======================================================
     SELECTED VIDEO
  ======================================================= */

  return (
    <View>
      {/* Video preview */}
      <View className="rounded-[28px] overflow-hidden border border-white/10 bg-black">

        <Video
          source={{
            uri: video.uri,
          }}
          useNativeControls
          resizeMode={ResizeMode.CONTAIN}
          shouldPlay={false}
          isLooping={false}
          isMuted={false}
          style={{
            width: "100%",
            height: 420,
            backgroundColor: "#000",
          }}
        />

        {/* Duration badge */}
        {durationText ? (
          <View
            style={{
              pointerEvents: "none",
            }}
            className="absolute top-3 left-3 flex-row items-center px-2.5 py-1 rounded-full bg-black/55 border border-white/15"
          >
            <Ionicons
              name="time-outline"
              size={13}
              color="#fff"
            />

            <Text className="text-white text-[12px] font-semibold ml-1">
              {durationText}
            </Text>
          </View>
        ) : null}

        {/* File size badge */}
        {sizeText ? (
          <View
            style={{
              pointerEvents: "none",
            }}
            className="absolute top-3 right-3 flex-row items-center px-2.5 py-1 rounded-full bg-black/55 border border-white/15"
          >
            <Ionicons
              name="cloud-outline"
              size={13}
              color="#fff"
            />

            <Text className="text-white text-[12px] font-semibold ml-1">
              {sizeText}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Replace video */}
      <Pressable
        onPress={pick}
        disabled={busy}
        className="self-center mt-3 h-10 px-5 rounded-full bg-white/8 border border-white/10 flex-row items-center active:opacity-70"
        style={{
          opacity: busy ? 0.5 : 1,
        }}
      >
        <Ionicons
          name="swap-horizontal"
          size={16}
          color="#8fb4ff"
        />

        <Text className="text-brandLight text-[13px] font-semibold ml-2">
          Replace video
        </Text>
      </Pressable>
    </View>
  );
}
