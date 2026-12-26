import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  FlatList,
  Alert,
  Platform,
  Animated,
  PanResponder,
  StyleSheet,
  useWindowDimensions,
  AppState,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { Video, ResizeMode } from "expo-av";
import { cssInterop } from "nativewind";

// NativeWind support
cssInterop(SafeAreaView, { className: "style" });
cssInterop(CameraView, { className: "style" });
cssInterop(Video, { className: "style" });

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const FILTERS = [
  { id: "normal", name: "Normal", overlay: "", css: "none", swatch: "bg-neutral-600", inner: "bg-white" },
  { id: "warm", name: "Warm", overlay: "bg-orange-500/20", css: "sepia(0.35) saturate(1.3) brightness(1.05)", swatch: "bg-orange-400", inner: "bg-orange-400" },
  { id: "cool", name: "Cool", overlay: "bg-sky-500/20", css: "hue-rotate(15deg) saturate(1.1) contrast(1.05)", swatch: "bg-sky-400", inner: "bg-sky-400" },
  { id: "vintage", name: "Vintage", overlay: "bg-amber-700/30", css: "sepia(0.7) contrast(0.9) brightness(1.05)", swatch: "bg-amber-700", inner: "bg-amber-700" },
  { id: "noir", name: "Noir", overlay: "bg-black/35", css: "grayscale(1) contrast(1.2)", swatch: "bg-neutral-300", inner: "bg-neutral-300" },
  { id: "fade", name: "Fade", overlay: "bg-white/20", css: "contrast(0.85) brightness(1.1) saturate(0.8)", swatch: "bg-slate-300", inner: "bg-slate-300" },
  { id: "rose", name: "Rose", overlay: "bg-pink-500/20", css: "saturate(1.3) hue-rotate(-10deg)", swatch: "bg-pink-400", inner: "bg-pink-400" },
  { id: "vivid", name: "Vivid", overlay: "bg-fuchsia-500/10", css: "saturate(1.8) contrast(1.1)", swatch: "bg-fuchsia-500", inner: "bg-fuchsia-500" },
  { id: "mint", name: "Mint", overlay: "bg-emerald-400/20", css: "hue-rotate(40deg) saturate(1.2)", swatch: "bg-emerald-400", inner: "bg-emerald-400" },
  { id: "dusk", name: "Dusk", overlay: "bg-violet-600/25", css: "hue-rotate(-30deg) saturate(1.2) brightness(0.95)", swatch: "bg-violet-500", inner: "bg-violet-500" },
];

