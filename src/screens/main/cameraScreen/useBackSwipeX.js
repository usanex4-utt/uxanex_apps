import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, PanResponder, Platform } from "react-native";
import { useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { clamp, FILTERS } from "./helpers";
import { useOnFilterScroll } from "./useOnFilterScroll";

export function useBackSwipeX({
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
}) {
  // Latest layout for the (create-once) PanResponder
  const layoutRef = useRef({});
  layoutRef.current = { width, height, isLandscape, panelW };

  const backSwipeX = useRef(new Animated.Value(0)).current;
  const closeScreen = () => {
    setCameraOn(false); // never leave the camera running behind Home
    return onClose ? onClose() : navigation.goBack();
  };
  const closeRef = useRef(closeScreen);
  closeRef.current = closeScreen;

  // Latest props for the (create-once) PanResponder
  // FIX: PanResponder is created only once, so props must be read from a ref
  const propsRef = useRef({});
  propsRef.current = { onBackSwipeMove, onBackSwipeEnd };

  // Camera ON / OFF state
  const [cameraOn, setCameraOn] = useState(isActive !== false);

  // FIX: PanResponder is created only once, so it kept seeing the very first
  // value of cameraOn (false) forever. Read the latest value from a ref instead.
  const cameraOnRef = useRef(cameraOn);
  cameraOnRef.current = cameraOn;
  const recordingRef = useRef(false);

  // On Home this screen stays mounted while hidden.
  useEffect(() => {
    // Like Instagram: the camera is on whenever this screen is showing.
    setCameraOn(isActive !== false);
  }, [isActive]);

  // ─── Swipe gestures ────────────────────────────────────────────────
  // Right → Left  = close the camera
  // Gestures that start over the controls area are ignored so the filter
  // carousel can scroll horizontally.
  const snapBack = () => {
    Animated.spring(backSwipeX, { toValue: 0, useNativeDriver: true }).start();
    propsRef.current.onBackSwipeEnd?.(false);
  };

  const backSwipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (event, g) => {
        if (recordingRef.current) return false;
        const L = layoutRef.current;
        // g.x0 / g.y0 are still 0 here, so work out where the touch began.
        const inControls = L.isLandscape
          ? event.nativeEvent.pageX - g.dx > L.width - L.panelW
          : event.nativeEvent.pageY - g.dy > L.height * 0.72;
        if (inControls) return false;
        return Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.25;
      },

      onPanResponderTerminationRequest: () => false,

      onPanResponderMove: (_, g) => {
        // The screen only follows the finger when the swipe would close it.
        if (g.dx > 0) return;
        backSwipeX.setValue(g.dx);
        propsRef.current.onBackSwipeMove?.(g.dx);
      },

      onPanResponderRelease: (_, g) => {
        const w = layoutRef.current.width;
        const left = g.dx < -w * 0.12 || (g.dx < -20 && g.vx < -0.3);

        if (left) {
          const { onBackSwipeEnd } = propsRef.current;
          if (onBackSwipeEnd) onBackSwipeEnd(true);
          Animated.spring(backSwipeX, {
            toValue: -w,
            useNativeDriver: true,
            damping: 24,
            stiffness: 190,
            mass: 0.8,
          }).start(({ finished }) => {
            if (finished && !onBackSwipeEnd) closeRef.current();
          });
          return;
        }

        snapBack();
      },

      onPanResponderTerminate: snapBack,
    }),
  ).current;

  const cameraRef = useRef(null);
  const webVideoRef = useRef(null);
  const webStreamRef = useRef(null);

  // The web video node can mount after getUserMedia resolves (and can be
  // recreated by the capture UI). Always attach the current stream on ref.
  const attachWebVideo = useCallback((node) => {
    webVideoRef.current = node;
    if (!node) return;
    const stream = webStreamRef.current;
    if (stream && node.srcObject !== stream) {
      node.srcObject = stream;
      node.play?.().catch((error) => {
        console.warn("[UtaNexa Camera] Video preview could not start:", error);
      });
    }
  }, []);
  const webRecorderRef = useRef(null);
  const webChunksRef = useRef([]);
  const filterScrollRef = useRef(null);

  const [nativeCameraPermission, requestNativeCameraPermission] = useCameraPermissions();
  // Browser camera access is controlled by getUserMedia, not Expo's native
  // permission module.
  const [webCameraPermission, setWebCameraPermission] = useState(
    Platform.OS === "web" ? { granted: true, canAskAgain: true } : null,
  );
  const [webCameraError, setWebCameraError] = useState("");
  const cameraPermission =
    Platform.OS === "web" ? webCameraPermission : nativeCameraPermission;
  const requestCameraPermission = useCallback(async () => {
    if (Platform.OS !== "web") return requestNativeCameraPermission();
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera access requires HTTPS and a browser that supports getUserMedia.");
      }
      const probe = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      probe.getTracks().forEach((track) => track.stop());
      setWebCameraError("");
      setWebCameraPermission({ granted: true, canAskAgain: true });
      return { granted: true };
    } catch (error) {
      setWebCameraError(error?.message || "The browser could not access your camera.");
      setWebCameraPermission({ granted: false, canAskAgain: true });
      return { granted: false, canAskAgain: true };
    }
  }, [requestNativeCameraPermission]);
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  const [facing, setFacing] = useState("back");
  const [flashOn, setFlashOn] = useState(false);
  const [mode, setMode] = useState("photo");
  const [selectedMode, setSelectedMode] = useState("moment");
  const [recording, setRecording] = useState(false);
  recordingRef.current = recording;
  const [captured, setCaptured] = useState(null);
  const [capturedType, setCapturedType] = useState("image");
  const [recentGalleryPhoto, setRecentGalleryPhoto] = useState(null);
  const [postGalleryOpen, setPostGalleryOpen] = useState(false);
  const [postEditorOpen, setPostEditorOpen] = useState(false);
  const [postCaption, setPostCaption] = useState("");
  const [galleryAssets, setGalleryAssets] = useState([]);
  const [selectedPostAsset, setSelectedPostAsset] = useState(null);
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedPostAssets, setSelectedPostAssets] = useState([]);
  const [zoomPreview, setZoomPreview] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryHasNextPage, setGalleryHasNextPage] = useState(false);
  const [galleryEndCursor, setGalleryEndCursor] = useState(null);
  const [galleryLoadingMore, setGalleryLoadingMore] = useState(false);
  const [filterId, setFilterId] = useState("normal");
  const [carouselWidth, setCarouselWidth] = useState(
    isLandscape ? panelW : contentWidth - padX * 2,
  );
  // size of the area available for the camera frame
  const [frameArea, setFrameArea] = useState({ w: 0, h: 0 });

  const activeIndex = Math.max(
    0,
    FILTERS.findIndex((item) => item.id === filterId),
  );
  const activeFilter = FILTERS[activeIndex] || FILTERS[0];
  const sidePad = Math.max(0, (carouselWidth - ITEM) / 2);

  // Camera frame: always 3:4 and always fits the available space
  const FRAME_PAD = 8;
  const availW = Math.max(0, frameArea.w - FRAME_PAD * 2);
  const availH = Math.max(0, frameArea.h - FRAME_PAD * 2);
  const frameW = Math.min(availW, (availH * 3) / 4);
  const frameH = (frameW * 4) / 3;
  const frameReady = frameArea.w > 0 && frameArea.h > 0;
  const frameRadius = clamp(Math.round(frameW * 0.075), 18, 32);

  const scrollToFilter = (index, animated = true) => {
    filterScrollRef.current?.scrollTo({ x: index * ITEM, y: 0, animated });
  };

  const {
    loadMorePostGalleryAssets,
    togglePostAsset,
    onFilterScroll,
    snapFilterScroll,
    handleShutter,
    openPostGallery,
  } = useOnFilterScroll({
    ITEM,
    setFilterId,
    scrollToFilter,
    activeIndex,
    carouselWidth,
    captured,
    isLandscape,
    setRecentGalleryPhoto,
    webStreamRef,
    flashOn,
    facing,
    cameraPermission,
    setWebCameraPermission,
    setWebCameraError,
    cameraOn,
    webVideoRef,
    setSelectedPostAsset,
    setSelectedPostAssets,
    setMultiSelect,
    setPostGalleryOpen,
    setGalleryLoading,
    setGalleryAssets,
    setGalleryHasNextPage,
    setGalleryEndCursor,
    galleryHasNextPage,
    galleryEndCursor,
    galleryLoadingMore,
    setGalleryLoadingMore,
    multiSelect,
    activeFilter,
    setCaptured,
    setCapturedType,
    cameraRef,
    webChunksRef,
    webRecorderRef,
    setRecording,
    micPermission,
    requestMicPermission,
    mode,
    recording,
  });

  // (renamed from useCapture – it is not a hook)
  const applyCapture = (destination) => {
    if (!captured?.uri) return;
    const asset = {
      ...captured,
      uri: captured.uri,
      type: capturedType,
      filter: activeFilter.id,
      filterCss: activeFilter.css,
      mimeType: captured?.mimeType || (capturedType === "video" ? "video/mp4" : "image/jpeg"),
      fileName:
        captured?.fileName ||
        (capturedType === "video" ? "utanexa-camera-video.mp4" : "utanexa-camera-photo.jpg"),
    };
    setCaptured(null);
    if (destination === "post") {
      navigation.navigate("PostCreate", { selectedAssets: [asset], track });
    } else if (destination === "reel") {
      navigation.navigate("ReelUpload", { selectedAsset: asset, track });
    } else {
      navigation.navigate("MomentCreate", {
        track,
        initialType: capturedType === "video" ? "video" : "image",
        selectedAsset: asset,
      });
    }
  };

  return {
    cameraPermission,
    requestCameraPermission,
    webCameraError,
    setWebCameraPermission,
    setWebCameraError,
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
    attachWebVideo,
    facing,
    cameraRef,
    flashOn,
  };
}
