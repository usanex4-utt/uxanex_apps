import { View, Text, Pressable, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { textShadow } from "../../../theme/textShadow";

export function renderViewerOverlays({
  viewerTopInset,
  isMine,
  current,
  insets,
  showBurstComingSoon,
  burstHintOpacity,
  renderBody,
  likedPulse,
  flyingHeartOpacity,
  flyingHeart,
  flyingHeartScale,
  flyingEmoji,
  flyingEmojiOpacity,
  flyingEmojiPosition,
  flyingEmojiScale,
  keyboardHeight,
  reelUploadState,
  reelUploadingMomentId,
  reelUploadProgress,
  handlePressIn,
  handlePressOut,
  handleTap,
  prev,
  next,
}) {
  return (
    <View
      className="absolute left-0 right-0"
      style={{
        top: viewerTopInset,
        bottom: isMine && current?.moment_type === "video" ? 36 : insets.bottom + 64,
      }}
    >
      {showBurstComingSoon && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 72,
            left: 0,
            right: 0,
            alignItems: "center",
            zIndex: 30,
            opacity: burstHintOpacity,
          }}
        >
          <View
            style={{
              paddingHorizontal: 17,
              paddingVertical: 9,
              borderRadius: 18,
              backgroundColor: "rgba(20,22,28,0.88)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.18)",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>Coming soon</Text>
          </View>
        </Animated.View>
      )}
      {renderBody()}
      {likedPulse && (
        <>
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              zIndex: 40,
              opacity: flyingHeartOpacity,
              transform: [
                { translateX: flyingHeart.x },
                { translateY: flyingHeart.y },
                { scale: flyingHeartScale },
              ],
            }}
          >
            <Ionicons
              name="heart"
              size={64}
              color="#ff3158"
              style={{ ...textShadow("rgba(255,49,88,0.65)", 16) }}
            />
          </Animated.View>
        </>
      )}

      {Boolean(flyingEmoji) && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            zIndex: 45,
            opacity: flyingEmojiOpacity,
            transform: [
              { translateX: flyingEmojiPosition.x },
              { translateY: flyingEmojiPosition.y },
              { scale: flyingEmojiScale },
            ],
          }}
        >
          <Text style={{ fontSize: 56, includeFontPadding: false }}>{flyingEmoji}</Text>
        </Animated.View>
      )}

      {current.caption && current.moment_type !== "text" && (
        <View
          className="absolute left-4 right-4 px-4 py-3 rounded-2xl bg-black/55"
          style={{
            pointerEvents: "none",
            bottom: (keyboardHeight > 0 && !isMine ? keyboardHeight : insets.bottom) + 44,
          }}
        >
          <Text className="text-white text-[14px] leading-5">{current.caption}</Text>
        </View>
      )}

      {isMine &&
        current?.moment_type === "video" &&
        reelUploadState === "uploading" &&
        reelUploadingMomentId === String(current.id) && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              alignItems: "center",
              justifyContent: "center",
              zIndex: 18,
            }}
          >
            <Text
              style={{
                color: "#fff",
                fontSize: 18,
                fontWeight: "800",
                ...textShadow("rgba(0,0,0,0.9)", 8),
              }}
            >
              {reelUploadProgress}%
            </Text>
          </View>
        )}

      {/* TOUCH ZONES */}

      <View className="absolute inset-0 flex-row z-10">
        <Pressable
          className="flex-1"
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={(event) => handleTap(event, prev)}
        />

        <Pressable
          className="flex-[2]"
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={(event) => handleTap(event, null)}
        />

        <Pressable
          className="flex-1"
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={(event) => handleTap(event, next)}
        />
      </View>
    </View>
  );
}
