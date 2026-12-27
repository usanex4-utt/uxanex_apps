import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AudienceSheet from "../AudienceSheet";
import { renderFontModalOpenModal } from "./renderFontModalOpenModal";
import { renderEffectModalOpenModal } from "./renderEffectModalOpenModal";
import { renderDrawModalOpenModal } from "./renderDrawModalOpenModal";
import { renderStickerModalOpenModal } from "./renderStickerModalOpenModal";
import { renderGifGalleryOpenModal } from "./renderGifGalleryOpenModal";
import { renderTypeMenuOpenModal } from "./renderTypeMenuOpenModal";
import { renderEditorCanvas } from "./renderEditorCanvas";
import { renderSavingVideoModal } from "./renderSavingVideoModal";

export function renderEditorScreen({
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
}) {
  return (
    <SafeAreaView className="flex-1 bg-black">
      {renderEditorCanvas({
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
      })}

      {renderGifGalleryOpenModal({
        gifGalleryOpen,
        setGifGalleryOpen,
        gifGalleryAssets,
        chooseGalleryGif,
      })}

      {renderTypeMenuOpenModal({ typeMenuOpen, setTypeMenuOpen, setType, pickMedia })}

      {renderSavingVideoModal({ savingVideo, savingProgress, type })}

      {renderEffectModalOpenModal({
        effectModalOpen,
        cancelEffectEditor,
        setPressedToolbarIcon,
        pressedToolbarIcon,
        finishEffectEditor,
        setEffectViewportWidth,
        effectScrollRef,
        effectViewportWidth,
        setSelectedEffect,
        selectedEffect,
      })}

      {renderStickerModalOpenModal({
        stickerModalOpen,
        setStickerModalOpen,
        setSelectedSticker,
        setStickerSize,
        stickerSizeRef,
        setShowFontSizeControl,
        stickerPositionRef,
        setStickerPosition,
      })}

      {renderDrawModalOpenModal({
        drawModalOpen,
        cancelDrawEditor,
        setDrawStrokes,
        finishDrawEditor,
        drawSizeRef,
        setDrawCanvasSize,
        drawResponder,
        asset,
        type,
        renderDrawOverlay,
        drawCanvasSize,
        setDrawTool,
        drawTool,
        setDrawColor,
        drawColor,
        setDrawWidth,
        drawWidth,
        drawStrokes,
      })}
      {renderFontModalOpenModal({
        fontModalOpen,
        cancelFontEditor,
        setPressedToolbarIcon,
        pressedToolbarIcon,
        finishFontEditor,
        fontKeyboardHeight,
        fontInputRef,
        caption,
        setCaption,
        textColor,
        fontSize,
        fontStyleId,
        italicEnabled,
        textAlign,
        textBackgroundEnabled,
        fontModalPanResponder,
        setFontStyleId,
      })}

      <AudienceSheet
        visible={audienceOpen}
        initialAudience={audience}
        initialSelected={selected}
        onClose={() => setAudienceOpen(false)}
        onSave={({ audience: a, selected_user_ids }) => {
          setAudience(a);
          setSelected(selected_user_ids);
        }}
      />

      {toast && (
        <View className="absolute top-1/2 left-0 right-0 items-center justify-center z-50 pointer-events-none">
          <View className="bg-black/90 px-6 py-4 rounded-2xl items-center border border-white/20 shadow-xl">
            <Ionicons
              name={toast.type === "success" ? "checkmark-circle" : "alert-circle"}
              size={44}
              color={toast.type === "success" ? "#43d9a3" : "#ff6b6b"}
            />
            <Text className="text-white font-bold mt-2 text-[14px]">{toast.msg}</Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
