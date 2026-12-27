import React from "react";
import { View, Text, Pressable, Image, Alert, Platform, StyleSheet } from "react-native";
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
  activeFilter,
  facing,
  cameraRef,
  mode,
  flashOn,
  recording,
  setFlashOn,
  panelW,
  renderControls,
}) {
  return (
    <SafeAreaView
      className="flex-1 items-center bg-black"
      edges={["top", "bottom", "left", "right"]}
    >
      <View style={{ width: "100%", maxWidth: maxContent, flex: 1, paddingHorizontal: padX }}>
        {/* Top bar */}
        <View className="flex-row items-center justify-between" style={{ height: topBarH }}>
          <AnimatedPressable
            onPress={closeScreen}
            className="h-10 w-10 items-center justify-center rounded-full bg-white/10"
          >
            <Ionicons name="close" size={22} color="#fff" />
          </AnimatedPressable>

          <Text
            className="font-extrabold tracking-tight"
            style={{ fontSize: fs(20), margin: 0, padding: 0 }}
          >
            <Text className="text-[#168CFF]">UTA</Text>
            <Text className="text-white">NEXA</Text>
          </Text>

          <AnimatedPressable
            onPress={() => navigation.navigate("CameraSettings")}
            className="h-10 w-10 items-center justify-center rounded-full bg-white/10"
          >
            <Ionicons name="settings-outline" size={19} color="#fff" />
          </AnimatedPressable>
        </View>

        {/* Body: stacked in portrait, side-by-side in landscape */}
        <View style={{ flex: 1, flexDirection: isLandscape ? "row" : "column" }}>
          {/* Camera frame area */}
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              padding: FRAME_PAD,
            }}
            onLayout={(e) => {
              const { width: w, height: h } = e.nativeEvent.layout;
              setFrameArea((cur) =>
                Math.abs(cur.w - w) < 1 && Math.abs(cur.h - h) < 1 ? cur : { w, h },
              );
            }}
          >
            <View
              className="overflow-hidden border border-white/15 bg-neutral-950 shadow-2xl shadow-white/5"
              style={
                frameReady
                  ? { width: frameW, height: frameH, borderRadius: frameRadius }
                  : { width: "90%", aspectRatio: 3 / 4, borderRadius: frameRadius }
              }
            >
              {/* Camera OFF state */}
              {!cameraOn ? (
                <View
                  style={StyleSheet.absoluteFill}
                  className="items-center justify-center bg-neutral-950"
                >
                  {/* Tap works too, in case a swipe is not picked up. */}
                  <Pressable
                    onPress={() => setCameraOn(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Turn camera on"
                    className="h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-white/5 active:opacity-60"
                  >
                    <Ionicons name="camera-outline" size={36} color="#aaa" />
                  </Pressable>
                  <Text className="mt-4 font-medium text-white/40" style={{ fontSize: fs(14) }}>
                    Camera is off
                  </Text>
                  <Text className="mt-1 text-white/25" style={{ fontSize: fs(12) }}>
                    Swipe right or tap the icon
                  </Text>
                </View>
              ) : captured ? (
                capturedType === "video" ? (
                  <Video
                    source={{ uri: captured.uri }}
                    className="absolute top-0 right-0 bottom-0 left-0 bg-black"
                    resizeMode={ResizeMode.CONTAIN}
                    useNativeControls
                    shouldPlay
                  />
                ) : (
                  <View className="absolute top-0 right-0 bottom-0 left-0 items-center justify-center bg-black">
                    <Image
                      source={{ uri: captured.uri }}
                      className="h-full w-full"
                      resizeMode="contain"
                    />
                  </View>
                )
              ) : Platform.OS === "web" ? (
                React.createElement("video", {
                  ref: webVideoRef,
                  autoPlay: true,
                  muted: true,
                  playsInline: true,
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
                  key={facing}
                  ref={cameraRef}
                  style={StyleSheet.absoluteFill}
                  facing={facing}
                  mode={mode === "video" ? "video" : "picture"}
                  enableTorch={flashOn && facing === "back"}
                  onMountError={(e) =>
                    Alert.alert("Camera unavailable", e?.message || "Please try again.")
                  }
                />
              )}

              {/* Filter overlay (native) */}
              {cameraOn && Platform.OS !== "web" && activeFilter.overlay ? (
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
                  <Text className="font-semibold text-white" style={{ fontSize: fs(12) }}>
                    {activeFilter.name}
                  </Text>
                </View>
              )}

              {/* Camera off (tap alternative to swiping left) */}
              {cameraOn && !captured && !recording && (
                <View className="absolute left-3 top-3">
                  <AnimatedPressable
                    onPress={() => setCameraOn(false)}
                    className="h-10 w-10 items-center justify-center rounded-full bg-black/45"
                  >
                    <Ionicons name="power" size={19} color="#fff" />
                  </AnimatedPressable>
                </View>
              )}

              {/* Flash */}
              {cameraOn && !captured && (
                <View className="absolute right-3 top-3">
                  <AnimatedPressable
                    onPress={() => setFlashOn((v) => !v)}
                    className="h-10 w-10 items-center justify-center rounded-full bg-black/45"
                    disabled={facing !== "back"}
                  >
                    <View className="h-7 w-7 items-center justify-center">
                      <Ionicons
                        name="flash"
                        size={19}
                        color={facing === "back" ? "#fff" : "#777"}
                      />
                      {!flashOn && (
                        <View
                          className={`absolute h-0.5 w-[27px] -rotate-45 rounded-sm ${
                            facing === "back" ? "bg-white" : "bg-[#777]"
                          }`}
                        />
                      )}
                    </View>
                  </AnimatedPressable>
                </View>
              )}

              {/* REC indicator */}
              {recording && (
                <View className="absolute left-3 top-3 flex-row items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5">
                  <View className="h-2 w-2 rounded-full bg-[#ff4057]" />
                  <Text className="text-xs font-bold text-white">REC</Text>
                </View>
              )}
            </View>
          </View>

          {/* Bottom controls (portrait) / side panel (landscape) */}
          <View
            style={
              isLandscape
                ? { width: panelW, justifyContent: "center", paddingLeft: 8, paddingBottom: 8 }
                : { paddingTop: 12, paddingBottom: 16 }
            }
          >
            {renderControls()}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
