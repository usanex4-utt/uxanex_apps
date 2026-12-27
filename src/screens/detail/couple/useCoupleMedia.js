import { useRef, useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Audio } from "expo-av";

function inferMediaMeta(asset) {
  const mime = (asset?.mimeType || "").toLowerCase();
  const isVideo = mime.startsWith("video/") || asset?.type === "video";
  const fallbackName = isVideo ? "video.mp4" : "photo.jpg";
  const fallbackMime = isVideo ? "video/mp4" : "image/jpeg";
  return {
    uri: asset.uri,
    name: asset.fileName || fallbackName,
    type: mime || fallbackMime,
    isVideo,
  };
}

export function useCoupleMedia({ uploadAndSend, closeAttach }) {
  const [recording, setRecording] = useState(false);
  const [recMs, setRecMs] = useState(0);
  const recRef = useRef(null);

  const pickMedia = async () => {
    closeAttach?.();
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) {
      return Alert.alert("Permission needed", "Allow photo library access.");
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 0.85,
    });
    if (r.canceled) return;
    uploadAndSend(inferMediaMeta(r.assets[0]));
  };

  const openCamera = async () => {
    closeAttach?.();
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      return Alert.alert("Permission needed", "Allow camera access.");
    }
    const r = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 0.85,
    });
    if (r.canceled) return;
    uploadAndSend(inferMediaMeta(r.assets[0]));
  };

  const pickDocument = async () => {
    closeAttach?.();
    const r = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    const a = r.assets[0];
    uploadAndSend({
      uri: a.uri,
      name: a.name || "file",
      type: a.mimeType || "application/octet-stream",
    });
  };

  const pickAudio = async () => {
    closeAttach?.();
    const r = await DocumentPicker.getDocumentAsync({
      type: "audio/*",
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    const a = r.assets[0];
    uploadAndSend({
      uri: a.uri,
      name: a.name || "audio.m4a",
      type: a.mimeType || "audio/mpeg",
    });
  };

  const startRec = async () => {
    closeAttach?.();
    try {
      const p = await Audio.requestPermissionsAsync();
      if (!p.granted) {
        return Alert.alert("Permission needed", "Allow microphone access.");
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
        (s) => setRecMs(s.durationMillis || 0),
        250,
      );
      recRef.current = rec;
      setRecMs(0);
      setRecording(true);
    } catch (e) {
      Alert.alert("Could not record", e?.message || "Unknown error");
    }
  };

  const stopRec = async (shouldSend) => {
    const rec = recRef.current;
    recRef.current = null;
    setRecording(false);
    if (!rec) return;
    try {
      await rec.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = rec.getURI();
      if (shouldSend && uri && recMs > 600) {
        uploadAndSend({
          uri,
          name: `voice-${Date.now()}.m4a`,
          type: "audio/m4a",
        });
      }
    } catch {}
  };

  return {
    recording,
    recMs,
    pickMedia,
    openCamera,
    pickDocument,
    pickAudio,
    startRec,
    stopRec,
  };
}
