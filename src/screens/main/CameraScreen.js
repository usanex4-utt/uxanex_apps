import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, Pressable, Image, StyleSheet, Alert, Platform, Animated, PanResponder, Dimensions, AppState,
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
  const [settingsIcon, setSettingsIcon] = useState("settings-outline");
  const [recording, setRecording] = useState(false);
  const [captured, setCaptured] = useState(null);
  const [capturedType, setCapturedType] = useState("image");
  const [recentGalleryPhoto, setRecentGalleryPhoto] = useState(null);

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
        <View style={styles.topBar}>
          <AnimatedPressable onPress={closeScreen} style={styles.topButton}>
            <Ionicons name="close" size={28} color="#fff" />
          </AnimatedPressable>
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <AnimatedPressable onPress={() => { setFlashOn(false); setFacing((current) => current === "back" ? "front" : "back"); }} style={styles.topButton} disabled={!!captured}>
              <Ionicons name="camera-reverse-outline" size={26} color="#fff" />
            </AnimatedPressable>
            <AnimatedPressable onPress={() => setFlashOn((value) => !value)} style={styles.topButton} disabled={!!captured || facing !== "back"}>
              <View style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="flash" size={23} color={facing === "back" ? "#fff" : "#777"} />
                {!flashOn ? <View style={{ position: "absolute", width: 29, height: 2, borderRadius: 2, backgroundColor: facing === "back" ? "#fff" : "#777", transform: [{ rotate: "-48deg" }] }} /> : null}
              </View>
            </AnimatedPressable>
            <AnimatedPressable onPress={() => {}} style={styles.topButton}>
              <Ionicons name={settingsIcon} size={25} color="#fff" />
            </AnimatedPressable>
          </View>
        </View>
        <View style={styles.settingsIconChoices}>
          {["settings-outline", "options-outline", "construct-outline", "build-outline", "aperture-outline", "camera-outline", "camera-reverse-outline", "flash-outline", "contrast-outline", "color-filter-outline"].map((iconName, index) => (
            <AnimatedPressable
              key={iconName}
              style={[styles.settingsIconChoice, settingsIcon === iconName && styles.settingsIconChoiceActive]}
              onPress={() => setSettingsIcon(iconName)}
            >
              <Ionicons name={iconName} size={21} color="#fff" />
              <Text style={styles.settingsIconNumber}>{index + 1}</Text>
            </AnimatedPressable>
          ))}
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
                      if (item === "post") openGallery();
                    }}
                  >
                    <Text style={[styles.modeText, selectedMode === item && styles.modeActive]}>
                      {item.toUpperCase()}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>
              <View style={styles.captureRow}>
                <View style={{ width: 54 }} />
                <AnimatedPressable
                  onPress={mode === "photo" ? takePhoto : recording ? stopVideo : startVideo}
                  style={[styles.shutterOuter, recording && styles.recordingOuter, { transform: [{ translateY: -8 }] }]}
                >
                  <View style={[styles.shutterInner, (mode === "video" || recording) && styles.videoShutter]} />
                </AnimatedPressable>
                <AnimatedPressable onPress={openGallery} style={styles.galleryButton}>
                  {recentGalleryPhoto ? <Image source={{ uri: recentGalleryPhoto }} style={styles.galleryThumbnail} /> : <View style={styles.galleryThumbnail} />}
                </AnimatedPressable>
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
  root: { flex: 1, backgroundColor: "#000" },
  overlay: { flex: 1, justifyContent: "space-between" },
  topBar: { height: 58, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "transparent" },
  topButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center" },
  settingsIconChoices: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignSelf: "center", maxWidth: 300, gap: 8, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: "rgba(0,0,0,0.28)", borderRadius: 14 },
  settingsIconChoice: { width: 48, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 9, borderWidth: 1, borderColor: "transparent" },
  settingsIconChoiceActive: { borderColor: "#fff", backgroundColor: "rgba(255,255,255,0.14)" },
  settingsIconNumber: { color: "#fff", fontSize: 9, marginTop: 1 },
  brand: { color: "#168CFF", fontSize: 18, fontWeight: "900", letterSpacing: 2 },
  brandWhite: { color: "#fff" },
  bottomArea: { paddingBottom: 20, paddingTop: 22, backgroundColor: "transparent" },
  modeRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 20, paddingHorizontal: 12 },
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
