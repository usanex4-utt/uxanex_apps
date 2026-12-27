import { View, Text, TextInput, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Video } from "expo-av";
import { FONT_STYLES, MOMENT_VIDEO_EFFECTS } from "./helpers";
import { textShadow } from "../../../theme/textShadow";

export function renderMediaPreview({
  type,
  asset,
  videoSizeRef,
  fontModalOpen,
  fontKeyboardHeight,
  effectModalOpen,
  videoRef,
  videoMuted,
  videoPlaying,
  setVideoPlaying,
  videoGestureResponder,
  selectedEffect,
  selectedSticker,
  stickerPanResponder,
  stickerPosition,
  stickerSize,
  renderDrawOverlay,
  textInputRef,
  caption,
  setCaption,
  openFontEditor,
  textColor,
  fontSize,
  fontStyleId,
  italicEnabled,
  textAlign,
  textBackgroundEnabled,
  pickMedia,
}) {
  return (
    type === "video" &&
    (asset?.uri ? (
      <View
        onLayout={(event) => {
          videoSizeRef.current = {
            width: event.nativeEvent.layout.width || 1,
            height: event.nativeEvent.layout.height || 1,
          };
        }}
        className="flex-1"
        style={{
          position: "absolute",
          top:
            fontModalOpen && fontKeyboardHeight > 0
              ? 8
              : effectModalOpen || fontModalOpen
                ? 0
                : "5%",
          bottom:
            fontModalOpen && fontKeyboardHeight > 0
              ? fontKeyboardHeight + 62
              : effectModalOpen || fontModalOpen
                ? 0
                : "20%",
          left: fontModalOpen && fontKeyboardHeight > 0 ? 10 : 0,
          right: fontModalOpen && fontKeyboardHeight > 0 ? 10 : 0,
          zIndex: 0,
          borderRadius: 22,
          overflow: "hidden",
        }}
      >
        <Video
          ref={videoRef}
          source={{ uri: asset.uri }}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
          isMuted={videoMuted}
          shouldPlay={videoPlaying}
          isLooping
          onPlaybackStatusUpdate={(status) => {
            if (status.isLoaded && status.didJustFinish) setVideoPlaying(true);
          }}
        />
        <Pressable
          onPress={async () => {
            const next = !videoPlaying;
            setVideoPlaying(next);
            try {
              if (next) await videoRef.current?.playAsync();
              else await videoRef.current?.pauseAsync();
            } catch (_) {}
          }}
          {...videoGestureResponder.panHandlers}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "transparent",
          }}
        />
        {selectedEffect !== "original" ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor:
                MOMENT_VIDEO_EFFECTS.find((effect) => effect.id === selectedEffect)?.color ||
                "transparent",
              zIndex: 5,
            }}
          />
        ) : null}
        {selectedSticker ? (
          <View
            {...stickerPanResponder.panHandlers}
            style={{
              position: "absolute",
              left: `${stickerPosition.x * 100}%`,
              top: `${stickerPosition.y * 100}%`,
              zIndex: 25,
              transform: [{ translateX: -30 }, { translateY: -30 }],
            }}
          >
            <Text
              style={{
                fontSize: stickerSize,
                includeFontPadding: false,
                ...textShadow("rgba(0,0,0,0.25)", 5),
              }}
            >
              {selectedSticker}
            </Text>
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
          style={{
            display: fontModalOpen || effectModalOpen ? "none" : "flex",
            position: "absolute",
            bottom: "6%",
            left: "8%",
            width: "84%",
            minHeight: 48,
            maxHeight: 110,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: "transparent",
            color: textColor,
            fontSize,
            fontFamily: FONT_STYLES.find((f) => f.id === fontStyleId)?.family || "sans-serif",
            fontWeight: FONT_STYLES.find((f) => f.id === fontStyleId)?.weight || "700",
            fontStyle:
              italicEnabled || FONT_STYLES.find((f) => f.id === fontStyleId)?.italic
                ? "italic"
                : "normal",
            textAlign,
            backgroundColor: textBackgroundEnabled ? "rgba(0,0,0,0.58)" : "transparent",
            zIndex: 15,
            elevation: 15,
          }}
        />
      </View>
    ) : (
      <Pressable onPress={() => pickMedia("video")} className="flex-1 items-center justify-center">
        <Ionicons name="videocam-outline" size={48} color="#fff" />
        <Text className="text-white mt-3">Select video</Text>
      </Pressable>
    ))
  );
}
