import { View, Text, Pressable, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ConfirmDialog from "../ConfirmDialog";
import { TOAST_SHADOW, ReactionSheet } from "./helpers";
import { CommentSheet } from "./CommentSheet";
import { ViewsSheet } from "./ViewsSheet";
import { renderViewerFooter } from "./renderViewerFooter";
import { renderViewerHeader } from "./renderViewerHeader";
import { renderViewerOverlays } from "./renderViewerOverlays";

export function renderViewerContent({
  viewerTopInset,
  moments,
  index,
  progress,
  onClose,
  owner,
  current,
  canFollowOwner,
  toggleOwnerFollow,
  ownerFollowLoading,
  ownerFollowing,
  isMine,
  moreOpen,
  handleBurstPress,
  burstScale,
  muted,
  track,
  activeQuickAction,
  setActiveQuickAction,
  setMuted,
  setMoreOpen,
  archive,
  share,
  askDelete,
  hideMoment,
  report,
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
  showReelUploadedHint,
  reelUploadedMomentIds,
  reelUploadedHintOpacity,
  cancelMomentReelUpload,
  reelUploadLocksLoaded,
  setShowReelUploadedHint,
  uploadMomentAsReel,
  setViewsOpen,
  quickEmojiTrayOpen,
  quickEmojiPanResponder,
  playFlyingEmoji,
  commentsOpen,
  viewerId,
  onMutated,
  reactionsOpen,
  setReactionsOpen,
  react,
  viewsOpen,
  deleteOpen,
  deleting,
  setDeleteOpen,
  executeDelete,
  shareToast,
}) {
  return (
    <View className="flex-1 bg-black">
      {/* PROGRESS BARS */}

      <View
        className="absolute left-0 right-0 z-20 flex-row px-2 gap-1"
        style={{ top: viewerTopInset + 8 }}
      >
        {moments.map((m, i) => (
          <View key={m.id || i} className="flex-1 h-[3px] bg-white/25 rounded-full overflow-hidden">
            {i < index ? (
              <View className="flex-1 bg-white" />
            ) : i === index ? (
              <View
                className="h-full bg-white"
                style={{
                  width: `${Math.round(progress * 100)}%`,
                }}
              />
            ) : null}
          </View>
        ))}
      </View>

      {/* HEADER */}

      {renderViewerHeader({
        viewerTopInset,
        onClose,
        owner,
        current,
        canFollowOwner,
        toggleOwnerFollow,
        ownerFollowLoading,
        ownerFollowing,
        isMine,
        moreOpen,
        handleBurstPress,
        burstScale,
        track,
        muted,
        activeQuickAction,
        setActiveQuickAction,
        setMuted,
        setMoreOpen,
        archive,
        share,
        askDelete,
        hideMoment,
        report,
      })}

      {/* BODY */}

      {renderViewerOverlays({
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
      })}

      {/* FOOTER */}

      {renderViewerFooter({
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
      })}

      {/* Swipe upward from the lower edge to reveal quick emoji comments. */}
      {!isMine && (!inlineCommentOpen || quickEmojiTrayOpen) && (
        <>
          <View
            {...quickEmojiPanResponder.panHandlers}
            pointerEvents="box-only"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: insets.bottom + 58,
              height: 76,
              zIndex: 35,
              backgroundColor: "transparent",
            }}
          />
          {quickEmojiTrayOpen && (
            <Animated.View
              {...quickEmojiPanResponder.panHandlers}
              style={{
                position: "absolute",
                top: "41%",
                alignSelf: "center",
                width: 252,
                zIndex: 36,
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                alignItems: "center",
                paddingVertical: 8,
                borderRadius: 18,
                backgroundColor: "transparent",
                transform: [{ translateY: quickEmojiTranslateY }],
              }}
            >
              {["😂", "😮", "😍", "😢", "👏", "🔥"].map((emoji) => (
                <Pressable
                  key={emoji}
                  onPress={() => {
                    setQuickEmojiTrayOpen(false);
                    playFlyingEmoji(emoji);
                  }}
                  disabled={inlineCommentSending}
                  accessibilityRole="button"
                  accessibilityLabel="Send quick emoji comment"
                  style={{
                    width: 76,
                    height: 66,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: inlineCommentSending ? 0.55 : 1,
                  }}
                >
                  <Text style={{ fontSize: 40, backgroundColor: "transparent" }}>{emoji}</Text>
                </Pressable>
              ))}
            </Animated.View>
          )}
        </>
      )}

      {/* SHEETS */}

      <CommentSheet
        visible={commentsOpen && isMine}
        moment={current}
        viewerId={viewerId}
        onClose={() => setCommentsOpen(false)}
        onMutated={onMutated}
      />

      <ReactionSheet
        visible={reactionsOpen}
        moment={current}
        onClose={() => setReactionsOpen(false)}
        onPick={react}
      />

      <ViewsSheet visible={viewsOpen} moment={current} onClose={() => setViewsOpen(false)} />

      <ConfirmDialog
        visible={deleteOpen}
        title={deleting ? "Deleting…" : "Delete moment?"}
        message="This moment will be permanently removed. This cannot be undone."
        confirmText={deleting ? "…" : "Delete"}
        cancelText="Cancel"
        danger
        onCancel={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        onConfirm={executeDelete}
      />

      {/* SHARE TOAST */}

      {shareToast && (
        <View
          className="absolute inset-0 z-50 items-center justify-center"
          style={{
            pointerEvents: "none",
          }}
        >
          <View
            className={
              shareToast.type === "reaction"
                ? "px-5 py-3 rounded-xl items-center"
                : "bg-black/90 px-6 py-4 rounded-2xl items-center border border-white/20"
            }
            style={
              shareToast.type === "reaction"
                ? { backgroundColor: "rgba(0,0,0,0.38)" }
                : TOAST_SHADOW
            }
          >
            {shareToast.type !== "reaction" && (
              <Ionicons name="checkmark-circle" size={44} color="#43d9a3" />
            )}

            <Text
              className={
                shareToast.type === "reaction"
                  ? "text-white font-medium text-[14px]"
                  : "text-white font-bold mt-2 text-[14px]"
              }
            >
              {shareToast.msg}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
