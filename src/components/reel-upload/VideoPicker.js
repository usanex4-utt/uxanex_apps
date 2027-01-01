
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

const fmt = (ms) => {
  const seconds = Math.round((ms || 0) / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
};

export default function VideoPicker({ video, setVideo, busy }) {

  // Pick video
  const pick = async () => {
    try {
      if (busy) return;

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

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        quality: 1,
        videoMaxDuration: MAX_VIDEO_DURATION_S,
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];

      if (!asset?.uri) return;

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
      Alert.alert(
        "Could not pick video",
        error?.message || "Something went wrong. Please try again."
      );
    }
  };

  const durationText = video ? fmt(video.duration) : null;

  const sizeText =
    typeof video?.fileSize === "number"
      ? `${(video.fileSize / (1024 * 1024)).toFixed(1)} MB`
      : null;

  // EMPTY STATE
  if (!video) {
    return (
      <Pressable
        onPress={pick}
        disabled={busy}
        style={{
          minHeight: 310,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: "rgba(22,140,255,0.35)",
          borderStyle: "dashed",
          backgroundColor: "#101720",
          alignItems: "center",
          justifyContent: "center",
          padding: 25,
          opacity: busy ? 0.6 : 1,
        }}
      >
        <View
          style={{
            width: 88,
            height: 88,
            borderRadius: 44,
            backgroundColor: "rgba(22,140,255,0.12)",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: "rgba(22,140,255,0.25)",
          }}
        >
          <Ionicons name="videocam" size={38} color="#329AFF" />
        </View>

        <Text
          style={{
            color: "#FFFFFF",
            fontSize: 21,
            fontWeight: "800",
            marginTop: 22,
          }}
        >
          Create your next Reel
        </Text>

        <Text
          style={{
            color: "#929EAC",
            fontSize: 13,
            textAlign: "center",
            marginTop: 8,
            lineHeight: 20,
          }}
        >
          Choose a video and share your moment
          {"\n"}with the UtaNexa community.
        </Text>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 8,
            marginTop: 20,
          }}
        >
          {FORMATS.map((format) => (
            <View
              key={format}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 20,
                backgroundColor: "#1A2633",
                borderWidth: 1,
                borderColor: "#29394A",
              }}
            >
              <Text
                style={{
                  color: "#AFC5DC",
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                {format}
              </Text>
            </View>
          ))}
        </View>

        <View
          style={{
            marginTop: 24,
            height: 46,
            paddingHorizontal: 23,
            borderRadius: 24,
            backgroundColor: "#168CFF",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="images-outline" size={18} color="#FFFFFF" />

          <Text
            style={{
              color: "#FFFFFF",
              fontSize: 13,
              fontWeight: "800",
              marginLeft: 9,
            }}
          >
            Choose video
          </Text>
        </View>
      </Pressable>
    );
  }

  // SELECTED VIDEO
  return (
    <View style={{ width: "100%" }}>

      {/* Preview heading */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <View>
          <Text
            style={{
              color: "#FFFFFF",
              fontSize: 15,
              fontWeight: "800",
            }}
          >
            Video preview
          </Text>

          <Text
            style={{
              color: "#778392",
              fontSize: 11,
              marginTop: 3,
            }}
          >
            Your Reel on UtaNexa
          </Text>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 11,
            paddingVertical: 7,
            borderRadius: 20,
            backgroundColor: "rgba(22,140,255,0.12)",
            borderWidth: 1,
            borderColor: "rgba(22,140,255,0.25)",
          }}
        >
          <Ionicons name="videocam" size={13} color="#329AFF" />

          <Text
            style={{
              color: "#70B9FF",
              fontSize: 10,
              fontWeight: "800",
              marginLeft: 5,
              letterSpacing: 0.5,
            }}
          >
            REEL 9:16
          </Text>
        </View>
      </View>

      {/* FULL VERTICAL 9:16 VIDEO PREVIEW */}
      <View
        style={{
          width: "100%",
          maxWidth: 440,

          // Exact vertical Reel ratio
          aspectRatio: 9 / 16,

          alignSelf: "center",
          position: "relative",
          overflow: "hidden",

          borderRadius: 24,
          backgroundColor: "#000000",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.13)",
        }}
      >

        {/* Web video */}
        {Platform.OS === "web" ? (
          React.createElement("video", {
            key: video.uri,
            src: video.uri,
            controls: true,
            playsInline: true,
            preload: "metadata",

            style: {
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              display: "block",
              objectFit: "cover",
              objectPosition: "center center",
              backgroundColor: "#000000",
              border: "none",
              outline: "none",
            },
          })
        ) : (

          /* Android / iOS video */
          <Video
            source={{ uri: video.uri }}
            useNativeControls
            resizeMode={ResizeMode.COVER}
            shouldPlay={false}
            isLooping={false}
            isMuted={false}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              backgroundColor: "#000000",
            }}
          />
        )}

        {/* Duration badge */}
        {durationText ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 13,
              left: 13,
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "rgba(0,0,0,0.68)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.15)",
              borderRadius: 20,
              paddingHorizontal: 11,
              paddingVertical: 7,
            }}
          >
            <Ionicons
              name="time-outline"
              size={14}
              color="#FFFFFF"
            />

            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 11,
                fontWeight: "700",
                marginLeft: 6,
              }}
            >
              {durationText}
            </Text>
          </View>
        ) : null}

        {/* File size badge */}
        {sizeText ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 13,
              right: 13,
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "rgba(0,0,0,0.68)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.15)",
              borderRadius: 20,
              paddingHorizontal: 10,
              paddingVertical: 7,
            }}
          >
            <Ionicons
              name="cloud-outline"
              size={13}
              color="#FFFFFF"
            />

            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 11,
                fontWeight: "700",
                marginLeft: 5,
              }}
            >
              {sizeText}
            </Text>
          </View>
        ) : null}

      </View>

      {/* Video information */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
          marginTop: 12,
        }}
      >
        <Ionicons
          name="shield-checkmark-outline"
          size={14}
          color="#778392"
        />

        <Text
          style={{
            color: "#778392",
            fontSize: 11,
            marginLeft: 6,
          }}
        >
          Original video quality preserved for upload
        </Text>
      </View>

      {/* Replace video button */}
      <Pressable
        onPress={pick}
        disabled={busy}
        style={{
          alignSelf: "center",
          marginTop: 16,
          height: 45,
          paddingHorizontal: 22,
          borderRadius: 24,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#141A22",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.12)",
          opacity: busy ? 0.5 : 1,
        }}
      >
        <Ionicons
          name="swap-horizontal"
          size={17}
          color="#58A9FF"
        />

        <Text
          style={{
            color: "#DCEBFF",
            fontSize: 13,
            fontWeight: "700",
            marginLeft: 9,
          }}
        >
          Replace video
        </Text>
      </Pressable>

    </View>
  );
}
