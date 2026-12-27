import { View, Text, Pressable, TextInput, ActivityIndicator, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function renderViewerFooter({
  keyboardHeight,
  isMine,
  insets,
  inlineCommentOpen,
  inlineCommentInputRef,
  inlineComment,
  setInlineComment,
  sendInlineComment,
  inlineCommentSending,
  commentsCount,
  setCommentsOpen,
  noCommentHintTimer,
  setShowNoCommentHint,
  noCommentHintOpacity,
  wasPausedBeforeComment,
  pausedRef,
  setPaused,
  setInlineCommentOpen,
  setQuickEmojiTrayOpen,
  quickEmojiTranslateY,
  showNoCommentHint,
  performLike,
  likedLocally,
  current,
  showReelUploadedHint,
  reelUploadedMomentIds,
  reelUploadedHintOpacity,
  reelUploadState,
  reelUploadingMomentId,
  cancelMomentReelUpload,
  reelUploadLocksLoaded,
  setShowReelUploadedHint,
  uploadMomentAsReel,
  setViewsOpen,
}) {
  return (
    <View
      className="absolute left-0 right-0 z-20 px-3"
      style={{ bottom: keyboardHeight > 0 && !isMine ? keyboardHeight + 8 : insets.bottom + 8 }}
    >
      {inlineCommentOpen && !isMine ? (
        <View
          className="flex-row items-center gap-2 rounded-full px-1 py-1"
          style={{ backgroundColor: "transparent", borderWidth: 0 }}
        >
          <TextInput
            ref={inlineCommentInputRef}
            value={inlineComment}
            onChangeText={setInlineComment}
            placeholder="Add a comment..."
            placeholderTextColor="rgba(255,255,255,0.65)"
            maxLength={2000}
            multiline
            returnKeyType="send"
            blurOnSubmit={false}
            onSubmitEditing={sendInlineComment}
            className="flex-1 text-white text-[14px] min-h-10 max-h-24 py-2"
            style={{ color: "#fff", backgroundColor: "transparent" }}
          />
          <Pressable
            onPress={sendInlineComment}
            disabled={!inlineComment.trim() || inlineCommentSending}
            className="w-9 h-9 rounded-full items-center justify-center"
            style={{
              backgroundColor:
                inlineComment.trim() && !inlineCommentSending
                  ? "#287BFF"
                  : "rgba(255,255,255,0.12)",
            }}
          >
            {inlineCommentSending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="send" size={16} color={inlineComment.trim() ? "#fff" : "#8993A2"} />
            )}
          </Pressable>
        </View>
      ) : (
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <Pressable
            onPress={() => {
              if (isMine) {
                if (commentsCount > 0) {
                  setCommentsOpen(true);
                } else {
                  if (noCommentHintTimer.current) clearTimeout(noCommentHintTimer.current);
                  setShowNoCommentHint(true);
                  noCommentHintOpacity.setValue(0);
                  Animated.timing(noCommentHintOpacity, {
                    toValue: 1,
                    duration: 220,
                    useNativeDriver: true,
                  }).start();
                  noCommentHintTimer.current = setTimeout(() => {
                    Animated.timing(noCommentHintOpacity, {
                      toValue: 0,
                      duration: 650,
                      useNativeDriver: true,
                    }).start(({ finished }) => {
                      if (finished) setShowNoCommentHint(false);
                    });
                  }, 1300);
                }
              } else {
                wasPausedBeforeComment.current = pausedRef.current;
                setPaused(true);
                setInlineCommentOpen(true);
                setQuickEmojiTrayOpen(true);
                quickEmojiTranslateY.setValue(260);
                requestAnimationFrame(() => {
                  Animated.spring(quickEmojiTranslateY, {
                    toValue: 0,
                    useNativeDriver: true,
                    damping: 18,
                    stiffness: 170,
                  }).start();
                });
              }
            }}
            style={{
              flex: 1,
              minWidth: 0,
              height: 44,
              borderRadius: 999,
              backgroundColor: "rgba(10,12,18,0.48)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.42)",
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
            }}
            className="active:opacity-80"
          >
            <Ionicons name="pulse-outline" size={18} color="#fff" />
            <Text className="text-white text-[11px] font-semibold ml-2 flex-1">
              {isMine ? "Activity" : "Add Activity"}
            </Text>
            <Text className="text-white text-[10px] font-bold">{commentsCount}</Text>
            {isMine && showNoCommentHint && (
              <Animated.View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  bottom: 50,
                  left: 12,
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 14,
                  backgroundColor: "rgba(20,22,28,0.92)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.16)",
                  opacity: noCommentHintOpacity,
                  transform: [
                    {
                      translateY: noCommentHintOpacity.interpolate({
                        inputRange: [0, 1],
                        outputRange: [5, 0],
                      }),
                    },
                  ],
                }}
              >
                <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "600" }}>
                  No comment
                </Text>
              </Animated.View>
            )}
          </Pressable>

          {!isMine && (
            <>
              <Pressable
                onPress={(event) => performLike(event)}
                accessibilityRole="button"
                accessibilityLabel="Like status"
                className="w-11 h-11 rounded-full bg-black border border-white/30 items-center justify-center active:opacity-80"
              >
                <Ionicons
                  name={likedLocally || current.my_reaction === "❤️" ? "heart" : "heart-outline"}
                  size={25}
                  color={likedLocally || current.my_reaction === "❤️" ? "#ff3158" : "#fff"}
                />
              </Pressable>
            </>
          )}

          {isMine && current?.moment_type === "video" && (
            <View
              style={{
                flex: 1.05,
                minWidth: 0,
                alignItems: "stretch",
                justifyContent: "center",
              }}
            >
              {showReelUploadedHint && reelUploadedMomentIds.has(String(current.id)) && (
                <Animated.View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    bottom: 48,
                    opacity: reelUploadedHintOpacity,
                    backgroundColor: "rgba(0,0,0,0.82)",
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 12,
                    minWidth: 108,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>
                    Reel uploaded
                  </Text>
                </Animated.View>
              )}
              <Pressable
                onPress={() => {
                  if (
                    reelUploadState === "uploading" &&
                    reelUploadingMomentId === String(current.id)
                  ) {
                    cancelMomentReelUpload();
                    return;
                  }
                  if (!reelUploadLocksLoaded) return;
                  if (reelUploadedMomentIds.has(String(current.id))) {
                    setShowReelUploadedHint(true);
                    reelUploadedHintOpacity.stopAnimation();
                    reelUploadedHintOpacity.setValue(0);
                    Animated.sequence([
                      Animated.timing(reelUploadedHintOpacity, {
                        toValue: 1,
                        duration: 180,
                        useNativeDriver: true,
                      }),
                      Animated.delay(1100),
                      Animated.timing(reelUploadedHintOpacity, {
                        toValue: 0,
                        duration: 650,
                        useNativeDriver: true,
                      }),
                    ]).start(() => setShowReelUploadedHint(false));
                    return;
                  }
                  uploadMomentAsReel();
                }}
                className="rounded-full items-center justify-center active:opacity-80"
                style={{
                  flex: 1.05,
                  minWidth: 0,
                  height: 44,
                  minHeight: 44,
                  maxHeight: 44,
                  paddingHorizontal: 8,
                  backgroundColor: "rgba(10,12,18,0.48)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.42)",
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  reelUploadState === "uploading" && reelUploadingMomentId === String(current.id)
                    ? "Cancel Reel upload"
                    : "Add Reel"
                }
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  {reelUploadState === "uploading" &&
                  reelUploadingMomentId === String(current.id) ? (
                    <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>Cancel</Text>
                  ) : (
                    <>
                      <Ionicons name="videocam-outline" size={18} color="#fff" />
                      <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>
                        Add Reel
                      </Text>
                    </>
                  )}
                </View>
              </Pressable>
            </View>
          )}

          {isMine && (
            <Pressable
              onPress={() => setViewsOpen(true)}
              className="h-11 rounded-full items-center justify-center active:opacity-80"
              style={{
                width: 72,
                backgroundColor: "rgba(10,12,18,0.48)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.42)",
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <Ionicons name="eye-outline" size={18} color="#fff" />
                <Text className="text-white text-[13px] font-bold">View</Text>
              </View>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
