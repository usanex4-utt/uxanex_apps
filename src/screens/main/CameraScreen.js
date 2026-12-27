import { View, Text, Animated, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView } from "expo-camera";
import { Video } from "expo-av";
import { cssInterop } from "nativewind";
import { clamp } from "./cameraScreen/helpers";
import { renderCameraView } from "./cameraScreen/renderCameraView";
import { renderPostGallery } from "./cameraScreen/renderPostGallery";
import { renderPostComposer } from "./cameraScreen/renderPostComposer";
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
}) {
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
    setPostEditorOpen,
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
    postEditorOpen,
    postCaption,
    setPostCaption,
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
    contentWidth,
    padX,
    ITEM,
  });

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
      setPostEditorOpen,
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

  // ─── Post Editor ───────────────────────────────────────────────────
  if (postEditorOpen) {
    const chosenAssets = selectedPostAssets.length
      ? selectedPostAssets
      : selectedPostAsset
        ? [selectedPostAsset]
        : [];

    return renderPostComposer({
      maxContent,
      topBarH,
      setPostEditorOpen,
      setPostGalleryOpen,
      fs,
      isLandscape,
      chosenAssets,
      postCaption,
      setPostCaption,
    });
  }

  // ─── Main Camera UI ────────────────────────────────────────────────
  const modeOrder =
    selectedMode === "moment"
      ? ["post", "moment", "reel"]
      : selectedMode === "post"
        ? ["moment", "post", "reel"]
        : ["post", "reel", "moment"];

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
          handleShutter,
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
      })}
    </Animated.View>
  );
}
