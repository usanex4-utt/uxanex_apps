import { useEffect, useRef, useState, useCallback } from "react";
import { Keyboard, Platform, Animated } from "react-native";
import * as FileSystem from "expo-file-system";

export function useInlineCommentSending({
  viewerId,
  inlineCommentOpen,
  setInlineComment,
  setInlineCommentOpen,
  setPaused,
}) {
  const [inlineCommentSending, setInlineCommentSending] = useState(false);
  const [reelUploadState, setReelUploadState] = useState("idle");
  const [reelUploadProgress, setReelUploadProgress] = useState(0);
  const [reelUploadedMomentIds, setReelUploadedMomentIds] = useState(() => new Set());
  const reelUploadActiveRef = useRef(false);
  const [reelUploadLocksLoaded, setReelUploadLocksLoaded] = useState(false);
  const [reelUploadingMomentId, setReelUploadingMomentId] = useState(null);
  const [showReelUploadedHint, setShowReelUploadedHint] = useState(false);
  const reelUploadedHintOpacity = useRef(new Animated.Value(0)).current;
  const [showBurstComingSoon, setShowBurstComingSoon] = useState(false);
  const burstScale = useRef(new Animated.Value(1)).current;
  const burstHintOpacity = useRef(new Animated.Value(0)).current;
  const burstHintTimer = useRef(null);

  const handleBurstPress = useCallback(() => {
    Animated.sequence([
      Animated.spring(burstScale, {
        toValue: 1.38,
        useNativeDriver: true,
        speed: 32,
        bounciness: 8,
      }),
      Animated.spring(burstScale, { toValue: 1, useNativeDriver: true, speed: 24, bounciness: 7 }),
    ]).start();
    if (burstHintTimer.current) clearTimeout(burstHintTimer.current);
    setShowBurstComingSoon(true);
    burstHintOpacity.setValue(0);
    Animated.timing(burstHintOpacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    burstHintTimer.current = setTimeout(() => {
      Animated.timing(burstHintOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) setShowBurstComingSoon(false);
        },
      );
    }, 1500);
  }, [burstScale, burstHintOpacity]);

  useEffect(
    () => () => {
      if (burstHintTimer.current) clearTimeout(burstHintTimer.current);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const loadReelUploadLocks = async () => {
      try {
        const path =
          (FileSystem.documentDirectory || FileSystem.cacheDirectory) +
          "utanexa-reel-moment-locks.json";
        let saved = {};
        if (Platform.OS === "web") {
          saved = JSON.parse(window.localStorage.getItem("utanexa-reel-moment-locks") || "{}");
        } else {
          const raw = await FileSystem.readAsStringAsync(path);
          saved = JSON.parse(raw || "{}");
        }
        const now = Date.now();
        const validIds = Object.entries(saved)
          .filter(
            ([key, timestamp]) =>
              key.startsWith(String(viewerId || "unknown") + ":") && Number(timestamp) > 0,
          )
          .map(([key]) => key.slice(String(viewerId || "unknown").length + 1));
        if (active) setReelUploadedMomentIds(new Set(validIds));
      } catch {
        if (active) setReelUploadedMomentIds(new Set());
      } finally {
        if (active) setReelUploadLocksLoaded(true);
      }
    };
    setReelUploadLocksLoaded(false);
    loadReelUploadLocks();
    return () => {
      active = false;
    };
  }, [viewerId]);
  const reelUploadXhrRef = useRef(null);
  const reelDownloadRef = useRef(null);
  const reelUploadCancelledRef = useRef(false);

  const [quickEmojiTrayOpen, setQuickEmojiTrayOpen] = useState(false);
  const quickEmojiTranslateY = useRef(new Animated.Value(260)).current;
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const inlineCommentInputRef = useRef(null);
  const wasPausedBeforeComment = useRef(false);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event?.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      setQuickEmojiTrayOpen(false);
      // Back button / keyboard dismissal cancels an unsent status comment.
      if (inlineCommentOpen && !inlineCommentSending) {
        setInlineComment("");
        setInlineCommentOpen(false);
        if (!wasPausedBeforeComment.current) setPaused(false);
      }
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [inlineCommentOpen, inlineCommentSending]);

  const cancelMomentReelUpload = () => {
    reelUploadCancelledRef.current = true;
    reelUploadActiveRef.current = false;
    try {
      reelDownloadRef.current?.cancelAsync?.();
    } catch {}
    try {
      reelUploadXhrRef.current?.abort?.();
    } catch {}
    reelDownloadRef.current = null;
    reelUploadXhrRef.current = null;
    setReelUploadState("idle");
    setReelUploadProgress(0);
    setReelUploadingMomentId(null);
    setPaused(false);
  };

  return {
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
  };
}
