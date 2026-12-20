import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, TextInput, Pressable, ScrollView, Alert, Image,
  ActivityIndicator, Platform, KeyboardAvoidingView, Keyboard, Modal, PanResponder,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Audio, Video } from "expo-av";
import * as MediaLibrary from "expo-media-library";
import { BlurView } from "expo-blur";
import { MomentsAPI } from "../../api/moments";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import AudienceSheet from "./AudienceSheet";
import { THEME_COLORS } from "./momentUtils";
import { useAuth } from "../../context/AuthContext";

const FONT_STYLES = [
  { id:"classic", label:"Classic", family:"sans-serif", weight:"700" },
  { id:"elegant", label:"Elegant", family:"cursive", weight:"400", italic:true },
  { id:"directional", label:"Directional", family:"sans-serif-condensed", weight:"900" },
  { id:"literature", label:"Literature", family:"serif", weight:"400" },
  { id:"clean", label:"Clean", family:"sans-serif", weight:"400" },
  { id:"bold", label:"Bold", family:"sans-serif-black", weight:"900" },
  { id:"thin", label:"Thin", family:"sans-serif-thin", weight:"300" },
  { id:"modern", label:"Modern", family:"sans-serif-medium", weight:"500" },
  { id:"typewriter", label:"Typewriter", family:"monospace", weight:"400" },
  { id:"casual", label:"Casual", family:"casual", weight:"400" },
  { id:"smallcaps", label:"Small Caps", family:"sans-serif-smallcaps", weight:"700" },
  { id:"serif_italic", label:"Serif Italic", family:"serif", weight:"700", italic:true },
];

const MOMENT_VIDEO_EFFECTS = [
  { id: "original", name: "Original", color: "transparent", thumbnail: "https://randomuser.me/api/portraits/men/1.jpg" },
  { id: "golden", name: "Golden Hour", color: "rgba(255,164,55,0.20)", thumbnail: "https://randomuser.me/api/portraits/women/1.jpg" },
  { id: "arctic", name: "Arctic Blue", color: "rgba(72,174,255,0.22)", thumbnail: "https://randomuser.me/api/portraits/men/2.jpg" },
  { id: "rose", name: "Rose Glow", color: "rgba(255,93,150,0.18)", thumbnail: "https://randomuser.me/api/portraits/women/2.jpg" },
  { id: "violet", name: "Violet Dream", color: "rgba(137,82,255,0.22)", thumbnail: "https://randomuser.me/api/portraits/women/3.jpg" },
  { id: "emerald", name: "Emerald", color: "rgba(30,190,135,0.18)", thumbnail: "https://randomuser.me/api/portraits/men/3.jpg" },
  { id: "noir", name: "Noir", color: "rgba(0,0,0,0.34)", thumbnail: "https://randomuser.me/api/portraits/women/4.jpg" },
  { id: "vintage", name: "Vintage", color: "rgba(173,112,55,0.24)", thumbnail: "https://randomuser.me/api/portraits/men/4.jpg" },
  { id: "soft", name: "Soft Focus", color: "rgba(255,255,255,0.22)", thumbnail: "https://randomuser.me/api/portraits/women/5.jpg" },
  { id: "neon", name: "Neon Night", color: "rgba(205,40,255,0.20)", thumbnail: "https://randomuser.me/api/portraits/men/5.jpg" },
  { id: "cinematic", name: "Cinematic", color: "rgba(35,55,95,0.25)", thumbnail: "https://randomuser.me/api/portraits/women/6.jpg" },
  { id: "sunset", name: "Warm Sunset", color: "rgba(255,120,45,0.24)", thumbnail: "https://randomuser.me/api/portraits/men/6.jpg" },
  { id: "cool", name: "Cool Tone", color: "rgba(45,135,190,0.22)", thumbnail: "https://randomuser.me/api/portraits/women/7.jpg" },
  { id: "dreamy", name: "Dreamy", color: "rgba(225,170,255,0.22)", thumbnail: "https://randomuser.me/api/portraits/men/7.jpg" },
  { id: "retro", name: "Retro Film", color: "rgba(180,125,70,0.25)", thumbnail: "https://randomuser.me/api/portraits/women/8.jpg" },
  { id: "matte", name: "Matte", color: "rgba(80,85,95,0.20)", thumbnail: "https://randomuser.me/api/portraits/men/8.jpg" },
  { id: "vivid", name: "Vivid", color: "rgba(255,40,85,0.16)", thumbnail: "https://randomuser.me/api/portraits/women/9.jpg" },
  { id: "moody", name: "Moody", color: "rgba(30,35,65,0.32)", thumbnail: "https://randomuser.me/api/portraits/men/9.jpg" },
  { id: "frost", name: "Frost", color: "rgba(170,225,255,0.30)", thumbnail: "https://randomuser.me/api/portraits/women/10.jpg" },
  { id: "beauty", name: "Beauty Glow", color: "rgba(255,190,205,0.24)", thumbnail: "https://randomuser.me/api/portraits/men/10.jpg" },
];


const TYPES = [
  ["text",         "Text",       "text-outline"],
  ["image",        "Photo",      "image-outline"],
  ["video",        "Video",      "videocam-outline"],
  ["gif",          "GIF",        "film-outline"],
  ["countdown",    "Countdown",  "timer-outline"],
  ["emoji_slider", "Emoji slider","happy-outline"],
];