/* Press scale animation */
function AnimatedPressable({ children, className = "", wrapperClassName = "", style, onPress, onPressIn, onPressOut, disabled }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => {
    Animated.spring(scale, { toValue: 1.12, useNativeDriver: true, speed: 35, bounciness: 7 }).start();
    onPressIn?.();
  };
  const pressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 28, bounciness: 5 }).start();
    onPressOut?.();
  };
  return (
    <Animated.View className={wrapperClassName} style={{ transform: [{ scale }] }}>
      <Pressable
        className={className}
        style={style}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={disabled}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export default function CameraScreen({ navigation, isActive, onClose, onBackSwipeMove, onBackSwipeEnd }) {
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
  const [cameraOn, setCameraOn] = useState(false);

  // FIX: PanResponder is created only once, so it kept seeing the very first
  // value of cameraOn (false) forever. Read the latest value from a ref instead.
  const cameraOnRef = useRef(cameraOn);
  cameraOnRef.current = cameraOn;
  const recordingRef = useRef(false);

  // On Home this screen stays mounted while hidden.
  useEffect(() => {
    if (isActive === false) setCameraOn(false);
  }, [isActive]);

  // ─── Swipe gestures ────────────────────────────────────────────────
  // Left → Right  = Camera ON
  // Right → Left  = Camera OFF, and when already off, close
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
        if (cameraOnRef.current || g.dx > 0) return;
        backSwipeX.setValue(g.dx);
        propsRef.current.onBackSwipeMove?.(g.dx);
      },

      onPanResponderRelease: (_, g) => {
        const w = layoutRef.current.width;
        const right = g.dx > w * 0.12 || (g.dx > 20 && g.vx > 0.3);
        const left = g.dx < -w * 0.12 || (g.dx < -20 && g.vx < -0.3);

        if (right && !cameraOnRef.current) {
          setCameraOn(true);
        } else if (left && cameraOnRef.current) {
          setCameraOn(false);
        } else if (left) {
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
    })
  ).current;

  const cameraRef = useRef(null);
  const webVideoRef = useRef(null);
  const webStreamRef = useRef(null);
  const webRecorderRef = useRef(null);
  const webChunksRef = useRef([]);
  const filterScrollRef = useRef(null);

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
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
    isLandscape ? panelW : contentWidth - padX * 2
  );
  // size of the area available for the camera frame
  const [frameArea, setFrameArea] = useState({ w: 0, h: 0 });

  const activeIndex = Math.max(0, FILTERS.findIndex((item) => item.id === filterId));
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

  const onFilterScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.min(FILTERS.length - 1, Math.max(0, Math.round(x / ITEM)));
    const next = FILTERS[index].id;
    setFilterId((current) => (current === next ? current : next));
  };

  const snapFilterScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.min(FILTERS.length - 1, Math.max(0, Math.round(x / ITEM)));
    if (Math.abs(x - index * ITEM) > 1) scrollToFilter(index);
  };

  // Re-centre the carousel when size / orientation changes
  useEffect(() => {
    const id = setTimeout(() => scrollToFilter(activeIndex, false), 0);
    return () => clearTimeout(id);
  }, [carouselWidth, captured, ITEM, isLandscape]);

  // Recent gallery photo
  useEffect(() => {
    if (Platform.OS === "web") {
      try {
        const savedPhoto = window.localStorage.getItem("utanexa_camera_recent_photo");
        if (savedPhoto) setRecentGalleryPhoto(savedPhoto);
      } catch (_) { }
      return;
    }
    let active = true;
    const loadRecentGalleryPhoto = async () => {
      try {
        const permission = await MediaLibrary.getPermissionsAsync();
        if (!permission.granted || !active) return;
        const result = await MediaLibrary.getAssetsAsync({
          first: 1,
          mediaType: MediaLibrary.MediaType.photo,
          sortBy: [[MediaLibrary.SortBy.creationTime, false]],
        });
        if (active) setRecentGalleryPhoto(result.assets?.[0]?.uri || null);
      } catch (_) { }
    };
    loadRecentGalleryPhoto();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") loadRecentGalleryPhoto();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  // Torch on web
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const track = webStreamRef.current?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) return;
    track.applyConstraints({ advanced: [{ torch: flashOn && facing === "back" }] }).catch(() => { });
  }, [flashOn, facing]);

  // Browser camera stream – only when cameraOn is true
  useEffect(() => {
    if (Platform.OS !== "web" || !cameraPermission?.granted || captured || !cameraOn) {
      if (Platform.OS === "web" && webStreamRef.current) {
        webStreamRef.current.getTracks().forEach((t) => t.stop());
        webStreamRef.current = null;
        if (webVideoRef.current) webVideoRef.current.srcObject = null;
      }
      return;
    }

    let cancelled = false;
    const startBrowserCamera = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((d) => d.kind === "videoinput");
        const wanted = facing === "back"
          ? /(back|rear|environment|world)/i
          : /(front|user|selfie|facetime)/i;
        const device = cameras.find((item) => wanted.test(item.label));
        const video = device
          ? { deviceId: { exact: device.deviceId } }
          : { facingMode: { exact: facing === "back" ? "environment" : "user" } };

        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
        } catch (_) {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing === "back" ? "environment" : "user" },
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        webStreamRef.current?.getTracks().forEach((t) => t.stop());
        webStreamRef.current = stream;
        if (webVideoRef.current) {
          webVideoRef.current.srcObject = stream;
          await webVideoRef.current.play().catch(() => { });
        }
      } catch (error) {
        if (!cancelled) Alert.alert("Camera unavailable", error?.message || "Please allow camera access and try again.");
      }
    };

    startBrowserCamera();
    return () => {
      cancelled = true;
      webStreamRef.current?.getTracks().forEach((t) => t.stop());
      webStreamRef.current = null;
    };
  }, [facing, cameraPermission?.granted, captured, cameraOn]);

  // ─── Gallery helpers ───────────────────────────────────────────────
  const openPostGallery = async () => {
    setSelectedPostAsset(null);
    setSelectedPostAssets([]);
    setMultiSelect(false);
    setPostGalleryOpen(true);

    if (Platform.OS === "web") {
      setGalleryLoading(true);
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsMultipleSelection: true,
          quality: 0.9,
        });
        if (!result.canceled && result.assets?.length) {
          setGalleryAssets(result.assets);
          setSelectedPostAsset(result.assets[0]);
          setSelectedPostAssets([result.assets[0]]);
        } else {
          setPostGalleryOpen(false);
        }
      } catch (error) {
        Alert.alert("Gallery unavailable", error?.message || "Please try again.");
        setPostGalleryOpen(false);
      } finally {
        setGalleryLoading(false);
      }
      return;
    }

    setGalleryLoading(true);
    try {
      const permission = await MediaLibrary.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Gallery permission", "Allow photo access to choose a post.");
        setPostGalleryOpen(false);
        return;
      }
      const result = await MediaLibrary.getAssetsAsync({
        first: 100,
        mediaType: MediaLibrary.MediaType.photo,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      setGalleryAssets(result.assets || []);
      setGalleryHasNextPage(!!result.hasNextPage);
      setGalleryEndCursor(result.endCursor || null);
      if (result.assets?.[0]) {
        setSelectedPostAsset(result.assets[0]);
        setSelectedPostAssets([result.assets[0]]);
      }
    } catch (error) {
      Alert.alert("Gallery unavailable", error?.message || "Please try again.");
      setPostGalleryOpen(false);
    } finally {
      setGalleryLoading(false);
    }
  };

  const loadMorePostGalleryAssets = async () => {
    if (Platform.OS === "web" || !galleryHasNextPage || !galleryEndCursor || galleryLoadingMore) return;
    setGalleryLoadingMore(true);
    try {
      const result = await MediaLibrary.getAssetsAsync({
        first: 100,
        after: galleryEndCursor,
        mediaType: MediaLibrary.MediaType.photo,
        sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      });
      setGalleryAssets((current) => {
        const known = new Set(current.map((item) => item.id || item.uri));
        return [...current, ...(result.assets || []).filter((item) => !known.has(item.id || item.uri))];
      });
      setGalleryHasNextPage(!!result.hasNextPage);
      setGalleryEndCursor(result.endCursor || null);
    } catch (error) {
      Alert.alert("Gallery", error?.message || "Could not load more photos.");
    } finally {
      setGalleryLoadingMore(false);
    }
  };

  const togglePostAsset = (asset) => {
    setSelectedPostAsset(asset);
    if (multiSelect) {
      setSelectedPostAssets((current) => {
        const exists = current.some((item) => item.id === asset.id || item.uri === asset.uri);
        return exists
          ? current.filter((item) => item.id !== asset.id && item.uri !== asset.uri)
          : [...current, asset];
      });
    } else {
      setSelectedPostAssets([asset]);
    }
  };

  // ─── Capture helpers ───────────────────────────────────────────────
  const takePhoto = async () => {
    try {
      if (Platform.OS === "web") {
        const video = webVideoRef.current;
        if (!video || !video.videoWidth) throw new Error("Camera is not ready yet.");
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        ctx.filter = activeFilter.css;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const photoUri = canvas.toDataURL("image/jpeg", 0.9);
        setCaptured({ uri: photoUri });
        setCapturedType("image");
        return;
      }
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.9 });
      if (photo?.uri) {
        setCaptured(photo);
        setCapturedType("image");
      }
    } catch (error) {
      Alert.alert("Camera error", error?.message || "Could not take photo.");
    }
  };

  const startVideo = async () => {
    try {
      if (Platform.OS === "web") {
        const stream = webStreamRef.current;
        if (!stream) throw new Error("Camera is not ready yet.");
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recordingStream = new MediaStream([
          ...stream.getVideoTracks(),
          ...audioStream.getAudioTracks(),
        ]);
        const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
          ? "video/webm;codecs=vp8,opus"
          : "video/webm";
        const recorder = new MediaRecorder(recordingStream, { mimeType });
        webChunksRef.current = [];
        recorder.ondataavailable = (event) => {
          if (event.data?.size) webChunksRef.current.push(event.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(webChunksRef.current, { type: mimeType });
          setCaptured({
            uri: URL.createObjectURL(blob),
            mimeType,
            fileName: "utanexa-camera-video.webm",
          });
          setCapturedType("video");
          audioStream.getTracks().forEach((t) => t.stop());
        };
        webRecorderRef.current = recorder;
        recorder.start();
        setRecording(true);
        return;
      }

      if (!micPermission?.granted) {
        const permission = await requestMicPermission();
        if (!permission.granted) {
          Alert.alert("Microphone permission", "Allow microphone access to record video with sound.");
          return;
        }
      }
      setRecording(true);
      const video = await cameraRef.current?.recordAsync({ maxDuration: 300 });
      if (video?.uri) {
        setCaptured({ ...video, type: "video", duration: 0 });
        setCapturedType("video");
      }
    } catch (error) {
      Alert.alert("Video error", error?.message || "Could not record video.");
    } finally {
      // On web the recorder keeps running after startVideo returns,
      // so only reset here for native (web is reset in stopVideo)
      if (Platform.OS !== "web") setRecording(false);
    }
  };

  const stopVideo = () => {
    if (Platform.OS === "web") {
      if (webRecorderRef.current?.state === "recording") webRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    cameraRef.current?.stopRecording();
  };

  const handleShutter = () => {
    if (mode === "photo") takePhoto();
    else if (recording) stopVideo();
    else startVideo();
  };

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
      fileName: captured?.fileName || (capturedType === "video" ? "utanexa-camera-video.mp4" : "utanexa-camera-photo.jpg"),
    };
    setCaptured(null);
    if (destination === "reel") {
      navigation.navigate("ReelUpload", { selectedAsset: asset });
    } else {
      navigation.navigate("MomentCreate", {
        initialType: capturedType === "video" ? "video" : "image",
        selectedAsset: asset,
      });
    }
  };

  // ─── Permission screens ────────────────────────────────────────────
  if (!cameraPermission) {
    return (
      <View className="flex-1 items-center justify-center bg-black px-6">
        <Text className="text-white/70" style={{ fontSize: fs(14) }}>Camera is getting ready…</Text>
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-black px-8">
        <View
          className="items-center justify-center rounded-full border border-white/10 bg-white/5"
          style={{ width: isLandscape ? 72 : 96, height: isLandscape ? 72 : 96 }}
        >
          <Ionicons name="camera-outline" size={isLandscape ? 32 : 42} color="#fff" />
        </View>
        <Text
          className="mt-5 text-center text-white/90"
          style={{ fontSize: fs(15), lineHeight: fs(24), maxWidth: 320 }}
        >
          Allow camera access to use UtaNexa Camera.
        </Text>
        <AnimatedPressable
          className="mt-6 rounded-full bg-[#168CFF] px-8 py-3.5"
          onPress={requestCameraPermission}
        >
          <Text className="font-bold text-white" style={{ fontSize: fs(16) }}>Allow Camera</Text>
        </AnimatedPressable>
        <AnimatedPressable className="mt-3 p-3" onPress={closeScreen}>
          <Text className="font-medium text-white/50" style={{ fontSize: fs(14) }}>Go Back</Text>
        </AnimatedPressable>
      </SafeAreaView>
    );
  }

  // ─── Post Gallery ──────────────────────────────────────────────────
  if (postGalleryOpen) {
    const gridWidth = isLandscape ? contentWidth * 0.5 : contentWidth;
    const cols = clamp(Math.floor(gridWidth / 120), 3, 6);
    const tileSize = `${100 / cols}%`;

    return (
      <View className="flex-1 items-center bg-black">
        <SafeAreaView
          className="flex-1 bg-black"
          style={{ width: "100%", maxWidth: maxContent }}
          edges={["top", "bottom", "left", "right"]}
        >
          <View className="h-14 flex-row items-center justify-between px-3" style={{ height: topBarH }}>
            <Pressable onPress={() => setPostGalleryOpen(false)} className="h-11 w-11 items-start justify-center">
              <Ionicons name="close" size={26} color="#fff" />
            </Pressable>
            <Text className="font-bold text-white" style={{ fontSize: fs(17) }}>New post</Text>
            <Pressable
              onPress={() => {
                if (!selectedPostAsset) return;
                setPostGalleryOpen(false);
                setPostEditorOpen(true);
              }}
              disabled={!selectedPostAsset}
              className="min-w-[54px] items-end py-2.5"
            >
              <Text
                className={`font-bold text-[#168CFF] ${!selectedPostAsset ? "opacity-40" : ""}`}
                style={{ fontSize: fs(16) }}
              >
                Next
              </Text>
            </Pressable>
          </View>

          <View style={{ flex: 1, flexDirection: isLandscape ? "row" : "column" }}>
            {/* Preview */}
            <View
              className="mx-3 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black"
              style={
                isLandscape
                  ? { flex: 1, marginBottom: 8 }
                  : { height: Math.min(height * 0.42, contentWidth - 24) }
              }
            >
              {selectedPostAsset?.uri ? (
                <Image source={{ uri: selectedPostAsset.uri }} className="h-full w-full" resizeMode="contain" />
              ) : (
                <View className="flex-1 items-center justify-center">
                  <Ionicons name="image-outline" size={40} color="#666" />
                  <Text className="mt-2 text-xs text-neutral-500">
                    {galleryLoading ? "Loading photos…" : "No photos found"}
                  </Text>
                </View>
              )}
              <Pressable
                onPress={() => setZoomPreview(true)}
                className="absolute bottom-3.5 right-3.5 h-10 w-10 items-center justify-center rounded-full bg-black/60"
              >
                <Ionicons name="expand-outline" size={18} color="#fff" />
              </Pressable>
            </View>

            {/* Grid */}
            <View style={{ flex: 1 }}>
              <View className="h-12 flex-row items-center justify-between px-4">
                <Pressable className="flex-row items-center gap-1.5">
                  <Text className="font-bold text-white" style={{ fontSize: fs(14) }}>Recent</Text>
                  <Ionicons name="chevron-down" size={15} color="#fff" />
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMultiSelect((v) => !v);
                    setSelectedPostAssets(selectedPostAsset ? [selectedPostAsset] : []);
                  }}
                >
                  <Text className="font-semibold text-white" style={{ fontSize: fs(14) }}>
                    {multiSelect ? "Done" : "Select"}
                  </Text>
                </Pressable>
              </View>

              <FlatList
                key={`cols-${cols}`}
                className="flex-1 px-3"
                data={[{ id: "__camera_tile__" }, ...galleryAssets]}
                numColumns={cols}
                keyExtractor={(item, index) => item.id || item.uri || String(index)}
                onEndReached={loadMorePostGalleryAssets}
                onEndReachedThreshold={0.6}
                ListFooterComponent={
                  galleryLoadingMore ? (
                    <Text className="p-3.5 text-center text-xs text-neutral-400">Loading more photos…</Text>
                  ) : null
                }
                renderItem={({ item }) => {
                  if (item.id === "__camera_tile__") {
                    return (
                      <View style={{ width: tileSize, aspectRatio: 1, padding: 2 }}>
                        <Pressable
                          className="h-full w-full items-center justify-center rounded-xl border border-white/10 bg-white/5"
                          onPress={() => {
                            setPostGalleryOpen(false);
                            setSelectedMode("post");
                            setMode("photo");
                          }}
                        >
                          <Ionicons name="camera-outline" size={26} color="#fff" />
                          <Text className="mt-1 text-xs text-white">Camera</Text>
                        </Pressable>
                      </View>
                    );
                  }
                  const selected = selectedPostAssets.some(
                    (a) => a.id === item.id || a.uri === item.uri
                  );
                  return (
                    <Pressable style={{ width: tileSize, aspectRatio: 1, padding: 2 }} onPress={() => togglePostAsset(item)}>
                      <Image source={{ uri: item.uri }} className="h-full w-full rounded-xl bg-neutral-900" />
                      {selected && (
                        <View className="absolute right-2.5 top-2.5 h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-white bg-[#168CFF]">
                          <Ionicons name="checkmark" size={13} color="#fff" />
                        </View>
                      )}
                    </Pressable>
                  );
                }}
              />
            </View>
          </View>
        </SafeAreaView>

        {zoomPreview && (
          <Pressable className="absolute top-0 right-0 bottom-0 left-0 z-20 items-center justify-center bg-black" onPress={() => setZoomPreview(false)}>
            <Pressable className="absolute right-4 top-12 z-[21] h-11 w-11 items-center justify-center" onPress={() => setZoomPreview(false)}>
              <Ionicons name="close" size={26} color="#fff" />
            </Pressable>
            {selectedPostAsset?.uri && (
              <Image source={{ uri: selectedPostAsset.uri }} className="h-full w-full" resizeMode="contain" />
            )}
          </Pressable>
        )}
      </View>
    );
  }

  // ─── Post Editor ───────────────────────────────────────────────────
  if (postEditorOpen) {
    const chosenAssets = selectedPostAssets.length
      ? selectedPostAssets
      : selectedPostAsset
        ? [selectedPostAsset]
        : [];

    return (
      <View className="flex-1 items-center bg-black">
        <SafeAreaView
          className="flex-1 bg-black"
          style={{ width: "100%", maxWidth: maxContent }}
          edges={["top", "bottom", "left", "right"]}
        >
          <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View className="flex-row items-center justify-between px-3" style={{ height: topBarH }}>
              <Pressable
                onPress={() => {
                  setPostEditorOpen(false);
                  setPostGalleryOpen(true);
                }}
                className="h-11 w-11 items-start justify-center"
              >
                <Ionicons name="arrow-back" size={23} color="#fff" />
              </Pressable>
              <Text className="font-bold text-white" style={{ fontSize: fs(17) }}>New post</Text>
              <View className="w-[54px]" />
            </View>

            <ScrollView
              className="flex-1"
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={{ flex: 1, flexDirection: isLandscape ? "row" : "column" }}>
                {/* Preview + thumbnails */}
                <View style={{ flex: 1, minHeight: isLandscape ? 200 : 220 }}>
                  <View className="mx-3 flex-1 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black">
                    {chosenAssets.length > 0 && (
                      <Image source={{ uri: chosenAssets[0].uri }} className="h-full w-full" resizeMode="contain" />
                    )}
                    {chosenAssets.length > 1 && (
                      <View className="absolute bottom-3.5 right-3.5 rounded-2xl bg-black/65 px-2.5 py-1.5">
                        <Text className="text-xs font-bold text-white">1 / {chosenAssets.length}</Text>
                      </View>
                    )}
                  </View>

                  {chosenAssets.length > 1 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={{ maxHeight: 82, flexGrow: 0 }}
                      contentContainerStyle={{ gap: 8, padding: 10 }}
                    >
                      {chosenAssets.map((asset, index) => (
                        <Image
                          key={asset.id || asset.uri || index}
                          source={{ uri: asset.uri }}
                          className="h-[62px] w-[62px] rounded-lg"
                        />
                      ))}
                    </ScrollView>
                  )}
                </View>

                {/* Caption */}
                <View style={{ width: isLandscape ? "45%" : "100%" }}>
                  <View className="mx-3 mt-3 min-h-[120px] rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5">
                    <TextInput
                      value={postCaption}
                      onChangeText={setPostCaption}
                      placeholder="Write a caption..."
                      placeholderTextColor="#858585"
                      multiline
                      maxLength={50}
                      className="min-h-[82px] text-white"
                      style={{ textAlignVertical: "top", fontSize: fs(15) }}
                    />
                    <Text className="text-right text-[11px] text-neutral-500">{postCaption.length}/50</Text>
                  </View>

                  <View className="flex-row items-start gap-2 px-4 py-3.5">
                    <Ionicons name="information-circle-outline" size={16} color="#9aa0a6" />
                    <Text className="flex-1 text-[#9aa0a6]" style={{ fontSize: fs(12), lineHeight: fs(18) }}>
                      Photo selection and caption are ready. Post publishing is not connected yet.
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    );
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
    captured ? (
      <>
        <Text className="mb-3.5 text-center font-bold text-white" style={{ fontSize: fs(13) }}>
          Your capture is ready
        </Text>
        <View className="flex-row flex-wrap items-center justify-center gap-2.5">
          <AnimatedPressable
            className="flex-row items-center gap-1.5 rounded-full bg-[#30343a] px-4 py-3"
            onPress={() => setCaptured(null)}
          >
            <Ionicons name="refresh" size={16} color="#fff" />
            <Text className="font-extrabold text-white" style={{ fontSize: fs(13) }}>Retake</Text>
          </AnimatedPressable>

          <AnimatedPressable
            className="flex-row items-center gap-1.5 rounded-full bg-[#168CFF] px-4 py-3"
            onPress={() => applyCapture("moment")}
          >
            <Ionicons name="add-circle-outline" size={16} color="#fff" />
            <Text className="font-extrabold text-white" style={{ fontSize: fs(13) }}>Moment</Text>
          </AnimatedPressable>

          {capturedType === "video" && (
            <AnimatedPressable
              className="flex-row items-center gap-1.5 rounded-full bg-[#168CFF] px-4 py-3"
              onPress={() => applyCapture("reel")}
            >
              <Ionicons name="play-circle-outline" size={16} color="#fff" />
              <Text className="font-extrabold text-white" style={{ fontSize: fs(13) }}>Reel</Text>
            </AnimatedPressable>
          )}
        </View>
      </>
    ) : (
      <>
        {/* Filter carousel + shutter */}
        <View
          className="w-full items-center justify-center"
          style={{ height: ITEM + 6 }}
          onLayout={(e) => setCarouselWidth(e.nativeEvent.layout.width)}
        >
          <ScrollView
            ref={filterScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            scrollEnabled={!recording && cameraOn}
            snapToInterval={ITEM}
            snapToAlignment="start"
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={onFilterScroll}
            onScrollEndDrag={snapFilterScroll}
            onMomentumScrollEnd={snapFilterScroll}
            contentContainerStyle={{ paddingHorizontal: sidePad, alignItems: "center" }}
            style={{ width: "100%", height: ITEM + 6 }}
          >
            {FILTERS.map((item, index) => {
              const isCenter = index === activeIndex;
              return (
                <Pressable
                  key={item.id}
                  style={{ width: ITEM, height: ITEM }}
                  className="items-center justify-center"
                  onPress={() => (isCenter ? handleShutter() : scrollToFilter(index))}
                  disabled={!cameraOn}
                >
                  <View
                    className={`items-center justify-center rounded-full border-2 border-white/30 ${isCenter ? "opacity-0" : "opacity-100"
                      }`}
                    style={{ width: ringSize, height: ringSize }}
                  >
                    <View
                      className={`rounded-full ${item.swatch}`}
                      style={{ width: swatchSize, height: swatchSize }}
                    />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Fixed shutter */}
          <View
            pointerEvents="none"
            className={`absolute items-center justify-center rounded-full ${recording ? "border-[#ff4057]" : "border-white"
              }`}
            style={{ width: ITEM, height: ITEM, borderWidth: shutterBorder }}
          >
            <View
              className={
                isVideoShutter
                  ? "rounded-xl bg-[#ff4057]"
                  : `rounded-full ${activeFilter.inner}`
              }
              style={
                isVideoShutter
                  ? { width: stopSize, height: stopSize }
                  : { width: shutterInner, height: shutterInner }
              }
            />
          </View>
        </View>

        <Text
          className="mb-2 mt-1 text-center font-bold tracking-wide text-white/70"
          style={{ fontSize: fs(11) }}
        >
          {activeFilter.name}
        </Text>

        {/* Bottom row */}
        <View className="mb-2 flex-row items-center justify-between">
          <AnimatedPressable
            onPress={() => {
              setFlashOn(false);
              setFacing((c) => (c === "back" ? "front" : "back"));
            }}
            className="items-center justify-center rounded-full border border-white/30 bg-white/10"
            style={{ width: sideBtn, height: sideBtn }}
            disabled={!cameraOn}
          >
            <Ionicons name="camera-reverse-outline" size={isTablet ? 22 : 20} color={cameraOn ? "#fff" : "#555"} />
          </AnimatedPressable>

          <View className="flex-1 flex-row items-center justify-center">
            {modeOrder.map((item) => (
              <AnimatedPressable
                key={item}
                wrapperClassName="flex-1"
                className="items-center justify-center"
                onPress={() => {
                  setSelectedMode(item);
                  if (item === "moment") setMode("photo");
                  if (item === "reel") setMode("video");
                  if (item === "post") openPostGallery();
                }}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit // "MOMENT" was cut off on narrow phones
                  className={`px-0.5 py-2 font-extrabold tracking-wide ${selectedMode === item ? "text-white" : "text-[#b9b9b9]"
                    }`}
                  style={{ fontSize: selectedMode === item ? fs(14) : fs(12) }}
                >
                  {item.toUpperCase()}
                </Text>
              </AnimatedPressable>
            ))}
          </View>

          <AnimatedPressable
            onPress={openPostGallery}
            className="items-center justify-center overflow-hidden rounded-xl border border-white/30 bg-white/10"
            style={{ width: sideBtn, height: sideBtn }}
          >
            {recentGalleryPhoto ? (
              <Image source={{ uri: recentGalleryPhoto }} className="h-full w-full" resizeMode="cover" />
            ) : (
              <Ionicons name="images-outline" size={isTablet ? 21 : 19} color="#fff" />
            )}
          </AnimatedPressable>
        </View>

        {recording && (
          <Text className="mt-2 text-center text-[#c7c7c7]" style={{ fontSize: fs(11) }}>
            Tap the red button to stop recording
          </Text>
        )}

        {!cameraOn && (
          <Text className="mt-2 text-center text-white/30" style={{ fontSize: fs(11) }}>
            Swipe right: camera on • Swipe left: close
          </Text>
        )}
      </>
    );

  return (
    <Animated.View
      {...backSwipe.panHandlers}
      className="flex-1 bg-black"
      style={onBackSwipeMove ? undefined : { transform: [{ translateX: backSwipeX }] }}
    >
      <SafeAreaView className="flex-1 items-center bg-black" edges={["top", "bottom", "left", "right"]}>
        <View style={{ width: "100%", maxWidth: maxContent, flex: 1, paddingHorizontal: padX }}>
          {/* Top bar */}
          <View className="flex-row items-center justify-between" style={{ height: topBarH }}>
            <AnimatedPressable
              onPress={closeScreen}
              className="h-10 w-10 items-center justify-center rounded-full bg-white/10"
            >
              <Ionicons name="close" size={22} color="#fff" />
            </AnimatedPressable>

            <Text className="font-extrabold tracking-tight" style={{ fontSize: fs(20), margin: 0, padding: 0 }}>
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
              style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: FRAME_PAD }}
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                setFrameArea((cur) =>
                  Math.abs(cur.w - w) < 1 && Math.abs(cur.h - h) < 1 ? cur : { w, h }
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
                    <Text className="mt-4 font-medium text-white/40" style={{ fontSize: fs(14) }}>Camera is off</Text>
                    <Text className="mt-1 text-white/25" style={{ fontSize: fs(12) }}>Swipe right or tap the icon</Text>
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
                      <Image source={{ uri: captured.uri }} className="h-full w-full" resizeMode="contain" />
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
                  <View pointerEvents="none" className={`absolute top-0 right-0 bottom-0 left-0 ${activeFilter.overlay}`} />
                ) : null}

                {/* Filter name */}
                {cameraOn && activeFilter.id !== "normal" && (
                  <View
                    pointerEvents="none"
                    className="absolute bottom-3 self-center rounded-full bg-black/50 px-3 py-1"
                  >
                    <Text className="font-semibold text-white" style={{ fontSize: fs(12) }}>{activeFilter.name}</Text>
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
                        <Ionicons name="flash" size={19} color={facing === "back" ? "#fff" : "#777"} />
                        {!flashOn && (
                          <View
                            className={`absolute h-0.5 w-[27px] -rotate-45 rounded-sm ${facing === "back" ? "bg-white" : "bg-[#777]"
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
    </Animated.View>
  );
}