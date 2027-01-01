import { useEffect, useRef, useState } from "react";
import { View, Text, Animated, Pressable, Platform, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as MediaLibrary from "expo-media-library";
import MusicPicker from "../../components/music/MusicPicker";
import { useTrackPlayer } from "../../components/music/useTrackPlayer";
import { CLIP_SECONDS } from "../../components/music/clip";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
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
  // Set by a "+" button: { mode: "moment" | "post" | "reel" }
  openRequest,
}) {
  // Song chosen here goes along to Post, Moment or Reel.
  const [track, setTrack] = useState(null);
  const [musicOpen, setMusicOpen] = useState(false);
  const insets = useSafeAreaInsets();

  // ─── Responsive metrics ────────────────────────────────────────────
  // useWindowDimensions updates on rotation, split-screen, foldables and web resize.
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isTablet = Math.min(width, height) >= 600;
  const maxContent = isLandscape ? 1100 : 560; // cap width on tablets / desktop web
  const contentWidth = Math.min(width, maxContent);
  const padX = isTablet ? 20 : 12;
  const topBarH = isLandscape ? 48 : 56;
  const panelW = isLandscape ? clamp(Math.round(contentWidth * 0.34), 260, 360) : 0;

  // font scale: 0.9x on tiny phones up to 1.25x on tablets
  const fs = (n) => Math.round(n * clamp(Math.min(contentWidth, 560) / 390, 0.9, 1.25));

  // filter slot + shutter size scales with the screen
  const ITEM = isLandscape
    ? clamp(Math.round(height * 0.19), 56, 76)
    : clamp(Math.round(contentWidth * 0.2), 60, isTablet ? 92 : 80);
  const ringSize = Math.round(ITEM * 0.69);
  const swatchSize = Math.round(ringSize * 0.78);
  const shutterInner = Math.round(ITEM * 0.74);
  const stopSize = Math.round(ITEM * 0.44);
  const shutterBorder = clamp(Math.round(ITEM * 0.065), 3, 5);
  const sideBtn = isTablet ? 48 : 42;

  const {
    cameraPermission,
    requestCameraPermission,
    webCameraError,
    setWebCameraPermission,
    setWebCameraError,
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

  // The chosen song plays while recording and on the preview, like Instagram.
  const { play, stop } = useTrackPlayer();
  const musicOn = !!track && !musicOpen && isActive !== false && (recording || !!captured);
  useEffect(() => {
    if (!musicOn) return undefined;
    play({ ...track, clip_seconds: CLIP_SECONDS });
    return stop;
  }, [musicOn, track, play, stop]);

  // Reel length: recording stops by itself at 15, 30 or 60 seconds.
  const [length, setLength] = useState(15);
  useEffect(() => {
    if (!recording || selectedMode !== "reel") return undefined;
    const id = setTimeout(() => shutterRef.current(), length * 1000);
    return () => clearTimeout(id);
  }, [recording, selectedMode, length]);

  // 3 second self timer
  const [timerOn, setTimerOn] = useState(false);
  const [count, setCount] = useState(0);
  const shutterRef = useRef(handleShutter);
  shutterRef.current = handleShutter;
  useEffect(() => {
    if (!count) return undefined;
    const id = setTimeout(() => {
      if (count === 1) shutterRef.current();
      setCount(count - 1);
    }, 1000);
    return () => clearTimeout(id);
  }, [count]);
  useEffect(() => {
    if (isActive === false) setCount(0);
  }, [isActive]);
  const pressShutter = () => {
    if (count) setCount(0);
    else if (timerOn && !recording) setCount(3);
    else handleShutter();
  };

  // Opened from a "+" button: pick its mode and turn the camera on.
  // The mode is applied once per request, so coming back keeps the user's choice.
  const appliedRequest = useRef(null);
  useEffect(() => {
    if (!isActive || !openRequest) return;
    if (appliedRequest.current !== openRequest) {
      appliedRequest.current = openRequest;
      setSelectedMode(openRequest.mode);
      setMode(openRequest.mode === "reel" ? "video" : "photo");
      setCaptured(null);
      setPostGalleryOpen(false);
      // Browsers only open the file picker after a tap, so this is for the app.
      if (openRequest.mode === "post" && Platform.OS !== "web") openPostGallery();
    }
    setCameraOn(true);
  }, [isActive, openRequest]);

  // Gallery "Next": publish the chosen photos from the Create Post screen.
  const openPostCreate = async () => {
    const chosen = selectedPostAssets.length ? selectedPostAssets : [selectedPostAsset];
    const selectedAssets = await Promise.all(
      chosen.filter(Boolean).map(async (asset) => {
        let uri = asset.uri;
        // iOS library photos need a real file path before they can be uploaded.
        if (Platform.OS === "ios" && uri?.startsWith("ph://")) {
          uri = (await MediaLibrary.getAssetInfoAsync(asset)).localUri || uri;
        }
        return { ...asset, uri, type: "image", fileName: asset.fileName || asset.filename };
      }),
    );
    navigation.navigate("PostCreate", { selectedAssets, track });
  };

  // ─── Permission screens ────────────────────────────────────────────
  if (!cameraPermission) {
    return (
      <View className="flex-1 items-center justify-center bg-black px-6">
        <Text className="text-white/70" style={{ fontSize: fs(14) }}>
          Camera is getting ready…
        </Text>
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return renderCameraPermission({ isLandscape, fs, requestCameraPermission, closeScreen, errorMessage: webCameraError });
  }

  // ─── Post Gallery ──────────────────────────────────────────────────
  if (postGalleryOpen) {
    const gridWidth = isLandscape ? contentWidth * 0.5 : contentWidth;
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

  // ─── Main Camera UI ────────────────────────────────────────────────
  const modeOrder =
    selectedMode === "moment"
      ? ["post", "moment", "reel"]
      : selectedMode === "post"
        ? ["moment", "post", "reel"]
        : ["post", "reel", "moment"];

  const openGallery = () => {
    if (selectedMode === "reel") navigation.navigate("ReelUpload", { track });
    else if (selectedMode === "moment") {
      navigation.navigate("MomentCreate", { initialType: "image", track });
    } else openPostGallery();
  };

  const isVideoShutter = mode === "video" || recording;

  // Controls (filter carousel, shutter, mode tabs). Rendered under the frame in
  // portrait and in a side panel in landscape.
  const renderControls = () =>
    captured
      ? renderCapturedActions({ fs, setCaptured, applyCapture, capturedType })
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

  return (
    <Animated.View
      {...backSwipe.panHandlers}
      className="flex-1 bg-black"
      style={onBackSwipeMove ? undefined : { transform: [{ translateX: backSwipeX }] }}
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
        hasMusic: !!track,
      })}
      {/* Top tools, "Add audio" and the left rail */}
      {!recording && !captured && (
        <>
          <View style={{ position: "absolute", left: 0, right: panelW, top: insets.top + topBarH + 12, alignItems: "center", gap: 10, pointerEvents: "box-none" }}>
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => setFlashOn((v) => !v)}
                disabled={facing !== "back"}
                accessibilityLabel="Flash"
                className={`w-11 h-11 rounded-full items-center justify-center ${flashOn ? "bg-white" : "bg-black/50"}`}
              >
                <Ionicons name={flashOn ? "flash" : "flash-off"} size={19} color={flashOn ? "#000" : facing === "back" ? "#fff" : "#777"} />
              </Pressable>
              <Pressable
                onPress={() => setTimerOn((v) => !v)}
                accessibilityLabel="3 second timer"
                className={`w-11 h-11 rounded-full items-center justify-center ${timerOn ? "bg-white" : "bg-black/50"}`}
              >
                <Ionicons name="timer-outline" size={21} color={timerOn ? "#000" : "#fff"} />
              </Pressable>
            </View>
            <Pressable onPress={() => setMusicOpen(true)} className="flex-row items-center rounded-full bg-black/60 px-4 py-2 max-w-[70%]">
              <Ionicons name="musical-notes" size={15} color="#fff" />
              <Text numberOfLines={1} className="text-white font-semibold ml-2 flex-shrink" style={{ fontSize: fs(12) }}>
                {track ? track.title : "Add audio"}
              </Text>
            </Pressable>
          </View>
          <View style={{ position: "absolute", left: 14, top: "42%", gap: 16 }}>
            <Pressable onPress={() => setMusicOpen(true)} accessibilityLabel="Music" className="w-11 h-11 rounded-full bg-black/40 items-center justify-center">
              <Ionicons name="musical-notes-outline" size={23} color="#fff" />
            </Pressable>
            {selectedMode === "reel" && (
              <Pressable
                onPress={() => setLength((v) => (v === 15 ? 30 : v === 30 ? 60 : 15))}
                accessibilityLabel="Reel length"
                className="w-11 h-11 rounded-full bg-black/40 border border-white items-center justify-center"
              >
                <Text className="text-white font-bold text-[13px]">{length}</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
      {!!count && (
        <View style={{ position: "absolute", left: 0, right: panelW, top: "35%", alignItems: "center", pointerEvents: "none" }}>
          <Text className="text-white font-extrabold text-[96px]">{count}</Text>
        </View>
      )}
      <MusicPicker clip visible={musicOpen} selected={track} onSelect={setTrack} onClose={() => setMusicOpen(false)} />
    </Animated.View>
  );
}
