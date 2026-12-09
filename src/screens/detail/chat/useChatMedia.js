import { useRef, useState } from "react";
import { Alert, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Audio } from "expo-av";

/**
 * Media pickers + voice recorder for chat composer.
 * All actions funnel into the caller-supplied `send(file)` function.
 */
export function useChatMedia({ send }) {
  const [recording, setRecording] = useState(false);
  const [recMs, setRecMs] = useState(0);
  const recRef = useRef(null);

  const pickMedia = async (onClose) => {
    onClose?.();
    try {
      const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!p.granted) {
        return Alert.alert("Permission needed", "Allow photo library access.");
      }
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.85,
      });
      if (r.canceled) return;
      const a = r.assets[0];
      const vid = a.type === "video";
      send({
        uri: a.uri,
        name: a.fileName || (vid ? "video.mp4" : "photo.jpg"),
        type: a.mimeType || (vid ? "video/mp4" : "image/jpeg"),
      });
    } catch (e) {
      Alert.alert("Unable to select media", e.message);
    }
  };

  const pickDocument = async (onClose) => {
    onClose?.();
    try {
      const r = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
      });
      if (r.canceled) return;
      const a = r.assets[0];
      if (!a.name) {
        return Alert.alert("Invalid file", "File name is missing.");
      }
      send({
        uri: a.uri,
        name: a.name,
        type: a.mimeType || "application/octet-stream",
      });
    } catch (e) {
      Alert.alert("Unable to select file", e.message);
    }
  };

  const pickAudio = async (onClose) => {
    onClose?.();
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        copyToCacheDirectory: true,
      });
      if (r.canceled) return;
      const a = r.assets[0];
      if (!a.name) {
        return Alert.alert("Invalid audio", "Audio file name is missing.");
      }
      send({
        uri: a.uri,
        name: a.name,
        type: a.mimeType || "audio/mpeg",
      });
    } catch (e) {
      Alert.alert("Unable to select audio", e.message);
    }
  };

  const openCamera = async (onClose) => {
    onClose?.();
    try {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) {
        return Alert.alert("Permission needed", "Allow camera access.");
      }
      const r = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.85,
      });
      if (r.canceled) return;
      const a = r.assets[0];
      const vid = a.type === "video";
      send({
        uri: a.uri,
        name: a.fileName || (vid ? "video.mp4" : "photo.jpg"),
        type: a.mimeType || (vid ? "video/mp4" : "image/jpeg"),
      });
    } catch (e) {
      Alert.alert("Camera error", e.message);
    }
  };

  const startRec = async (onClose) => {
    onClose?.();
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
        250
      );
      recRef.current = rec;
      setRecMs(0);
      setRecording(true);
    } catch (e) {
      Alert.alert("Could not record", e.message);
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
        send({
          uri,
          name: `voice-${Date.now()}.m4a`,
          type: "audio/m4a",
        });
      }
    } catch (e) {
      console.warn("Recording stop error:", e);
    }
  };

  return {
    recording,
    recMs,
    recRef,
    pickMedia,
    pickDocument,
    pickAudio,
    openCamera,
    startRec,
    stopRec,
  };
}
