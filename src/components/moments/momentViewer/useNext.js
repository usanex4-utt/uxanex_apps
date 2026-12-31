import { useEffect, useRef, useCallback } from "react";
import { Animated, Easing } from "react-native";
import { MomentsAPI } from "../../../api/moments";
import { IMAGE_DURATION, notify } from "./helpers";
import { useContentMusic } from "../../../api/music";
import { CLIP_SECONDS } from "../../music/clip";

export function useNext({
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
}) {
  // A moment with a song stays on screen as long as the song part (up to 45s).
  const track = useContentMusic("moment", current?.id);
  const durationRef = useRef(IMAGE_DURATION);
  durationRef.current = track
    ? Math.min(CLIP_SECONDS, track.duration_seconds || CLIP_SECONDS) * 1000
    : IMAGE_DURATION;

  // Reset viewer when opened.

  useEffect(() => {
    if (!visible) return;

    setMoments(initial || []);
    setIndex(startIndex);
    setProgress(0);
    setPaused(false);
    setImgError(false);
    setImgLoading(false);
    setFailedUrl(null);
    setLikedLocally(false);

    finishedRef.current = false;
    progressRef.current = 0;
    elapsedRef.current = 0;
  }, [visible, initial, startIndex]);

  // Next slide.

  const next = useCallback(() => {
    const idx = indexRef.current;
    const list = momentsRef.current;
    let nextIndex = -1;

    // Auto-advance only to the next moment that this viewer has not seen.
    for (let i = idx + 1; i < list.length; i += 1) {
      if (!list[i]?.viewed) {
        nextIndex = i;
        break;
      }
    }

    if (nextIndex >= 0) {
      setIndex(nextIndex);
    } else {
      onClose && onClose();
    }
  }, [onClose]);

  // Previous slide.

  const prev = useCallback(() => {
    if (indexRef.current > 0) {
      setIndex(indexRef.current - 1);
    }
  }, []);

  // ==================================================
  // IMAGE PROGRESS TIMER
  // ==================================================

  useEffect(() => {
    if (!visible || !current) return;

    finishedRef.current = false;

    if (current.moment_type === "video") return;

    setProgress(0);
    progressRef.current = 0;
    elapsedRef.current = 0;
    lastTickRef.current = Date.now();

    setImgError(false);
    setImgLoading(false);
    setFailedUrl(null);

    clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      if (pausedRef.current) {
        lastTickRef.current = Date.now();
        return;
      }

      const now = Date.now();
      const delta = now - lastTickRef.current;

      lastTickRef.current = now;
      elapsedRef.current += delta;

      const p = Math.min(1, elapsedRef.current / durationRef.current);

      progressRef.current = p;
      setProgress(p);

      if (p >= 1) {
        clearInterval(timerRef.current);
        next();
      }
    }, 50);

    return () => {
      clearInterval(timerRef.current);
    };
  }, [visible, index, current?.id, current?.moment_type, next]);

  // ==================================================
  // VIEW API
  // ==================================================

  useEffect(() => {
    if (!visible || !current?.id) return;

    // Mark locally first so the next() callback never replays a seen moment.
    setMoments((list) => {
      const updated = list.map((item) =>
        String(item.id) === String(current.id) ? { ...item, viewed: true } : item,
      );
      momentsRef.current = updated;
      return updated;
    });

    MomentsAPI.view(current.id).catch(() => {});
  }, [visible, current?.id]);

  // ==================================================
  // HOLD TO PAUSE
  // ==================================================

  const handlePressIn = () => {
    if (holdTimeout.current) {
      clearTimeout(holdTimeout.current);
      clearTimeout(doubleTapTimerRef.current);
      clearTimeout(likePulseTimerRef.current);
      holdTimeout.current = null;
    }

    wasPausedBeforeHold.current = pausedRef.current;
    didHold.current = false;

    // Pause immediately on touch/mouse down; keep tap navigation separate.
    setPaused(true);
    holdTimeout.current = setTimeout(() => {
      didHold.current = true;
    }, 180);
  };

  const handlePressOut = () => {
    if (holdTimeout.current) {
      clearTimeout(holdTimeout.current);
      holdTimeout.current = null;
    }

    setPaused(wasPausedBeforeHold.current);
  };

  const playFlyingHeart = (event) => {
    const native = event?.nativeEvent || {};
    const startX = Number(native.pageX ?? native.locationX ?? 160) - 22;
    const startY = Number(native.pageY ?? native.locationY ?? 240) - viewerTopInset - 22;

    flyingHeart.stopAnimation();
    flyingHeart.setValue({ x: startX, y: startY });
    flyingHeartScale.setValue(0.85);
    flyingHeartOpacity.setValue(1);
    setLikedPulse(true);

    Animated.parallel([
      Animated.timing(flyingHeart, {
        toValue: { x: 60, y: 18 },
        duration: 680,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.spring(flyingHeartScale, {
          toValue: 1.65,
          friction: 5,
          useNativeDriver: true,
        }),
        Animated.timing(flyingHeartScale, {
          toValue: 0.9,
          duration: 420,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(flyingHeartOpacity, {
        toValue: 0,
        duration: 680,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setLikedPulse(false);
      flyingHeart.setValue({ x: 0, y: 0 });
      flyingHeartScale.setValue(0.85);
      flyingHeartOpacity.setValue(1);
    });
  };

  const handleTap = (event, singleTapAction) => {
    if (didHold.current) return;
    const now = Date.now();
    if (lastTapRef.current && now - lastTapRef.current <= 300) {
      lastTapRef.current = 0;
      if (doubleTapTimerRef.current) clearTimeout(doubleTapTimerRef.current);
      performLike(event);
      return;
    }
    lastTapRef.current = now;
    clearTimeout(doubleTapTimerRef.current);
    doubleTapTimerRef.current = setTimeout(() => {
      lastTapRef.current = 0;
      if (singleTapAction) singleTapAction();
      else setPaused((p) => !p);
    }, 300);
  };

  const likeInFlightRef = useRef(false);

  const performLike = async (event) => {
    if (isMine || !current || likeInFlightRef.current) return;
    if (likedLocally || current.my_reaction === "❤️") return;

    likeInFlightRef.current = true;
    setLikedLocally(true);
    playFlyingHeart(event);

    const saved = await react("❤️");
    if (!saved) setLikedLocally(false);
    likeInFlightRef.current = false;
  };

  // ==================================================
  // REACTIONS
  // ==================================================

  const react = async (emoji) => {
    if (!current) return false;

    try {
      // The POST response confirms the database write. A later refresh failure
      // must not incorrectly tell the user that the reaction itself failed.
      const saved = await MomentsAPI.react(current.id, emoji);
      setReactionsOpen(false);

      setMoments((list) =>
        list.map((m) =>
          m.id === current.id
            ? {
                ...m,
                my_reaction: saved?.my_reaction || emoji,
                reactions: saved?.reaction_count ?? m.reactions,
              }
            : m,
        ),
      );

      try {
        const d = await MomentsAPI.one(current.id);
        if (d.moment) {
          setMoments((list) => list.map((m) => (m.id === d.moment.id ? d.moment : m)));
        }
      } catch (refreshError) {
        console.warn("[Moments] Reaction saved; moment refresh failed:", refreshError);
      }

      onMutated && onMutated();
      return true;
    } catch (e) {
      setLikedLocally(false);
      notify("Could not react", e.message || "Please try again.");
      return false;
    }
  };

  // ==================================================
  // DELETE
  // ==================================================

  const askDelete = () => {
    setMoreOpen(false);
    setDeleteOpen(true);
  };

  const executeDelete = async () => {
    if (!current || deleting) return;

    setDeleting(true);

    try {
      await MomentsAPI.remove(current.id);

      setDeleteOpen(false);

      onMutated && onMutated();
      onClose && onClose();
    } catch (e) {
      setDeleteOpen(false);

      notify("Delete failed", e.message || "Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  // ==================================================
  // ARCHIVE
  // ==================================================

  const archive = async () => {
    if (!current) return;

    try {
      await MomentsAPI.archiveOne(current.id);

      setMoreOpen(false);

      onMutated && onMutated();
      onClose && onClose();
    } catch (e) {
      notify("Archive failed", e.message);
    }
  };

  return {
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
  };
}
