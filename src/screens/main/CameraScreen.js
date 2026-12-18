import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, TextInput, Pressable, Image, FlatList, StyleSheet, Alert, Platform, Animated, PanResponder, Dimensions, AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { Video, ResizeMode } from "expo-av";

function AnimatedPressable({ children, style, onPress, onPressIn, onPressOut, disabled }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => {
    Animated.spring(scale, { toValue: 1.16, useNativeDriver: true, speed: 35, bounciness: 7 }).start();
    onPressIn?.();
  };
  const pressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 28, bounciness: 5 }).start();
    onPressOut?.();
  };
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable style={style} onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} disabled={disabled}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

export default function CameraScreen({ navigation, onClose, onBackSwipeMove, onBackSwipeEnd }) {
  const screenWidth = Dimensions.get("window").width;
  const backSwipeX = useRef(new Animated.Value(0)).current;
  const closeScreen = () => onClose ? onClose() : navigation.goBack();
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
  // This avoids Android Chrome treating facingMode:"environment" as a soft preference.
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

  const openGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.9,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setCaptured(asset);
        setCapturedType(asset.type === "video" ? "video" : "image");
        if (asset.type !== "video" && asset.uri) {
          setRecentGalleryPhoto(asset.uri);
          if (Platform.OS === "web") {
            try {
              const response = await fetch(asset.uri);
              const blob = await response.blob();
              const reader = new FileReader();
              reader.onloadend = () => {
                if (typeof reader.result === "string") {
                  try { window.localStorage.setItem("utanexa_camera_recent_photo", reader.result); } catch (_) {}
                  setRecentGalleryPhoto(reader.result);
                }
              };
              reader.readAsDataURL(blob);
            } catch (_) {}
          }
        }
      }
    } catch (error) {
      Alert.alert("Gallery unavailable", error?.message || "Please try again.");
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
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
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
          recordingStream.getVideoTracks().forEach((track) => {});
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

  if (!cameraPermission) {
    return <View style={styles.permission}><Text style={styles.permissionText}>Camera is getting ready…</Text></View>;
  }

  if (!cameraPermission.granted) {
    return (
      <SafeAreaView style={styles.permission}>
        <Ionicons name="camera-outline" size={58} color="#fff" />
        <Text style={styles.permissionText}>Allow camera access to use UtaNexa Camera.</Text>
        <AnimatedPressable style={styles.allowButton} onPress={requestCameraPermission}>
          <Text style={styles.allowText}>Allow Camera</Text>
        </AnimatedPressable>
        <AnimatedPressable onPress={closeScreen} style={styles.cancelPermission}>
          <Text style={styles.cancelText}>Go Back</Text>
        </AnimatedPressable>
      </SafeAreaView>
    );
  }

  if (postGalleryOpen) {
    return (
      <View style={styles.postGalleryRoot}>
        <SafeAreaView style={styles.postGallerySafe} edges={["top", "bottom"]}>
          <View style={styles.postGalleryHeader}>
            <Pressable onPress={() => setPostGalleryOpen(false)} style={styles.postGalleryHeaderButton}>
              <Ionicons name="close" size={28} color="#fff" />
            </Pressable>
            <Text style={styles.postGalleryTitle}>New post</Text>
            <Pressable
              onPress={() => {
                if (!selectedPostAsset) return;
                setPostGalleryOpen(false);
                setPostEditorOpen(true);
              }}
              disabled={!selectedPostAsset}
              style={styles.postGalleryNext}
            >
              <Text style={[styles.postGalleryNextText, !selectedPostAsset && { opacity: 0.4 }]}>Next</Text>
            </Pressable>
          </View>

          <View style={styles.postGalleryPreviewWrap}>
            {selectedPostAsset?.uri ? (
              <Image source={{ uri: selectedPostAsset.uri }} style={styles.postGalleryPreview} resizeMode="contain" />
            ) : (
              <View style={styles.postGalleryEmptyPreview}>
                <Ionicons name="image-outline" size={44} color="#777" />
                <Text style={styles.postGalleryEmptyText}>{galleryLoading ? "Loading photos…" : "No photos found"}</Text>
              </View>
            )}
            <Pressable onPress={() => setZoomPreview(true)} style={styles.postGalleryZoom}>
              <Ionicons name="expand-outline" size={20} color="#fff" />
            </Pressable>
          </View>

          <View style={styles.postGallerySubHeader}>
            <Pressable style={styles.postGalleryRecent} onPress={() => {}}>
              <Text style={styles.postGalleryRecentText}>Recent</Text>
              <Ionicons name="chevron-down" size={16} color="#fff" />
            </Pressable>
            <Pressable onPress={() => {
              setMultiSelect((value) => !value);
              setSelectedPostAssets(selectedPostAsset ? [selectedPostAsset] : []);
            }}>
              <Text style={styles.postGallerySelectText}>{multiSelect ? "Done" : "Select"}</Text>
            </Pressable>
          </View>

          <FlatList
            style={styles.postGalleryGrid}
            data={[{ id: "__camera_tile__" }, ...galleryAssets]}
            numColumns={3}
            keyExtractor={(item, index) => item.id || item.uri || String(index)}
            onEndReached={loadMorePostGalleryAssets}
            onEndReachedThreshold={0.6}
            ListFooterComponent={galleryLoadingMore ? <Text style={styles.postGalleryLoadingMore}>Loading more photos…</Text> : null}
            renderItem={({ item }) => {
              if (item.id === "__camera_tile__") {
                return (
                  <Pressable style={styles.postGalleryCameraTile} onPress={() => { setPostGalleryOpen(false); setSelectedMode("post"); setMode("photo"); }}>
                    <Ionicons name="camera-outline" size={30} color="#fff" />
                    <Text style={styles.postGalleryCameraText}>Camera</Text>
                  </Pressable>
                );
              }
              const selected = selectedPostAssets.some((asset) => asset.id === item.id || asset.uri === item.uri);
              return (
                <Pressable style={styles.postGalleryTile} onPress={() => togglePostAsset(item)}>
                  <Image source={{ uri: item.uri }} style={styles.postGalleryTileImage} />
                  {selected ? <View style={styles.postGallerySelectedBadge}><Ionicons name="checkmark" size={15} color="#fff" /></View> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
        {zoomPreview ? (
          <Pressable style={styles.postGalleryZoomOverlay} onPress={() => setZoomPreview(false)}>
            <Pressable style={styles.postGalleryZoomClose} onPress={() => setZoomPreview(false)}>
              <Ionicons name="close" size={28} color="#fff" />
            </Pressable>
            {selectedPostAsset?.uri ? <Image source={{ uri: selectedPostAsset.uri }} style={styles.postGalleryZoomImage} resizeMode="contain" /> : null}
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (postEditorOpen) {
    const chosenAssets = selectedPostAssets.length ? selectedPostAssets : (selectedPostAsset ? [selectedPostAsset] : []);
    return (
      <View style={styles.postGalleryRoot}>
        <SafeAreaView style={styles.postGallerySafe} edges={["top", "bottom"]}>
          <View style={styles.postGalleryHeader}>
            <Pressable onPress={() => { setPostEditorOpen(false); setPostGalleryOpen(true); }} style={styles.postGalleryHeaderButton}>
              <Ionicons name="arrow-back" size={25} color="#fff" />
            </Pressable>
            <Text style={styles.postGalleryTitle}>New post</Text>
            <View style={{ width: 54 }} />
          </View>
          <View style={styles.postEditorMedia}>
            {chosenAssets.length > 0 ? <Image source={{ uri: chosenAssets[0].uri }} style={styles.postEditorImage} resizeMode="contain" /> : null}
            {chosenAssets.length > 1 ? <View style={styles.postEditorCount}><Text style={styles.postEditorCountText}>1 / {chosenAssets.length}</Text></View> : null}
          </View>
          {chosenAssets.length > 1 ? (
            <View style={styles.postEditorThumbRow}>
              {chosenAssets.map((asset, index) => <Image key={asset.id || asset.uri || index} source={{ uri: asset.uri }} style={styles.postEditorThumb} />)}
            </View>
          ) : null}
          <View style={styles.postEditorCaptionWrap}>
            <TextInput value={postCaption} onChangeText={setPostCaption} placeholder="Write a caption..." placeholderTextColor="#858585" multiline maxLength={50} style={styles.postEditorCaption} />
            <Text style={styles.postEditorCountLabel}>{postCaption.length}/50</Text>
          </View>
          <View style={styles.postEditorNotice}>
            <Ionicons name="information-circle-outline" size={18} color="#9aa0a6" />
            <Text style={styles.postEditorNoticeText}>Photo selection and caption are ready. Post publishing is not connected in the current app yet.</Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <Animated.View {...backSwipe.panHandlers} style={[styles.root, onBackSwipeMove ? null : { transform: [{ translateX: backSwipeX }] }]}>
      {captured ? (
        <View style={StyleSheet.absoluteFill}>
          {capturedType === "video" ? (
            <Video source={{ uri: captured.uri }} style={StyleSheet.absoluteFill} resizeMode={ResizeMode.CONTAIN} useNativeControls shouldPlay />
          ) : (
            <Image source={{ uri: captured.uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
          )}
        </View>
      ) : (
        Platform.OS === "web" ? (
          React.createElement("video", {
            ref: webVideoRef,
            autoPlay: true,
            muted: true,
            playsInline: true,
            style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" },
          })
        ) : <CameraView
          key={facing}
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={facing}
          mode={mode === "video" ? "video" : "picture"}
          enableTorch={flashOn && facing === "back"}
          onMountError={(event) => Alert.alert("Camera unavailable", event?.message || "Please try again.")}
        />
      )}

      <SafeAreaView style={styles.overlay} edges={["top", "bottom"]}>
        <View>
          <View style={styles.topBar}>
            <AnimatedPressable onPress={closeScreen} style={styles.topButton}>
              <Ionicons name="close" size={28} color="#fff" />
            </AnimatedPressable>
            <Text style={styles.brand}><Text style={styles.brandAccent}>UTA</Text><Text style={styles.brandWhite}>NEXA</Text></Text>
            <AnimatedPressable onPress={() => navigation.navigate("CameraSettings")} style={styles.topButton}>
              <Ionicons name="settings-outline" size={25} color="#fff" />
            </AnimatedPressable>
          </View>
          <View style={styles.flashRow}>
            <AnimatedPressable onPress={() => setFlashOn((value) => !value)} style={styles.topButton} disabled={!!captured || facing !== "back"}>
              <View style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="flash" size={23} color={facing === "back" ? "#fff" : "#777"} />
                {!flashOn ? <View style={{ position: "absolute", width: 29, height: 2, borderRadius: 2, backgroundColor: facing === "back" ? "#fff" : "#777", transform: [{ rotate: "-48deg" }] }} /> : null}
              </View>
            </AnimatedPressable>
          </View>
        </View>


        <View style={styles.bottomArea}>
          {captured ? (
            <>
              <Text style={styles.previewLabel}>Your capture is ready</Text>
              <View style={styles.actionRow}>
                <AnimatedPressable style={styles.secondaryButton} onPress={() => setCaptured(null)}>
                  <Ionicons name="refresh" size={18} color="#fff" />
                  <Text style={styles.buttonText}>Retake</Text>
                </AnimatedPressable>
                <AnimatedPressable style={styles.primaryButton} onPress={() => useCapture("moment")}>
                  <Ionicons name="add-circle-outline" size={18} color="#fff" />
                  <Text style={styles.buttonText}>Moment</Text>
                </AnimatedPressable>
                {capturedType === "video" ? (
                  <AnimatedPressable style={styles.primaryButton} onPress={() => useCapture("reel")}>
                    <Ionicons name="play-circle-outline" size={18} color="#fff" />
                    <Text style={styles.buttonText}>Reel</Text>
                  </AnimatedPressable>
                ) : null}
              </View>
            </>
          ) : (
            <>
              <View style={styles.modeRow}>
                <AnimatedPressable onPress={() => { setFlashOn(false); setFacing((current) => current === "back" ? "front" : "back"); }} style={[styles.modeSideButton, styles.cameraFlipButton]} disabled={!!captured}>
                  <Ionicons name="camera-reverse-outline" size={25} color="#fff" />
                </AnimatedPressable>
                {(selectedMode === "moment"
                  ? ["post", "moment", "reel"]
                  : selectedMode === "post"
                    ? ["moment", "post", "reel"]
                    : ["post", "reel", "moment"]
                ).map((item) => (
                  <AnimatedPressable
                    key={item}
                    style={styles.modeOption}
                    onPress={() => {
                      setSelectedMode(item);
                      if (item === "moment") setMode("photo");
                      if (item === "reel") setMode("video");
                      if (item === "post") openPostGallery();
                    }}
                  >
                    <Text style={[styles.modeText, selectedMode === item && styles.modeActive]}>
                      {item.toUpperCase()}
                    </Text>
                  </AnimatedPressable>
                ))}
                <AnimatedPressable onPress={openPostGallery} style={[styles.modeSideButton, styles.cameraFlipButton, styles.gallerySideButton]}>
                  {recentGalleryPhoto ? <Image source={{ uri: recentGalleryPhoto }} style={styles.modeGalleryThumbnail} /> : <Ionicons name="images-outline" size={24} color="#fff" />}
                </AnimatedPressable>
              </View>
              <View style={styles.captureRow}>
                <View style={{ width: 54 }} />
                <AnimatedPressable
                  onPress={mode === "photo" ? takePhoto : recording ? stopVideo : startVideo}
                  style={[styles.shutterOuter, recording && styles.recordingOuter, { transform: [{ translateY: -8 }] }]}
                >
                  <View style={[styles.shutterInner, (mode === "video" || recording) && styles.videoShutter]} />
                </AnimatedPressable>
                <View style={{ width: 54 }} />
              </View>
              {recording ? <Text style={styles.hint}>Tap the red button to stop recording</Text> : null}
            </>
          )}
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  postGalleryRoot: { flex: 1, backgroundColor: "#000" },
  postGallerySafe: { flex: 1, backgroundColor: "#000" },
  postGalleryHeader: { height: 54, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  postGalleryHeaderButton: { width: 44, height: 44, alignItems: "flex-start", justifyContent: "center" },
  postGalleryTitle: { color: "#fff", fontSize: 17, fontWeight: "700" },
  postGalleryNext: { minWidth: 54, alignItems: "flex-end", justifyContent: "center", paddingVertical: 10 },
  postGalleryNextText: { color: "#168cff", fontSize: 16, fontWeight: "700" },
  postGalleryPreviewWrap: { width: "100%", height: "43%", backgroundColor: "#090909", alignItems: "center", justifyContent: "center" },
  postGalleryPreview: { width: "100%", height: "100%" },
  postGalleryEmptyPreview: { flex: 1, alignItems: "center", justifyContent: "center" },
  postGalleryEmptyText: { color: "#888", marginTop: 10, fontSize: 13 },
  postGalleryZoom: { position: "absolute", right: 14, bottom: 14, width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  postGallerySubHeader: { height: 48, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#171717" },
  postGalleryRecent: { flexDirection: "row", alignItems: "center", gap: 5 },
  postGalleryRecentText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  postGallerySelectText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  postGalleryGrid: { flex: 1 },
  postGalleryLoadingMore: { color: "#999", textAlign: "center", padding: 14, fontSize: 12 },
  postEditorMedia: { flex: 1, minHeight: 220, backgroundColor: "#080808", alignItems: "center", justifyContent: "center" },
  postEditorImage: { width: "100%", height: "100%" },
  postEditorCount: { position: "absolute", right: 14, bottom: 14, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: "rgba(0,0,0,0.65)" },
  postEditorCountText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  postEditorThumbRow: { flexDirection: "row", padding: 10, gap: 8, maxHeight: 82 },
  postEditorThumb: { width: 62, height: 62, borderRadius: 6 },
  postEditorCaptionWrap: { paddingHorizontal: 16, paddingVertical: 14, minHeight: 120, backgroundColor: "#111" },
  postEditorCaption: { color: "#fff", fontSize: 15, minHeight: 82, textAlignVertical: "top" },
  postEditorCountLabel: { color: "#777", fontSize: 11, textAlign: "right" },
  postEditorNotice: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#090909" },
  postEditorNoticeText: { color: "#9aa0a6", fontSize: 12, flex: 1, lineHeight: 18 },
  postGalleryCameraTile: { width: "33.3333%", aspectRatio: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#202020", borderWidth: 0.5, borderColor: "#111" },
  postGalleryCameraText: { color: "#fff", fontSize: 12, marginTop: 5 },
  postGalleryTile: { width: "33.3333%", aspectRatio: 1, padding: 0.5 },
  postGalleryTileImage: { width: "100%", height: "100%", backgroundColor: "#151515" },
  postGallerySelectedBadge: { position: "absolute", top: 7, right: 7, width: 23, height: 23, borderRadius: 12, backgroundColor: "#168cff", borderWidth: 1.5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  postGalleryZoomOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000", zIndex: 20, alignItems: "center", justifyContent: "center" },
  postGalleryZoomImage: { width: "100%", height: "100%" },
  postGalleryZoomClose: { position: "absolute", top: 48, right: 18, zIndex: 21, width: 42, height: 42, alignItems: "center", justifyContent: "center" },
  root: { flex: 1, backgroundColor: "#000" },
  overlay: { flex: 1, justifyContent: "space-between" },
  topBar: { height: 58, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "transparent" },
  flashRow: { height: 42, paddingHorizontal: 18, alignItems: "flex-end", justifyContent: "center" },
  topButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center" },
  brand: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  brandAccent: { color: "#168CFF" },
  brandWhite: { color: "#fff" },
  bottomArea: { paddingBottom: 20, paddingTop: 22, backgroundColor: "transparent" },
  modeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20, paddingHorizontal: 8 },
  modeSideButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center" },
  cameraFlipButton: { borderWidth: 1.5, borderColor: "#fff", borderRadius: 6 },
  gallerySideButton: { overflow: "hidden" },
  modeGalleryThumbnail: { width: "100%", height: "100%", borderRadius: 5, resizeMode: "cover" },
  modeOption: { flex: 1, alignItems: "center", justifyContent: "center" },
  modeText: { color: "#b9b9b9", fontSize: 12, fontWeight: "800", letterSpacing: 1.5, padding: 8 },
  modeActive: { color: "#fff", fontSize: 14 },
  captureRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-around" },
  shutterOuter: { width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  recordingOuter: { borderColor: "#ff4057" },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },
  videoShutter: { backgroundColor: "#ff4057", borderRadius: 12, width: 34, height: 34 },
  galleryButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1.5, borderColor: "#fff", backgroundColor: "transparent", overflow: "hidden" },
  galleryThumbnail: { width: "100%", height: "100%", resizeMode: "cover" },
  hint: { color: "#c7c7c7", fontSize: 11, textAlign: "center", marginTop: 14 },
  previewLabel: { color: "#fff", fontSize: 13, fontWeight: "700", textAlign: "center", marginBottom: 14 },
  actionRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10, flexWrap: "wrap", paddingHorizontal: 12 },
  secondaryButton: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 24, backgroundColor: "#30343a" },
  primaryButton: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 24, backgroundColor: "#168cff" },
  buttonText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  permission: { flex: 1, backgroundColor: "#090b10", alignItems: "center", justifyContent: "center", padding: 30 },
  permissionText: { color: "#fff", textAlign: "center", fontSize: 15, marginTop: 18, lineHeight: 22 },
  allowButton: { marginTop: 24, paddingHorizontal: 28, paddingVertical: 13, borderRadius: 25, backgroundColor: "#168cff" },
  allowText: { color: "#fff", fontWeight: "800" },
  cancelPermission: { marginTop: 18, padding: 10 },
  cancelText: { color: "#cbd5e1", fontWeight: "600" },
});
