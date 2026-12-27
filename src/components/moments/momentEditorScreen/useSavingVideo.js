import React, { useEffect, useRef, useState } from "react";
import { Alert, Platform, Keyboard, PanResponder } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Audio } from "expo-av";
import * as MediaLibrary from "expo-media-library";

export function useSavingVideo({
  type,
  asset,
  setShowFontSizeControl,
  setGifGalleryAssets,
  setGifUrl,
  setGifGalleryOpen,
  setFontKeyboardHeight,
  fontSizeRef,
  setFontSize,
  fontSizeStartRef,
  selectedSticker,
  stickerSizeRef,
  fontSize,
  videoSizeRef,
  stickerStartRef,
  stickerPositionRef,
  setStickerPosition,
  setStickerModalOpen,
  setAsset,
  setVideoPlaying,
  setAudioPlaying,
  setAudioAsset,
  audioAsset,
  audioPlaying,
}) {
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
          let isGif =
            name.toLowerCase().split("?")[0].endsWith(".gif") ||
            uri.toLowerCase().split("?")[0].endsWith(".gif") ||
            mime.toLowerCase().includes("image/gif");
          if (!isGif && item.id) {
            try {
              const info = await MediaLibrary.getAssetInfoAsync(item);
              const infoName = String(info.filename || "");
              const infoUri = String(info.localUri || info.uri || "");
              isGif =
                infoName.toLowerCase().split("?")[0].endsWith(".gif") ||
                infoUri.toLowerCase().split("?")[0].endsWith(".gif");
              if (isGif)
                gifs.push({
                  ...item,
                  uri: info.localUri || info.uri || item.uri,
                  filename: infoName || name,
                });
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
    return () => {
      active = false;
    };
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
      const pickedName = String(picked.name || picked.uri || "")
        .toLowerCase()
        .split("?")[0];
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
    const showSub = Keyboard.addListener(showEvent, (event) =>
      setFontKeyboardHeight(event.endCoordinates?.height || 0),
    );
    const hideSub = Keyboard.addListener(hideEvent, () => setFontKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  const applyFontSizeFromSwipe = (startSize, dy) => {
    const roundedSize = Math.round(Math.max(12, Math.min(48, startSize - dy * 0.2)) * 10) / 10;
    fontSizeRef.current = roundedSize;
    setFontSize(roundedSize);
  };
  const fontSizePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        fontSizeStartRef.current = selectedSticker ? stickerSizeRef.current : fontSizeRef.current;
      },
      onPanResponderMove: (_, gesture) =>
        applyFontSizeFromSwipe(fontSizeStartRef.current, gesture.dy),
    }),
  ).current;
  const fontModalSizeStartRef = useRef(fontSize);
  const fontModalPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 2,
      onPanResponderGrant: () => {
        fontModalSizeStartRef.current = fontSizeRef.current;
      },
      onPanResponderMove: (_, gesture) => {
        const next = Math.round(
          Math.max(12, Math.min(48, fontModalSizeStartRef.current - gesture.dy * 0.12)),
        );
        fontSizeRef.current = next;
        setFontSize(next);
      },
    }),
  ).current;
  const videoGestureResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 7 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: () => {
        fontSizeStartRef.current = fontSizeRef.current;
      },
      onPanResponderMove: (_, gesture) =>
        applyFontSizeFromSwipe(fontSizeStartRef.current, gesture.dy),
    }),
  ).current;
  const stickerPanResponder = useRef(
    PanResponder.create({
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
      onPanResponderGrant: () => {
        stickerStartRef.current = { ...stickerPositionRef.current };
      },
      onPanResponderRelease: (_, gesture) => {
        if (Math.abs(gesture.dx) < 6 && Math.abs(gesture.dy) < 6) setStickerModalOpen(true);
      },
    }),
  ).current;

  // ── Toast State ──
  const [toast, setToast] = useState(null);
  const abortRef = useRef(null);

  const pickMedia = async (mediaType) => {
    try {
      const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!p.granted) return Alert.alert("Permission needed", "Allow library access.");
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes:
          mediaType === "video"
            ? ImagePicker.MediaTypeOptions.Videos
            : ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
      });
      if (r.canceled) return;
      setAsset(r.assets[0]);
      if (mediaType === "video") setVideoPlaying(true);
    } catch (e) {
      Alert.alert("Picker failed", e.message);
    }
  };

  const saveVideoToGallery = async () => {
    if (!asset?.uri || savingVideo) {
      if (!asset?.uri) Alert.alert("Select media", "Please select a photo or video first.");
      return;
    }
    let progressTimer;
    try {
      if (Platform.OS === "web") {
        const fileName =
          asset.fileName || `utanexa-moment-${Date.now()}.${type === "video" ? "mp4" : "jpg"}`;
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
      Alert.alert(
        "Saved",
        type === "video" ? "Video saved to your Gallery." : "Photo saved to your Gallery.",
      );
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
      const result = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;
      if (audioRef.current) {
        await audioRef.current.unloadAsync().catch(() => {});
        audioRef.current = null;
      }
      setAudioPlaying(false);
      setAudioAsset(result.assets[0]);
    } catch (e) {
      Alert.alert("Audio selection failed", e.message || "Please try again.");
    }
  };

  const toggleAudioPreview = async () => {
    try {
      if (!audioAsset?.uri) return;
      if (audioRef.current && audioPlaying) {
        await audioRef.current.pauseAsync();
        setAudioPlaying(false);
        return;
      }
      if (audioRef.current) {
        await audioRef.current.playAsync();
        setAudioPlaying(true);
        return;
      }
      const created = await Audio.Sound.createAsync(
        { uri: audioAsset.uri },
        { shouldPlay: true },
        (status) => {
          if (status.didJustFinish) setAudioPlaying(false);
        },
      );
      audioRef.current = created.sound;
      setAudioPlaying(true);
    } catch (e) {
      Alert.alert("Audio preview failed", e.message || "This audio file cannot be played.");
    }
  };

  React.useEffect(
    () => () => {
      if (audioRef.current) audioRef.current.unloadAsync().catch(() => {});
    },
    [],
  );

  return {
    setToast,
    abortRef,
    pickAudio,
    saveVideoToGallery,
    textInputRef,
    stickerPanResponder,
    pickMedia,
    videoRef,
    videoGestureResponder,
    fontSizePanResponder,
    pickGifFromDevice,
    chooseGalleryGif,
    savingVideo,
    savingProgress,
    fontInputRef,
    fontModalPanResponder,
    toast,
  };
}
