import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Platform } from "react-native"; // ← Platform added
import { api, getSessionToken } from "../../../api/client";
import { CPP_API } from "../reelDetailsScreen/helpers";
import { EP } from "../../../api/endpoints";

const SESSION_ID = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/**
 * Everything related to video playback:
 * - active / muted / paused state
 * - videoRefs, progress tracking
 * - viewability handling
 * - AppState (background → silence, foreground → resume)
 * - watch-flush API
 * - playback animations (heart, pause, mute flash)
 * - goToNext
 */
export function useReelsPlayback({ reels }) {
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pauseIcon, setPauseIcon] = useState(null);
  const [playbackSpeed, setPlaybackSpeedState] = useState(1);
  const [autoScroll, setAutoScroll] = useState(false);

  const activeRef = useRef({ id: null, index: 0 });
  const videoRefs = useRef({});
  const mutedRef = useRef(false);
  const pausedRef = useRef(false);
  const progress = useRef({});
  const listRef = useRef(null);
  const lastAutoAdvanceId = useRef(null);
  const focusedRef = useRef(true);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const flashAnim = useRef(new Animated.Value(0)).current;
  const pauseAnim = useRef(new Animated.Value(0)).current;
  const heartScale = useRef(new Animated.Value(0)).current;
  const heartOpacity = useRef(new Animated.Value(0)).current;

  const silenceAllVideos = useCallback(() => {
    Object.values(videoRefs.current).forEach((ref) => {
      if (ref) {
        ref.pauseAsync().catch(() => {});
        ref.setIsMutedAsync(true).catch(() => {});
      }
    });
  }, []);

  const flushWatch = useCallback(() => {
    const { id, index } = activeRef.current;
    const p = id && progress.current[id];
    if (!p || !p.dur) return;
    const watch = Math.min(p.pos, p.dur) / 1000;
    const pct = Math.min(100, Math.round((p.pos / p.dur) * 100));
    api(EP.reelWatch(id), {
      method: "POST",
      body: {
        watch_time: watch,
        watch_percentage: pct,
        completed: pct >= 90,
        replayed: false,
        session_id: SESSION_ID,
        feed_position: index,
        source: "feed",
      },
      silent401: true,
    }).catch(() => {});
    progress.current[id] = { pos: 0, dur: p.dur };
  }, []);

  const recordReelView = useCallback(async (reelId) => {
    if (!reelId) return;
    try {
      const token = await getSessionToken();
      await fetch(`${CPP_API}/api/reels/${encodeURIComponent(String(reelId))}/view?source=feed`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch (_) {
      // View analytics must not interrupt playback.
    }
  }, []);

  const onViewable = useRef(({ viewableItems }) => {
    const v = viewableItems[0];
    if (!v) return;
    const newId = v.item.id;
    const oldId = activeRef.current.id;
    if (oldId !== newId) {
      recordReelView(newId);
      if (oldId) {
        const oldRef = videoRefs.current[oldId];
        if (oldRef) {
          oldRef.pauseAsync().catch(() => {});
          oldRef.setIsMutedAsync(true).catch(() => {});
          oldRef.setPositionAsync(0).catch(() => {});
        }
      }
      flushWatch();
      progressAnim.setValue(0);
      pausedRef.current = false;
      setPaused(false);
      lastAutoAdvanceId.current = null;
      const newRef = videoRefs.current[newId];
      if (newRef) {
        newRef.setPositionAsync(0).catch(() => {});
        newRef.setIsMutedAsync(mutedRef.current).catch(() => {});
        newRef.setRateAsync(playbackSpeed, true).catch(() => {});
        newRef.playAsync().catch(() => {});
      }
    }
    activeRef.current = { id: newId, index: v.index ?? 0 };
    setActive(v.index ?? 0);
  }).current;

  const setPlaybackSpeed = useCallback((rate) => {
    setPlaybackSpeedState(rate);
    const ref = videoRefs.current[activeRef.current.id];
    if (ref) ref.setRateAsync(rate, true).catch(() => {});
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      mutedRef.current = next;
      const ref = videoRefs.current[activeRef.current.id];
      if (ref) ref.setIsMutedAsync(next).catch(() => {});
      return next;
    });
    flashAnim.stopAnimation();
    flashAnim.setValue(1);
    Animated.timing(flashAnim, {
      toValue: 0,
      duration: 450,
      delay: 350,
      useNativeDriver: Platform.OS !== "web", // ← ab kaam karega
    }).start();
  }, [flashAnim]);

  const flashPause = useCallback(
    (icon) => {
      setPauseIcon(icon);
      pauseAnim.stopAnimation();
      pauseAnim.setValue(1);
      Animated.timing(pauseAnim, {
        toValue: 0,
        duration: 300,
        delay: 500,
        useNativeDriver: Platform.OS !== "web", // ← ab kaam karega
      }).start(({ finished }) => {
        if (finished) setPauseIcon(null);
      });
    },
    [pauseAnim],
  );

  const togglePause = useCallback(() => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    flashPause(next ? "play" : "pause");
    const ref = videoRefs.current[activeRef.current.id];
    if (ref) {
      if (next) ref.pauseAsync().catch(() => {});
      else ref.playAsync().catch(() => {});
    }
  }, [flashPause]);

  const togglePauseRef = useRef(togglePause);
  togglePauseRef.current = togglePause;

  const playHeartAnim = useCallback(() => {
    heartScale.setValue(0);
    heartOpacity.setValue(1);
    Animated.parallel([
      Animated.sequence([
        Animated.spring(heartScale, {
          toValue: 1.15,
          friction: 4,
          tension: 140,
          useNativeDriver: Platform.OS !== "web", // ← ab kaam karega
        }),
        Animated.spring(heartScale, {
          toValue: 1,
          friction: 5,
          tension: 100,
          useNativeDriver: Platform.OS !== "web", // ← ab kaam karega
        }),
      ]),
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(heartOpacity, {
          toValue: 0,
          duration: 260,
          useNativeDriver: Platform.OS !== "web", // ← ab kaam karega
        }),
      ]),
    ]).start();
  }, [heartScale, heartOpacity]);

  const goToNext = useCallback(
    (currentIndex) => {
      const nextIndex = currentIndex + 1;
      if (nextIndex < reels.length) {
        listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
        return;
      }
      if (reels.length > 1) {
        listRef.current?.scrollToIndex({ index: 0, animated: true });
      } else if (reels.length === 1) {
        const ref = videoRefs.current[reels[0].id];
        if (ref) {
          lastAutoAdvanceId.current = null;
          ref
            .setPositionAsync(0)
            .then(() => ref.playAsync())
            .catch(() => {});
        }
      }
    },
    [reels],
  );

  // Background → silence; foreground → resume
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        silenceAllVideos();
      } else {
        const ref = videoRefs.current[activeRef.current.id];
        if (ref && focusedRef.current && !pausedRef.current) {
          ref.setIsMutedAsync(mutedRef.current).catch(() => {});
          ref.playAsync().catch(() => {});
        }
      }
    });
    return () => sub.remove();
  }, [silenceAllVideos]);

  // Flush watch time on unmount
  useEffect(() => () => flushWatch(), [flushWatch]);

  return {
    active,
    muted,
    paused,
    pauseIcon,
    activeRef,
    videoRefs,
    mutedRef,
    pausedRef,
    progress,
    listRef,
    lastAutoAdvanceId,
    focusedRef,
    progressAnim,
    flashAnim,
    pauseAnim,
    heartScale,
    heartOpacity,
    onViewable,
    toggleMute,
    togglePause,
    togglePauseRef,
    playHeartAnim,
    goToNext,
    playbackSpeed,
    setPlaybackSpeed,
    autoScroll,
    setAutoScroll,
    silenceAllVideos,
    flushWatch,
    setPaused,
    setActive,
  };
}
