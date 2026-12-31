import { useRef, useState } from "react";
import { View, Platform } from "react-native";
import { MomentsAPI } from "../../../api/moments";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { THEME_COLORS } from "../momentUtils";
import { useSavingVideo } from "./useSavingVideo";

import { attachMusic } from "../../../api/music";

export function useRenderDrawOverlay({
  drawStrokes,
  currentDrawStroke,
  route,
  type,
  setShowFontSizeControl,
  setFontKeyboardHeight,
  fontSizeRef,
  setFontSize,
  fontSizeStartRef,
  fontSize,
  setStickerModalOpen,
  caption,
  publishAsPost,
  fontStyleId,
  navigation,
}) {
  const renderDrawOverlay = (width, height) => {
    const allStrokes = [...drawStrokes, ...(currentDrawStroke ? [currentDrawStroke] : [])];
    return allStrokes.map((stroke, strokeIndex) =>
      stroke.points.map((point, pointIndex) => {
        const diameter = stroke.width;
        if (pointIndex === 0)
          return (
            <View
              key={strokeIndex + "-" + pointIndex}
              pointerEvents="none"
              style={{
                position: "absolute",
                left: point.x * width - diameter / 2,
                top: point.y * height - diameter / 2,
                width: diameter,
                height: diameter,
                borderRadius: diameter / 2,
                backgroundColor: stroke.erase ? "rgba(0,0,0,0)" : stroke.color,
              }}
            />
          );
        const previous = stroke.points[pointIndex - 1];
        const dx = (point.x - previous.x) * width,
          dy = (point.y - previous.y) * height;
        const length = Math.sqrt(dx * dx + dy * dy);
        return (
          <View
            key={strokeIndex + "-" + pointIndex}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: ((point.x + previous.x) * width) / 2 - length / 2,
              top: ((point.y + previous.y) * height) / 2 - diameter / 2,
              width: length,
              height: diameter,
              borderRadius: diameter / 2,
              backgroundColor: stroke.erase ? "rgba(0,0,0,0)" : stroke.color,
              transform: [{ rotate: Math.atan2(dy, dx) + "rad" }],
            }}
          />
        );
      }),
    );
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
  const [musicTrack, setMusicTrack] = useState(route?.params?.track || null);
  const [musicOpen, setMusicOpen] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoMuted, setVideoMuted] = useState(false);
  const [pressedToolbarIcon, setPressedToolbarIcon] = useState(null);
  const {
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
  } = useSavingVideo({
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
  });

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
      else {
        const resp = await fetch(uri);
        blob = await resp.blob();
      }
      const fileObj = new File([blob], filename, { type: mime });
      fd.append("file", fileObj, filename);
    } else {
      fd.append("file", { uri, name: filename, type: mime });
    }

    if (caption.trim()) fd.append("caption", caption.trim());
    const mediaMetadata = {
      ...(selectedSticker
        ? { sticker: selectedSticker, sticker_position: stickerPosition, sticker_size: stickerSize }
        : {}),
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
          const created = await api(EP.postsCreate, {
            method: "POST",
            body: {
              caption: caption.trim(),
              media: [
                {
                  url: uploaded.url,
                  file_key: uploaded.file_key,
                  type: uploaded.media_type,
                },
              ],
              visibility: "public",
            },
          });
          await attachMusic("post", created?.post?.id, musicTrack);
        } else {
          const result = await MomentsAPI.upload(fd);
          await attachMusic("moment", result?.moment?.id, musicTrack);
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
        const result = await MomentsAPI.create({
          moment_type: type,
          caption: caption.trim(),
          audience,
          moment_scope: "normal",
          selected_user_ids: audience === "selected_people" ? selected : [],
          metadata,
          gif_url: type === "gif" ? gifUrl.trim() : null,
        });
        await attachMusic("moment", result?.moment?.id, musicTrack);
      }

      // SUCCESS TOAST
      setToast({
        type: "success",
        msg: publishAsPost ? "Post shared successfully!" : "Moment shared successfully!",
      });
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
      abortRef.current = null;
      setBusy(false);
    }
  };

  return {
    asset,
    gifUrl,
    countdownTitle,
    countdownDate,
    sliderEmoji,
    themeIdx,
    effectModalOpen,
    busy,
    setPressedToolbarIcon,
    pressedToolbarIcon,
    publish,
    audioPlaying,
    pickAudio: () => setMusicOpen(true),
    musicTrack,
    setMusicTrack,
    musicOpen,
    setMusicOpen,
    openEffectEditor,
    saveVideoToGallery,
    videoMuted,
    setVideoMuted,
    textInputRef,
    videoSizeRef,
    selectedEffect,
    selectedSticker,
    stickerPanResponder,
    stickerPosition,
    stickerSize,
    renderDrawOverlay,
    pickMedia,
    videoRef,
    videoPlaying,
    setVideoPlaying,
    videoGestureResponder,
    fontSizePanResponder,
    setGifUrl,
    setCountdownTitle,
    setCountdownDate,
    setSliderEmoji,
    setThemeIdx,
    pickGifFromDevice,
    gifGalleryAssets,
    setAudienceOpen,
    audience,
    gifGalleryOpen,
    setGifGalleryOpen,
    chooseGalleryGif,
    typeMenuOpen,
    setTypeMenuOpen,
    savingVideo,
    savingProgress,
    cancelEffectEditor,
    finishEffectEditor,
    setEffectViewportWidth,
    effectScrollRef,
    effectViewportWidth,
    setSelectedEffect,
    setSelectedSticker,
    setStickerSize,
    stickerSizeRef,
    stickerPositionRef,
    setStickerPosition,
    fontInputRef,
    fontModalPanResponder,
    audienceOpen,
    selected,
    setAudience,
    setSelected,
    toast,
  };
}
