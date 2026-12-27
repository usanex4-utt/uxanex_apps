import { useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable, ActivityIndicator, Alert } from "react-native";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";

export default function PrivateChatCamera({ visible, onClose, onCapture }) {
  const cameraRef = useRef(null);
  const recordingTask = useRef(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [videoMode, setVideoMode] = useState(false);
  const [facing, setFacing] = useState("back");
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  useEffect(() => {
    if (!recording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (visible && !cameraPermission?.granted && cameraPermission?.canAskAgain !== false) {
      requestCameraPermission();
    }
  }, [visible, cameraPermission?.granted, cameraPermission?.canAskAgain, requestCameraPermission]);

  const close = () => {
    if (recording) cameraRef.current?.stopRecording();
    setRecording(false);
    setReady(false);
    onClose?.();
  };

  const ensureCamera = async () => {
    if (cameraPermission?.granted) return true;
    const result = await requestCameraPermission();
    if (!result?.granted) {
      Alert.alert("Camera permission needed", "Allow UtaNexa to use your camera.");
      return false;
    }
    return true;
  };

  const takePhoto = async () => {
    if (busy || !ready) return;
    const allowed = await ensureCamera();
    if (!allowed) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.85 });
      if (photo?.uri) {
        onClose?.();
        await onCapture?.({ uri: photo.uri, name: "camera-photo.jpg", type: "image/jpeg" });
      }
    } catch (error) {
      Alert.alert("Camera error", error?.message || "Could not capture photo.");
    } finally {
      setBusy(false);
    }
  };

  const startVideo = async () => {
    if (busy || !ready || recording) return;
    const allowed = await ensureCamera();
    if (!allowed) return;
    let mic = micPermission;
    if (!mic?.granted) mic = await requestMicPermission();
    if (!mic?.granted) {
      Alert.alert(
        "Microphone permission needed",
        "Allow microphone access to record video with sound.",
      );
      return;
    }
    setRecording(true);
    recordingTask.current = cameraRef.current?.recordAsync({ maxDuration: 60 });
  };

  const stopVideo = async () => {
    if (!recording) return;
    setRecording(false);
    setBusy(true);
    try {
      cameraRef.current?.stopRecording();
      const video = await recordingTask.current;
      recordingTask.current = null;
      if (video?.uri) {
        onClose?.();
        await onCapture?.({ uri: video.uri, name: "camera-video.mp4", type: "video/mp4" });
      }
    } catch (error) {
      Alert.alert("Camera error", error?.message || "Could not save video.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={!!visible} animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "#05070b" }}>
        {cameraPermission?.granted ? (
          <CameraView
            ref={cameraRef}
            style={{ flex: 1 }}
            facing={facing}
            mode={videoMode ? "video" : "picture"}
            onCameraReady={() => setReady(true)}
          />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 28 }}>
            <Ionicons name="camera-outline" size={54} color="#fff" />
            <Text style={{ color: "#fff", marginTop: 14, textAlign: "center" }}>
              Camera permission is required.
            </Text>
            <Pressable
              onPress={ensureCamera}
              style={{
                marginTop: 20,
                backgroundColor: "#2563eb",
                paddingHorizontal: 22,
                paddingVertical: 12,
                borderRadius: 24,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>Allow camera</Text>
            </Pressable>
          </View>
        )}
        <View
          style={{
            position: "absolute",
            top: 12,
            left: 14,
            right: 14,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Pressable
            onPress={close}
            hitSlop={14}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "rgba(0,0,0,0.58)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
          {recording ? (
            <Text
              style={{
                color: "#fff",
                fontWeight: "800",
                fontSize: 16,
                backgroundColor: "rgba(190,25,35,0.9)",
                paddingHorizontal: 13,
                paddingVertical: 7,
                borderRadius: 18,
              }}
            >{`${String(Math.floor(recordingSeconds / 60)).padStart(2, "0")}:${String(recordingSeconds % 60).padStart(2, "0")}`}</Text>
          ) : (
            <View style={{ width: 44 }} />
          )}
          <Pressable
            onPress={() =>
              !recording && setFacing((value) => (value === "back" ? "front" : "back"))
            }
            disabled={recording}
            hitSlop={12}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "rgba(0,0,0,0.58)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="camera-reverse-outline" size={25} color="#fff" />
          </Pressable>
        </View>
        {cameraPermission?.granted ? (
          <View
            style={{ position: "absolute", bottom: 38, left: 0, right: 0, alignItems: "center" }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 24, marginBottom: 22 }}>
              <Pressable
                onPress={() => !recording && setVideoMode(false)}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 18,
                  backgroundColor: !videoMode ? "#ffffff" : "rgba(0,0,0,0.55)",
                }}
              >
                <Text style={{ color: !videoMode ? "#111827" : "#fff", fontWeight: "800" }}>
                  PHOTO
                </Text>
              </Pressable>
              <Pressable
                onPress={() => !recording && setVideoMode(true)}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: 18,
                  backgroundColor: videoMode ? "#ffffff" : "rgba(0,0,0,0.55)",
                }}
              >
                <Text style={{ color: videoMode ? "#111827" : "#fff", fontWeight: "800" }}>
                  VIDEO
                </Text>
              </Pressable>
            </View>
            <Pressable
              disabled={busy || !ready}
              onPress={videoMode ? (recording ? stopVideo : startVideo) : takePhoto}
              style={{
                width: 76,
                height: 76,
                borderRadius: 38,
                borderWidth: 5,
                borderColor: "#fff",
                backgroundColor: recording ? "#dc2626" : "rgba(255,255,255,0.18)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <View
                  style={{
                    width: recording ? 28 : 54,
                    height: recording ? 28 : 54,
                    borderRadius: recording ? 7 : 27,
                    backgroundColor: recording ? "#ef4444" : "#fff",
                  }}
                />
              )}
            </Pressable>
            <Text style={{ color: "#fff", marginTop: 10, fontSize: 12 }}>
              {recording
                ? "Tap to stop recording"
                : videoMode
                  ? "Tap to record video (up to 60 sec)"
                  : "Tap to take photo"}
            </Text>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
