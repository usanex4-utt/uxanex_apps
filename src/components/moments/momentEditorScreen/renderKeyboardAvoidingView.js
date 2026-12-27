import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME_COLORS } from "../momentUtils";
import { FONT_STYLES, MOMENT_VIDEO_EFFECTS } from "./helpers";
import { renderMediaPreview } from "./renderMediaPreview";
import { textShadow } from "../../../theme/textShadow";

export function renderKeyboardAvoidingView({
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
}) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1"
    >
      <View className={type === "video" ? "flex-1" : "flex-1 justify-center px-6 pb-20"}>
        {type === "text" && (
          <TextInput
            ref={textInputRef}
            value={caption}
            onChangeText={setCaption}
            multiline
            maxLength={500}
            placeholder="Add a caption..."
            placeholderTextColor="#ffffff99"
            textAlignVertical="center"
            style={{
              color: themeIdx >= 0 ? THEME_COLORS[themeIdx][1] : "#ffffff",
              fontSize: 25,
              fontFamily: FONT_STYLES.find((f) => f.id === fontStyleId)?.family || "sans-serif",
              fontWeight: FONT_STYLES.find((f) => f.id === fontStyleId)?.weight || "700",
              fontStyle: FONT_STYLES.find((f) => f.id === fontStyleId)?.italic
                ? "italic"
                : "normal",
              textAlign: "center",
              minHeight: 180,
              width: "100%",
            }}
          />
        )}
        {type === "image" &&
          (asset?.uri ? (
            <View
              onLayout={(event) => {
                const size = {
                  width: event.nativeEvent.layout.width || 1,
                  height: event.nativeEvent.layout.height || 1,
                };
                videoSizeRef.current = size;
                setDrawCanvasSize(size);
              }}
              style={{
                position: "absolute",
                top: "5%",
                bottom: "20%",
                left: 0,
                right: 0,
                borderRadius: 22,
                overflow: "hidden",
              }}
            >
              <Image
                source={{ uri: asset.uri }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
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
              {renderDrawOverlay(drawCanvasSize.width, drawCanvasSize.height)}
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
                  position: "absolute",
                  bottom: "6%",
                  left: "8%",
                  width: "84%",
                  minHeight: 48,
                  maxHeight: 110,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 12,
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
            <Pressable
              onPress={() => pickMedia("image")}
              className="flex-1 items-center justify-center"
            >
              <Ionicons name="image-outline" size={48} color="#fff" />
              <Text className="text-white mt-3">Select photo</Text>
            </Pressable>
          ))}
        {renderMediaPreview({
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
        })}

        {type === "video" && asset?.uri && showFontSizeControl && !selectedSticker && (
          <View
            style={{
              position: "absolute",
              left: 18,
              top: "27%",
              height: 176,
              width: 30,
              zIndex: 35,
              alignItems: "center",
              justifyContent: "center",
            }}
            {...fontSizePanResponder.panHandlers}
          >
            <View
              style={{
                position: "absolute",
                top: 8,
                bottom: 8,
                left: 13,
                right: 13,
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              {Array.from({ length: 13 }, (_, i) => {
                const progress = 1 - i / 12;
                const active = progress <= (fontSize - 12) / 36;
                const longTick = i % 3 === 0;
                return (
                  <View
                    key={i}
                    style={{
                      width: longTick ? 12 : 7,
                      height: 3,
                      borderRadius: 3,
                      backgroundColor: active ? "#ffffff" : "rgba(255,255,255,0.48)",
                    }}
                  />
                );
              })}
            </View>
            <View
              style={{
                position: "absolute",
                top: 8 + ((48 - fontSize) / 36) * 160,
                width: 17,
                height: 17,
                borderRadius: 9,
                backgroundColor: "#fff",
                borderWidth: 1,
                borderColor: "#d7deeb",
                elevation: 6,
              }}
            />
          </View>
        )}

        {type === "gif" && (
          <View
            style={{
              width: "100%",
              minHeight: 58,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 15,
              borderRadius: 15,
              backgroundColor: "rgba(255,255,255,0.075)",
              borderWidth: 1.2,
              borderColor: "rgba(255,255,255,0.42)",
              shadowColor: "#7aa7ff",
              shadowOpacity: 0.16,
              shadowRadius: 12,
              elevation: 5,
            }}
          >
            <Ionicons
              name="link-outline"
              size={20}
              color="rgba(255,255,255,0.78)"
              style={{ marginRight: 10 }}
            />
            <TextInput
              value={gifUrl}
              onChangeText={setGifUrl}
              placeholder="GIF URL"
              placeholderTextColor="rgba(255,255,255,0.55)"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={{ flex: 1, minWidth: 0, color: "#fff", fontSize: 15, paddingVertical: 15 }}
            />
          </View>
        )}
        {type === "countdown" && (
          <View className="gap-3">
            <TextInput
              value={countdownTitle}
              onChangeText={setCountdownTitle}
              placeholder="Countdown title"
              placeholderTextColor="#fff8"
              className="text-white bg-black/20 rounded-xl p-4"
            />
            <TextInput
              value={countdownDate}
              onChangeText={setCountdownDate}
              placeholder="Target date (YYYY-MM-DD)"
              placeholderTextColor="#fff8"
              className="text-white bg-black/20 rounded-xl p-4"
            />
          </View>
        )}
        {type === "emoji_slider" && (
          <View className="items-center gap-5">
            <Text style={{ fontSize: 76 }}>{sliderEmoji}</Text>
            <View className="flex-row gap-3">
              {["❤️", "😂", "😮", "😢", "🔥"].map((e) => (
                <Pressable key={e} onPress={() => setSliderEmoji(e)}>
                  <Text style={{ fontSize: 32 }}>{e}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
