import { useEffect, useState } from "react";
import { Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";
import { MomentsAPI } from "../../../api/moments";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import { notify } from "./helpers";
import { useNext } from "./useNext";

export function useIsMine({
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
}) {
  const isMine = Boolean(
    current?.is_mine ||
    (current?.user_id != null && viewerId != null && String(current.user_id) === String(viewerId)),
  );

  useEffect(() => {
    let active = true;
    if (!visible || !isMine || !current?.id) {
      setCommentsCount(0);
      return () => {
        active = false;
      };
    }
    MomentsAPI.comments(current.id)
      .then((data) => {
        if (!active) return;
        const comments = data.comments || [];
        const people = new Set(
          comments.map((item) =>
            String(item.user_id || item.sender_user_id || item.username || item.id),
          ),
        );
        setCommentsCount(people.size);
      })
      .catch(() => {
        if (active) setCommentsCount(0);
      });
    return () => {
      active = false;
    };
  }, [visible, isMine, current?.id]);

  const momentOwnerId = owner?.user_id ?? owner?.id ?? current?.user_id;
  const [ownerFollowing, setOwnerFollowing] = useState(false);
  const [ownerFollowLoading, setOwnerFollowLoading] = useState(false);
  const canFollowOwner = Boolean(
    visible &&
    momentOwnerId != null &&
    viewerId != null &&
    String(momentOwnerId) !== String(viewerId) &&
    !isMine,
  );

  useEffect(() => {
    let active = true;
    setOwnerFollowing(false);
    if (!canFollowOwner)
      return () => {
        active = false;
      };

    api(EP.followStatus(String(momentOwnerId)))
      .then((data) => {
        if (active) setOwnerFollowing(Boolean(data?.is_following));
      })
      .catch((error) => {
        console.warn("[MomentViewer] Follow status load failed:", error?.message || error);
      });

    return () => {
      active = false;
    };
  }, [canFollowOwner, momentOwnerId]);

  const toggleOwnerFollow = async () => {
    if (!canFollowOwner || ownerFollowLoading) return;
    const nextFollowing = !ownerFollowing;
    setOwnerFollowLoading(true);
    try {
      await api(nextFollowing ? EP.follow : EP.unfollow, {
        method: "POST",
        body: { user_id: String(momentOwnerId) },
      });
      setOwnerFollowing(nextFollowing);
    } catch (error) {
      notify("Follow failed", error?.message || "Could not update follow status.");
    } finally {
      setOwnerFollowLoading(false);
    }
  };

  useEffect(() => {
    if (inlineCommentOpen && !isMine) {
      const focusTimer = setTimeout(() => inlineCommentInputRef.current?.focus(), 80);
      return () => clearTimeout(focusTimer);
    }
  }, [inlineCommentOpen, isMine, current?.id]);

  const {
    next,
    archive,
    askDelete,
    handlePressIn,
    handlePressOut,
    handleTap,
    prev,
    performLike,
    react,
    executeDelete,
  } = useNext({
    visible,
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
    current,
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
    isMine,
    likedLocally,
    setReactionsOpen,
    onMutated,
    setMoreOpen,
    setDeleteOpen,
    deleting,
    setDeleting,
  });

  // ==================================================
  // HIDE MOMENT
  // ==================================================

  const hideMoment = async () => {
    if (!current) return;
    try {
      await MomentsAPI.hideOne(current.id);
      setMoreOpen(false);
      onMutated && onMutated();
      onClose && onClose();
    } catch (e) {
      setMoreOpen(false);
      notify("Hide failed", e.message || "Please try again.");
    }
  };

  // ==================================================
  // REPORT
  // ==================================================

  const report = async () => {
    if (!current) return;

    setMoreOpen(false);

    try {
      await MomentsAPI.report(current.id, "inappropriate", "");

      notify("Thanks", "Report submitted.");
    } catch (e) {
      notify("Failed", e.message);
    }
  };

  // ==================================================
  // SHARE
  // ==================================================

  const showToast = (msg) => {
    setShareToast({ msg });

    setTimeout(() => {
      setShareToast(null);
    }, 2000);
  };

  const share = async () => {
    const text = `Check out ${owner?.username || "this"} on UtaNexa`;

    try {
      if (Platform.OS === "web") {
        if (navigator.share) {
          await navigator.share({
            title: "UtaNexa",
            text,
          });

          showToast("Shared successfully!");
        } else {
          await Clipboard.setStringAsync(text);
          showToast("Link copied to clipboard!");
        }
      } else {
        await Share.share({ message: text });
        showToast("Shared successfully!");
      }
    } catch (error) {
      // User cancelled sharing.
    }
  };

  // Clear timers on unmount.

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      clearTimeout(holdTimeout.current);
    };
  }, []);

  return {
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
  };
}
