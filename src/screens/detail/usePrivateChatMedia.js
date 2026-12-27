import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";

const mimeFromName = (name = "") => {
  const ext = String(name).split(".").pop()?.toLowerCase();
  const types = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    mp4: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    opus: "audio/opus",
    m4a: "audio/mp4",
    aac: "audio/aac",
    pdf: "application/pdf",
    txt: "text/plain",
    csv: "text/csv",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  };
  return types[ext] || "application/octet-stream";
};

const makeFile = (asset, fallbackName = "attachment") => {
  const mime = asset?.mimeType || (String(asset?.type || "").includes("/") ? asset.type : "");
  const fallbackByMime = {
    "image/jpeg": "photo.jpg",
    "image/png": "photo.png",
    "image/webp": "photo.webp",
    "image/gif": "photo.gif",
    "video/mp4": "video.mp4",
    "video/quicktime": "video.mov",
    "video/webm": "video.webm",
    "audio/mpeg": "audio.mp3",
    "audio/mp4": "audio.m4a",
    "audio/wav": "audio.wav",
    "audio/ogg": "audio.ogg",
  };
  const name = asset?.fileName || asset?.name || fallbackByMime[mime] || fallbackName;
  return {
    uri: asset?.uri,
    name,
    type: mime || mimeFromName(name),
  };
};

export function usePrivateChatMedia({ uploadAndSend, closeAttach }) {
  const runPicker = async (picker) => {
    closeAttach?.();
    try {
      const result = await picker();
      if (!result || result.canceled || result.cancelled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return;
      await uploadAndSend(makeFile(asset));
    } catch (error) {
      Alert.alert("Unable to select file", error?.message || "Please try again.");
    }
  };

  const openCamera = async () =>
    runPicker(async () => {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Camera permission needed", "Allow camera access to take a photo or video.");
        return null;
      }
      return ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.85,
      });
    });

  const pickMedia = async () =>
    runPicker(async () => {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Gallery permission needed", "Allow photo and video access to choose media.");
        return null;
      }
      return ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.85,
        selectionLimit: 1,
      });
    });

  const pickDocument = async () =>
    runPicker(async () => {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return result;
      const asset = result.assets[0];
      return { canceled: false, assets: [{ ...asset, fileName: asset.name }] };
    });

  const pickAudio = async () =>
    runPicker(async () => {
      const result = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return result;
      const asset = result.assets[0];
      return { canceled: false, assets: [{ ...asset, fileName: asset.name }] };
    });

  return { openCamera, pickMedia, pickDocument, pickAudio };
}
