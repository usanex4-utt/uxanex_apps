import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, TextInput, Pressable, Image, FlatList, Alert, Platform, Animated,
  PanResponder, Dimensions, AppState, KeyboardAvoidingView, ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { Video, ResizeMode } from "expo-av";
import { cssInterop } from "nativewind";

// Let NativeWind (Tailwind) style third-party components with className.
cssInterop(SafeAreaView, { className: "style" });
cssInterop(CameraView, { className: "style" });
cssInterop(Video, { className: "style" });

const ACCENT = "#168CFF";
const REC = "#ff4057";

// Width of one slot in the filter carousel (the shutter button is the same size).
// Responsive: smaller on narrow phones, larger on tablets/web.
const ITEM = 78;

/*
  Filters.
  - overlay: Tailwind tint laid over the preview on iOS/Android (expo-camera has no live shader filters).
  - css:     real CSS filter used on web (live preview + baked into the captured photo).
  - swatch:  colour of the chip in the carousel and inside the shutter button.
  Class names are written out in full so Tailwind can detect them.
*/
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

/* Press-scale wrapper. `className` styles the Pressable, `wrapperClassName` styles the animated wrapper. */
function AnimatedPressable({ children, className = "", wrapperClassName = "", onPress, onPressIn, onPressOut, disabled }) {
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
      <Pressable className={className} onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} disabled={disabled}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

