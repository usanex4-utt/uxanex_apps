
import React from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  Alert,
  Platform,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CameraView } from "expo-camera";
import { Video, ResizeMode } from "expo-av";
import { AnimatedPressable } from "./AnimatedPressable";

export function renderCameraView({
  maxContent,
  padX,
  topBarH,
  closeScreen,
  fs,
  navigation,
  isLandscape,
  FRAME_PAD,
  setFrameArea,
  frameReady,
  frameW,
  frameH,
  frameRadius,
  cameraOn,
  setCameraOn,
  captured,
  capturedType,
  webVideoRef,
  attachWebVideo,
  activeFilter,
  facing,
  cameraRef,
  mode,
  flashOn,
  recording,
  setFlashOn,
  panelW,
  renderControls,
  previewTools,
  hasMusic,
}) {
  return (
    <SafeAreaView
      className="flex-1 items-center bg-black"
      style={{ width: "100%" }}
      edges={["top", "bottom", "left", "right"]}
    >
      <View
        style={{
          width: "100%",
          maxWidth: maxContent,
          flex: 1,
          backgroundColor: "#000",
        }}
      >
        {/* Top navigation bar */}
        <View
          className="flex-row items-center justify-between"
          style={{
            height: topBarH,
            paddingHorizontal: padX + 2,
          }}
        >
          <AnimatedPressable
            onPress={closeScreen}
            accessibilityLabel="Close camera"
            className="items-center justify-center rounded-full bg-[#191919]"
            style={{ width: 48, height: 48 }}
          >
            <Ionicons name="close" size={25} color="#fff" />
          </AnimatedPressable>

          <Text
            className="font-extrabold tracking-tight"
            style={{ fontSize: fs(21) }}
          >
            <Text className="text-[#168CFF]">UTA</Text>
            <Text className="text-white">NEXA</Text>
          </Text>

          <AnimatedPressable
            onPress={() => navigation.navigate("CameraSettings")}
            accessibilityLabel="Camera settings"
            className="items-center justify-center rounded-full bg-[#191919]"
            style={{ width: 48, height: 48 }}
          >
            <Ionicons
              name="settings-outline"
              size={22}
              color="#fff"
            />
          </AnimatedPressable>
        </View>

        {/* Camera body */}
        <View
          style={{
            flex: 1,
            flexDirection: isLandscape ? "row" : "column",
            minHeight: 0,
          }}
        >
          {/* Main preview */}
          <View
            style={{
              flex: 1,
              minHeight: 0,
              alignItems: "stretch",
              justifyContent: "stretch",
            }}
            onLayout={(e) => {
              const { width: w, height: h } =
                e.nativeEvent.layout;

              setFrameArea((cur) =>
                Math.abs(cur.w - w) < 1 &&
                Math.abs(cur.h - h) < 1
                  ? cur
                  : { w, h }
              );
            }}
          >
            {/* Full-size preview container */}
            <View
              className="overflow-hidden border border-white/15 bg-black"
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                flex: 1,
                borderRadius: 0,
              }}
            >
              {!cameraOn ? (
                <View
                  style={StyleSheet.absoluteFill}
                  className="bg-neutral-950"
                />
              ) : captured ? (

                /* Captured video / photo */
                capturedType === "video" ? (

                  Platform.OS === "web" ? (

                    /* Web full-screen video preview */
                    React.createElement("video", {
                      key: captured.uri,
                      src: captured.uri,
                      autoPlay: true,
                      muted: !!hasMusic,
                      loop: true,
                      playsInline: true,
                      controls: false,
                      preload: "auto",

                      onLoadedMetadata: (event) => {
                        const video = event.currentTarget;

                        video.play?.().catch((error) => {
                          console.warn(
                            "[UtaNexa] Captured video playback failed:",
                            error
                          );
                        });
                      },

                      style: {
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,

                        display: "block",
                        width: "100%",
                        height: "100%",

                        objectFit: "cover",
                        objectPosition: "center center",

                        backgroundColor: "#000",
                        border: "none",
                        outline: "none",
                      },
                    })

                  ) : (

                    /* Native Android / iOS video preview */
                    <Video
                      source={{ uri: captured.uri }}
                      style={{
                        ...StyleSheet.absoluteFillObject,
                        width: "100%",
                        height: "100%",
                      }}
                      resizeMode={ResizeMode.COVER}
                      shouldPlay
                      isLooping
                      isMuted={!!hasMusic}
                    />

                  )
                ) : (

                  /* Captured image preview */
                  <Image
                    source={{ uri: captured.uri }}
                    style={{
                      ...StyleSheet.absoluteFillObject,
                      width: "100%",
                      height: "100%",
                    }}
                    resizeMode="cover"
                  />

                )

              ) : Platform.OS === "web" ? (

                /* Live Web camera */
                React.createElement("video", {
                  ref: attachWebVideo || webVideoRef,
                  autoPlay: true,
                  muted: true,
                  playsInline: true,

                  onLoadedMetadata: (event) => {
                    event.currentTarget.play?.().catch((error) => {
                      console.warn(
                        "[UtaNexa Camera] Browser preview play failed:",
                        error
                      );
                    });
                  },

                  style: {
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center",
                    filter: activeFilter.css,
                  },
                })

              ) : (

                /* Native Android / iOS camera */
                <CameraView
                  key={`utanexa-camera-${facing}-${mode}`}
                  ref={cameraRef}
                  style={{
                    width: "100%",
                    height: "100%",
                    flex: 1,
                  }}
                  facing={facing}
                  mode={mode === "video" ? "video" : "picture"}
                  enableTorch={flashOn && facing === "back"}
                  onCameraReady={() => {
                    console.info(
                      "[UtaNexa Camera] Native camera preview ready",
                      { facing, mode }
                    );
                  }}
                  onMountError={(e) => {
                    Alert.alert(
                      "Camera unavailable",
                      e?.message || "Please try again."
                    );
                  }}
                />

              )}

              {/* Native filters */}
              {cameraOn &&
                Platform.OS !== "web" &&
                activeFilter.overlay && (
                  <View
                    pointerEvents="none"
                    className={`absolute top-0 right-0 bottom-0 left-0 ${activeFilter.overlay}`}
                  />
                )}

              {/* Filter name */}
              {cameraOn && activeFilter.id !== "normal" && (
                <View
                  pointerEvents="none"
                  className="absolute bottom-3 self-center rounded-full bg-black/50 px-3 py-1"
                >
                  <Text
                    className="font-semibold text-white"
                    style={{ fontSize: fs(12) }}
                  >
                    {activeFilter.name}
                  </Text>
                </View>
              )}

              {/* Recording indicator */}
              {recording && (
                <View className="absolute left-3 top-3 flex-row items-center gap-2 rounded-full bg-black/60 px-3 py-2">
                  <View className="h-2 w-2 rounded-full bg-[#ff4057]" />

                  <Text className="text-xs font-bold text-white">
                    REC
                  </Text>
                </View>
              )}

              {/* Camera tools */}
              {previewTools}
            </View>
          </View>

          {/* Bottom camera controls */}
          <View
            style={
              isLandscape
                ? {
                    width: panelW,
                    justifyContent: "center",
                    paddingLeft: 10,
                    paddingRight: 8,
                    paddingBottom: 8,
                  }
                : {
                    paddingTop: 10,
                    paddingBottom: 12,
                  }
            }
          >
            {renderControls()}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
