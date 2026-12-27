import { useRef, useState } from "react";
import { Keyboard, Platform, Animated } from "react-native";
import * as FileSystem from "expo-file-system";
import { MomentsAPI } from "../../../api/moments";
import { absUrl, getSessionToken, cookieHeader } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { mediaUri } from "../momentUtils";
import { notify } from "./helpers";
import { saveReelLock } from "./saveReelLock";
import { buildReelForm } from "./buildReelForm";
import { useInlineCommentSending } from "./useInlineCommentSending";
import { useQuickEmojiPanResponder } from "./useQuickEmojiPanResponder";
import { useFlyingEmoji } from "./useFlyingEmoji";

export function useReelUploadLocksLoaded({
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
}) {
  const {
    reelUploadLocksLoaded,
    reelUploadActiveRef,
    reelUploadState,
    reelUploadedMomentIds,
    reelUploadCancelledRef,
    setReelUploadState,
    setReelUploadingMomentId,
    setReelUploadProgress,
    reelDownloadRef,
    reelUploadXhrRef,
    setReelUploadedMomentIds,
    inlineCommentSending,
    setInlineCommentSending,
    setQuickEmojiTrayOpen,
    wasPausedBeforeComment,
    quickEmojiTrayOpen,
    quickEmojiTranslateY,
    keyboardHeight,
    inlineCommentInputRef,
    handleBurstPress,
    burstScale,
    showBurstComingSoon,
    burstHintOpacity,
    reelUploadingMomentId,
    reelUploadProgress,
    showReelUploadedHint,
    reelUploadedHintOpacity,
    cancelMomentReelUpload,
    setShowReelUploadedHint,
  } = useInlineCommentSending({
    viewerId,
    inlineCommentOpen,
    setInlineComment,
    setInlineCommentOpen,
    setPaused,
  });

  const uploadMomentAsReel = async () => {
    if (
      !current ||
      !reelUploadLocksLoaded ||
      reelUploadActiveRef.current ||
      reelUploadState === "uploading" ||
      reelUploadedMomentIds.has(String(current.id))
    )
      return;
    reelUploadActiveRef.current = true;
    const sourceUrl = mediaUri(current);
    if (!sourceUrl) {
      reelUploadActiveRef.current = false;
      notify("Upload failed", "Moment video is not available.");
      return;
    }
    reelUploadCancelledRef.current = false;
    setReelUploadState("uploading");
    setReelUploadingMomentId(String(current.id));
    setReelUploadProgress(0);
    setPaused(true);
    try {
      let localUri = sourceUrl;
      if (Platform.OS !== "web" && /^https?:\/\//i.test(sourceUrl)) {
        const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (!directory) throw new Error("Video cache is unavailable.");
        const download = FileSystem.createDownloadResumable(
          sourceUrl,
          directory + "utanexa-moment-reel-" + Date.now() + ".mp4",
          {},
          (event) => {
            if (event.totalBytesExpectedToWrite > 0)
              setReelUploadProgress(
                Math.min(
                  10,
                  Math.round((event.totalBytesWritten / event.totalBytesExpectedToWrite) * 10),
                ),
              );
          },
        );
        reelDownloadRef.current = download;
        const downloaded = await download.downloadAsync();
        reelDownloadRef.current = null;
        if (reelUploadCancelledRef.current) return;
        localUri = downloaded?.uri;
      }
      const form = await buildReelForm({ sourceUrl, localUri, current });
      const token = await getSessionToken();
      if (reelUploadCancelledRef.current) return;
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        reelUploadXhrRef.current = xhr;
        xhr.open("POST", absUrl(EP.reelUpload));
        xhr.setRequestHeader("Accept", "application/json");
        if (token) xhr.setRequestHeader("Authorization", "Bearer " + token);
        const cookie = cookieHeader();
        if (cookie && Platform.OS !== "web") xhr.setRequestHeader("Cookie", cookie);
        if (Platform.OS === "web") xhr.withCredentials = true;
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable)
            setReelUploadProgress(
              Math.max(10, Math.min(99, Math.round((event.loaded / event.total) * 100))),
            );
        };
        xhr.onload = () => {
          reelUploadXhrRef.current = null;
          let data = {};
          try {
            data = JSON.parse(xhr.responseText || "{}");
          } catch {}
          if (reelUploadCancelledRef.current) {
            const error = new Error("Upload cancelled.");
            error.name = "AbortError";
            reject(error);
          } else if (xhr.status >= 200 && xhr.status < 300) resolve(data);
          else
            reject(
              new Error(data?.detail || data?.message || "Upload failed (" + xhr.status + ")"),
            );
        };
        xhr.onerror = () => reject(new Error("Network error while uploading Reel."));
        xhr.onabort = () => {
          const error = new Error("Upload cancelled.");
          error.name = "AbortError";
          reject(error);
        };
        if (reelUploadCancelledRef.current) {
          const error = new Error("Upload cancelled.");
          error.name = "AbortError";
          reject(error);
          return;
        }
        xhr.send(form);
      });
      if (reelUploadCancelledRef.current) return;
      setReelUploadProgress(100);
      await saveReelLock(viewerId, current.id);
      setReelUploadedMomentIds((previous) => new Set([...previous, String(current.id)]));
      setReelUploadState("idle");
      setReelUploadingMomentId(null);
      onMutated && onMutated();
    } catch (error) {
      if (error?.name === "AbortError" || reelUploadCancelledRef.current) return;
      const errorMessage = String(error?.message || "");
      if (errorMessage.toLowerCase().includes("already been uploaded") && current?.id) {
        setReelUploadedMomentIds((previous) => new Set([...previous, String(current.id)]));
        await saveReelLock(viewerId, current.id);
        setReelUploadState("idle");
        setReelUploadProgress(0);
        setReelUploadingMomentId(null);
        return;
      }
      setReelUploadState("idle");
      setReelUploadProgress(0);
      setReelUploadingMomentId(null);
      notify("Reel upload failed", errorMessage || "Please try again.");
    } finally {
      reelUploadActiveRef.current = false;
      reelDownloadRef.current = null;
      reelUploadXhrRef.current = null;
      if (!reelUploadCancelledRef.current) setPaused(false);
    }
  };
  const sendInlineComment = async () => {
    const content = inlineComment.trim();
    if (!content || inlineCommentSending || !current?.id) return;
    setInlineCommentSending(true);
    try {
      await MomentsAPI.comment(current.id, content);
      setMoments((items) =>
        items.map((item) =>
          String(item.id) === String(current.id)
            ? { ...item, comments_count: (Number(item.comments_count) || 0) + 1 }
            : item,
        ),
      );
      setInlineComment("");
      setInlineCommentOpen(false);
      setQuickEmojiTrayOpen(false);
      Keyboard.dismiss();
      if (!wasPausedBeforeComment.current) setPaused(false);
      onMutated && onMutated();
    } catch (error) {
      notify("Failed", error.message || "Could not post comment.");
    } finally {
      setInlineCommentSending(false);
    }
  };
  const sendInlineEmojiComment = async (emoji) => {
    if (inlineCommentSending || !current?.id) return;
    setInlineCommentSending(true);
    try {
      await MomentsAPI.comment(current.id, emoji);
      setMoments((items) =>
        items.map((item) =>
          String(item.id) === String(current.id)
            ? { ...item, comments_count: (Number(item.comments_count) || 0) + 1 }
            : item,
        ),
      );
      setInlineComment("");
      setInlineCommentOpen(false);
      setQuickEmojiTrayOpen(false);
      Keyboard.dismiss();
      if (!wasPausedBeforeComment.current) setPaused(false);
      setShareToast({ msg: "Reaction sent", type: "reaction" });
      setTimeout(() => setShareToast(null), 2000);
      onMutated && onMutated();
    } catch (error) {
      notify("Failed", error.message || "Could not post comment.");
    } finally {
      setInlineCommentSending(false);
    }
  };

  const { setReactionsOpen, quickEmojiPanResponder, reactionsOpen } = useQuickEmojiPanResponder({
    quickEmojiTrayOpen,
    inlineCommentOpen,
    setQuickEmojiTrayOpen,
    quickEmojiTranslateY,
    keyboardHeight,
    setInlineComment,
    setInlineCommentOpen,
    wasPausedBeforeComment,
    setPaused,
  });
  const [viewsOpen, setViewsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeQuickAction, setActiveQuickAction] = useState(null);

  const [shareToast, setShareToast] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [imgError, setImgError] = useState(false);
  const [imgLoading, setImgLoading] = useState(false);
  const [failedUrl, setFailedUrl] = useState(null);

  const videoRef = useRef(null);
  const timerRef = useRef(null);
  const finishedRef = useRef(false);
  const lastTapRef = useRef(0);
  const doubleTapTimerRef = useRef(null);
  const [likedPulse, setLikedPulse] = useState(false);
  const [likedLocally, setLikedLocally] = useState(false);
  const likePulseTimerRef = useRef(null);
  const flyingHeart = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const flyingHeartScale = useRef(new Animated.Value(0.85)).current;
  const flyingHeartOpacity = useRef(new Animated.Value(1)).current;
  const {
    progressRef,
    elapsedRef,
    indexRef,
    momentsRef,
    lastTickRef,
    pausedRef,
    holdTimeout,
    wasPausedBeforeHold,
    didHold,
    flyingEmoji,
    flyingEmojiOpacity,
    flyingEmojiPosition,
    flyingEmojiScale,
    playFlyingEmoji,
  } = useFlyingEmoji({ viewerTopInset, sendInlineEmojiComment, index, moments, paused });

  const current = moments[index];

  return {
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
  };
}
