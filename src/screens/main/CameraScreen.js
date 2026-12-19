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

/*
  Filters.
  - overlay: Tailwind tint laid over the preview on iOS/Android (expo-camera has no live shader filters).
  - css:     real CSS filter used on web (live preview + baked into the captured photo).
  - swatch:  colour of the chip in the filter strip.
  Class names are written out in full so Tailwind can detect them.
*/
const FILTERS = [
  { id: "normal", name: "Normal", overlay: "", css: "none", swatch: "bg-neutral-600" },
  { id: "warm", name: "Warm", overlay: "bg-orange-500/20", css: "sepia(0.35) saturate(1.3) brightness(1.05)", swatch: "bg-orange-400" },
  { id: "cool", name: "Cool", overlay: "bg-sky-500/20", css: "hue-rotate(15deg) saturate(1.1) contrast(1.05)", swatch: "bg-sky-400" },
  { id: "vintage", name: "Vintage", overlay: "bg-amber-700/30", css: "sepia(0.7) contrast(0.9) brightness(1.05)", swatch: "bg-amber-700" },
  { id: "noir", name: "Noir", overlay: "bg-black/35", css: "grayscale(1) contrast(1.2)", swatch: "bg-neutral-300" },
  { id: "fade", name: "Fade", overlay: "bg-white/20", css: "contrast(0.85) brightness(1.1) saturate(0.8)", swatch: "bg-slate-300" },
  { id: "rose", name: "Rose", overlay: "bg-pink-500/20", css: "saturate(1.3) hue-rotate(-10deg)", swatch: "bg-pink-400" },
  { id: "vivid", name: "Vivid", overlay: "bg-fuchsia-500/10", css: "saturate(1.8) contrast(1.1)", swatch: "bg-fuchsia-500" },
  { id: "mint", name: "Mint", overlay: "bg-emerald-400/20", css: "hue-rotate(40deg) saturate(1.2)", swatch: "bg-emerald-400" },
  { id: "dusk", name: "Dusk", overlay: "bg-violet-600/25", css: "hue-rotate(-30deg) saturate(1.2) brightness(0.95)", swatch: "bg-violet-500" },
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
  const activeFilter = FILTERS.find((item) => item.id === filterId) || FILTERS[0];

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
      <View className="flex-1 items-center justify-center bg-black p-8">
        <Text className="text-[15px] text-white/80">Camera is getting ready…</Text>
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-black p-8">
        <View className="h-24 w-24 items-center justify-center rounded-full border border-white/15 bg-white/5">
          <Ionicons name="camera-outline" size={44} color="#fff" />
        </View>
        <Text className="mt-6 max-w-[320px] text-center text-[15px] leading-[22px] text-white">
          Allow camera access to use UtaNexa Camera.
        </Text>
        <AnimatedPressable className="mt-6 rounded-full bg-[#168cff] px-8 py-3.5" onPress={requestCameraPermission}>
          <Text className="font-extrabold text-white">Allow Camera</Text>
        </AnimatedPressable>
        <AnimatedPressable className="mt-3 p-2.5" onPress={closeScreen}>
          <Text className="font-semibold text-slate-300">Go Back</Text>
        </AnimatedPressable>
      </SafeAreaView>
    );
  }

  /* ───────────── Post gallery ───────────── */

  if (postGalleryOpen) {
    return (
      <View className="flex-1 items-center bg-black">
        <SafeAreaView className="w-full max-w-[560px] flex-1 bg-black" edges={["top", "bottom"]}>
          <View className="h-14 flex-row items-center justify-between px-3">
            <Pressable onPress={() => setPostGalleryOpen(false)} className="h-11 w-11 items-start justify-center">
              <Ionicons name="close" size={28} color="#fff" />
            </Pressable>
            <Text className="text-[17px] font-bold text-white">New post</Text>
            <Pressable
              onPress={() => {
                if (!selectedPostAsset) return;
                setPostGalleryOpen(false);
                setPostEditorOpen(true);
              }}
              disabled={!selectedPostAsset}
              className="min-w-[54px] items-end justify-center py-2.5"
            >
              <Text className={`text-base font-bold text-[#168cff] ${selectedPostAsset ? "" : "opacity-40"}`}>Next</Text>
            </Pressable>
          </View>

          <View className="mx-3 h-[43%] items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black">
            {selectedPostAsset?.uri ? (
              <Image source={{ uri: selectedPostAsset.uri }} className="h-full w-full" resizeMode="contain" />
            ) : (
              <View className="flex-1 items-center justify-center">
                <Ionicons name="image-outline" size={44} color="#777" />
                <Text className="mt-2.5 text-[13px] text-neutral-500">{galleryLoading ? "Loading photos…" : "No photos found"}</Text>
              </View>
            )}
            <Pressable onPress={() => setZoomPreview(true)} className="absolute bottom-3.5 right-3.5 h-[38px] w-[38px] items-center justify-center rounded-full bg-black/60">
              <Ionicons name="expand-outline" size={20} color="#fff" />
            </Pressable>
          </View>

          <View className="h-12 flex-row items-center justify-between px-4">
            <Pressable className="flex-row items-center gap-1.5" onPress={() => {}}>
              <Text className="text-sm font-bold text-white">Recent</Text>
              <Ionicons name="chevron-down" size={16} color="#fff" />
            </Pressable>
            <Pressable
              onPress={() => {
                setMultiSelect((value) => !value);
                setSelectedPostAssets(selectedPostAsset ? [selectedPostAsset] : []);
              }}
            >
              <Text className="text-sm font-semibold text-white">{multiSelect ? "Done" : "Select"}</Text>
            </Pressable>
          </View>

          <FlatList
            className="flex-1 px-3"
            data={[{ id: "__camera_tile__" }, ...galleryAssets]}
            numColumns={3}
            keyExtractor={(item, index) => item.id || item.uri || String(index)}
            onEndReached={loadMorePostGalleryAssets}
            onEndReachedThreshold={0.6}
            ListFooterComponent={galleryLoadingMore ? <Text className="p-3.5 text-center text-xs text-neutral-400">Loading more photos…</Text> : null}
            renderItem={({ item }) => {
              if (item.id === "__camera_tile__") {
                return (
                  <View className="aspect-square w-1/3 p-0.5">
                    <Pressable
                      className="h-full w-full items-center justify-center rounded-xl border border-white/10 bg-white/5"
                      onPress={() => { setPostGalleryOpen(false); setSelectedMode("post"); setMode("photo"); }}
                    >
                      <Ionicons name="camera-outline" size={30} color="#fff" />
                      <Text className="mt-1 text-xs text-white">Camera</Text>
                    </Pressable>
                  </View>
                );
              }
              const selected = selectedPostAssets.some((asset) => asset.id === item.id || asset.uri === item.uri);
              return (
                <Pressable className="aspect-square w-1/3 p-0.5" onPress={() => togglePostAsset(item)}>
                  <Image source={{ uri: item.uri }} className="h-full w-full rounded-xl bg-neutral-900" />
                  {selected ? (
                    <View className="absolute right-2.5 top-2.5 h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-white bg-[#168cff]">
                      <Ionicons name="checkmark" size={15} color="#fff" />
                    </View>
                  ) : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>

        {zoomPreview ? (
          <Pressable className="absolute inset-0 z-20 items-center justify-center bg-black" onPress={() => setZoomPreview(false)}>
            <Pressable className="absolute right-4 top-12 z-[21] h-[42px] w-[42px] items-center justify-center" onPress={() => setZoomPreview(false)}>
              <Ionicons name="close" size={28} color="#fff" />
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
            <View className="h-14 flex-row items-center justify-between px-3">
              <Pressable onPress={() => { setPostEditorOpen(false); setPostGalleryOpen(true); }} className="h-11 w-11 items-start justify-center">
                <Ionicons name="arrow-back" size={25} color="#fff" />
              </Pressable>
              <Text className="text-[17px] font-bold text-white">New post</Text>
              <View className="w-[54px]" />
            </View>

            <View className="mx-3 min-h-[220px] flex-1 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black">
              {chosenAssets.length > 0 ? <Image source={{ uri: chosenAssets[0].uri }} className="h-full w-full" resizeMode="contain" /> : null}
              {chosenAssets.length > 1 ? (
                <View className="absolute bottom-3.5 right-3.5 rounded-2xl bg-black/65 px-2.5 py-1.5">
                  <Text className="text-xs font-bold text-white">1 / {chosenAssets.length}</Text>
                </View>
              ) : null}
            </View>

            {chosenAssets.length > 1 ? (
              <View className="max-h-[82px] flex-row gap-2 p-2.5">
                {chosenAssets.map((asset, index) => (
                  <Image key={asset.id || asset.uri || index} source={{ uri: asset.uri }} className="h-[62px] w-[62px] rounded-lg" />
                ))}
              </View>
            ) : null}

            <View className="mx-3 mt-3 min-h-[120px] rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5">
              <TextInput
                value={postCaption}
                onChangeText={setPostCaption}
                placeholder="Write a caption..."
                placeholderTextColor="#858585"
                multiline
                maxLength={50}
                className="min-h-[82px] text-[15px] text-white"
                style={{ textAlignVertical: "top" }}
              />
              <Text className="text-right text-[11px] text-neutral-500">{postCaption.length}/50</Text>
            </View>

            <View className="flex-row items-start gap-2 px-4 py-3.5">
              <Ionicons name="information-circle-outline" size={18} color="#9aa0a6" />
              <Text className="flex-1 text-xs leading-[18px] text-[#9aa0a6]">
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

  return (
    <Animated.View
      {...backSwipe.panHandlers}
      className="flex-1 bg-black"
      style={onBackSwipeMove ? undefined : { transform: [{ translateX: backSwipeX }] }}
    >
      <SafeAreaView className="flex-1 items-center bg-black" edges={["top", "bottom"]}>
        {/* Content column: full width on phones, centred & capped on tablets / web */}
        <View className="w-full max-w-[560px] flex-1 px-3 md:px-6">
          {/* Top bar */}
          <View className="h-14 flex-row items-center justify-between">
            <AnimatedPressable onPress={closeScreen} className="h-10 w-10 items-center justify-center rounded-full bg-white/10">
              <Ionicons name="close" size={24} color="#fff" />
            </AnimatedPressable>
            <Text className="text-[22px] font-extrabold tracking-tight">
              <Text className="text-[#168CFF]">UTA</Text>
              <Text className="text-white">NEXA</Text>
            </Text>
            <AnimatedPressable onPress={() => navigation.navigate("CameraSettings")} className="h-10 w-10 items-center justify-center rounded-full bg-white/10">
              <Ionicons name="settings-outline" size={21} color="#fff" />
            </AnimatedPressable>
          </View>

          {/* Elegant frame */}
          <View className="flex-1 items-center justify-center py-1.5">
            <View className="aspect-[3/4] w-[88%] max-h-[85%] overflow-hidden rounded-[28px] border border-white/20 bg-neutral-950 shadow-2xl shadow-white/10">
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
                <View pointerEvents="none" className="absolute bottom-3 self-center rounded-full bg-black/50 px-3 py-1">
                  <Text className="text-xs font-semibold text-white">{activeFilter.name}</Text>
                </View>
              ) : null}

              {/* Flash toggle (inside frame) */}
              {!captured ? (
                <View className="absolute right-3 top-3">
                  <AnimatedPressable
                    onPress={() => setFlashOn((value) => !value)}
                    className="h-10 w-10 items-center justify-center rounded-full bg-black/45"
                    disabled={facing !== "back"}
                  >
                    <View className="h-7 w-7 items-center justify-center">
                      <Ionicons name="flash" size={21} color={facing === "back" ? "#fff" : "#777"} />
                      {!flashOn ? (
                        <View className={`absolute h-0.5 w-[27px] -rotate-45 rounded-sm ${facing === "back" ? "bg-white" : "bg-[#777]"}`} />
                      ) : null}
                    </View>
                  </AnimatedPressable>
                </View>
              ) : null}

              {/* Recording indicator */}
              {recording ? (
                <View className="absolute left-3 top-3 flex-row items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5">
                  <View className="h-2 w-2 rounded-full bg-[#ff4057]" />
                  <Text className="text-xs font-bold text-white">REC</Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Bottom controls */}
          <View className="pb-4 pt-3">
            {captured ? (
              <>
                <Text className="mb-3.5 text-center text-[13px] font-bold text-white">Your capture is ready</Text>
                <View className="flex-row flex-wrap items-center justify-center gap-2.5">
                  <AnimatedPressable className="flex-row items-center gap-1.5 rounded-full bg-[#30343a] px-4 py-3" onPress={() => setCaptured(null)}>
                    <Ionicons name="refresh" size={18} color="#fff" />
                    <Text className="text-[13px] font-extrabold text-white">Retake</Text>
                  </AnimatedPressable>
                  <AnimatedPressable className="flex-row items-center gap-1.5 rounded-full bg-[#168cff] px-4 py-3" onPress={() => useCapture("moment")}>
                    <Ionicons name="add-circle-outline" size={18} color="#fff" />
                    <Text className="text-[13px] font-extrabold text-white">Moment</Text>
                  </AnimatedPressable>
                  {capturedType === "video" ? (
                    <AnimatedPressable className="flex-row items-center gap-1.5 rounded-full bg-[#168cff] px-4 py-3" onPress={() => useCapture("reel")}>
                      <Ionicons name="play-circle-outline" size={18} color="#fff" />
                      <Text className="text-[13px] font-extrabold text-white">Reel</Text>
                    </AnimatedPressable>
                  ) : null}
                </View>
              </>
            ) : (
              <>
                {/* Filter strip */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  className="mb-3 grow-0"
                  contentContainerClassName="items-center gap-3 px-1"
                >
                  {FILTERS.map((item) => {
                    const active = item.id === filterId;
                    return (
                      <AnimatedPressable
                        key={item.id}
                        onPress={() => setFilterId(item.id)}
                        className="items-center"
                      >
                        <View className={`h-11 w-11 items-center justify-center rounded-full border-2 ${active ? "border-white" : "border-white/20"}`}>
                          <View className={`h-8 w-8 rounded-full ${item.swatch}`} />
                        </View>
                        <Text className={`mt-1 text-[11px] ${active ? "font-bold text-white" : "text-neutral-400"}`}>{item.name}</Text>
                      </AnimatedPressable>
                    );
                  })}
                </ScrollView>

                <View className="mb-4 flex-row items-center justify-between">
                  <AnimatedPressable
                    onPress={() => { setFlashOn(false); setFacing((current) => (current === "back" ? "front" : "back")); }}
                    className="h-[42px] w-[42px] items-center justify-center rounded-full border border-white/30 bg-white/10"
                  >
                    <Ionicons name="camera-reverse-outline" size={23} color="#fff" />
                  </AnimatedPressable>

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
                      <Text className={`p-2 font-extrabold tracking-[1.5px] ${selectedMode === item ? "text-sm text-white" : "text-xs text-[#b9b9b9]"}`}>
                        {item.toUpperCase()}
                      </Text>
                    </AnimatedPressable>
                  ))}

                  <AnimatedPressable
                    onPress={openPostGallery}
                    className="h-[42px] w-[42px] items-center justify-center overflow-hidden rounded-xl border border-white/30 bg-white/10"
                  >
                    {recentGalleryPhoto ? (
                      <Image source={{ uri: recentGalleryPhoto }} className="h-full w-full" resizeMode="cover" />
                    ) : (
                      <Ionicons name="images-outline" size={22} color="#fff" />
                    )}
                  </AnimatedPressable>
                </View>

                <View className="items-center justify-center">
                  <AnimatedPressable
                    onPress={mode === "photo" ? takePhoto : recording ? stopVideo : startVideo}
                    className={`h-[76px] w-[76px] items-center justify-center rounded-full border-[5px] ${recording ? "border-[#ff4057]" : "border-white"}`}
                  >
                    <View
                      className={
                        mode === "video" || recording
                          ? "h-[34px] w-[34px] rounded-xl bg-[#ff4057]"
                          : "h-[58px] w-[58px] rounded-full bg-white"
                      }
                    />
                  </AnimatedPressable>
                </View>

                {recording ? <Text className="mt-3 text-center text-[11px] text-[#c7c7c7]">Tap the red button to stop recording</Text> : null}
              </>
            )}
          </View>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}