export default function MomentEditorScreen({ navigation, route }) {
  const { user } = useAuth();
  const publishAsPost = route?.params?.publishAs === "post";
  const selectedRouteAsset = route?.params?.selectedAsset || null;
  const inferredAssetType = selectedRouteAsset?.type === "video" || selectedRouteAsset?.mimeType?.startsWith("video/")
    ? "video"
    : selectedRouteAsset ? "image" : null;
  const initialType = route?.params?.initialType || inferredAssetType;
  const [type, setType] = useState(
    ["text", "image", "video", "gif", "countdown", "emoji_slider"].includes(initialType)
      ? initialType
      : "text"
  );
  const [caption, setCaption] = useState("");
  const [fontStyleId, setFontStyleId] = useState("classic");
  const [textColor, setTextColor] = useState("#ffffff");
  const [textAlign, setTextAlign] = useState("center");
  const [textBackgroundEnabled, setTextBackgroundEnabled] = useState(false);
  const [italicEnabled, setItalicEnabled] = useState(false);
  const [fontSize, setFontSize] = useState(17);
  const [showFontSizeControl, setShowFontSizeControl] = useState(false);
  const fontSizeStartRef = useRef(17);
  const fontSizeRef = useRef(17);
  const [fontModalOpen, setFontModalOpen] = useState(false);
  const fontEditOriginalRef = useRef(null);
  const openFontEditor = () => {
    if (!fontModalOpen) {
      fontEditOriginalRef.current = { caption, fontStyleId, fontSize, textColor, textAlign, textBackgroundEnabled, italicEnabled };
    }
    setFontModalOpen(true);
  };
  const cancelFontEditor = () => {
    const original = fontEditOriginalRef.current;
    if (original) {
      setCaption(original.caption);
      setFontStyleId(original.fontStyleId);
      setFontSize(original.fontSize);
      fontSizeRef.current = original.fontSize;
      setTextColor(original.textColor);
      setTextAlign(original.textAlign);
      setTextBackgroundEnabled(original.textBackgroundEnabled);
      setItalicEnabled(original.italicEnabled);
    }
    fontEditOriginalRef.current = null;
    Keyboard.dismiss();
    setFontModalOpen(false);
  };
  const finishFontEditor = () => {
    fontEditOriginalRef.current = null;
    Keyboard.dismiss();
    setFontModalOpen(false);
  };
  const [fontKeyboardHeight, setFontKeyboardHeight] = useState(0);
  const [stickerModalOpen, setStickerModalOpen] = useState(false);
  const [drawModalOpen, setDrawModalOpen] = useState(false);
  const [drawStrokes, setDrawStrokes] = useState([]);
  const [drawColor, setDrawColor] = useState("#ffffff");
  const [drawWidth, setDrawWidth] = useState(5);
  const [drawTool, setDrawTool] = useState("pen");
  const [currentDrawStroke, setCurrentDrawStroke] = useState(null);
  const [drawCanvasSize, setDrawCanvasSize] = useState({ width: 1, height: 1 });
  const drawOriginalRef = useRef([]);
  const drawSizeRef = useRef({ width: 1, height: 1 });
  const drawResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => {
      const w = Math.max(1, drawSizeRef.current.width), h = Math.max(1, drawSizeRef.current.height);
      setCurrentDrawStroke({ color: drawColor, width: drawTool === "eraser" ? drawWidth * 4 : drawWidth, erase: drawTool === "eraser", points: [{ x: e.nativeEvent.locationX / w, y: e.nativeEvent.locationY / h }] });
    },
    onPanResponderMove: e => {
      const w = Math.max(1, drawSizeRef.current.width), h = Math.max(1, drawSizeRef.current.height);
      setCurrentDrawStroke(stroke => stroke ? { ...stroke, points: [...stroke.points, { x: e.nativeEvent.locationX / w, y: e.nativeEvent.locationY / h }] } : stroke);
    },
    onPanResponderRelease: () => setCurrentDrawStroke(stroke => { if (stroke) setDrawStrokes(items => [...items, stroke]); return null; }),
    onPanResponderTerminate: () => setCurrentDrawStroke(null),
  })).current;
  const openDrawEditor = () => {
    drawOriginalRef.current = drawStrokes;
    setCurrentDrawStroke(null);
    setDrawModalOpen(true);
  };
  const cancelDrawEditor = () => {
    setDrawStrokes(drawOriginalRef.current || []);
    setCurrentDrawStroke(null);
    setDrawModalOpen(false);
  };
  const finishDrawEditor = () => {
    drawOriginalRef.current = drawStrokes;
    setCurrentDrawStroke(null);
    setDrawModalOpen(false);
  };
  const renderDrawOverlay = (width, height) => {
    const allStrokes = [...drawStrokes, ...(currentDrawStroke ? [currentDrawStroke] : [])];
    return allStrokes.map((stroke, strokeIndex) => stroke.points.map((point, pointIndex) => {
      const diameter = stroke.width;
      if (pointIndex === 0) return <View key={strokeIndex + "-" + pointIndex} pointerEvents="none" style={{ position: "absolute", left: point.x * width - diameter / 2, top: point.y * height - diameter / 2, width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: stroke.erase ? "rgba(0,0,0,0)" : stroke.color }} />;
      const previous = stroke.points[pointIndex - 1];
      const dx = (point.x - previous.x) * width, dy = (point.y - previous.y) * height;
      const length = Math.sqrt(dx * dx + dy * dy);
      return <View key={strokeIndex + "-" + pointIndex} pointerEvents="none" style={{ position: "absolute", left: ((point.x + previous.x) * width) / 2 - length / 2, top: ((point.y + previous.y) * height) / 2 - diameter / 2, width: length, height: diameter, borderRadius: diameter / 2, backgroundColor: stroke.erase ? "rgba(0,0,0,0)" : stroke.color, transform: [{ rotate: Math.atan2(dy, dx) + "rad" }] }} />;
    }));
  };

  const [effectModalOpen, setEffectModalOpen] = useState(false);
  const effectOriginalRef = useRef("original");
  const openEffectEditor = () => {
    effectOriginalRef.current = selectedEffect;
    setEffectModalOpen(true);
  };
  const cancelEffectEditor = () => {
    setSelectedEffect(effectOriginalRef.current || "original");
    setEffectModalOpen(false);
    setPressedToolbarIcon(null);
  };
  const finishEffectEditor = () => {
    effectOriginalRef.current = selectedEffect;
    setEffectModalOpen(false);
    setPressedToolbarIcon(null);
  };
  const [effectViewportWidth, setEffectViewportWidth] = useState(360);
  const effectScrollRef = useRef(null);
  const [selectedEffect, setSelectedEffect] = useState("original");
  const [selectedSticker, setSelectedSticker] = useState("");
  const [stickerSize, setStickerSize] = useState(60);
  const stickerSizeRef = useRef(60);
  const [stickerPosition, setStickerPosition] = useState({ x: 0.5, y: 0.35 });
  const stickerPositionRef = useRef({ x: 0.5, y: 0.35 });
  const videoSizeRef = useRef({ width: 1, height: 1 });
  const stickerStartRef = useRef({ x: 0.5, y: 0.35 });
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const [themeIdx, setThemeIdx] = useState(-1);
  const [asset, setAsset] = useState(route?.params?.selectedAsset || null);
  const [gifUrl, setGifUrl] = useState("");
  const [gifGalleryOpen, setGifGalleryOpen] = useState(false);
  const [gifGalleryAssets, setGifGalleryAssets] = useState([]);
  const [countdownTitle, setCountdownTitle] = useState("");
  const [countdownDate, setCountdownDate] = useState("");
  const [sliderEmoji, setSliderEmoji] = useState("❤️");
  const [sliderValue, setSliderValue] = useState(50);
  const [audience, setAudience] = useState("connections");
  const [selected, setSelected] = useState([]);
  const [audienceOpen, setAudienceOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [audioAsset, setAudioAsset] = useState(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoMuted, setVideoMuted] = useState(false);
  const [pressedToolbarIcon, setPressedToolbarIcon] = useState(null);
  const [savingVideo, setSavingVideo] = useState(false);
  const [savingProgress, setSavingProgress] = useState(0);
  useEffect(() => {
    if (type === "video" && asset?.uri) setShowFontSizeControl(true);
    else setShowFontSizeControl(false);
  }, [type, asset?.uri]);
  useEffect(() => {
    let active = true;
    const loadRecentGifs = async () => {
      if (type !== "gif") return;
      try {
        const permission = await MediaLibrary.requestPermissionsAsync();
        if (!permission.granted) return;
        let cursor = undefined;
        let hasNextPage = true;
        let scanned = [];
        let pages = 0;
        while (hasNextPage && pages < 20 && scanned.length < 5000) {
          const result = await MediaLibrary.getAssetsAsync({
            first: 250,
            after: cursor,
            sortBy: [MediaLibrary.SortBy.creationTime],
          });
          scanned = scanned.concat(result.assets || []);
          hasNextPage = !!result.hasNextPage;
          cursor = result.endCursor;
          pages += 1;
          if (!cursor) break;
        }
        const gifs = [];
        for (const item of scanned) {
          const name = String(item.filename || "");
          const uri = String(item.uri || "");
          const mime = String(item.mimeType || item.mediaType || "");
          let isGif = name.toLowerCase().split("?")[0].endsWith(".gif") || uri.toLowerCase().split("?")[0].endsWith(".gif") || mime.toLowerCase().includes("image/gif");
          if (!isGif && item.id) {
            try {
              const info = await MediaLibrary.getAssetInfoAsync(item);
              const infoName = String(info.filename || "");
              const infoUri = String(info.localUri || info.uri || "");
              isGif = infoName.toLowerCase().split("?")[0].endsWith(".gif") || infoUri.toLowerCase().split("?")[0].endsWith(".gif");
              if (isGif) gifs.push({ ...item, uri: info.localUri || info.uri || item.uri, filename: infoName || name });
            } catch (_) {}
          } else if (isGif) {
            gifs.push(item);
          }
        }
        if (active) setGifGalleryAssets(gifs);
      } catch (error) {
        if (active) setGifGalleryAssets([]);
      }
    };
    loadRecentGifs();
    return () => { active = false; };
  }, [type]);
  const pickGifFromDevice = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["image/gif", "application/gif"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const picked = result.assets[0];
      const pickedName = String(picked.name || picked.uri || "").toLowerCase().split("?")[0];
      const pickedMime = String(picked.mimeType || "").toLowerCase();
      const isGif = pickedName.endsWith(".gif") || pickedMime.includes("image/gif");
      if (!isGif) {
        Alert.alert("GIF only", "Please select a GIF file.");
        return;
      }
      setGifUrl(picked.uri);
      setGifGalleryAssets([{ id: "picked-gif", uri: picked.uri, filename: picked.name || "GIF" }]);
      setGifGalleryOpen(false);
    } catch (error) {
      Alert.alert("Cannot open GIF", "Please check file access and try again.");
    }
  };

  const chooseGalleryGif = async (item) => {
    try {
      const info = await MediaLibrary.getAssetInfoAsync(item);
      setGifUrl(info.localUri || item.uri);
      setGifGalleryOpen(false);
    } catch (_) {
      Alert.alert("GIF unavailable", "This GIF could not be opened from Gallery.");
    }
  };

  const videoRef = useRef(null);


  const audioRef = useRef(null);
  const textInputRef = useRef(null);
  const fontInputRef = useRef(null);
  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, (event) => setFontKeyboardHeight(event.endCoordinates?.height || 0));
    const hideSub = Keyboard.addListener(hideEvent, () => setFontKeyboardHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);
  const applyFontSizeFromSwipe = (startSize, dy) => {
    const roundedSize = Math.round(Math.max(12, Math.min(48, startSize - dy * 0.2)) * 10) / 10;
    fontSizeRef.current = roundedSize;
    setFontSize(roundedSize);
  };
  const fontSizePanResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { fontSizeStartRef.current = selectedSticker ? stickerSizeRef.current : fontSizeRef.current; },
    onPanResponderMove: (_, gesture) => applyFontSizeFromSwipe(fontSizeStartRef.current, gesture.dy),
  })).current;
  const fontModalSizeStartRef = useRef(fontSize);
  const fontModalPanResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 2,
    onPanResponderGrant: () => { fontModalSizeStartRef.current = fontSizeRef.current; },
    onPanResponderMove: (_, gesture) => {
      const next = Math.round(Math.max(12, Math.min(48, fontModalSizeStartRef.current - gesture.dy * 0.12)));
      fontSizeRef.current = next;
      setFontSize(next);
    },
  })).current;
  const videoGestureResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 7 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderGrant: () => { fontSizeStartRef.current = fontSizeRef.current; },
    onPanResponderMove: (_, gesture) => applyFontSizeFromSwipe(fontSizeStartRef.current, gesture.dy),
  })).current;
  const stickerPanResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderMove: (_, gesture) => {
      const size = videoSizeRef.current;
      const next = {
        x: Math.max(0.06, Math.min(0.94, stickerStartRef.current.x + gesture.dx / size.width)),
        y: Math.max(0.06, Math.min(0.94, stickerStartRef.current.y + gesture.dy / size.height)),
      };
      stickerPositionRef.current = next;
      setStickerPosition(next);
    },
    onPanResponderGrant: () => { stickerStartRef.current = { ...stickerPositionRef.current }; },
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) < 6 && Math.abs(gesture.dy) < 6) setStickerModalOpen(true);
    },
  })).current;
  
  // ── Toast State ──
  const [toast, setToast] = useState(null); 
  const abortRef = useRef(null);

  const pickMedia = async (mediaType) => {
    try {
      const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!p.granted) return Alert.alert("Permission needed", "Allow library access.");
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mediaType === "video"
          ? ImagePicker.MediaTypeOptions.Videos
          : ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
      });
      if (r.canceled) return;
      setAsset(r.assets[0]);
      if (mediaType === "video") setVideoPlaying(true);
    } catch (e) { Alert.alert("Picker failed", e.message); }
  };

  const saveVideoToGallery = async () => {
    if (!asset?.uri || savingVideo) {
      if (!asset?.uri) Alert.alert("Select media", "Please select a photo or video first.");
      return;
    }
    let progressTimer;
    try {
      if (Platform.OS === "web") {
        const fileName = asset.fileName || `utanexa-moment-${Date.now()}.${type === "video" ? "mp4" : "jpg"}`;
        const link = document.createElement("a");
        link.href = asset.uri;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        Alert.alert("Download started", "Your media download has been started.");
        return;
      }
      const permission = await MediaLibrary.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission needed", "Allow Gallery access to save this media.");
        return;
      }
      setSavingProgress(1);
      setSavingVideo(true);
      let currentProgress = 1;
      const progressAnimation = new Promise((resolve) => {
        progressTimer = setInterval(() => {
          currentProgress = Math.min(95, currentProgress + 1);
          setSavingProgress(currentProgress);
          if (currentProgress >= 95) {
            clearInterval(progressTimer);
            resolve();
          }
        }, 35);
      });
      const saveOperation = MediaLibrary.createAssetAsync(asset.uri);
      await Promise.all([saveOperation, progressAnimation]);
      setSavingProgress(100);
      await new Promise((resolve) => setTimeout(resolve, 650));
      setSavingVideo(false);
      setSavingProgress(0);
      Alert.alert("Saved", type === "video" ? "Video saved to your Gallery." : "Photo saved to your Gallery.");
    } catch (e) {
      if (progressTimer) clearInterval(progressTimer);
      setSavingVideo(false);
      setSavingProgress(0);
      Alert.alert("Save failed", e?.message || "Media could not be saved. Please try again.");
    } finally {
      if (progressTimer) clearInterval(progressTimer);
    }
  };

  const pickAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "audio/*", copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets?.[0]) return;
      if (audioRef.current) { await audioRef.current.unloadAsync().catch(() => {}); audioRef.current = null; }
      setAudioPlaying(false);
      setAudioAsset(result.assets[0]);
    } catch (e) { Alert.alert("Audio selection failed", e.message || "Please try again."); }
  };

  const toggleAudioPreview = async () => {
    try {
      if (!audioAsset?.uri) return;
      if (audioRef.current && audioPlaying) { await audioRef.current.pauseAsync(); setAudioPlaying(false); return; }
      if (audioRef.current) { await audioRef.current.playAsync(); setAudioPlaying(true); return; }
      const created = await Audio.Sound.createAsync({ uri: audioAsset.uri }, { shouldPlay: true }, (status) => {
        if (status.didJustFinish) setAudioPlaying(false);
      });
      audioRef.current = created.sound;
      setAudioPlaying(true);
    } catch (e) { Alert.alert("Audio preview failed", e.message || "This audio file cannot be played."); }
  };

  React.useEffect(() => () => {
    if (audioRef.current) audioRef.current.unloadAsync().catch(() => {});
  }, []);

  const buildForm = async () => {
    const uri = asset.uri;
    const isVideo = type === "video";
    
    let filename = asset.fileName;
    if (!filename) {
      let ext = isVideo ? "mp4" : "jpg";
      if (asset.mimeType) {
        ext = asset.mimeType.split("/")[1] || ext;
      }
      filename = `moment_${Date.now()}.${ext}`;
    }
    if (!/\.\w+$/.test(filename)) filename += isVideo ? ".mp4" : ".jpg";

    const mime = asset.mimeType || (isVideo ? "video/mp4" : "image/jpeg");
    const fd = new FormData();
    
    if (Platform.OS === "web") {
      let blob;
      if (asset.file) blob = asset.file;
      else { const resp = await fetch(uri); blob = await resp.blob(); }
      const fileObj = new File([blob], filename, { type: mime });
      fd.append("file", fileObj, filename);
    } else {
      fd.append("file", { uri, name: filename, type: mime });
    }
    
    if (caption.trim()) fd.append("caption", caption.trim());
    const mediaMetadata = {
      ...(selectedSticker ? { sticker: selectedSticker, sticker_position: stickerPosition, sticker_size: stickerSize } : {}),
      ...(selectedEffect !== "original" ? { effect: selectedEffect } : {}),
      ...(drawStrokes.length ? { draw_strokes: drawStrokes } : {}),
      ...(audioAsset ? { audio_name: audioAsset.name || "moment-audio" } : {}),
    };
    if (Object.keys(mediaMetadata).length) fd.append("metadata", JSON.stringify(mediaMetadata));
    fd.append("audience", audience);
    fd.append("moment_scope", "normal");
    selected.forEach((id) => fd.append("selected_user_ids", id));
    return fd;
  };

  const publish = async () => {
    setBusy(true);
    setToast(null);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      if (type === "image" || type === "video") {
        if (!asset) throw new Error("Pick a photo or video first.");
        const fd = await buildForm();
        if (publishAsPost) {
          const uploaded = await api(EP.postsUpload, { method: "POST", form: fd });
          await api(EP.postsCreate, {
            method: "POST",
            body: {
              caption: caption.trim(),
              media: [{
                url: uploaded.url,
                file_key: uploaded.file_key,
                type: uploaded.media_type,
              }],
              visibility: "public",
            },
          });
        } else {
          await MomentsAPI.upload(fd);
        }
      } else {
        const metadata = {};
        if (type === "text") {
          metadata.color = themeIdx >= 0 ? THEME_COLORS[themeIdx][1] : "#ffffff";
          metadata.background = themeIdx >= 0 ? THEME_COLORS[themeIdx][0] : "#000000";
          metadata.font_style = fontStyleId;
        }
        if (type === "gif") {
          if (!gifUrl.trim()) throw new Error("GIF URL is required.");
        }
        if (type === "countdown") {
          if (!countdownDate.trim()) throw new Error("Enter target date.");
          metadata.title = countdownTitle.trim();
          metadata.target_date = countdownDate.trim();
        }
        if (type === "emoji_slider") {
          metadata.emoji = sliderEmoji;
          metadata.slider_value = sliderValue;
        }
        await MomentsAPI.create({
          moment_type: type,
          caption: caption.trim(),
          audience,
          moment_scope: "normal",
          selected_user_ids: audience === "selected_people" ? selected : [],
          metadata,
          gif_url: type === "gif" ? gifUrl.trim() : null,
        });
      }
      
      // SUCCESS TOAST
      setToast({ type: "success", msg: publishAsPost ? "Post shared successfully!" : "Moment shared successfully!" });
      setTimeout(() => {
        setToast(null);
        navigation.goBack();
      }, 1500);

    } catch (e) {
      if (e.name !== "AbortError") {
        // ERROR TOAST
        setToast({ type: "error", msg: e.message || "Publish failed" });
        setTimeout(() => setToast(null), 3000);
      }
    } finally {
      abortRef.current = null; setBusy(false);
    }
  };

  const canPublish =
    (type === "text" && caption.trim().length > 0) ||
    (type === "image" && !!asset) ||
    (type === "video" && !!asset) ||
    (type === "gif" && gifUrl.trim().length > 0) ||
    (type === "countdown" && countdownTitle.trim() && countdownDate.trim()) ||
    (type === "emoji_slider" && !!sliderEmoji);

  return (
    <SafeAreaView className="flex-1 bg-black">
      <View className="flex-1 overflow-hidden" style={{ backgroundColor: type === "text" && themeIdx >= 0 ? THEME_COLORS[themeIdx][0] : "#000000" }}>
        <View className="h-[76px] flex-row items-center justify-between px-4" style={{ zIndex: 20, elevation: 20, display: effectModalOpen || fontModalOpen ? "none" : "flex" }}>
          <Pressable onPress={() => navigation.goBack()} disabled={busy}
            onPressIn={() => setPressedToolbarIcon("back")} onPressOut={() => setPressedToolbarIcon(null)}
            style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.20)", transform: [{ scale: pressedToolbarIcon === "back" ? 1.08 : 1 }] }}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </Pressable>
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, alignItems: "center", justifyContent: "center" }}>
            <Text className="text-white text-[20px] font-extrabold">{publishAsPost ? "Create Post" : "Moment"}</Text>
          </View>
          {!(type === "video" || type === "image") ? (
            <Pressable onPress={publish} disabled={!canPublish || busy} onPressIn={() => setPressedToolbarIcon("share")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "#4055ff", alignItems: "center", justifyContent: "center", elevation: 7, transform: [{ scale: pressedToolbarIcon === "share" ? 1.12 : 1 }] }}>
              {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="arrow-forward" size={25} color="#fff" />}
            </Pressable>
          ) : <View style={{ width: 46 }} />}
        </View>

        {(type === "video" || type === "image") && asset?.uri && (
          <View style={{ position: "absolute", top: 8, right: 12, zIndex: 40, width: 42, paddingVertical: 4, alignItems: "center", justifyContent: "space-around", borderRadius: 16, backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.20)", overflow: "visible", display: effectModalOpen || fontModalOpen ? "none" : "flex" }}>
            {[
              { id: "music", icon: audioPlaying ? "pause-outline" : "musical-notes-outline", action: pickAudio },
              { id: "sticker", icon: "shapes-outline", action: () => setStickerModalOpen(true) },
              { id: "effect", icon: "color-filter-outline", action: openEffectEditor },
              { id: "save", icon: "download-outline", action: saveVideoToGallery },
              ...(type === "video" ? [{ id: "volume", icon: videoMuted ? "volume-mute-outline" : "volume-high-outline", action: () => setVideoMuted(muted => !muted) }] : []),
              { id: "draw", icon: "brush-outline", action: openDrawEditor },
            ].map((item) => (
              <Pressable key={item.id} onPress={item.action} disabled={busy}
                onPressIn={() => setPressedToolbarIcon(item.id)}
                onPressOut={() => setPressedToolbarIcon(null)}
                style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center", transform: [{ scale: pressedToolbarIcon === item.id ? 1.08 : 1 }] }}>
                {pressedToolbarIcon === item.id && (
                  <View pointerEvents="none" style={{ position: "absolute", right: 45, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 10, backgroundColor: "rgba(16,27,44,0.88)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" }}>
                    <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>{item.id === "music" ? "Music" : item.id === "sticker" ? "Sticker" : item.id === "effect" ? "Effect" : item.id === "save" ? "Save" : item.id === "volume" ? "Volume" : "Draw"}</Text>
                  </View>
                )}
                <Ionicons name={item.icon} size={20} color="#fff" />
              </Pressable>
            ))}
          </View>
        )}

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
          <View className={type === "video" ? "flex-1" : "flex-1 justify-center px-6 pb-20"}>
            {type === "text" && <TextInput ref={textInputRef} value={caption} onChangeText={setCaption} multiline maxLength={500}
              placeholder="Add a caption..." placeholderTextColor="#ffffff99" textAlignVertical="center"
              style={{ color: themeIdx >= 0 ? THEME_COLORS[themeIdx][1] : "#ffffff", fontSize: 25, fontFamily: FONT_STYLES.find((f) => f.id === fontStyleId)?.family || "sans-serif", fontWeight: FONT_STYLES.find((f) => f.id === fontStyleId)?.weight || "700", fontStyle: FONT_STYLES.find((f) => f.id === fontStyleId)?.italic ? "italic" : "normal", textAlign: "center", minHeight: 180, width: "100%" }} />}
            {type === "image" && (asset?.uri ? <View onLayout={event => {
              const size = { width: event.nativeEvent.layout.width || 1, height: event.nativeEvent.layout.height || 1 };
              videoSizeRef.current = size;
              setDrawCanvasSize(size);
            }} style={{ position: "absolute", top: "5%", bottom: "20%", left: 0, right: 0, borderRadius: 22, overflow: "hidden" }}>
              <Image source={{ uri: asset.uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
              {selectedEffect !== "original" ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: MOMENT_VIDEO_EFFECTS.find(effect => effect.id === selectedEffect)?.color || "transparent", zIndex: 5 }} /> : null}
              {selectedSticker ? <View {...stickerPanResponder.panHandlers} style={{ position: "absolute", left: `${stickerPosition.x * 100}%`, top: `${stickerPosition.y * 100}%`, zIndex: 25, transform: [{ translateX: -30 }, { translateY: -30 }] }}>
                <Text style={{ fontSize: stickerSize, includeFontPadding: false, textShadowColor: "rgba(0,0,0,0.25)", textShadowRadius: 5 }}>{selectedSticker}</Text>
              </View> : null}
              {renderDrawOverlay(drawCanvasSize.width, drawCanvasSize.height)}
              <TextInput ref={textInputRef} value={caption} onChangeText={setCaption} onFocus={openFontEditor} multiline maxLength={500} placeholder="Add to caption..." placeholderTextColor="#ffffffcc" textAlignVertical="center"
                style={{ position: "absolute", bottom: "6%", left: "8%", width: "84%", minHeight: 48, maxHeight: 110, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, color: textColor, fontSize, fontFamily: FONT_STYLES.find(f => f.id === fontStyleId)?.family || "sans-serif", fontWeight: FONT_STYLES.find(f => f.id === fontStyleId)?.weight || "700", fontStyle: italicEnabled || FONT_STYLES.find(f => f.id === fontStyleId)?.italic ? "italic" : "normal", textAlign, backgroundColor: textBackgroundEnabled ? "rgba(0,0,0,0.58)" : "transparent", zIndex: 15, elevation: 15 }} />
            </View> : <Pressable onPress={() => pickMedia("image")} className="flex-1 items-center justify-center"><Ionicons name="image-outline" size={48} color="#fff" /><Text className="text-white mt-3">Select photo</Text></Pressable>)}
            {type === "video" && (asset?.uri ? <View onLayout={(event) => { videoSizeRef.current = { width: event.nativeEvent.layout.width || 1, height: event.nativeEvent.layout.height || 1 }; }} className="flex-1" style={{ position: "absolute", top: fontModalOpen && fontKeyboardHeight > 0 ? 8 : effectModalOpen || fontModalOpen ? 0 : "5%", bottom: fontModalOpen && fontKeyboardHeight > 0 ? fontKeyboardHeight + 62 : effectModalOpen || fontModalOpen ? 0 : "20%", left: fontModalOpen && fontKeyboardHeight > 0 ? 10 : 0, right: fontModalOpen && fontKeyboardHeight > 0 ? 10 : 0, zIndex: 0, borderRadius: 22, overflow: "hidden" }}>
              <Video ref={videoRef} source={{ uri: asset.uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" isMuted={videoMuted} shouldPlay={videoPlaying} isLooping onPlaybackStatusUpdate={(status) => { if (status.isLoaded && status.didJustFinish) setVideoPlaying(true); }} />
              <Pressable onPress={async () => { const next = !videoPlaying; setVideoPlaying(next); try { if (next) await videoRef.current?.playAsync(); else await videoRef.current?.pauseAsync(); } catch (_) {} }} {...videoGestureResponder.panHandlers} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "transparent" }} />
              {selectedEffect !== "original" ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: MOMENT_VIDEO_EFFECTS.find((effect) => effect.id === selectedEffect)?.color || "transparent", zIndex: 5 }} /> : null}
              {selectedSticker ? (
                <View {...stickerPanResponder.panHandlers} style={{ position: "absolute", left: `${stickerPosition.x * 100}%`, top: `${stickerPosition.y * 100}%`, zIndex: 25, transform: [{ translateX: -30 }, { translateY: -30 }] }}>
                  <Text style={{ fontSize: stickerSize, includeFontPadding: false, textShadowColor: "rgba(0,0,0,0.25)", textShadowRadius: 5 }}>{selectedSticker}</Text>
                </View>
              ) : null}
              {renderDrawOverlay(videoSizeRef.current.width, videoSizeRef.current.height)}
              <TextInput
                ref={textInputRef}
                value={caption}
                onChangeText={setCaption}
                onFocus={openFontEditor}
                multiline
                maxLength={500}
                placeholder="Add to caption..."
                placeholderTextColor="#ffffffcc"
                textAlignVertical="center"
                style={{ display: fontModalOpen || effectModalOpen ? "none" : "flex", position: "absolute", bottom: "6%", left: "8%", width: "84%", minHeight: 48, maxHeight: 110, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: "transparent", color: textColor, fontSize, fontFamily: FONT_STYLES.find((f) => f.id === fontStyleId)?.family || "sans-serif", fontWeight: FONT_STYLES.find((f) => f.id === fontStyleId)?.weight || "700", fontStyle: italicEnabled || FONT_STYLES.find((f) => f.id === fontStyleId)?.italic ? "italic" : "normal", textAlign, backgroundColor: textBackgroundEnabled ? "rgba(0,0,0,0.58)" : "transparent", zIndex: 15, elevation: 15 }}
              />
            </View> : <Pressable onPress={() => pickMedia("video")} className="flex-1 items-center justify-center"><Ionicons name="videocam-outline" size={48} color="#fff" /><Text className="text-white mt-3">Select video</Text></Pressable>)}

            {type === "video" && asset?.uri && showFontSizeControl && !selectedSticker && (
              <View style={{ position: "absolute", left: 18, top: "27%", height: 176, width: 30, zIndex: 35, alignItems: "center", justifyContent: "center" }} {...fontSizePanResponder.panHandlers}>
                <View style={{ position: "absolute", top: 8, bottom: 8, left: 13, right: 13, alignItems: "center", justifyContent: "space-between" }}>
                  {Array.from({ length: 13 }, (_, i) => {
                    const progress = 1 - i / 12;
                    const active = progress <= (fontSize - 12) / 36;
                    const longTick = i % 3 === 0;
                    return <View key={i} style={{ width: longTick ? 12 : 7, height: 3, borderRadius: 3, backgroundColor: active ? "#ffffff" : "rgba(255,255,255,0.48)" }} />;
                  })}
                </View>
                <View style={{ position: "absolute", top: 8 + ((48 - fontSize) / 36) * 160, width: 17, height: 17, borderRadius: 9, backgroundColor: "#fff", borderWidth: 1, borderColor: "#d7deeb", elevation: 6 }} />
              </View>
            )}

            {type === "gif" && (
              <View style={{ width: "100%", minHeight: 58, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.075)", borderWidth: 1.2, borderColor: "rgba(255,255,255,0.42)", shadowColor: "#7aa7ff", shadowOpacity: 0.16, shadowRadius: 12, elevation: 5 }}>
                <Ionicons name="link-outline" size={20} color="rgba(255,255,255,0.78)" style={{ marginRight: 10 }} />
                <TextInput value={gifUrl} onChangeText={setGifUrl} placeholder="GIF URL" placeholderTextColor="rgba(255,255,255,0.55)" autoCapitalize="none" autoCorrect={false} keyboardType="url" style={{ flex: 1, minWidth: 0, color: "#fff", fontSize: 15, paddingVertical: 15 }} />
              </View>
            )}
            {type === "countdown" && <View className="gap-3"><TextInput value={countdownTitle} onChangeText={setCountdownTitle} placeholder="Countdown title" placeholderTextColor="#fff8" className="text-white bg-black/20 rounded-xl p-4" /><TextInput value={countdownDate} onChangeText={setCountdownDate} placeholder="Target date (YYYY-MM-DD)" placeholderTextColor="#fff8" className="text-white bg-black/20 rounded-xl p-4" /></View>}
            {type === "emoji_slider" && <View className="items-center gap-5"><Text style={{ fontSize: 76 }}>{sliderEmoji}</Text><View className="flex-row gap-3">{["❤️", "😂", "😮", "😢", "🔥"].map((e) => <Pressable key={e} onPress={() => setSliderEmoji(e)}><Text style={{ fontSize: 32 }}>{e}</Text></Pressable>)}</View></View>}
          </View>
        </KeyboardAvoidingView>

        {type === "text" && <View className="absolute right-3 top-5 items-center gap-3">
          <Pressable onPress={() => Alert.alert("Stickers", "Sticker selection will be added next.")} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="happy-outline" size={27} color="#fff" /></Pressable>
          <Pressable onPress={pickAudio} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="musical-notes" size={28} color="#fff" /></Pressable>
          <Pressable onPress={() => setThemeIdx((themeIdx + 1) % THEME_COLORS.length)} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="color-wand-outline" size={27} color="#fff" /></Pressable>
          <Pressable onPress={() => Alert.alert("More options", "More text tools will be added next.")} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#17213b", alignItems: "center", justifyContent: "center", borderWidth: 0, elevation: 0 }}><Ionicons name="expand-outline" size={26} color="#fff" /></Pressable>
        </View>}


        {(type === "video" || type === "image") && asset?.uri && (
          <View style={{ position: "absolute", left: 18, right: 18, bottom: 18, zIndex: 60, flexDirection: "row", alignItems: "center", justifyContent: "space-between", display: effectModalOpen || fontModalOpen ? "none" : "flex" }}>
            <Pressable onPress={() => pickMedia(type === "video" ? "video" : "image")} disabled={busy}
              onPressIn={() => setPressedToolbarIcon("select")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ minWidth: 100, height: 48, paddingHorizontal: 18, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", transform: [{ scale: pressedToolbarIcon === "select" ? 1.10 : 1 }] }}>
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>Select</Text>
            </Pressable>
            <Pressable onPress={publish} disabled={!canPublish || busy}
              onPressIn={() => setPressedToolbarIcon("share")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: "#4055ff", alignItems: "center", justifyContent: "center", transform: [{ scale: pressedToolbarIcon === "share" ? 1.10 : 1 }] }}>
              {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="arrow-forward" size={29} color="#fff" />}
            </Pressable>
          </View>
        )}
        {!(type === "video" || type === "image") && (
          <View style={{ position: "absolute", left: 20, right: 20, bottom: 24, zIndex: 60, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, display: effectModalOpen || fontModalOpen ? "none" : "flex" }}>
            {type === "gif" && (
              <Pressable onPress={pickGifFromDevice} onPressIn={() => setPressedToolbarIcon("gif-gallery")} onPressOut={() => setPressedToolbarIcon(null)}
                style={{ width: 54, height: 54, borderRadius: 27, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.17)", borderWidth: 1.2, borderColor: "rgba(255,255,255,0.58)", elevation: 8, transform: [{ scale: pressedToolbarIcon === "gif-gallery" ? 1.12 : 1 }] }}>
                {gifGalleryAssets[0]?.uri ? <Image source={{ uri: gifGalleryAssets[0].uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : <Ionicons name="images-outline" size={24} color="#fff" />}
              </Pressable>
            )}
            <Pressable onPress={() => setAudienceOpen(true)} onPressIn={() => setPressedToolbarIcon("connections")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ minWidth: 184, height: 52, paddingHorizontal: 22, borderRadius: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.17)", borderWidth: 1.2, borderColor: "rgba(255,255,255,0.58)", shadowColor: "#ffffff", shadowOpacity: 0.20, shadowRadius: 14, elevation: 7, transform: [{ scale: pressedToolbarIcon === "connections" ? 1.09 : 1 }] }}>
              <Ionicons name="people-outline" size={pressedToolbarIcon === "connections" ? 24 : 21} color="#fff" style={{ marginRight: 10 }} />
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "800", letterSpacing: 0.3 }}>{audience === "connections" ? "Connections" : audience === "following" ? "Following" : audience === "followers" ? "Followers" : audience === "only_me" ? "Only me" : "Selected people"}</Text>
              <Ionicons name="chevron-down" size={17} color="rgba(255,255,255,0.85)" style={{ marginLeft: 9 }} />
            </Pressable>
          </View>
        )}
      </View>

      <Modal visible={gifGalleryOpen} transparent animationType="slide" onRequestClose={() => setGifGalleryOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.82)", justifyContent: "flex-end" }}>
          <View style={{ maxHeight: "76%", minHeight: 300, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 26, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: "rgba(24,29,40,0.97)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>GIF Gallery</Text>
              <Pressable onPress={() => setGifGalleryOpen(false)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.13)", alignItems: "center", justifyContent: "center" }}><Ionicons name="close" size={22} color="#fff" /></Pressable>
            </View>
            {gifGalleryAssets.length ? (
              <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
                {gifGalleryAssets.map(item => <Pressable key={item.id} onPress={() => chooseGalleryGif(item)} style={{ width: "31.5%", aspectRatio: 1, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" }}><Image source={{ uri: item.uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /></Pressable>)}
              </ScrollView>
            ) : (
              <View style={{ flex: 1, minHeight: 210, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="film-outline" size={42} color="#b8c3d8" />
                <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700", marginTop: 12 }}>No GIFs found</Text>
                <Text style={{ color: "#aab4c5", fontSize: 12, marginTop: 5, textAlign: "center" }}>Only GIF files from your recent Gallery are shown here.</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={typeMenuOpen} transparent animationType="fade" onRequestClose={() => setTypeMenuOpen(false)}>
        <Pressable onPress={() => setTypeMenuOpen(false)} style={{ flex:1, backgroundColor:"rgba(0,0,0,0.58)", justifyContent:"flex-start", alignItems:"flex-end", paddingTop:78, paddingRight:16 }}>
          <Pressable onPress={() => {}} style={{ width:210, backgroundColor:"#17213b", borderRadius:18, padding:10, borderWidth:1, borderColor:"#34415c" }}>
            {[
              ["text","Aa","Text"],["image","image-outline","Photo"],["video","videocam-outline","Video"],
              ["gif","film-outline","GIF"],["countdown","timer-outline","Countdown"],["emoji_slider","happy-outline","Emoji"]
            ].map(([key,icon,label]) => (
              <Pressable key={key} onPress={() => {
                setTypeMenuOpen(false);
                if (key === "image" || key === "video") { setType(key); pickMedia(key); }
                else setType(key);
              }} style={{ flexDirection:"row", alignItems:"center", paddingVertical:12, paddingHorizontal:10, borderRadius:11 }}>
                {key === "text" ? <Text style={{ color:"#fff", fontSize:21, fontWeight:"700", width:30 }}>Aa</Text> : <Ionicons name={icon} size={22} color="#fff" style={{ width:30 }} />}
                <Text style={{ color:"#fff", fontSize:15, fontWeight:"600", marginLeft:8 }}>{label}</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={savingVideo} transparent animationType="fade" onRequestClose={() => {}}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <BlurView intensity={85} tint="dark" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.34)" }} />
          <View style={{ width: 142, height: 142, borderRadius: 71, backgroundColor: "rgba(10,16,30,0.88)", alignItems: "center", justifyContent: "center" }}>
            {Array.from({ length: 48 }, (_, i) => (
              <View key={i} style={{ position: "absolute", width: 142, height: 142, alignItems: "center", justifyContent: "flex-start", transform: [{ rotate: `${i * 7.5}deg` }] }}>
                <View style={{ width: 5, height: 12, marginTop: 5, borderRadius: 3, backgroundColor: i < Math.round(savingProgress * 0.48) ? "#4055ff" : "rgba(255,255,255,0.18)" }} />
              </View>
            ))}
            <Text style={{ color: "#fff", fontSize: 25, fontWeight: "900" }}>{savingProgress}%</Text>
          </View>
          <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700", marginTop: 18 }}>Saving {type === "video" ? "video" : "photo"}...</Text>
        </View>
      </Modal>

      <Modal visible={effectModalOpen} transparent animationType="fade" onRequestClose={cancelEffectEditor}>
        <View style={{ flex: 1, justifyContent: "space-between", backgroundColor: "transparent" }}>
          <Pressable onPress={cancelEffectEditor} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ marginTop: Platform.OS === "ios" ? 58 : 42, marginHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 10 }}>
            <Pressable onPress={cancelEffectEditor} onPressIn={() => setPressedToolbarIcon("effect-back")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", transform: [{ scale: pressedToolbarIcon === "effect-back" ? 1.09 : 1 }] }}>
              <Ionicons name="arrow-back" size={26} color="#fff" />
            </Pressable>
            <Pressable onPress={finishEffectEditor} onPressIn={() => setPressedToolbarIcon("effect-done")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ minWidth: 76, height: 44, paddingHorizontal: 16, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", transform: [{ scale: pressedToolbarIcon === "effect-done" ? 1.09 : 1 }] }}>
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>Done</Text>
            </Pressable>
          </View>
          <View style={{ paddingBottom: Platform.OS === "ios" ? 28 : 22, backgroundColor: "transparent" }}>
            <View style={{ position: "relative", marginBottom: 18 }} onLayout={(event) => setEffectViewportWidth(event.nativeEvent.layout.width || 360)}>
              <ScrollView
                ref={effectScrollRef}
                horizontal
                snapToInterval={88}
                snapToAlignment="start"
                decelerationRate="fast"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ alignItems: "center", paddingHorizontal: Math.max(0, (effectViewportWidth - 88) / 2), paddingVertical: 8 }}
                onMomentumScrollEnd={(event) => {
                  const index = Math.max(0, Math.min(MOMENT_VIDEO_EFFECTS.length - 1, Math.round(event.nativeEvent.contentOffset.x / 88)));
                  setSelectedEffect(MOMENT_VIDEO_EFFECTS[index].id);
                }}
              >
                {MOMENT_VIDEO_EFFECTS.map((effect) => {
                  const isSelected = selectedEffect === effect.id;
                  const diameter = isSelected ? 96 : 72;
                  return (
                    <Pressable key={effect.id} onPress={() => { setSelectedEffect(effect.id); effectScrollRef.current?.scrollTo({ x: MOMENT_VIDEO_EFFECTS.findIndex((item) => item.id === effect.id) * 88, animated: true }); }} style={{ width: 88, height: 104, alignItems: "center", justifyContent: "center" }}>
                      <View style={{ width: diameter, height: diameter, borderRadius: diameter / 2, borderWidth: isSelected ? 4 : 1, borderColor: isSelected ? "#ffffff" : "rgba(255,255,255,0.35)", padding: 3, backgroundColor: "#171b24", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                        <Image source={{ uri: effect.thumbnail }} style={{ width: "100%", height: "100%", borderRadius: diameter / 2, position: "absolute" }} resizeMode="cover" />
                        {effect.id !== "original" ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: diameter / 2, backgroundColor: effect.color }} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            <View style={{ alignSelf: "center", width: "74%", minHeight: 62, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 22, paddingVertical: 12, borderRadius: 34, backgroundColor: "rgba(35,39,45,0.38)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" }}>
              <Ionicons name="bookmark-outline" size={24} color="#d6d9df" />
              <Text numberOfLines={1} style={{ color: "#fff", fontSize: 16, fontWeight: "700", marginHorizontal: 12, flex: 1, textAlign: "center" }}>
                {MOMENT_VIDEO_EFFECTS.find((e) => e.id === selectedEffect)?.name || "Original"}
              </Text>
              <Pressable onPress={cancelEffectEditor} style={{ padding: 2 }}>
                <Ionicons name="close-circle-outline" size={27} color="#d6d9df" />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

            <Modal visible={stickerModalOpen} transparent animationType="slide" onRequestClose={() => setStickerModalOpen(false)}>
        <Pressable onPress={() => setStickerModalOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.58)", justifyContent: "flex-end" }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: "#171b24", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 14, paddingHorizontal: 18, paddingBottom: 28, maxHeight: "62%" }}>
            <View style={{ width: 42, height: 4, borderRadius: 3, backgroundColor: "#667085", alignSelf: "center", marginBottom: 14 }} />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>Stickers</Text>
              <Pressable onPress={() => { setSelectedSticker(""); setStickerModalOpen(false); }}><Text style={{ color: "#aeb8ca", fontSize: 13 }}>Remove sticker</Text></Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
                {["❤️","🧡","💛","💚","💙","💜","🖤","🤍","💖","💗","💓","💕","💞","💘","💝","🔥","✨","⭐","🌟","💫","🎉","🎊","🎈","🎂","🥳","😍","🥰","😘","😎","😂","🤣","😊","😉","😭","🥹","😮","🤩","🤗","😇","🙏","👏","👍","👎","💯","💪","🌈","☀️","🌙","🦋","🌸","🌹","🌻","🍀","🍓","🍒","🍕","☕","🐻","🐼","🐱","🐶","👑","💎","🎵","🎧","🚀","✈️","🏆","⚽","🎮","📸"].map((sticker, index) => (
                  <Pressable key={index} onPress={() => { setSelectedSticker(sticker); setStickerSize(60); stickerSizeRef.current = 60; setShowFontSizeControl(false); stickerPositionRef.current = { x: 0.5, y: 0.35 }; setStickerPosition({ x: 0.5, y: 0.35 }); setStickerModalOpen(false); }} style={{ width: "13.5%", aspectRatio: 1, alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                    <Text style={{ fontSize: 27 }}>{sticker}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={drawModalOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={cancelDrawEditor}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.96)" }}>
          <View style={{ paddingTop: Platform.OS === "ios" ? 52 : 34, paddingHorizontal: 16, height: 88, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable onPress={cancelDrawEditor} style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </Pressable>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 22 }}>
              <Pressable onPress={() => setDrawStrokes(items => items.slice(0, -1))} style={{ padding: 8 }}><Ionicons name="arrow-undo" size={23} color="#fff" /></Pressable>
              <Pressable onPress={() => setDrawStrokes([])} style={{ padding: 8 }}><Ionicons name="trash-outline" size={22} color="#fff" /></Pressable>
            </View>
            <Pressable onPress={finishDrawEditor} style={{ height: 40, paddingHorizontal: 18, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.18)", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", justifyContent: "center" }}>
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>Done</Text>
            </Pressable>
          </View>
          <View onLayout={event => { const size = { width: event.nativeEvent.layout.width || 1, height: event.nativeEvent.layout.height || 1 }; drawSizeRef.current = size; setDrawCanvasSize(size); }} style={{ flex: 1, marginHorizontal: 10, marginVertical: 4, borderRadius: 16, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.025)" }} {...drawResponder.panHandlers}>
            {asset?.uri ? (type === "video" ? <Video source={{ uri: asset.uri }} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="contain" shouldPlay={false} isMuted /> : <Image source={{ uri: asset.uri }} resizeMode="contain" style={{ position: "absolute", width: "100%", height: "100%" }} />) : null}
            {renderDrawOverlay(drawCanvasSize.width, drawCanvasSize.height)}
          </View>
          <View style={{ paddingTop: 14, paddingBottom: Platform.OS === "ios" ? 28 : 20, paddingHorizontal: 16, backgroundColor: "rgba(255,255,255,0.09)", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14 }}>COLORS</Text>
              <Pressable onPress={() => setDrawTool(value => value === "eraser" ? "pen" : "eraser")} style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: drawTool === "eraser" ? "rgba(76,157,255,0.28)" : "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: drawTool === "eraser" ? "#55aaff" : "rgba(255,255,255,0.18)" }}>
                <Ionicons name="eraser-outline" size={17} color="#fff" /><Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>Eraser</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, alignItems: "center", paddingBottom: 14 }}>
              {["#ffffff", "#000000", "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00c7be", "#007aff", "#5856d6", "#af52de", "#ff2d55", "#8e8e93"].map(color => <Pressable key={color} onPress={() => { setDrawColor(color); setDrawTool("pen"); }} style={{ width: 29, height: 29, borderRadius: 15, backgroundColor: color, borderWidth: drawColor === color && drawTool === "pen" ? 3 : 1, borderColor: "#fff" }} />)}
            </ScrollView>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>Brush size</Text>
              {[2, 4, 7, 11, 16].map(size => <Pressable key={size} onPress={() => { setDrawWidth(size); setDrawTool("pen"); }} style={{ width: 34, height: 34, borderRadius: 17, borderWidth: drawWidth === size ? 2 : 0, borderColor: "#fff", alignItems: "center", justifyContent: "center" }}><View style={{ width: size, height: size, borderRadius: size, backgroundColor: "#fff" }} /></Pressable>)}
              <Text style={{ color: "#cbd5e1", fontSize: 11 }}>{drawStrokes.length} strokes</Text>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={fontModalOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={cancelFontEditor}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.22)" }}>
          <View style={{ position: "absolute", top: Platform.OS === "ios" ? 52 : 34, left: 18, right: 18, zIndex: 5, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable onPress={cancelFontEditor} onPressIn={() => setPressedToolbarIcon("font-back")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", transform: [{ scale: pressedToolbarIcon === "font-back" ? 1.09 : 1 }] }}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </Pressable>
            <Pressable onPress={finishFontEditor} onPressIn={() => setPressedToolbarIcon("font-done")} onPressOut={() => setPressedToolbarIcon(null)}
              style={{ minWidth: 76, height: 42, paddingHorizontal: 16, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.16)", borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", transform: [{ scale: pressedToolbarIcon === "font-done" ? 1.09 : 1 }] }}>
              <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800" }}>Done</Text>
            </Pressable>
          </View>

          <View style={{ position: "absolute", top: 88, left: 0, right: 0, bottom: fontKeyboardHeight > 0 ? fontKeyboardHeight + 76 : 72, justifyContent: "center" }}>
            <View style={{ minHeight: 70, maxHeight: 150, justifyContent: "center", paddingLeft: 58, paddingRight: 22 }}>
              <TextInput ref={fontInputRef} autoFocus showSoftInputOnFocus value={caption} onChangeText={setCaption} multiline maxLength={500} placeholder="Add to caption..." placeholderTextColor="rgba(255,255,255,0.78)" textAlignVertical="center" selectionColor="#ffffff"
                style={{ minHeight: 52, maxHeight: 140, color: textColor, fontSize, fontFamily: FONT_STYLES.find((f) => f.id === fontStyleId)?.family || "sans-serif", fontWeight: FONT_STYLES.find((f) => f.id === fontStyleId)?.weight || "700", fontStyle: italicEnabled || FONT_STYLES.find((f) => f.id === fontStyleId)?.italic ? "italic" : "normal", textAlign, padding: 8, borderRadius: 8, backgroundColor: textBackgroundEnabled ? "rgba(0,0,0,0.58)" : "transparent" }}
              />
            </View>
          </View>

          <View {...fontModalPanResponder.panHandlers} style={{ position: "absolute", left: 18, top: 88, bottom: fontKeyboardHeight > 0 ? fontKeyboardHeight + 76 : 72, width: 28, alignItems: "center", justifyContent: "center" }}>
            <View style={{ position: "absolute", top: 5, bottom: 5, alignItems: "center", justifyContent: "space-between" }}>
              {Array.from({ length: 15 }, (_, i) => {
                const width = 3 + ((14 - i) / 14) * 9;
                return <View key={i} style={{ width, height: 3, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.72)" }} />;
              })}
            </View>
            <View style={{ position: "absolute", top: 5 + ((48 - fontSize) / 36) * 166, width: 17, height: 17, marginTop: -8, borderRadius: 9, backgroundColor: "#fff", borderWidth: 1, borderColor: "rgba(20,25,38,0.6)", elevation: 5 }} />
          </View>

          <View style={{ position: "absolute", left: 0, right: 0, bottom: fontKeyboardHeight > 0 ? fontKeyboardHeight + 10 : 12, paddingVertical: 5, backgroundColor: "rgba(18,20,25,0.42)" }}>
            <ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8, alignItems: "center", gap: 7 }}>
              {FONT_STYLES.map((font) => {
                const active = fontStyleId === font.id;
                return <Pressable key={font.id} onPress={() => { setFontStyleId(font.id); fontInputRef.current?.focus(); }} style={{ minWidth: 82, height: 42, paddingHorizontal: 9, borderRadius: 9, borderWidth: active ? 0 : 1, borderColor: "rgba(255,255,255,0.22)", backgroundColor: active ? "#fff" : "rgba(25,28,36,0.55)", alignItems: "center", justifyContent: "center" }}>
                  <Text numberOfLines={1} style={{ color: active ? "#111" : "#fff", fontSize: 15, fontFamily: font.family, fontWeight: font.weight, fontStyle: font.italic ? "italic" : "normal" }}>{font.label}</Text>
                </Pressable>;
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <AudienceSheet visible={audienceOpen} initialAudience={audience} initialSelected={selected}
        onClose={() => setAudienceOpen(false)}
        onSave={({ audience: a, selected_user_ids }) => { setAudience(a); setSelected(selected_user_ids); }} />

      {toast && <View className="absolute top-1/2 left-0 right-0 items-center justify-center z-50 pointer-events-none">
        <View className="bg-black/90 px-6 py-4 rounded-2xl items-center border border-white/20 shadow-xl">
          <Ionicons name={toast.type === "success" ? "checkmark-circle" : "alert-circle"} size={44} color={toast.type === "success" ? "#43d9a3" : "#ff6b6b"} />
          <Text className="text-white font-bold mt-2 text-[14px]">{toast.msg}</Text>
        </View>
      </View>}
    </SafeAreaView>
  );
}
