import { useRef, useState } from "react";
import { Modal, View, Text, Platform, Animated } from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { mediaUri } from "./momentUtils";

import { EmojiSliderBody } from "./momentViewer/helpers";
import { CountdownBody } from "./momentViewer/CountdownBody";
import { renderVideoBody } from "./momentViewer/renderVideoBody";
import { useContentSound } from "../music/useContentSound";
import { renderViewerContent } from "./momentViewer/renderViewerContent";
import { renderImageBody } from "./momentViewer/renderImageBody";
import { renderTextBody } from "./momentViewer/renderTextBody";
import { renderWebImageBody } from "./momentViewer/renderWebImageBody";
import { renderImageError } from "./momentViewer/renderImageError";
import { useIsMine } from "./momentViewer/useIsMine";
import { useReelUploadLocksLoaded } from "./momentViewer/useReelUploadLocksLoaded";

export default function MomentViewer({
  visible,
  moments: initial,
  startIndex = 0,
  owner,
  viewerId,
  onClose,
  onMutated,
}) {
  const insets = useSafeAreaInsets();

  // Keep the system status bar visible and place moment content below it.
  const viewerTopInset = insets.top || 0;

  const [moments, setMoments] = useState(initial || []);
  const [index, setIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsCount, setCommentsCount] = useState(0);
  const [showNoCommentHint, setShowNoCommentHint] = useState(false);
  const noCommentHintOpacity = useRef(new Animated.Value(0)).current;
  const noCommentHintTimer = useRef(null);
  const [inlineCommentOpen, setInlineCommentOpen] = useState(false);
  const [inlineComment, setInlineComment] = useState("");
  const {
    current,
    inlineCommentInputRef,
    setImgError,
    setImgLoading,
    setFailedUrl,
    setLikedLocally,
    finishedRef,
    progressRef,
    elapsedRef,
    indexRef,
    momentsRef,
    lastTickRef,
    timerRef,
    pausedRef,
    holdTimeout,
    doubleTapTimerRef,
    likePulseTimerRef,
    wasPausedBeforeHold,
    didHold,
    flyingHeart,
    flyingHeartScale,
    flyingHeartOpacity,
    setLikedPulse,
    lastTapRef,
    likedLocally,
    setReactionsOpen,
    setMoreOpen,
    setDeleteOpen,
    deleting,
    setDeleting,
    setShareToast,
    videoRef,
    imgError,
    failedUrl,
    imgLoading,
    moreOpen,
    handleBurstPress,
    burstScale,
    activeQuickAction,
    setActiveQuickAction,
    showBurstComingSoon,
    burstHintOpacity,
    likedPulse,
    flyingEmoji,
    flyingEmojiOpacity,
    flyingEmojiPosition,
    flyingEmojiScale,
    keyboardHeight,
    reelUploadState,
    reelUploadingMomentId,
    reelUploadProgress,
    sendInlineComment,
    inlineCommentSending,
    wasPausedBeforeComment,
    setQuickEmojiTrayOpen,
    quickEmojiTranslateY,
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
    reactionsOpen,
    viewsOpen,
    deleteOpen,
    shareToast,
  } = useReelUploadLocksLoaded({
    viewerId,
    inlineCommentOpen,
    setInlineComment,
    setInlineCommentOpen,
    setPaused,
    onMutated,
    inlineComment,
    setMoments,
    viewerTopInset,
    index,
    moments,
    paused,
  });

  const {
    next,
    canFollowOwner,
    toggleOwnerFollow,
    ownerFollowLoading,
    ownerFollowing,
    isMine,
    archive,
    share,
    askDelete,
    hideMoment,
    report,
    handlePressIn,
    handlePressOut,
    handleTap,
    prev,
    performLike,
    react,
    executeDelete,
  } = useIsMine({
    current,
    viewerId,
    visible,
    setCommentsCount,
    owner,
    inlineCommentOpen,
    inlineCommentInputRef,
    setMoments,
    initial,
    setIndex,
    startIndex,
    setProgress,
    setPaused,
    setImgError,
    setImgLoading,
    setFailedUrl,
    setLikedLocally,
    finishedRef,
    progressRef,
    elapsedRef,
    indexRef,
    momentsRef,
    onClose,
    lastTickRef,
    timerRef,
    pausedRef,
    index,
    holdTimeout,
    doubleTapTimerRef,
    likePulseTimerRef,
    wasPausedBeforeHold,
    didHold,
    viewerTopInset,
    flyingHeart,
    flyingHeartScale,
    flyingHeartOpacity,
    setLikedPulse,
    lastTapRef,
    likedLocally,
    setReactionsOpen,
    onMutated,
    setMoreOpen,
    setDeleteOpen,
    deleting,
    setDeleting,
    setShareToast,
  });

  // Must stay above the early return: hooks run on every render.
  const track = useContentSound("moment", current?.id, { active: !!visible, muted, paused });

  if (!current) return null;

  const uri = mediaUri(current);

  // ==================================================
  // BODY RENDERER
  // ==================================================

  const renderBody = () => {
    if (current.moment_type === "video") {
      return renderVideoBody({
        current,
        videoRef,
        uri,
        muted,
        hasMusic: !!track,
        paused,
        visible,
        setProgress,
        finishedRef,
        next,
      });
    }

    if (current.moment_type === "countdown") {
      return <CountdownBody current={current} />;
    }

    if (current.moment_type === "emoji_slider") {
      return <EmojiSliderBody current={current} />;
    }

    if (current.moment_type === "text") {
      return renderTextBody({ current });
    }

    if (!uri) {
      return (
        <View className="flex-1 items-center justify-center">
          <Ionicons name="image-outline" size={40} color="#fff" />
          <Text className="text-white/60 mt-2">No media</Text>
        </View>
      );
    }

    if (imgError) {
      return renderImageError({ failedUrl, uri, setImgError, setImgLoading, setFailedUrl });
    }

    // WEB IMAGE

    if (Platform.OS === "web") {
      return renderWebImageBody({ uri, setImgLoading, setFailedUrl, setImgError, imgLoading });
    }

    // NATIVE IMAGE

    return renderImageBody({ uri, setImgLoading, setFailedUrl, setImgError, imgLoading });
  };

  // ==================================================
  // MAIN VIEWER
  // ==================================================

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      {renderViewerContent({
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
      })}
    </Modal>
  );
}

// ==================================================
// MORE SHEET
// ==================================================

// ==================================================
// COMMON ROW
// ==================================================
