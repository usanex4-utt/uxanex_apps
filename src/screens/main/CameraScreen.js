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
    return renderCameraPermission({ isLandscape, fs, requestCameraPermission, closeScreen });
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
      {/* Left tool rail */}
      {!recording && (
        <View style={{ position: "absolute", left: padX + 16, top: insets.top + topBarH + 24, gap: 14 }}>
          {[
            { icon: "musical-notes", label: "Music", on: !!track, press: () => setMusicOpen(true) },
            { icon: "timer-outline", label: "Timer 3s", on: timerOn, press: () => setTimerOn((v) => !v) },
          ].map((b) => (
            <Pressable key={b.label} onPress={b.press} accessibilityRole="button" className="flex-row items-center">
              <View className={`w-11 h-11 rounded-full items-center justify-center ${b.on ? "bg-white" : "bg-black/50"}`}>
                <Ionicons name={b.icon} size={20} color={b.on ? "#000" : "#fff"} />
              </View>
              <Text numberOfLines={1} className="text-white font-semibold ml-2 max-w-[160px]" style={{ fontSize: fs(12) }}>
                {b.label === "Music" && track ? track.title : b.label}
              </Text>
            </Pressable>
          ))}
        </View>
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
