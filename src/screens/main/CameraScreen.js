
import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Animated,
  Pressable,
  Platform,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as MediaLibrary from "expo-media-library";
import MusicPicker from "../../components/music/MusicPicker";
import { useTrackPlayer } from "../../components/music/useTrackPlayer";
import { CLIP_SECONDS } from "../../components/music/clip";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { CameraView } from "expo-camera";
import { Video } from "expo-av";
import { cssInterop } from "nativewind";

import { clamp } from "./cameraScreen/helpers";
import { renderCameraView } from "./cameraScreen/renderCameraView";
import { renderPostGallery } from "./cameraScreen/renderPostGallery";
import { renderCaptureControls } from "./cameraScreen/renderCaptureControls";
import { renderCapturedActions } from "./cameraScreen/renderCapturedActions";
import { renderCameraPermission } from "./cameraScreen/renderCameraPermission";
import { useBackSwipeX } from "./cameraScreen/useBackSwipeX";

// NativeWind support
cssInterop(SafeAreaView, { className: "style" });
cssInterop(CameraView, { className: "style" });
cssInterop(Video, { className: "style" });

export default function CameraScreen({
  navigation,
  isActive,
  onClose,
  onBackSwipeMove,
  onBackSwipeEnd,
  openRequest,
}) {
  // Selected music
  const [track, setTrack] = useState(null);
  const [musicOpen, setMusicOpen] = useState(false);

  const insets = useSafeAreaInsets();

  // Responsive metrics
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isTablet = Math.min(width, height) >= 600;

  const maxContent = isLandscape ? 1100 : 560;
  const contentWidth = Math.min(width, maxContent);
  const padX = isTablet ? 20 : 12;
  const topBarH = isLandscape ? 48 : 56;

  const panelW = isLandscape
    ? clamp(Math.round(contentWidth * 0.34), 260, 360)
    : 0;

  const fs = (n) =>
    Math.round(
      n * clamp(Math.min(contentWidth, 560) / 390, 0.9, 1.25)
    );

  const ITEM = isLandscape
    ? clamp(Math.round(height * 0.19), 56, 76)
    : clamp(
        Math.round(contentWidth * 0.2),
        60,
        isTablet ? 92 : 80
      );

  const ringSize = Math.round(ITEM * 0.69);
  const swatchSize = Math.round(ringSize * 0.78);
  const shutterInner = Math.round(ITEM * 0.74);
  const stopSize = Math.round(ITEM * 0.44);
  const shutterBorder = clamp(Math.round(ITEM * 0.065), 3, 5);
  const sideBtn = isTablet ? 48 : 42;

  // Camera hook
  const {
    cameraPermission,
    requestCameraPermission,
    closeScreen,

    postGalleryOpen,
    setPostGalleryOpen,
    selectedPostAsset,
    galleryLoading,
    setZoomPreview,
    setMultiSelect,
    setSelectedPostAssets,
    multiSelect,
    galleryAssets,
    loadMorePostGalleryAssets,
    galleryLoadingMore,

    setSelectedMode,
    setMode,
    selectedPostAssets,
    togglePostAsset,
    zoomPreview,
    selectedMode,
    mode,

    recording,
    captured,
    setCaptured,
    applyCapture,
    capturedType,

    setCarouselWidth,
    filterScrollRef,
    cameraOn,
    onFilterScroll,
    snapFilterScroll,
    sidePad,
    activeIndex,
    handleShutter,
    scrollToFilter,
    activeFilter,

    setFlashOn,
    setFacing,
    openPostGallery,
    recentGalleryPhoto,

    backSwipe,
    backSwipeX,

    FRAME_PAD,
    setFrameArea,
    frameReady,
    frameW,
    frameH,
    frameRadius,

    setCameraOn,

    // IMPORTANT: Web camera connection
    webVideoRef,
    attachWebVideo,

    facing,
    cameraRef,
    flashOn,
  } = useBackSwipeX({
    width,
    height,
    isLandscape,
    panelW,
    onClose,
    navigation,
    onBackSwipeMove,
    onBackSwipeEnd,
    isActive,
    track,
    contentWidth,
    padX,
    ITEM,
  });

  // Music playback
  const { play, stop } = useTrackPlayer();

  const musicOn =
    !!track &&
    !musicOpen &&
    isActive !== false &&
    (recording || !!captured);

  useEffect(() => {
    if (!musicOn) return undefined;

    play({
      ...track,
      clip_seconds: CLIP_SECONDS,
    });

    return stop;
  }, [musicOn, track, play, stop]);

  // Reel recording length
  const [length, setLength] = useState(15);

  // 3-second timer
  const [timerOn, setTimerOn] = useState(false);
  const [count, setCount] = useState(0);

  const shutterRef = useRef(handleShutter);
  shutterRef.current = handleShutter;

  // Auto-stop Reel recording
  useEffect(() => {
    if (!recording || selectedMode !== "reel") {
      return undefined;
    }

    const id = setTimeout(() => {
      shutterRef.current();
    }, length * 1000);

    return () => clearTimeout(id);
  }, [recording, selectedMode, length]);

  // Countdown timer
  useEffect(() => {
    if (!count) return undefined;

    const id = setTimeout(() => {
      if (count === 1) {
        shutterRef.current();
      }

      setCount((value) => value - 1);
    }, 1000);

    return () => clearTimeout(id);
  }, [count]);

  useEffect(() => {
    if (isActive === false) {
      setCount(0);
    }
  }, [isActive]);

  const pressShutter = () => {
    if (count) {
      setCount(0);
    } else if (timerOn && !recording) {
      setCount(3);
    } else {
      handleShutter();
    }
  };

  // Apply mode from the "+" button
  const appliedRequest = useRef(null);

  useEffect(() => {
    if (!isActive || !openRequest) return;

    if (appliedRequest.current !== openRequest) {
      appliedRequest.current = openRequest;

      setSelectedMode(openRequest.mode);
      setMode(openRequest.mode === "reel" ? "video" : "photo");
      setCaptured(null);
      setPostGalleryOpen(false);

      if (
        openRequest.mode === "post" &&
        Platform.OS !== "web"
      ) {
        openPostGallery();
      }
    }

    setCameraOn(true);
  }, [isActive, openRequest]);

  // Gallery Next
  const openPostCreate = async () => {
    const chosen = selectedPostAssets.length
      ? selectedPostAssets
      : [selectedPostAsset];

    const selectedAssets = await Promise.all(
      chosen.filter(Boolean).map(async (asset) => {
        let uri = asset.uri;

        if (Platform.OS === "ios" && uri?.startsWith("ph://")) {
          uri =
            (await MediaLibrary.getAssetInfoAsync(asset)).localUri ||
            uri;
        }

        return {
          ...asset,
          uri,
          type: "image",
          fileName: asset.fileName || asset.filename,
        };
      })
    );

    navigation.navigate("PostCreate", {
      selectedAssets,
      track,
    });
  };

  // Camera permission loading
  if (!cameraPermission) {
    return (
      <View className="flex-1 items-center justify-center bg-black px-6">
        <Text
          className="text-white/70"
          style={{ fontSize: fs(14) }}
        >
          Camera is getting ready…
        </Text>
      </View>
    );
  }

  // Camera permission denied
  if (!cameraPermission.granted) {
    return renderCameraPermission({
      isLandscape,
      fs,
      requestCameraPermission,
      closeScreen,
    });
  }

  // Post gallery
  if (postGalleryOpen) {
    const gridWidth = isLandscape
      ? contentWidth * 0.5
      : contentWidth;

    const cols = clamp(Math.floor(gridWidth / 120), 3, 6);
    const tileSize = `${100 / cols}%`;

    return renderPostGallery({
      maxContent,
      topBarH,
      setPostGalleryOpen,
      fs,
      selectedPostAsset,
      setPostEditorOpen: openPostCreate,
      isLandscape,
      height,
      contentWidth,
      galleryLoading,
      setZoomPreview,
      setMultiSelect,
      setSelectedPostAssets,
      multiSelect,
      cols,
      galleryAssets,
      loadMorePostGalleryAssets,
      galleryLoadingMore,
      tileSize,
      setSelectedMode,
      setMode,
      selectedPostAssets,
      togglePostAsset,
      zoomPreview,
    });
  }

  // Mode order
  const modeOrder =
    selectedMode === "moment"
      ? ["post", "moment", "reel"]
      : selectedMode === "post"
        ? ["moment", "post", "reel"]
        : ["post", "reel", "moment"];

  // Gallery navigation
  const openGallery = () => {
    if (selectedMode === "reel") {
      navigation.navigate("ReelUpload", { track });
    } else if (selectedMode === "moment") {
      navigation.navigate("MomentCreate", {
        initialType: "image",
        track,
      });
    } else {
      openPostGallery();
    }
  };

  const isVideoShutter = mode === "video" || recording;

  // Camera controls
  const renderControls = () =>
    captured
      ? renderCapturedActions({
          fs,
          setCaptured,
          applyCapture,
          capturedType,
        })
      : renderCaptureControls({
          ITEM,
          setCarouselWidth,
          filterScrollRef,
          recording,
          cameraOn,
          onFilterScroll,
          snapFilterScroll,
          sidePad,
          activeIndex,
          handleShutter: pressShutter,
          scrollToFilter,
          ringSize,
          swatchSize,
          shutterBorder,
          isVideoShutter,
          activeFilter,
          stopSize,
          shutterInner,
          fs,
          setFlashOn,
          setFacing,
          sideBtn,
          isTablet,
          modeOrder,
          setSelectedMode,
          setMode,
          openPostGallery,
          openGallery,
          selectedMode,
          recentGalleryPhoto,
        });

  // Preview tools
  // Only ONE Add audio button
  const previewTools = (
    <>
      {!recording && !captured && (
        <>
          {/* Flash, timer and Add audio */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 12,
              alignItems: "center",
              gap: 10,
              pointerEvents: "box-none",
            }}
          >
            <View className="flex-row gap-2">
              {/* Flash */}
              <Pressable
                onPress={() => setFlashOn((v) => !v)}
                disabled={facing !== "back"}
                accessibilityLabel="Flash"
                className={`w-11 h-11 rounded-full items-center justify-center ${
                  flashOn ? "bg-white" : "bg-black/50"
                }`}
              >
                <Ionicons
                  name={flashOn ? "flash" : "flash-off"}
                  size={19}
                  color={
                    flashOn
                      ? "#000"
                      : facing === "back"
                        ? "#fff"
                        : "#777"
                  }
                />
              </Pressable>

              {/* Timer */}
              <Pressable
                onPress={() => setTimerOn((v) => !v)}
                accessibilityLabel="3 second timer"
                className={`w-11 h-11 rounded-full items-center justify-center ${
                  timerOn ? "bg-white" : "bg-black/50"
                }`}
              >
                <Ionicons
                  name="timer-outline"
                  size={21}
                  color={timerOn ? "#000" : "#fff"}
                />
              </Pressable>
            </View>

            {/* Single Add audio button */}
            <Pressable
              onPress={() => setMusicOpen(true)}
              accessibilityLabel="Add audio"
              className="flex-row items-center rounded-full bg-black/60 px-4 py-2 max-w-[70%]"
            >
              <Ionicons
                name="musical-notes"
                size={15}
                color="#fff"
              />

              <Text
                numberOfLines={1}
                className="text-white font-semibold ml-2 flex-shrink"
                style={{ fontSize: fs(12) }}
              >
                {track ? track.title : "Add audio"}
              </Text>
            </Pressable>
          </View>

          {/* Reel length: only in Reel mode */}
          {selectedMode === "reel" && (
            <View
              style={{
                position: "absolute",
                left: 14,
                top: "42%",
              }}
            >
              <Pressable
                onPress={() =>
                  setLength((v) =>
                    v === 15 ? 30 : v === 30 ? 60 : 15
                  )
                }
                accessibilityLabel="Reel length"
                className="w-11 h-11 rounded-full bg-black/40 border border-white items-center justify-center"
              >
                <Text className="text-white font-bold text-[13px]">
                  {length}
                </Text>
              </Pressable>
            </View>
          )}
        </>
      )}
    </>
  );

  // Main camera screen
  return (
    <Animated.View
      {...backSwipe.panHandlers}
      style={[
        {
          flex: 1,
          width: "100%",
          backgroundColor: "#000",
        },
        !onBackSwipeMove && {
          transform: [{ translateX: backSwipeX }],
        },
      ]}
    >
      {renderCameraView({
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

        // IMPORTANT: Web camera callback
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
        hasMusic: !!track,
      })}

      {/* Countdown */}
      {!!count && (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: panelW,
            top: "35%",
            alignItems: "center",
            pointerEvents: "none",
          }}
        >
          <Text className="text-white font-extrabold text-[96px]">
            {count}
          </Text>
        </View>
      )}

      {/* Music picker */}
      <MusicPicker
        clip
        visible={musicOpen}
        selected={track}
        onSelect={setTrack}
        onClose={() => setMusicOpen(false)}
      />
    </Animated.View>
  );
}
