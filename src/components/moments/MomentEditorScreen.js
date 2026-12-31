import { useRef, useState } from "react";
import { Keyboard, PanResponder, Pressable, Text } from "react-native";
import MusicPicker from "../music/MusicPicker";
import { useAuth } from "../../context/AuthContext";
import { renderEditorScreen } from "./momentEditorScreen/renderEditorScreen";
import { useRenderDrawOverlay } from "./momentEditorScreen/useRenderDrawOverlay";

export default function MomentEditorScreen({ navigation, route }) {
  const { user } = useAuth();
  const publishAsPost = route?.params?.publishAs === "post";
  const selectedRouteAsset = route?.params?.selectedAsset || null;
  const inferredAssetType =
    selectedRouteAsset?.type === "video" || selectedRouteAsset?.mimeType?.startsWith("video/")
      ? "video"
      : selectedRouteAsset
        ? "image"
        : null;
  const initialType = route?.params?.initialType || inferredAssetType;
  const [type, setType] = useState(
    ["text", "image", "video", "gif", "countdown", "emoji_slider"].includes(initialType)
      ? initialType
      : "text",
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
      fontEditOriginalRef.current = {
        caption,
        fontStyleId,
        fontSize,
        textColor,
        textAlign,
        textBackgroundEnabled,
        italicEnabled,
      };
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
  const drawResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const w = Math.max(1, drawSizeRef.current.width),
          h = Math.max(1, drawSizeRef.current.height);
        setCurrentDrawStroke({
          color: drawColor,
          width: drawTool === "eraser" ? drawWidth * 4 : drawWidth,
          erase: drawTool === "eraser",
          points: [{ x: e.nativeEvent.locationX / w, y: e.nativeEvent.locationY / h }],
        });
      },
      onPanResponderMove: (e) => {
        const w = Math.max(1, drawSizeRef.current.width),
          h = Math.max(1, drawSizeRef.current.height);
        setCurrentDrawStroke((stroke) =>
          stroke
            ? {
                ...stroke,
                points: [
                  ...stroke.points,
                  { x: e.nativeEvent.locationX / w, y: e.nativeEvent.locationY / h },
                ],
              }
            : stroke,
        );
      },
      onPanResponderRelease: () =>
        setCurrentDrawStroke((stroke) => {
          if (stroke) setDrawStrokes((items) => [...items, stroke]);
          return null;
        }),
      onPanResponderTerminate: () => setCurrentDrawStroke(null),
    }),
  ).current;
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
  const {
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
    pickAudio,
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
  } = useRenderDrawOverlay({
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
  });

  const canPublish =
    (type === "text" && caption.trim().length > 0) ||
    (type === "image" && !!asset) ||
    (type === "video" && !!asset) ||
    (type === "gif" && gifUrl.trim().length > 0) ||
    (type === "countdown" && countdownTitle.trim() && countdownDate.trim()) ||
    (type === "emoji_slider" && !!sliderEmoji);

  const editor = renderEditorScreen({
    type,
    themeIdx,
    effectModalOpen,
    fontModalOpen,
    navigation,
    busy,
    setPressedToolbarIcon,
    pressedToolbarIcon,
    publishAsPost,
    publish,
    canPublish,
    asset,
    audioPlaying,
    pickAudio,
    setStickerModalOpen,
    openEffectEditor,
    saveVideoToGallery,
    videoMuted,
    setVideoMuted,
    openDrawEditor,
    textInputRef,
    caption,
    setCaption,
    fontStyleId,
    videoSizeRef,
    setDrawCanvasSize,
    selectedEffect,
    selectedSticker,
    stickerPanResponder,
    stickerPosition,
    stickerSize,
    renderDrawOverlay,
    drawCanvasSize,
    openFontEditor,
    textColor,
    fontSize,
    italicEnabled,
    textAlign,
    textBackgroundEnabled,
    pickMedia,
    fontKeyboardHeight,
    videoRef,
    videoPlaying,
    setVideoPlaying,
    videoGestureResponder,
    showFontSizeControl,
    fontSizePanResponder,
    gifUrl,
    setGifUrl,
    countdownTitle,
    setCountdownTitle,
    countdownDate,
    setCountdownDate,
    sliderEmoji,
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
    setType,
    savingVideo,
    savingProgress,
    cancelEffectEditor,
    finishEffectEditor,
    setEffectViewportWidth,
    effectScrollRef,
    effectViewportWidth,
    setSelectedEffect,
    stickerModalOpen,
    setSelectedSticker,
    setStickerSize,
    stickerSizeRef,
    setShowFontSizeControl,
    stickerPositionRef,
    setStickerPosition,
    drawModalOpen,
    cancelDrawEditor,
    setDrawStrokes,
    finishDrawEditor,
    drawSizeRef,
    drawResponder,
    setDrawTool,
    drawTool,
    setDrawColor,
    drawColor,
    setDrawWidth,
    drawWidth,
    drawStrokes,
    cancelFontEditor,
    finishFontEditor,
    fontInputRef,
    fontModalPanResponder,
    setFontStyleId,
    audienceOpen,
    selected,
    setAudience,
    setSelected,
    toast,
  });

  return (
    <>
      {editor}
      {musicTrack && (
        <Pressable
          onPress={() => setMusicOpen(true)}
          className="absolute self-center top-[104px] max-w-[70%] rounded-full bg-black/65 px-3 py-1.5"
        >
          <Text numberOfLines={1} className="text-white text-[12px] font-semibold">
            ♫ {musicTrack.title}
          </Text>
        </Pressable>
      )}
      <MusicPicker
        clip
        visible={musicOpen}
        selected={musicTrack}
        onSelect={setMusicTrack}
        onClose={() => setMusicOpen(false)}
      />
    </>
  );
}
