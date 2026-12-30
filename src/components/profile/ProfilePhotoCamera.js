import { useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable, ActivityIndicator, Alert, useWindowDimensions } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";

export default function ProfilePhotoCamera({ visible, onClose, onCapture }) {
  const cameraRef = useRef(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [facing, setFacing] = useState("back");
  const [torch, setTorch] = useState(false);
  const { width, height } = useWindowDimensions();
  const frameSize = Math.min(width - 28, height * 0.62, 440);

  useEffect(() => {
    if (visible) {
      setReady(false);
      if (!permission?.granted && permission?.canAskAgain !== false) requestPermission();
    }
  }, [visible, permission?.granted, permission?.canAskAgain, requestPermission]);

  const close = () => {
    if (busy) return;
    setReady(false);
    onClose?.();
  };

  const switchCamera = () => {
    if (busy) return;
    setReady(false);
    setFacing((value) => {
      const nextFacing = value === "back" ? "front" : "back";
      setTorch(nextFacing === "back");
      return nextFacing;
    });
  };

  const capture = async () => {
    if (!ready || busy || !cameraRef.current) return;
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9, skipProcessing: false });
      if (photo?.uri) {
        onClose?.();
        await onCapture?.({
          uri: photo.uri,
          name: "profile-photo.jpg",
          type: "image/jpeg",
          mimeType: "image/jpeg",
        });
      }
    } catch (error) {
      Alert.alert("Camera error", error?.message || "Could not capture photo. Please try again.");
    } finally {
      setBusy(false);
      setReady(false);
    }
  };

  return (
    <Modal visible={!!visible} animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "#08090B", alignItems: "center", justifyContent: "center" }}>
        <View style={{ position: "absolute", top: 18, left: 18, right: 18, zIndex: 2, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable onPress={close} disabled={busy} hitSlop={12} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#202226", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="close" size={25} color="#FFFFFF" />
          </Pressable>
          <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>Take profile photo</Text>
          <Pressable onPress={switchCamera} disabled={busy} hitSlop={12} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#202226", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="camera-reverse-outline" size={24} color="#FFFFFF" />
          </Pressable>
        </View>

        {permission?.granted ? (
          <View style={{ position: "absolute", top: (height - frameSize) / 2, left: (width - frameSize) / 2, width: frameSize, height: frameSize, borderRadius: 18, overflow: "hidden", borderWidth: 2, borderColor: "#FFFFFF", backgroundColor: "#17191D" }}>
            <CameraView
              key={facing}
              ref={cameraRef}
              style={{ width: "100%", height: "100%" }}
              facing={facing}
              mode="picture"
              ratio="1:1"
              enableTorch={torch && facing === "back"}
              onCameraReady={() => setReady(true)}
              onMountError={(error) => Alert.alert("Camera unavailable", error?.message || "Could not open camera.")}
            />
          </View>
        ) : (
          <View style={{ position: "absolute", top: (height - frameSize) / 2, left: (width - frameSize) / 2, width: frameSize, height: frameSize, borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <Ionicons name="camera-outline" size={48} color="#FFFFFF" />
            <Text style={{ color: "#FFFFFF", textAlign: "center", marginTop: 14 }}>Camera permission is required to take your profile photo.</Text>
            <Pressable onPress={requestPermission} style={{ marginTop: 18, paddingHorizontal: 20, paddingVertical: 11, borderRadius: 22, backgroundColor: "#FFFFFF" }}>
              <Text style={{ color: "#08090B", fontWeight: "700" }}>Allow camera</Text>
            </Pressable>
          </View>
        )}

        <View style={{ position: "absolute", bottom: 34, alignItems: "center", width: "100%" }}>
          <Pressable onPress={() => setTorch((value) => !value)} disabled={!ready || busy || facing !== "back"} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 22, backgroundColor: torch ? "#FFFFFF" : "#202226", opacity: facing !== "back" ? 0.45 : 1 }}>
            <Ionicons name={torch ? "flashlight" : "flashlight-outline"} size={19} color={torch ? "#08090B" : "#FFFFFF"} />
            <Text style={{ color: torch ? "#08090B" : "#FFFFFF", fontSize: 13, fontWeight: "600" }}>Flash {torch ? "On" : "Off"}</Text>
          </Pressable>
          <Text style={{ color: "#A9A9A9", fontSize: 13, marginTop: 12 }}>Keep your face inside the square frame</Text>
          <Pressable onPress={capture} disabled={!ready || busy || !permission?.granted} style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: "#FFFFFF", marginTop: 18, alignItems: "center", justifyContent: "center", opacity: !ready || busy ? 0.55 : 1 }}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: "#FFFFFF" }} />}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