export default function CameraScreen({ navigation, onClose, onBackSwipeMove, onBackSwipeEnd }) {
  const screenWidth = Dimensions.get("window").width;
  const backSwipeX = useRef(new Animated.Value(0)).current;
  const closeScreen = () => (onClose ? onClose() : navigation.goBack());
  const backSwipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => gesture.dx < -12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, gesture) => {
      const dx = Math.min(0, gesture.dx);
      backSwipeX.setValue(dx);
      onBackSwipeMove?.(dx);
    },
    onPanResponderRelease: (_, gesture) => {
      const close = gesture.dx < -screenWidth * 0.22 || gesture.vx < -0.65;
      if (onBackSwipeEnd) onBackSwipeEnd(close);
      Animated.spring(backSwipeX, { toValue: close ? -screenWidth : 0, useNativeDriver: true, damping: 24, stiffness: 190, mass: 0.8 })
        .start(({ finished }) => {
          if (finished && !onBackSwipeEnd && close) closeScreen();
        });
    },
    onPanResponderTerminate: () => {
      Animated.spring(backSwipeX, { toValue: 0, useNativeDriver: true }).start();
      onBackSwipeEnd?.(false);
    },
  })).current;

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
  const [carouselWidth, setCarouselWidth] = useState(Math.min(screenWidth, 560) - 24);
  const activeIndex = Math.max(0, FILTERS.findIndex((item) => item.id === filterId));
  const activeFilter = FILTERS[activeIndex] || FILTERS[0];
  const sidePad = Math.max(0, (carouselWidth - ITEM) / 2);

  // Scroll the carousel so a given filter sits exactly under the shutter.
  const scrollToFilter = (index, animated = true) => {
    filterScrollRef.current?.scrollTo({ x: index * ITEM, y: 0, animated });
  };

  // Live selection while the carousel is being scrolled.
  const onFilterScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.min(FILTERS.length - 1, Math.max(0, Math.round(x / ITEM)));
    const next = FILTERS[index].id;
    setFilterId((current) => (current === next ? current : next));
  };

  // Snap to the nearest filter (needed on web where snapToInterval is not supported).
  const snapFilterScroll = (event) => {
    const x = event.nativeEvent.contentOffset.x;
    const index = Math.min(FILTERS.length - 1, Math.max(0, Math.round(x / ITEM)));
    if (Math.abs(x - index * ITEM) > 1) scrollToFilter(index);
  };

  // Keep the carousel aligned when the layout width becomes known.
  useEffect(() => {
    const id = setTimeout(() => scrollToFilter(activeIndex, false), 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carouselWidth, captured]);

  // Always refresh the newest gallery photo when Camera opens and when the app returns active.
  useEffect(() => {
    if (Platform.OS === "web") {
      try {
        const savedPhoto = window.localStorage.getItem("utanexa_camera_recent_photo");
        if (savedPhoto) setRecentGalleryPhoto(savedPhoto);
      } catch (_) {}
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
      } catch (_) {}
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

  // Apply flashlight to browser camera when the device supports torch.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const track = webStreamRef.current?.getVideoTracks?.()[0];
    if (!track?.applyConstraints) return;
    track.applyConstraints({ advanced: [{ torch: flashOn && facing === "back" }] }).catch(() => {});
  }, [flashOn, facing]);

  // Browser camera: explicitly select the physical rear/front device.
  useEffect(() => {
    if (Platform.OS !== "web" || !cameraPermission?.granted || captured) return;
    let cancelled = false;
    const startBrowserCamera = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((device) => device.kind === "videoinput");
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
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        webStreamRef.current?.getTracks().forEach((track) => track.stop());
        webStreamRef.current = stream;
        if (webVideoRef.current) {
          webVideoRef.current.srcObject = stream;
          await webVideoRef.current.play().catch(() => {});
        }
      } catch (error) {
        if (!cancelled) Alert.alert("Camera unavailable", error?.message || "Please allow camera access and try again.");
      }
    };
    startBrowserCamera();
    return () => {
      cancelled = true;
      webStreamRef.current?.getTracks().forEach((track) => track.stop());
      webStreamRef.current = null;
    };
  }, [facing, cameraPermission?.granted, captured]);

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
      const result = await MediaLibrary.getAssetsAsync({ first: 100, after: galleryEndCursor, mediaType: MediaLibrary.MediaType.photo, sortBy: [[MediaLibrary.SortBy.creationTime, false]] });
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

  const takePhoto = async () => {
    try {
      if (Platform.OS === "web") {
        const video = webVideoRef.current;
        if (!video || !video.videoWidth) throw new Error("Camera is not ready yet.");
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        ctx.filter = activeFilter.css; // baked into the saved web photo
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
          ? "video/webm;codecs=vp8,opus" : "video/webm";
        const recorder = new MediaRecorder(recordingStream, { mimeType });
        webChunksRef.current = [];
        recorder.ondataavailable = (event) => {
          if (event.data?.size) webChunksRef.current.push(event.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(webChunksRef.current, { type: mimeType });
          setCaptured({ uri: URL.createObjectURL(blob), mimeType, fileName: "utanexa-camera-video.webm" });
          setCapturedType("video");
          audioStream.getTracks().forEach((track) => track.stop());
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
      setRecording(false);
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

  // Single action for the shutter: photo / start video / stop video.
  const handleShutter = () => {
    if (mode === "photo") takePhoto();
    else if (recording) stopVideo();
    else startVideo();
  };

  const useCapture = (destination) => {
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

  /* ───────────── Permission states ───────────── */

  if (!cameraPermission) {
    return (
      <View className="flex-1 items-center justify-center bg-black p-6 sm:p-8">
        <Text className="text-sm text-white/80 sm:text-[15px]">Camera is getting ready…</Text>
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-black p-6 sm:p-8">
        <View className="h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-white/5 sm:h-24 sm:w-24">
          <Ionicons name="camera-outline" size={40} color="#fff" />
        </View>
        <Text className="mt-5 max-w-[280px] text-center text-sm leading-5 text-white sm:mt-6 sm:max-w-[320px] sm:text-[15px] sm:leading-[22px]">
          Allow camera access to use UtaNexa Camera.
        </Text>
        <AnimatedPressable className="mt-5 rounded-full bg-[#168cff] px-7 py-3 sm:mt-6 sm:px-8 sm:py-3.5" onPress={requestCameraPermission}>
          <Text className="text-sm font-extrabold text-white sm:text-base">Allow Camera</Text>
        </AnimatedPressable>
        <AnimatedPressable className="mt-3 p-2.5" onPress={closeScreen}>
          <Text className="text-sm font-semibold text-slate-300 sm:text-base">Go Back</Text>
        </AnimatedPressable>
      </SafeAreaView>
    );
  }

  /* ───────────── Post gallery ───────────── */

  if (postGalleryOpen) {
    return (
      <View className="flex-1 items-center bg-black">
        <SafeAreaView className="w-full max-w-[560px] flex-1 bg-black" edges={["top", "bottom"]}>
          <View className="h-12 flex-row items-center justify-between px-2 sm:h-14 sm:px-3">
            <Pressable onPress={() => setPostGalleryOpen(false)} className="h-10 w-10 items-start justify-center sm:h-11 sm:w-11">
              <Ionicons name="close" size={26} color="#fff" />
            </Pressable>
            <Text className="text-base font-bold text-white sm:text-[17px]">New post</Text>
            <Pressable
              onPress={() => {
                if (!selectedPostAsset) return;
                setPostGalleryOpen(false);
                setPostEditorOpen(true);
              }}
              disabled={!selectedPostAsset}
              className="min-w-[50px] items-end justify-center py-2 sm:min-w-[54px] sm:py-2.5"
            >
              <Text className={`text-sm font-bold text-[#168cff] sm:text-base ${selectedPostAsset ? "" : "opacity-40"}`}>Next</Text>
            </Pressable>
          </View>

          <View className="mx-2 h-[38%] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black sm:mx-3 sm:h-[43%] sm:rounded-3xl">
            {selectedPostAsset?.uri ? (
              <Image source={{ uri: selectedPostAsset.uri }} className="h-full w-full" resizeMode="contain" />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Ionicons name="image-outline" size={40} color="#777" />
                <Text className="mt-2 text-xs text-neutral-500 sm:mt-2.5 sm:text-[13px]">{galleryLoading ? "Loading photos…" : "No photos found"}</Text>
              </View>
            )}
            <Pressable onPress={() => setZoomPreview(true)} className="absolute bottom-3 right-3 h-9 w-9 items-center justify-center rounded-full bg-black/60 sm:bottom-3.5 sm:right-3.5 sm:h-[38px] sm:w-[38px]">
              <Ionicons name="expand-outline" size={18} color="#fff" />
            </Pressable>
          </View>

          <View className="h-11 flex-row items-center justify-between px-3 sm:h-12 sm:px-4">
            <Pressable className="flex-row items-center gap-1.5" onPress={() => {}}>
              <Text className="text-xs font-bold text-white sm:text-sm">Recent</Text>
              <Ionicons name="chevron-down" size={15} color="#fff" />
            </Pressable>
            <Pressable
              onPress={() => {
                setMultiSelect((value) => !value);
                setSelectedPostAssets(selectedPostAsset ? [selectedPostAsset] : []);
              }}
            >
              <Text className="text-xs font-semibold text-white sm:text-sm">{multiSelect ? "Done" : "Select"}</Text>
            </Pressable>
          </View>

          <FlatList
            className="flex-1 px-2 sm:px-3"
            data={[{ id: "__camera_tile__" }, ...galleryAssets]}
            numColumns={3}
            keyExtractor={(item, index) => item.id || item.uri || String(index)}
            onEndReached={loadMorePostGalleryAssets}
            onEndReachedThreshold={0.6}
            ListFooterComponent={galleryLoadingMore ? <Text className="p-3 text-center text-[11px] text-neutral-400 sm:p-3.5 sm:text-xs">Loading more photos…</Text> : null}
            renderItem={({ item }) => {
              if (item.id === "__camera_tile__") {
                return (
                  <View className="aspect-square w-1/3 p-0.5">
                    <Pressable
                      className="h-full w-full items-center justify-center rounded-lg border border-white/10 bg-white/5 sm:rounded-xl"
                      onPress={() => { setPostGalleryOpen(false); setSelectedMode("post"); setMode("photo"); }}
                    >
                      <Ionicons name="camera-outline" size={26} color="#fff" />
                      <Text className="mt-0.5 text-[10px] text-white sm:mt-1 sm:text-xs">Camera</Text>
                    </Pressable>
                  </View>
                );
              }
              const selected = selectedPostAssets.some((asset) => asset.id === item.id || asset.uri === item.uri);
              return (
                <Pressable className="aspect-square w-1/3 p-0.5" onPress={() => togglePostAsset(item)}>
                  <Image source={{ uri: item.uri }} className="h-full w-full rounded-lg bg-neutral-900 sm:rounded-xl" />
                  {selected ? (
                    <View className="absolute right-2 top-2 h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-white bg-[#168cff] sm:right-2.5 sm:top-2.5 sm:h-6 sm:w-6">
                      <Ionicons name="checkmark" size={13} color="#fff" />
                    </View>
                  ) : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>

        {zoomPreview ? (
          <Pressable className="absolute inset-0 z-20 items-center justify-center bg-black" onPress={() => setZoomPreview(false)}>
            <Pressable className="absolute right-3 top-10 z-[21] h-10 w-10 items-center justify-center sm:right-4 sm:top-12 sm:h-[42px] sm:w-[42px]" onPress={() => setZoomPreview(false)}>
              <Ionicons name="close" size={26} color="#fff" />
            </Pressable>
            {selectedPostAsset?.uri ? <Image source={{ uri: selectedPostAsset.uri }} className="h-full w-full" resizeMode="contain" /> : null}
          </Pressable>
        ) : null}
      </View>
    );
  }

  /* ───────────── Post editor ───────────── */

  if (postEditorOpen) {
    const chosenAssets = selectedPostAssets.length ? selectedPostAssets : (selectedPostAsset ? [selectedPostAsset] : []);
    return (
      <View className="flex-1 items-center bg-black">
        <SafeAreaView className="w-full max-w-[560px] flex-1 bg-black" edges={["top", "bottom"]}>
          <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View className="h-12 flex-row items-center justify-between px-2 sm:h-14 sm:px-3">
              <Pressable onPress={() => { setPostEditorOpen(false); setPostGalleryOpen(true); }} className="h-10 w-10 items-start justify-center sm:h-11 sm:w-11">
                <Ionicons name="arrow-back" size={23} color="#fff" />
              </Pressable>
              <Text className="text-base font-bold text-white sm:text-[17px]">New post</Text>
              <View className="w-[50px] sm:w-[54px]" />
            </View>

            <View className="mx-2 min-h-[200px] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black sm:mx-3 sm:min-h-[220px] sm:rounded-3xl">
              {chosenAssets.length > 0 ? <Image source={{ uri: chosenAssets[0].uri }} className="h-full w-full" resizeMode="contain" /> : null}
              {chosenAssets.length > 1 ? (
                <View className="absolute bottom-3 right-3 rounded-2xl bg-black/65 px-2 py-1 sm:bottom-3.5 sm:right-3.5 sm:px-2.5 sm:py-1.5">
                  <Text className="text-[11px] font-bold text-white sm:text-xs">1 / {chosenAssets.length}</Text>
                </View>
              ) : null}
            </View>

            {chosenAssets.length > 1 ? (
              <View className="max-h-[76px] flex-row gap-1.5 p-2 sm:max-h-[82px] sm:gap-2 sm:p-2.5">
                {chosenAssets.map((asset, index) => (
                  <Image key={asset.id || asset.uri || index} source={{ uri: asset.uri }} className="h-[56px] w-[56px] rounded-md sm:h-[62px] sm:w-[62px] sm:rounded-lg" />
                ))}
              </View>
            ) : null}

            <View className="mx-2 mt-2 min-h-[110px] rounded-xl border border-white/10 bg-white/5 px-3 py-3 sm:mx-3 sm:mt-3 sm:min-h-[120px] sm:rounded-2xl sm:px-4 sm:py-3.5">
              <TextInput
                value={postCaption}
                onChangeText={setPostCaption}
                placeholder="Write a caption..."
                placeholderTextColor="#858585"
                multiline
                maxLength={50}
                className="min-h-[72px] text-sm text-white sm:min-h-[82px] sm:text-[15px]"
                style={{ textAlignVertical: "top" }}
              />
              <Text className="text-right text-[10px] text-neutral-500 sm:text-[11px]">{postCaption.length}/50</Text>
            </View>

            <View className="flex-row items-start gap-2 px-3 py-3 sm:px-4 sm:py-3.5">
              <Ionicons name="information-circle-outline" size={16} color="#9aa0a6" />
              <Text className="flex-1 text-[11px] leading-4 text-[#9aa0a6] sm:text-xs sm:leading-[18px]">
                Photo selection and caption are ready. Post publishing is not connected in the current app yet.
              </Text>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    );
  }

  /* ───────────── Main camera ───────────── */

  const modeOrder =
    selectedMode === "moment" ? ["post", "moment", "reel"]
      : selectedMode === "post" ? ["moment", "post", "reel"]
        : ["post", "reel", "moment"];

  const isVideoShutter = mode === "video" || recording;

  return (
    <Animated.View
      {...backSwipe.panHandlers}
      className="flex-1 bg-black"
      style={onBackSwipeMove ? undefined : { transform: [{ translateX: backSwipeX }] }}
    >
      <SafeAreaView className="flex-1 items-center bg-black" edges={["top", "bottom"]}>
        {/* Content column: full width on phones, centred & capped on tablets / web */}
        <View className="w-full max-w-[560px] flex-1 px-2 sm:px-3 md:px-6">
          {/* Top bar */}
          <View className="h-12 flex-row items-center justify-between sm:h-14">
            <AnimatedPressable onPress={closeScreen} className="h-9 w-9 items-center justify-center rounded-full bg-white/10 sm:h-10 sm:w-10">
              <Ionicons name="close" size={22} color="#fff" />
            </AnimatedPressable>
            <Text className="text-lg font-extrabold tracking-tight sm:text-xl md:text-[22px]">
              <Text className="text-[#168CFF]">UTA</Text>
              <Text className="text-white">NEXA</Text>
            </Text>
            <AnimatedPressable onPress={() => navigation.navigate("CameraSettings")} className="h-9 w-9 items-center justify-center rounded-full bg-white/10 sm:h-10 sm:w-10">
              <Ionicons name="settings-outline" size={19} color="#fff" />
            </AnimatedPressable>
          </View>

          {/* Elegant frame — fully responsive aspect ratio */}
          <View className="flex-1 items-center justify-center py-1 sm:py-1.5">
            <View className="aspect-[3/4] w-full max-w-[88%] overflow-hidden rounded-2xl border border-white/20 bg-neutral-950 shadow-2xl shadow-white/10 sm:rounded-[28px] md:max-w-[85%]">
              {captured ? (
                capturedType === "video" ? (
                  <Video
                    source={{ uri: captured.uri }}
                    className="absolute inset-0 bg-black"
                    resizeMode={ResizeMode.CONTAIN}
                    useNativeControls
                    shouldPlay
                  />
                ) : (
                  <View className="absolute inset-0 items-center justify-center bg-black">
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
                  style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: activeFilter.css },
                })
              ) : (
                <CameraView
                  key={facing}
                  ref={cameraRef}
                  className="absolute inset-0"
                  facing={facing}
                  mode={mode === "video" ? "video" : "picture"}
                  enableTorch={flashOn && facing === "back"}
                  onMountError={(event) => Alert.alert("Camera unavailable", event?.message || "Please try again.")}
                />
              )}

              {/* Filter tint (native). Web uses the real CSS filter on the video instead. */}
              {Platform.OS !== "web" && activeFilter.overlay ? (
                <View pointerEvents="none" className={`absolute inset-0 ${activeFilter.overlay}`} />
              ) : null}

              {/* Filter name pill */}
              {activeFilter.id !== "normal" ? (
                <View pointerEvents="none" className="absolute bottom-2.5 self-center rounded-full bg-black/50 px-2.5 py-0.5 sm:bottom-3 sm:px-3 sm:py-1">
                  <Text className="text-[10px] font-semibold text-white sm:text-xs">{activeFilter.name}</Text>
                </View>
              ) : null}

              {/* Flash toggle (inside frame) */}
              {!captured ? (
                <View className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3">
                  <AnimatedPressable
                    onPress={() => setFlashOn((value) => !value)}
                    className="h-9 w-9 items-center justify-center rounded-full bg-black/45 sm:h-10 sm:w-10"
                    disabled={facing !== "back"}
                  >
                    <View className="h-6 w-6 items-center justify-center sm:h-7 sm:w-7">
                      <Ionicons name="flash" size={19} color={facing === "back" ? "#fff" : "#777"} />
                      {!flashOn ? (
                        <View className={`absolute h-0.5 w-[24px] -rotate-45 rounded-sm sm:w-[27px] ${facing === "back" ? "bg-white" : "bg-[#777]"}`} />
                      ) : null}
                    </View>
                  </AnimatedPressable>
                </View>
              ) : null}

              {/* Recording indicator */}
              {recording ? (
                <View className="absolute left-2.5 top-2.5 flex-row items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 sm:left-3 sm:top-3 sm:gap-1.5 sm:px-3 sm:py-1.5">
                  <View className="h-1.5 w-1.5 rounded-full bg-[#ff4057] sm:h-2 sm:w-2" />
                  <Text className="text-[10px] font-bold text-white sm:text-xs">REC</Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Bottom controls - Instagram style */}
          <View className="pb-3 pt-2 sm:pb-4 sm:pt-3">
            {captured ? (
              <>
                <Text className="mb-2.5 text-center text-xs font-bold text-white sm:mb-3.5 sm:text-[13px]">
                  Your capture is ready
                </Text>

                <View className="flex-row flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                  <AnimatedPressable
                    className="flex-row items-center gap-1.5 rounded-full bg-[#30343a] px-3.5 py-2.5 sm:px-4 sm:py-3"
                    onPress={() => setCaptured(null)}
                  >
                    <Ionicons name="refresh" size={16} color="#fff" />
                    <Text className="text-xs font-extrabold text-white sm:text-[13px]">Retake</Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    className="flex-row items-center gap-1.5 rounded-full bg-[#168cff] px-3.5 py-2.5 sm:px-4 sm:py-3"
                    onPress={() => useCapture("moment")}
                  >
                    <Ionicons name="add-circle-outline" size={16} color="#fff" />
                    <Text className="text-xs font-extrabold text-white sm:text-[13px]">Moment</Text>
                  </AnimatedPressable>

                  {capturedType === "video" ? (
                    <AnimatedPressable
                      className="flex-row items-center gap-1.5 rounded-full bg-[#168cff] px-3.5 py-2.5 sm:px-4 sm:py-3"
                      onPress={() => useCapture("reel")}
                    >
                      <Ionicons name="play-circle-outline" size={16} color="#fff" />
                      <Text className="text-xs font-extrabold text-white sm:text-[13px]">Reel</Text>
                    </AnimatedPressable>
                  ) : null}
                </View>
              </>
            ) : (
              <>
                {/* Shutter + filter carousel — responsive height */}
                <View
                  className="w-full items-center justify-center"
                  style={{ height: ITEM + 6 }}
                  onLayout={(event) => setCarouselWidth(event.nativeEvent.layout.width)}
                >
                  <ScrollView
                    ref={filterScrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    scrollEnabled={!recording}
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
                        >
                          <View
                            className={`h-[48px] w-[48px] items-center justify-center rounded-full border-2 border-white/30 sm:h-[54px] sm:w-[54px] ${isCenter ? "opacity-0" : "opacity-100"}`}
                          >
                            <View className={`h-[38px] w-[38px] rounded-full sm:h-[42px] sm:w-[42px] ${item.swatch}`} />
                          </View>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {/* Fixed shutter overlay */}
                  <View
                    pointerEvents="none"
                    className={`absolute items-center justify-center rounded-full border-4 sm:border-[5px] ${recording ? "border-[#ff4057]" : "border-white"}`}
                    style={{ width: ITEM, height: ITEM }}
                  >
                    <View
                      className={
                        isVideoShutter
                          ? "h-7 w-7 rounded-lg bg-[#ff4057] sm:h-[34px] sm:w-[34px] sm:rounded-xl"
                          : `h-[48px] w-[48px] rounded-full sm:h-[58px] sm:w-[58px] ${activeFilter.inner}`
                      }
                    />
                  </View>
                </View>

                {/* Active filter name */}
                <Text className="mb-1 mt-0.5 text-center text-[10px] font-bold tracking-wide text-white/80 sm:mb-2 sm:mt-1 sm:text-[11px]">
                  {activeFilter.name}
                </Text>

                {/* Bottom camera controls */}
                <View className="mb-1.5 flex-row items-center justify-between sm:mb-2">
                  {/* Switch camera */}
                  <AnimatedPressable
                    onPress={() => {
                      setFlashOn(false);
                      setFacing((current) => (current === "back" ? "front" : "back"));
                    }}
                    className="h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/10 sm:h-[42px] sm:w-[42px]"
                  >
                    <Ionicons name="camera-reverse-outline" size={20} color="#fff" />
                  </AnimatedPressable>

                  {/* Modes */}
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
                          className={`p-1.5 font-extrabold tracking-[1.5px] sm:p-2 ${
                            selectedMode === item ? "text-xs text-white sm:text-sm" : "text-[10px] text-[#b9b9b9] sm:text-xs"
                          }`}
                        >
                          {item.toUpperCase()}
                        </Text>
                      </AnimatedPressable>
                    ))}
                  </View>

                  {/* Recent gallery */}
                  <AnimatedPressable
                    onPress={openPostGallery}
                    className="h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-white/30 bg-white/10 sm:h-[42px] sm:w-[42px] sm:rounded-xl"
                  >
                    {recentGalleryPhoto ? (
                      <Image source={{ uri: recentGalleryPhoto }} className="h-full w-full" resizeMode="cover" />
                    ) : (
                      <Ionicons name="images-outline" size={19} color="#fff" />
                    )}
                  </AnimatedPressable>
                </View>

                {recording ? (
                  <Text className="mt-1 text-center text-[10px] text-[#c7c7c7] sm:mt-2 sm:text-[11px]">
                    Tap the red button to stop recording
                  </Text>
                ) : null}
              </>
            )}
          </View>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}