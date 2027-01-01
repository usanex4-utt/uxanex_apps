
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
        {/* Instagram-style top bar */}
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
            <Ionicons name="settings-outline" size={22} color="#fff" />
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
          {/* Main camera preview */}
          <View
            style={{
              flex: 1,
              minHeight: 0,
              alignItems: "center",
              justifyContent: "center",
            }}
            onLayout={(e) => {
              const { width: w, height: h } = e.nativeEvent.layout;

              setFrameArea((cur) =>
                Math.abs(cur.w - w) < 1 &&
                Math.abs(cur.h - h) < 1
                  ? cur
                  : { w, h }
              );
            }}
          >
            <View
              className="overflow-hidden border border-white/15 bg-neutral-950"
              style={{
                width: "100%",
                height: "100%",
                borderRadius: 24,
              }}
            >
              {!cameraOn ? (
                <View
                  style={StyleSheet.absoluteFill}
                  className="bg-neutral-950"
                />
              ) : captured ? (
                capturedType === "video" ? (
                  <Video
                    source={{ uri: captured.uri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode={ResizeMode.CONTAIN}
                    shouldPlay
                    isLooping
                    isMuted={hasMusic}
                  />
                ) : (
                  <View
                    style={StyleSheet.absoluteFill}
                    className="items-center justify-center bg-black"
                  >
                    <Image
                      source={{ uri: captured.uri }}
                      style={{
                        width: "100%",
                        height: "100%",
                      }}
                      resizeMode="contain"
                    />
                  </View>
                )
              ) : Platform.OS === "web" ? (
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
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    filter: activeFilter.css,
                  },
                })
              ) : (
                <CameraView
                  key={`utanexa-camera-${facing}-${mode}`}
                  ref={cameraRef}
                  style={{
                    width: "100%",
                    height: "100%",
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

              {/* Native filter overlay */}
              {cameraOn &&
              Platform.OS !== "web" &&
              activeFilter.overlay ? (
                <View
                  pointerEvents="none"
                  className={`absolute top-0 right-0 bottom-0 left-0 ${activeFilter.overlay}`}
                />
              ) : null}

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

              {/* Flash, timer and Add audio */}
              {previewTools}
            </View>
          </View>

          {/* Bottom controls */}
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
