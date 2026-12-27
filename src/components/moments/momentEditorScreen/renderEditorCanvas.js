import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME_COLORS } from "../momentUtils";
import { renderKeyboardAvoidingView } from "./renderKeyboardAvoidingView";
import { renderEmptyMediaPicker } from "./renderEmptyMediaPicker";
import { renderTextMomentTools } from "./renderTextMomentTools";

export function renderEditorCanvas({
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
}) {
  return (
    <View
      className="flex-1 overflow-hidden"
      style={{
        backgroundColor: type === "text" && themeIdx >= 0 ? THEME_COLORS[themeIdx][0] : "#000000",
      }}
    >
      <View
        className="h-[76px] flex-row items-center justify-between px-4"
        style={{
          zIndex: 20,
          elevation: 20,
          display: effectModalOpen || fontModalOpen ? "none" : "flex",
        }}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          disabled={busy}
          onPressIn={() => setPressedToolbarIcon("back")}
          onPressOut={() => setPressedToolbarIcon(null)}
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.14)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.20)",
            transform: [{ scale: pressedToolbarIcon === "back" ? 1.08 : 1 }],
          }}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </Pressable>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text className="text-white text-[20px] font-extrabold">
            {publishAsPost ? "Create Post" : "Moment"}
          </Text>
        </View>
        {!(type === "video" || type === "image") ? (
          <Pressable
            onPress={publish}
            disabled={!canPublish || busy}
            onPressIn={() => setPressedToolbarIcon("share")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: "#4055ff",
              alignItems: "center",
              justifyContent: "center",
              elevation: 7,
              transform: [{ scale: pressedToolbarIcon === "share" ? 1.12 : 1 }],
            }}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Ionicons name="arrow-forward" size={25} color="#fff" />
            )}
          </Pressable>
        ) : (
          <View style={{ width: 46 }} />
        )}
      </View>

      {(type === "video" || type === "image") && asset?.uri && (
        <View
          style={{
            position: "absolute",
            top: 8,
            right: 12,
            zIndex: 40,
            width: 42,
            paddingVertical: 4,
            alignItems: "center",
            justifyContent: "space-around",
            borderRadius: 16,
            backgroundColor: "rgba(255,255,255,0.14)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.20)",
            overflow: "visible",
            display: effectModalOpen || fontModalOpen ? "none" : "flex",
          }}
        >
          {[
            {
              id: "music",
              icon: audioPlaying ? "pause-outline" : "musical-notes-outline",
              action: pickAudio,
            },
            { id: "sticker", icon: "shapes-outline", action: () => setStickerModalOpen(true) },
            { id: "effect", icon: "color-filter-outline", action: openEffectEditor },
            { id: "save", icon: "download-outline", action: saveVideoToGallery },
            ...(type === "video"
              ? [
                  {
                    id: "volume",
                    icon: videoMuted ? "volume-mute-outline" : "volume-high-outline",
                    action: () => setVideoMuted((muted) => !muted),
                  },
                ]
              : []),
            { id: "draw", icon: "brush-outline", action: openDrawEditor },
          ].map((item) => (
            <Pressable
              key={item.id}
              onPress={item.action}
              disabled={busy}
              onPressIn={() => setPressedToolbarIcon(item.id)}
              onPressOut={() => setPressedToolbarIcon(null)}
              style={{
                width: 38,
                height: 38,
                alignItems: "center",
                justifyContent: "center",
                transform: [{ scale: pressedToolbarIcon === item.id ? 1.08 : 1 }],
              }}
            >
              {pressedToolbarIcon === item.id && (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    right: 45,
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 10,
                    backgroundColor: "rgba(16,27,44,0.88)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.22)",
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>
                    {item.id === "music"
                      ? "Music"
                      : item.id === "sticker"
                        ? "Sticker"
                        : item.id === "effect"
                          ? "Effect"
                          : item.id === "save"
                            ? "Save"
                            : item.id === "volume"
                              ? "Volume"
                              : "Draw"}
                  </Text>
                </View>
              )}
              <Ionicons name={item.icon} size={20} color="#fff" />
            </Pressable>
          ))}
        </View>
      )}

      {renderKeyboardAvoidingView({
        type,
        textInputRef,
        caption,
        setCaption,
        themeIdx,
        fontStyleId,
        asset,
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
        fontModalOpen,
        fontKeyboardHeight,
        effectModalOpen,
        videoRef,
        videoMuted,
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
      })}

      {renderTextMomentTools({ type, pickAudio, setThemeIdx, themeIdx })}

      {(type === "video" || type === "image") && asset?.uri && (
        <View
          style={{
            position: "absolute",
            left: 18,
            right: 18,
            bottom: 18,
            zIndex: 60,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            display: effectModalOpen || fontModalOpen ? "none" : "flex",
          }}
        >
          <Pressable
            onPress={() => pickMedia(type === "video" ? "video" : "image")}
            disabled={busy}
            onPressIn={() => setPressedToolbarIcon("select")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              minWidth: 100,
              height: 48,
              paddingHorizontal: 18,
              borderRadius: 17,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.16)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.22)",
              transform: [{ scale: pressedToolbarIcon === "select" ? 1.1 : 1 }],
            }}
          >
            <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>Select</Text>
          </Pressable>
          <Pressable
            onPress={publish}
            disabled={!canPublish || busy}
            onPressIn={() => setPressedToolbarIcon("share")}
            onPressOut={() => setPressedToolbarIcon(null)}
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              backgroundColor: "#4055ff",
              alignItems: "center",
              justifyContent: "center",
              transform: [{ scale: pressedToolbarIcon === "share" ? 1.1 : 1 }],
            }}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Ionicons name="arrow-forward" size={29} color="#fff" />
            )}
          </Pressable>
        </View>
      )}
      {renderEmptyMediaPicker({
        type,
        effectModalOpen,
        fontModalOpen,
        pickGifFromDevice,
        setPressedToolbarIcon,
        pressedToolbarIcon,
        gifGalleryAssets,
        setAudienceOpen,
        audience,
      })}
    </View>
  );
}
