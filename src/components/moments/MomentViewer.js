
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  Image,
  TextInput,
  Keyboard,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Share,
  Animated,
  Easing,
  PanResponder,
  BackHandler,
  Dimensions,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Video, ResizeMode } from "expo-av";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system";

import { Avatar } from "../ui";
import { MomentsAPI } from "../../api/moments";
import { api, absUrl, getSessionToken, cookieHeader } from "../../api/client";
import { EP } from "../../api/endpoints";

import {
  mediaUri,
  when,
  REACTION_SET,
  timeLeft,
} from "./momentUtils";

import ConfirmDialog from "./ConfirmDialog";

const IMAGE_DURATION = 5000;

const TOAST_SHADOW = Platform.select({
  web: {
    boxShadow: "0px 8px 28px rgba(0, 0, 0, 0.45)",
  },
  default: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 12,
  },
});

const notify = (title, msg) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${msg || ""}`.trim());
  } else {
    Alert.alert(title, msg);
  }
};

// ==================================================
// WEB IMAGE
// ==================================================

const WebImg = ({ src, onErr, onLoad }) => {
  if (Platform.OS !== "web") return null;

  return (
    <img
      src={src}
      alt=""
      onError={(e) => onErr && onErr(e, src)}
      onLoad={() => onLoad && onLoad()}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "contain",
        background: "#000",
        pointerEvents: "none",
      }}
    />
  );
};

// ==================================================
// MOMENT VIEWER
// ==================================================

const MOMENT_EFFECT_COLORS = {
  golden: "rgba(255, 164, 55, 0.20)",
  arctic: "rgba(72, 174, 255, 0.22)",
  rose: "rgba(255, 93, 150, 0.18)",
  violet: "rgba(137, 82, 255, 0.22)",
  emerald: "rgba(30, 190, 135, 0.18)",
  noir: "rgba(0, 0, 0, 0.34)",
  vintage: "rgba(173, 112, 55, 0.24)",
  soft: "rgba(255, 255, 255, 0.22)",
  neon: "rgba(205, 40, 255, 0.20)",
};


const MOMENT_FONT_STYLES = {
  classic:{family:"sans-serif",weight:"700"}, clean:{family:"sans-serif",weight:"400"},
  bold:{family:"sans-serif",weight:"900"}, thin:{family:"sans-serif-light",weight:"300"},
  medium:{family:"sans-serif-medium",weight:"500"}, black:{family:"sans-serif-black",weight:"900"},
  serif:{family:"serif",weight:"700"}, serif_regular:{family:"serif",weight:"400"},
  serif_italic:{family:"serif",weight:"700",italic:true}, serif_bold_italic:{family:"serif",weight:"900",italic:true},
  mono:{family:"monospace",weight:"400"}, mono_bold:{family:"monospace",weight:"700"},
  condensed:{family:"sans-serif-condensed",weight:"700"}, condensed_light:{family:"sans-serif-condensed",weight:"300"},
  italic:{family:"sans-serif",weight:"500",italic:true}, italic_bold:{family:"sans-serif",weight:"900",italic:true},
  serif_heavy:{family:"serif",weight:"900"}, mono_italic:{family:"monospace",weight:"400",italic:true},
  round:{family:"sans-serif",weight:"600"}, display:{family:"sans-serif-black",weight:"900",italic:true},
};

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
      Animated.spring(burstScale, { toValue: 1.38, useNativeDriver: true, speed: 32, bounciness: 8 }),
      Animated.spring(burstScale, { toValue: 1, useNativeDriver: true, speed: 24, bounciness: 7 }),
    ]).start();
    if (burstHintTimer.current) clearTimeout(burstHintTimer.current);
    setShowBurstComingSoon(true);
    burstHintOpacity.setValue(0);
    Animated.timing(burstHintOpacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    burstHintTimer.current = setTimeout(() => {
      Animated.timing(burstHintOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setShowBurstComingSoon(false);
      });
    }, 1500);
  }, [burstScale, burstHintOpacity]);

  useEffect(() => () => {
    if (burstHintTimer.current) clearTimeout(burstHintTimer.current);
  }, []);

  useEffect(() => {
    let active = true;
    const loadReelUploadLocks = async () => {
      try {
        const path = (FileSystem.documentDirectory || FileSystem.cacheDirectory) + "utanexa-reel-moment-locks.json";
        let saved = {};
        if (Platform.OS === "web") {
          saved = JSON.parse(window.localStorage.getItem("utanexa-reel-moment-locks") || "{}");
        } else {
          const raw = await FileSystem.readAsStringAsync(path);
          saved = JSON.parse(raw || "{}");
        }
        const now = Date.now();
        const validIds = Object.entries(saved)
          .filter(([key, timestamp]) => key.startsWith(String(viewerId || "unknown") + ":") && Number(timestamp) > 0)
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
    return () => { active = false; };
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
    try { reelDownloadRef.current?.cancelAsync?.(); } catch {}
    try { reelUploadXhrRef.current?.abort?.(); } catch {}
    reelDownloadRef.current = null;
    reelUploadXhrRef.current = null;
    setReelUploadState("idle");
    setReelUploadProgress(0);
    setReelUploadingMomentId(null);
    setPaused(false);
  };

  const uploadMomentAsReel = async () => {
    if (!current || !reelUploadLocksLoaded || reelUploadActiveRef.current || reelUploadState === "uploading" || reelUploadedMomentIds.has(String(current.id))) return;
    reelUploadActiveRef.current = true;
    const sourceUrl = mediaUri(current);
    if (!sourceUrl) { reelUploadActiveRef.current = false; notify("Upload failed", "Moment video is not available."); return; }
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
        const download = FileSystem.createDownloadResumable(sourceUrl, directory + "utanexa-moment-reel-" + Date.now() + ".mp4", {}, (event) => {
          if (event.totalBytesExpectedToWrite > 0) setReelUploadProgress(Math.min(10, Math.round(event.totalBytesWritten / event.totalBytesExpectedToWrite * 10)));
        });
        reelDownloadRef.current = download;
        const downloaded = await download.downloadAsync();
        reelDownloadRef.current = null;
        if (reelUploadCancelledRef.current) return;
        localUri = downloaded?.uri;
      }
      const form = new FormData();
      const filename = "utanexa-moment-reel.mp4";
      if (Platform.OS === "web") {
        const response = await fetch(sourceUrl);
        if (!response.ok) throw new Error("Could not load Moment video.");
        const blob = await response.blob();
        form.append("video", new File([blob], filename, { type: blob.type || "video/mp4" }), filename);
      } else {
        if (!localUri) throw new Error("Could not prepare Moment video.");
        form.append("video", { uri: localUri, name: filename, type: "video/mp4" });
      }
      if (String(current.caption || "").trim()) form.append("caption", String(current.caption).trim());
      form.append("category", "reels");
      form.append("moment_id", String(current.id));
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
          if (event.lengthComputable) setReelUploadProgress(Math.max(10, Math.min(99, Math.round(event.loaded / event.total * 100))));
        };
        xhr.onload = () => {
          reelUploadXhrRef.current = null;
          let data = {}; try { data = JSON.parse(xhr.responseText || "{}"); } catch {}
          if (reelUploadCancelledRef.current) {
            const error = new Error("Upload cancelled.");
            error.name = "AbortError";
            reject(error);
          } else if (xhr.status >= 200 && xhr.status < 300) resolve(data);
          else reject(new Error(data?.detail || data?.message || "Upload failed (" + xhr.status + ")"));
        };
        xhr.onerror = () => reject(new Error("Network error while uploading Reel."));
        xhr.onabort = () => { const error = new Error("Upload cancelled."); error.name = "AbortError"; reject(error); };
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
      const uploadedAt = Date.now();
      const momentLockKey = String(viewerId || "unknown") + ":" + String(current.id);
      const lockPath = (FileSystem.documentDirectory || FileSystem.cacheDirectory) + "utanexa-reel-moment-locks.json";
      let savedLocks = {};
      try {
        if (Platform.OS === "web") savedLocks = JSON.parse(window.localStorage.getItem("utanexa-reel-moment-locks") || "{}");
        else savedLocks = JSON.parse(await FileSystem.readAsStringAsync(lockPath) || "{}");
      } catch {}
      savedLocks[momentLockKey] = uploadedAt;
      try {
        if (Platform.OS === "web") window.localStorage.setItem("utanexa-reel-moment-locks", JSON.stringify(savedLocks));
        else await FileSystem.writeAsStringAsync(lockPath, JSON.stringify(savedLocks));
      } catch (storageError) {
        console.warn("Could not persist Moment Reel upload lock:", storageError?.message || storageError);
      }
      setReelUploadedMomentIds((previous) => new Set([...previous, String(current.id)]));
      setReelUploadState("idle");
      setReelUploadingMomentId(null);
      onMutated && onMutated();
    } catch (error) {
      if (error?.name === "AbortError" || reelUploadCancelledRef.current) return;
      const errorMessage = String(error?.message || "");
      if (errorMessage.toLowerCase().includes("already been uploaded") && current?.id) {
        const uploadedAt = Date.now();
        const momentLockKey = String(viewerId || "unknown") + ":" + String(current.id);
        setReelUploadedMomentIds((previous) => new Set([...previous, String(current.id)]));
        try {
          const lockPath = (FileSystem.documentDirectory || FileSystem.cacheDirectory) + "utanexa-reel-moment-locks.json";
          let savedLocks = {};
          if (Platform.OS === "web") savedLocks = JSON.parse(window.localStorage.getItem("utanexa-reel-moment-locks") || "{}");
          else savedLocks = JSON.parse(await FileSystem.readAsStringAsync(lockPath) || "{}");
          savedLocks[momentLockKey] = uploadedAt;
          if (Platform.OS === "web") window.localStorage.setItem("utanexa-reel-moment-locks", JSON.stringify(savedLocks));
          else await FileSystem.writeAsStringAsync(lockPath, JSON.stringify(savedLocks));
        } catch {}
        setReelUploadState("idle"); setReelUploadProgress(0); setReelUploadingMomentId(null);
        return;
      }
      setReelUploadState("idle"); setReelUploadProgress(0); setReelUploadingMomentId(null);
      notify("Reel upload failed", errorMessage || "Please try again.");
    } finally {
      reelUploadActiveRef.current = false;
      reelDownloadRef.current = null; reelUploadXhrRef.current = null;
      if (!reelUploadCancelledRef.current) setPaused(false);
    }
  };
  const sendInlineComment = async () => {
    const content = inlineComment.trim();
    if (!content || inlineCommentSending || !current?.id) return;
    setInlineCommentSending(true);
    try {
      await MomentsAPI.comment(current.id, content);
      setMoments((items) => items.map((item) =>
        String(item.id) === String(current.id)
          ? { ...item, comments_count: (Number(item.comments_count) || 0) + 1 }
          : item
      ));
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
      setMoments((items) => items.map((item) =>
        String(item.id) === String(current.id)
          ? { ...item, comments_count: (Number(item.comments_count) || 0) + 1 }
          : item
      ));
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


  const quickEmojiTrayOpenRef = useRef(quickEmojiTrayOpen);
  useEffect(() => {
    quickEmojiTrayOpenRef.current = quickEmojiTrayOpen;
  }, [quickEmojiTrayOpen]);

  useEffect(() => {
    if (!inlineCommentOpen && !quickEmojiTrayOpen) return;

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      // Back should dismiss the emoji tray immediately, before handling keyboard.
      if (quickEmojiTrayOpenRef.current) {
        setQuickEmojiTrayOpen(false);
        quickEmojiTrayOpenRef.current = false;
        quickEmojiTranslateY.stopAnimation();
        quickEmojiTranslateY.setValue(260);
        return true;
      }

      // If the keyboard is visible, let Android dismiss it first.
      if (keyboardHeight > 0) return false;

      // If the keyboard is already closed, Back closes the comment composer.
      setInlineComment("");
      setInlineCommentOpen(false);
      if (!wasPausedBeforeComment.current) setPaused(false);
      return true;
    });

    return () => subscription.remove();
  }, [inlineCommentOpen, quickEmojiTrayOpen, keyboardHeight]);

  const quickEmojiPanResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dy) > 12 && Math.abs(gesture.dx) < 55,
    onPanResponderGrant: () => {
      quickEmojiTranslateY.stopAnimation();
      if (!quickEmojiTrayOpenRef.current) {
        setQuickEmojiTrayOpen(true);
        quickEmojiTrayOpenRef.current = true;
        quickEmojiTranslateY.setValue(260);
      }
    },
    onPanResponderMove: (_, gesture) => {
      if (quickEmojiTrayOpenRef.current) {
        quickEmojiTranslateY.setValue(Math.max(-20, Math.min(300, gesture.dy)));
      } else if (gesture.dy < 0) {
        setQuickEmojiTrayOpen(true);
        quickEmojiTrayOpenRef.current = true;
        quickEmojiTranslateY.setValue(Math.max(0, 260 + gesture.dy));
      }
    },
    onPanResponderRelease: (_, gesture) => {
      if (quickEmojiTrayOpenRef.current && gesture.dy > 55) {
        Animated.timing(quickEmojiTranslateY, {
          toValue: 300, duration: 180, useNativeDriver: true,
        }).start(() => {
          setQuickEmojiTrayOpen(false);
          quickEmojiTrayOpenRef.current = false;
        });
      } else if (quickEmojiTrayOpenRef.current) {
        Animated.spring(quickEmojiTranslateY, {
          toValue: 0, useNativeDriver: true, damping: 18, stiffness: 170,
        }).start();
      }
    },
    onPanResponderTerminate: () => {
      if (quickEmojiTrayOpenRef.current) {
        Animated.spring(quickEmojiTranslateY, {
          toValue: 0, useNativeDriver: true, damping: 18, stiffness: 170,
        }).start();
      }
    },
  })).current;

  const [reactionsOpen, setReactionsOpen] = useState(false);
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
  const [flyingEmoji, setFlyingEmoji] = useState("");
  const flyingEmojiPosition = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const flyingEmojiScale = useRef(new Animated.Value(1)).current;
  const flyingEmojiOpacity = useRef(new Animated.Value(1)).current;

  const playFlyingEmoji = (emoji) => {
    const { width, height } = Dimensions.get("window");
    const startX = width / 2 - 24;
    const startY = height * 0.41;
    setFlyingEmoji(emoji);
    flyingEmojiPosition.setValue({ x: startX, y: startY });
    flyingEmojiScale.setValue(1);
    flyingEmojiOpacity.setValue(1);
    Animated.parallel([
      Animated.timing(flyingEmojiPosition, {
        toValue: { x: 64, y: viewerTopInset + 38 },
        duration: 720,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.spring(flyingEmojiScale, {
          toValue: 1.8, friction: 5, useNativeDriver: true,
        }),
        Animated.timing(flyingEmojiScale, {
          toValue: 0.42, duration: 470, easing: Easing.in(Easing.quad), useNativeDriver: true,
        }),
      ]),
      Animated.timing(flyingEmojiOpacity, {
        toValue: 0, duration: 720, easing: Easing.in(Easing.quad), useNativeDriver: true,
      }),
    ]).start(() => {
      setFlyingEmoji("");
      flyingEmojiPosition.setValue({ x: 0, y: 0 });
      flyingEmojiScale.setValue(1);
      flyingEmojiOpacity.setValue(1);
      sendInlineEmojiComment(emoji);
    });
  };

  const indexRef = useRef(index);
  const momentsRef = useRef(moments);
  const pausedRef = useRef(paused);

  const progressRef = useRef(0);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef(0);

  const holdTimeout = useRef(null);
  const didHold = useRef(false);
  const wasPausedBeforeHold = useRef(false);

  // Keep refs synchronized.

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    momentsRef.current = moments;
  }, [moments]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const current = moments[index];

  const isMine = Boolean(
    current?.is_mine ||
      (current?.user_id != null &&
        viewerId != null &&
        String(current.user_id) === String(viewerId))
  );

  useEffect(() => {
    let active = true;
    if (!visible || !isMine || !current?.id) {
      setCommentsCount(0);
      return () => { active = false; };
    }
    MomentsAPI.comments(current.id)
      .then((data) => {
        if (!active) return;
        const comments = data.comments || [];
        const people = new Set(comments.map((item) => String(item.user_id || item.sender_user_id || item.username || item.id)));
        setCommentsCount(people.size);
      })
      .catch(() => { if (active) setCommentsCount(0); });
    return () => { active = false; };
  }, [visible, isMine, current?.id]);


  const momentOwnerId = owner?.user_id ?? owner?.id ?? current?.user_id;
  const [ownerFollowing, setOwnerFollowing] = useState(false);
  const [ownerFollowLoading, setOwnerFollowLoading] = useState(false);
  const canFollowOwner = Boolean(
    visible && momentOwnerId != null && viewerId != null &&
    String(momentOwnerId) !== String(viewerId) && !isMine
  );

  useEffect(() => {
    let active = true;
    setOwnerFollowing(false);
    if (!canFollowOwner) return () => { active = false; };

    api(EP.followStatus(String(momentOwnerId)))
      .then((data) => {
        if (active) setOwnerFollowing(Boolean(data?.is_following));
      })
      .catch((error) => {
        console.warn("[MomentViewer] Follow status load failed:", error?.message || error);
      });

    return () => { active = false; };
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

      const p = Math.min(
        1,
        elapsedRef.current / IMAGE_DURATION
      );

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
  }, [
    visible,
    index,
    current?.id,
    current?.moment_type,
    next,
  ]);

  // ==================================================
  // VIEW API
  // ==================================================

  useEffect(() => {
    if (!visible || !current?.id) return;

    // Mark locally first so the next() callback never replays a seen moment.
    setMoments((list) => {
      const updated = list.map((item) =>
        String(item.id) === String(current.id)
          ? { ...item, viewed: true }
          : item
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
            : m
        )
      );

      try {
        const d = await MomentsAPI.one(current.id);
        if (d.moment) {
          setMoments((list) =>
            list.map((m) => m.id === d.moment.id ? d.moment : m)
          );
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

      notify(
        "Delete failed",
        e.message || "Please try again."
      );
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
      await MomentsAPI.report(
        current.id,
        "inappropriate",
        ""
      );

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
    const text = `Check out ${
      owner?.username || "this"
    } on UtaNexa`;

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

  if (!current) return null;

  const uri = mediaUri(current);

  // ==================================================
  // BODY RENDERER
  // ==================================================

  const renderBody = () => {
    if (current.moment_type === "video") {
      return (
        <View style={{ width: "100%", height: "100%", position: "relative" }}>
        <Video
          key={current.id}
          ref={videoRef}
          source={{ uri }}
          style={{
            width: "100%",
            height: "100%",
          }}
          resizeMode={ResizeMode.COVER}
          isMuted={muted}
          shouldPlay={!paused && visible}
          isLooping={false}
          useNativeControls={false}
          progressUpdateIntervalMillis={250}
          onPlaybackStatusUpdate={(s) => {
            if (!s.isLoaded) return;

            const d = s.durationMillis || 0;

            if (d > 0) {
              setProgress(
                Math.min(
                  1,
                  (s.positionMillis || 0) / d
                )
              );
            }

            if (
              s.didJustFinish &&
              !finishedRef.current
            ) {
              finishedRef.current = true;
              next();
            }
          }}
        />
        {current.metadata?.effect && current.metadata.effect !== "original" ? <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: MOMENT_EFFECT_COLORS[current.metadata.effect] || "transparent", zIndex: 2 }} /> : null}
        {current.metadata?.sticker ? <Text pointerEvents="none" style={{ position: "absolute", left: `${Math.max(0.06, Math.min(0.94, Number(current.metadata?.sticker_position?.x ?? 0.5))) * 100}%`, top: `${Math.max(0.06, Math.min(0.94, Number(current.metadata?.sticker_position?.y ?? 0.35))) * 100}%`, transform: [{ translateX: -30 }, { translateY: -30 }], fontSize: Math.max(24, Math.min(140, Number(current.metadata?.sticker_size ?? 60))), includeFontPadding: false, textShadowColor: "rgba(0,0,0,0.25)", textShadowRadius: 5 }}>{current.metadata.sticker}</Text> : null}
        </View>
      );
    }

    if (current.moment_type === "countdown") {
      return <CountdownBody current={current} />;
    }

    if (current.moment_type === "emoji_slider") {
      return <EmojiSliderBody current={current} />;
    }

    if (current.moment_type === "text") {
      return (
        <View
          style={{
            flex: 1,
            width: "100%",
            backgroundColor:
              current.metadata?.background || "#0f172a",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <Text
            style={{
              color:
                current.metadata?.color || "#f8fafc",
              fontSize: 28,
              fontFamily: MOMENT_FONT_STYLES[current.metadata?.font_style]?.family || "sans-serif",
              fontWeight: MOMENT_FONT_STYLES[current.metadata?.font_style]?.weight || "700",
              fontStyle: MOMENT_FONT_STYLES[current.metadata?.font_style]?.italic ? "italic" : "normal",
              textAlign: "center",
            }}
          >
            {current.caption}
          </Text>
        </View>
      );
    }

    if (!uri) {
      return (
        <View className="flex-1 items-center justify-center">
          <Ionicons
            name="image-outline"
            size={40}
            color="#fff"
          />
          <Text className="text-white/60 mt-2">
            No media
          </Text>
        </View>
      );
    }

    if (imgError) {
      return (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons
            name="alert-circle-outline"
            size={44}
            color="#ff6b6b"
          />

          <Text className="text-white text-[15px] font-semibold mt-3 text-center">
            Failed to load image
          </Text>

          <Text
            className="text-white/60 text-[11px] mt-2 text-center"
            numberOfLines={4}
          >
            {failedUrl || uri}
          </Text>

          <Pressable
            onPress={() => {
              setImgError(false);
              setImgLoading(true);
              setFailedUrl(null);
            }}
            className="mt-4 px-5 h-10 rounded-full bg-[#247cff] items-center justify-center"
          >
            <Text className="text-white font-bold text-[13px]">
              Retry
            </Text>
          </Pressable>
        </View>
      );
    }

    // WEB IMAGE

    if (Platform.OS === "web") {
      return (
        <View
          style={{
            flex: 1,
            width: "100%",
            height: "100%",
            position: "relative",
          }}
        >
          <WebImg
            src={uri}
            onLoad={() => setImgLoading(false)}
            onErr={(_, src) => {
              setFailedUrl(src);
              setImgError(true);
              setImgLoading(false);
            }}
          />

          {imgLoading && (
            <View
              className="absolute inset-0 items-center justify-center bg-black/60"
              style={{
                pointerEvents: "none",
              }}
            >
              <ActivityIndicator
                color="#fff"
                size="large"
              />
            </View>
          )}
        </View>
      );
    }

    // NATIVE IMAGE

    return (
      <View
        style={{
          flex: 1,
          width: "100%",
          height: "100%",
        }}
      >
        <Image
          source={{ uri }}
          style={{
            width: "100%",
            height: "100%",
          }}
          resizeMode="contain"
          onLoadStart={() => setImgLoading(true)}
          onLoadEnd={() => setImgLoading(false)}
          onError={() => {
            setFailedUrl(uri);
            setImgError(true);
            setImgLoading(false);
          }}
        />

        {imgLoading && (
          <View
            className="absolute inset-0 items-center justify-center bg-black/50"
            style={{
              pointerEvents: "none",
            }}
          >
            <ActivityIndicator color="#fff" />
          </View>
        )}
      </View>
    );
  };

  // ==================================================
  // MAIN VIEWER
  // ==================================================

  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black">

        {/* PROGRESS BARS */}

        <View
          className="absolute left-0 right-0 z-20 flex-row px-2 gap-1"
          style={{ top: viewerTopInset + 8 }}
        >
          {moments.map((m, i) => (
            <View
              key={m.id || i}
              className="flex-1 h-[3px] bg-white/25 rounded-full overflow-hidden"
            >
              {i < index ? (
                <View className="flex-1 bg-white" />
              ) : i === index ? (
                <View
                  className="h-full bg-white"
                  style={{
                    width: `${Math.round(
                      progress * 100
                    )}%`,
                  }}
                />
              ) : null}
            </View>
          ))}
        </View>

        {/* HEADER */}

        <View
          className="absolute left-3 right-3 z-20 flex-row items-center"
          style={{ top: viewerTopInset + 22 }}
        >
          <Pressable
            onPress={onClose}
            hitSlop={14}
            className="mr-2 w-10 h-10 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={26} color="#fff" />
          </Pressable>

          <Avatar
            uri={owner?.profile_photo}
            name={owner?.name || owner?.username}
            size={36}
          />

          <View className="ml-3 flex-1">
            <Text
              className="text-white font-bold text-[14px]"
              numberOfLines={1}
            >
              {owner?.name || owner?.username || "Moment"}
            </Text>

            <Text className="text-white/70 text-[11px]">
              {when(current.created_at)}
              {current.expires_at
                ? `  ·  ${timeLeft(current.expires_at)}`
                : ""}
            </Text>
          </View>

          {canFollowOwner && (
            <Pressable
              onPress={toggleOwnerFollow}
              disabled={ownerFollowLoading}
              accessibilityRole="button"
              accessibilityLabel={ownerFollowing ? "Following" : "Follow"}
              style={{
                minWidth: ownerFollowing ? 80 : 66,
                height: 30,
                paddingHorizontal: 10,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 8,
                backgroundColor: ownerFollowing ? "#000000" : "#247DFE",
                borderWidth: ownerFollowing ? 1.3 : 1,
                borderColor: ownerFollowing ? "rgba(255,255,255,0.72)" : "#247DFE",
                opacity: ownerFollowLoading ? 0.65 : 1,
              }}
            >
              <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>
                {ownerFollowLoading ? "..." : ownerFollowing ? "Following" : "Follow"}
              </Text>
            </Pressable>
          )}

          {isMine && !moreOpen && (
            <Pressable
              onPress={handleBurstPress}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Coming soon"
              style={{ width: 38, height: 40, alignItems: "center", justifyContent: "center", marginRight: 2, transform: [{ translateX: -4 }] }}
            >
              <Animated.View style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center", transform: [{ scale: burstScale }] }}>
                <Ionicons name="trending-up" size={32} color="#FFFFFF" />
              </Animated.View>
            </Pressable>
          )}

          {moreOpen ? (
            <View
              style={{
                position: "absolute",
                right: 0,
                top: 48,
                flexDirection: "column",
                alignItems: "center",
                gap: 9,
                padding: 8,
                borderRadius: 25,
                backgroundColor: "rgba(8, 12, 22, 0.66)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.15)",
              }}
            >
              <QuickStatusAction
                icon={muted ? "volume-high-outline" : "volume-mute-outline"}
                label={muted ? "Unmute" : "Mute"}
                active={activeQuickAction === "mute"}
                onPressIn={() => setActiveQuickAction("mute")}
                onPressOut={() => setActiveQuickAction(null)}
                onPress={() => { setMuted((value) => !value); setMoreOpen(false); }}
              />
              {isMine && (
                <QuickStatusAction
                  icon="archive-outline"
                  label="Archive"
                  active={activeQuickAction === "archive"}
                  onPressIn={() => setActiveQuickAction("archive")}
                  onPressOut={() => setActiveQuickAction(null)}
                  onPress={() => {
                    setActiveQuickAction(null);
                    archive();
                  }}
                />
              )}
              <QuickStatusAction
                icon="share-social-outline"
                label="Share"
                active={activeQuickAction === "share"}
                onPressIn={() => setActiveQuickAction("share")}
                onPressOut={() => setActiveQuickAction(null)}
                onPress={() => { setMoreOpen(false); share(); }}
              />
              {isMine ? (
                <QuickStatusAction
                  icon="trash-outline"
                  label="Delete"
                  active={activeQuickAction === "delete"}
                  onPressIn={() => setActiveQuickAction("delete")}
                  onPressOut={() => setActiveQuickAction(null)}
                  onPress={() => { setMoreOpen(false); setActiveQuickAction(null); askDelete(); }}
                />
              ) : (
                <>
                  <QuickStatusAction
                    icon="eye-off-outline"
                    label="Hide"
                    active={activeQuickAction === "hide"}
                    onPressIn={() => setActiveQuickAction("hide")}
                    onPressOut={() => setActiveQuickAction(null)}
                    onPress={hideMoment}
                  />
                  <QuickStatusAction
                    icon="flag-outline"
                    label="Report"
                    active={activeQuickAction === "report"}
                    onPressIn={() => setActiveQuickAction("report")}
                    onPressOut={() => setActiveQuickAction(null)}
                    onPress={() => { setMoreOpen(false); report(); }}
                  />
                </>
              )}
              <Pressable
                onPress={() => { setMoreOpen(false); setActiveQuickAction(null); }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close status actions"
                style={{
                  width: 30,
                  height: 24,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 1,
                }}
              >
                <Ionicons name="chevron-up" size={19} color="rgba(255,255,255,0.9)" />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => setMoreOpen(true)}
              hitSlop={12}
              className="w-10 h-10 items-center justify-center"
              accessibilityRole="button"
              accessibilityLabel="Open status actions"
            >
              <View style={{ width: 22, height: 18, justifyContent: "space-between", alignItems: "flex-end" }}>
                <View style={{ width: 22, height: 2, borderRadius: 2, backgroundColor: "#fff" }} />
                <View style={{ width: 16, height: 2, borderRadius: 2, backgroundColor: "#fff" }} />
                <View style={{ width: 11, height: 2, borderRadius: 2, backgroundColor: "#fff" }} />
              </View>
            </Pressable>
          )}
        </View>

        {/* BODY */}

        <View
          className="absolute left-0 right-0"
          style={{ top: viewerTopInset, bottom: isMine && current?.moment_type === "video" ? 36 : insets.bottom + 64 }}
        >
          {showBurstComingSoon && (
            <Animated.View
              pointerEvents="none"
              style={{ position: "absolute", top: 72, left: 0, right: 0, alignItems: "center", zIndex: 30, opacity: burstHintOpacity }}
            >
              <View style={{ paddingHorizontal: 17, paddingVertical: 9, borderRadius: 18, backgroundColor: "rgba(20,22,28,0.88)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" }}>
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
                  style={{ textShadowColor: "rgba(255,49,88,0.65)", textShadowRadius: 16 }}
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

          {current.caption &&
            current.moment_type !== "text" && (
              <View
                className="absolute left-4 right-4 px-4 py-3 rounded-2xl bg-black/55"
                style={{
                  pointerEvents: "none",
                  bottom: (keyboardHeight > 0 && !isMine ? keyboardHeight : insets.bottom) + 44,
                }}
              >
                <Text className="text-white text-[14px] leading-5">
                  {current.caption}
                </Text>
              </View>
            )}

          {isMine && current?.moment_type === "video" && reelUploadState === "uploading" && reelUploadingMomentId === String(current.id) && (
            <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", zIndex: 18 }}>
              <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800", textShadowColor: "rgba(0,0,0,0.9)", textShadowRadius: 8 }}>{reelUploadProgress}%</Text>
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

        {/* FOOTER */}

        <View
          className="absolute left-0 right-0 z-20 px-3"
          style={{ bottom: keyboardHeight > 0 && !isMine ? keyboardHeight + 8 : insets.bottom + 8 }}
        >
          {inlineCommentOpen && !isMine ? (
            <View className="flex-row items-center gap-2 rounded-full px-1 py-1" style={{ backgroundColor: "transparent", borderWidth: 0 }}>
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
                style={{ backgroundColor: inlineComment.trim() && !inlineCommentSending ? "#287BFF" : "rgba(255,255,255,0.12)" }}
              >
                {inlineCommentSending
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Ionicons name="send" size={16} color={inlineComment.trim() ? "#fff" : "#8993A2"} />}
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
                style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 999, backgroundColor: "rgba(10,12,18,0.48)", borderWidth: 1, borderColor: "rgba(255,255,255,0.42)", flexDirection: "row", alignItems: "center", paddingHorizontal: 12 }}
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
                      transform: [{ translateY: noCommentHintOpacity.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }],
                    }}
                  >
                    <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "600" }}>No comment</Text>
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
                      name={(likedLocally || current.my_reaction === "❤️") ? "heart" : "heart-outline"}
                      size={25}
                      color={(likedLocally || current.my_reaction === "❤️") ? "#ff3158" : "#fff"}
                    />
                  </Pressable>

                </>
              )}

            {isMine && current?.moment_type === "video" && (
              <View style={{ flex: 1.05, minWidth: 0, alignItems: "stretch", justifyContent: "center" }}>
                {showReelUploadedHint && reelUploadedMomentIds.has(String(current.id)) && (
                  <Animated.View pointerEvents="none" style={{ position: "absolute", bottom: 48, opacity: reelUploadedHintOpacity, backgroundColor: "rgba(0,0,0,0.82)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, minWidth: 108, alignItems: "center" }}>
                    <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>Reel uploaded</Text>
                  </Animated.View>
                )}
                <Pressable
                  onPress={() => {
                    if (reelUploadState === "uploading" && reelUploadingMomentId === String(current.id)) { cancelMomentReelUpload(); return; }
                    if (!reelUploadLocksLoaded) return;
                    if (reelUploadedMomentIds.has(String(current.id))) {
                      setShowReelUploadedHint(true);
                      reelUploadedHintOpacity.stopAnimation();
                      reelUploadedHintOpacity.setValue(0);
                      Animated.sequence([
                        Animated.timing(reelUploadedHintOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
                        Animated.delay(1100),
                        Animated.timing(reelUploadedHintOpacity, { toValue: 0, duration: 650, useNativeDriver: true }),
                      ]).start(() => setShowReelUploadedHint(false));
                      return;
                    }
                    uploadMomentAsReel();
                  }}
                  className="rounded-full items-center justify-center active:opacity-80"
                  style={{ flex: 1.05, minWidth: 0, height: 44, minHeight: 44, maxHeight: 44, paddingHorizontal: 8, backgroundColor: "rgba(10,12,18,0.48)", borderWidth: 1, borderColor: "rgba(255,255,255,0.42)" }}
                  accessibilityRole="button"
                  accessibilityLabel={reelUploadState === "uploading" && reelUploadingMomentId === String(current.id) ? "Cancel Reel upload" : "Add Reel"}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    {reelUploadState === "uploading" && reelUploadingMomentId === String(current.id) ? <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>Cancel</Text> : <><Ionicons name="videocam-outline" size={18} color="#fff" /><Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>Add Reel</Text></>}
                  </View>
                </Pressable>
              </View>
            )}

            {isMine && (
              <Pressable
                onPress={() => setViewsOpen(true)}
                className="h-11 rounded-full items-center justify-center active:opacity-80"
                style={{ width: 72, backgroundColor: "rgba(10,12,18,0.48)", borderWidth: 1, borderColor: "rgba(255,255,255,0.42)" }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                  <Ionicons name="eye-outline" size={18} color="#fff" />
                  <Text className="text-white text-[13px] font-bold">View</Text>
                </View>
              </Pressable>
            )}

          </View>
          )}
        </View>


        {/* Swipe upward from the lower edge to reveal quick emoji comments. */}
        {!isMine && (!inlineCommentOpen || quickEmojiTrayOpen) && (
          <>
            <View
              {...quickEmojiPanResponder.panHandlers}
              pointerEvents="box-only"
              style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 58, height: 76, zIndex: 35, backgroundColor: "transparent" }}
            />
            {quickEmojiTrayOpen && (
              <Animated.View
                {...quickEmojiPanResponder.panHandlers}
                style={{ position: "absolute", top: "41%", alignSelf: "center", width: 252, zIndex: 36, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", paddingVertical: 8, borderRadius: 18, backgroundColor: "transparent", transform: [{ translateY: quickEmojiTranslateY }] }}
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
                    style={{ width: 76, height: 66, alignItems: "center", justifyContent: "center", opacity: inlineCommentSending ? 0.55 : 1 }}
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

        <ViewsSheet
          visible={viewsOpen}
          moment={current}
          onClose={() => setViewsOpen(false)}
        />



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
              className={shareToast.type === "reaction"
                ? "px-5 py-3 rounded-xl items-center"
                : "bg-black/90 px-6 py-4 rounded-2xl items-center border border-white/20"}
              style={shareToast.type === "reaction"
                ? { backgroundColor: "rgba(0,0,0,0.38)" }
                : TOAST_SHADOW}
            >
              {shareToast.type !== "reaction" && (
                <Ionicons
                  name="checkmark-circle"
                  size={44}
                  color="#43d9a3"
                />
              )}

              <Text className={shareToast.type === "reaction"
                ? "text-white font-medium text-[14px]"
                : "text-white font-bold mt-2 text-[14px]"}>
                {shareToast.msg}
              </Text>
            </View>
          </View>
        )}

      </View>
    </Modal>
  );
};

// ==================================================
// COUNTDOWN BODY
// ==================================================

const CountdownBody = ({ current }) => {
  const [left, setLeft] = useState("");
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const target = new Date(
      current.metadata?.target_date || Date.now()
    ).getTime();

    const tick = () => {
      if (!Number.isFinite(target)) {
        setLeft("Invalid date");
        setStarted(false);
        return;
      }

      const ms = Math.max(0, target - Date.now());

      if (ms <= 0) {
        setLeft("0d 00h 00m 00s");
        setStarted(true);
        return;
      }

      const d = Math.floor(ms / 86400000);
      const h = Math.floor((ms % 86400000) / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      const s = Math.floor((ms % 60000) / 1000);

      setLeft(`${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`);
      setStarted(false);
    };

    tick();

    const t = setInterval(tick, 1000);

    return () => clearInterval(t);
  }, [current.metadata?.target_date]);

  return (
    <View className="items-center justify-center px-6 flex-1">
      <Text className="text-white/80 text-[14px] font-semibold mb-3">
        {current.metadata?.title || "Countdown"}
      </Text>

      <Text
        className="text-white text-[34px] font-extrabold text-center"
        style={{ letterSpacing: 1 }}
      >
        {started ? "Event Started" : left}
      </Text>
    </View>
  );
};

// ==================================================
// EMOJI SLIDER BODY
// ==================================================

const EmojiSliderBody = ({ current }) => {
  const emoji = current.metadata?.emoji || "❤️";
  const value = current.metadata?.slider_value || 50;

  return (
    <View className="items-center justify-center px-6 flex-1">
      <Text style={{ fontSize: 96 }}>{emoji}</Text>

      <View className="w-3/4 h-3 rounded-full bg-white/15 mt-6">
        <View
          className="h-full rounded-full bg-white"
          style={{ width: `${value}%` }}
        />
      </View>

      <Text className="text-white/60 text-[11px] mt-2">
        {value}%
      </Text>
    </View>
  );
};

// ==================================================
// COMMON SHEET
// ==================================================

const Sheet = ({ visible, onClose, title, children, backgroundColor = "#0b1220" }) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
  >
    <Pressable
      className="flex-1 bg-black/60 justify-end"
      onPress={onClose}
    >
      <Pressable
        className="rounded-t-[28px] border-t border-white/10 pt-2 pb-8"
        style={{ maxHeight: "85%", backgroundColor }}
        onPress={() => {}}
      >
        <View className="self-center w-9 h-1 rounded-full bg-white/20 my-2" />

        <View className="flex-row items-center justify-between px-5 mb-3">
          <Text className="text-white text-[17px] font-bold">
            {title}
          </Text>

          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons
              name="close"
              size={22}
              color="#fff"
            />
          </Pressable>
        </View>

        {children}
      </Pressable>
    </Pressable>
  </Modal>
);

// ==================================================
// COMMENT SHEET
// ==================================================

const CommentSheet = ({
  visible,
  moment,
  viewerId,
  onClose,
  onMutated,
}) => {
  const insets = useSafeAreaInsets();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const isMomentOwner = Boolean(
    moment?.is_mine ||
    (moment?.user_id != null && viewerId != null &&
      String(moment.user_id) === String(viewerId))
  );

  useEffect(() => {
    if (!visible || !moment?.id) return;
    // Only the Moment owner may load and see the private comment list.
    if (!isMomentOwner) {
      setList([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    MomentsAPI.comments(moment.id)
      .then((d) => { if (active) setList(d.comments || []); })
      .catch(() => { if (active) setList([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visible, moment?.id, isMomentOwner]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await MomentsAPI.comment(moment.id, text);
      // A commenter can submit, but only the Moment owner sees the comment list.
      if (isMomentOwner) {
        const d = await MomentsAPI.comments(moment.id);
        setList(d.comments || []);
      }
      setDraft("");
      if (!isMomentOwner) {
        notify("Comment sent", "Only the status owner can see your comment.");
      }
      onMutated && onMutated();
    } catch (e) {
      notify("Failed", e.message || "Could not post comment.");
    } finally {
      setSending(false);
    }
  };

  const del = async (comment) => {
    try {
      await MomentsAPI.deleteComment(moment.id, comment.id);
      setList((items) => items.filter((item) => String(item.id) !== String(comment.id)));
      onMutated && onMutated();
    } catch (e) {
      notify("Failed", e.message || "Could not delete comment.");
    }
  };

  const canDelete = (comment) =>
    comment.is_owner || String(moment?.user_id) === String(viewerId);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.68)" }}>
        <Pressable
          onPress={onClose}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
          style={{ width: "100%" }}
        >
          <View
            style={{
              height: "88%",
              maxHeight: 760,
              minHeight: 360,
              backgroundColor: "#171a1f",
              borderTopLeftRadius: 25,
              borderTopRightRadius: 25,
              borderTopWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
              overflow: "hidden",
              paddingBottom: Math.max(insets.bottom, 10),
            }}
          >
            <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 7 }}>
              <View style={{ width: 38, height: 4, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.28)" }} />
            </View>

            <View style={{ height: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.10)" }}>
              <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800", letterSpacing: 0.2 }}>
                Activity
              </Text>
              {isMomentOwner && (
                <Text style={{ color: "#9AA9BF", fontSize: 13, marginLeft: 6 }}>
                  {list.length}
                </Text>
              )}
              <Pressable onPress={onClose} hitSlop={12} style={{ position: "absolute", right: 18, padding: 5 }}>
                <Ionicons name="close" size={23} color="#F5F7FB" />
              </Pressable>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 17, paddingTop: 17, paddingBottom: 22, flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {!isMomentOwner ? (
                <View style={{ flex: 1, minHeight: 230, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 }}>
                  <View style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.75)", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                    <Ionicons name="lock-closed-outline" size={30} color="#F4F6FA" />
                  </View>
                  <Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "800", marginBottom: 7 }}>
                    Private comments
                  </Text>
                  <Text style={{ color: "#9AA9BF", fontSize: 13, textAlign: "center", lineHeight: 19 }}>
                    Your comment will be sent privately. Only the status owner can see comments.
                  </Text>
                </View>
              ) : (
                <>
              {loading && (
                <View style={{ paddingVertical: 24 }}>
                  <ActivityIndicator color="#8FB4FF" />
                </View>
              )}

              {!loading && !list.length && (
                <View style={{ flex: 1, minHeight: 230, alignItems: "center", justifyContent: "center", paddingHorizontal: 25 }}>
                  <View style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                    <Ionicons name="chatbubble-outline" size={34} color="#F4F6FA" />
                  </View>
                  <Text style={{ color: "#FFFFFF", fontSize: 19, fontWeight: "800", marginBottom: 7 }}>
                    No comment
                  </Text>
                  <Text style={{ color: "#9AA9BF", fontSize: 13, textAlign: "center", lineHeight: 19 }}>
                    No comment activity yet.
                  </Text>
                </View>
              )}

              {list.map((c) => (
                <View key={c.id} style={{ flexDirection: "row", alignItems: "flex-start", marginBottom: 19 }}>
                  <Avatar uri={c.profile_photo} name={c.name || c.username} size={38} />
                  <View style={{ flex: 1, marginLeft: 11, paddingTop: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginBottom: 4 }}>
                      <Text style={{ color: "#F5F7FB", fontSize: 13, fontWeight: "800" }}>
                        {c.username ? `@${c.username}` : (c.name || "UtaNexa user")}
                      </Text>
                      <Text style={{ color: "#8493A9", fontSize: 11, marginLeft: 8 }}>
                        {c.created_at ? when(c.created_at) : ""}
                      </Text>
                    </View>
                    <Text style={{ color: "#E7ECF4", fontSize: 14, lineHeight: 21 }}>
                      {c.content}
                    </Text>
                  </View>
                  {canDelete(c) && (
                    <Pressable onPress={() => del(c)} hitSlop={10} style={{ padding: 7, marginTop: 1 }}>
                      <Ionicons name="trash-outline" size={17} color="#9AA9BF" />
                    </Pressable>
                  )}
                </View>
              ))}
                </>
              )}
            </ScrollView>

            <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingTop: 11, paddingBottom: 9, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.10)", backgroundColor: "#171a1f" }}>
              <View style={{ flex: 1, minHeight: 44, maxHeight: 110, flexDirection: "row", alignItems: "center", borderRadius: 23, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", backgroundColor: "#17263B", paddingLeft: 15, paddingRight: 5 }}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  maxLength={2000}
                  placeholder="Add a comment..."
                  placeholderTextColor="#8795AA"
                  multiline
                  returnKeyType="send"
                  blurOnSubmit={false}
                  onSubmitEditing={send}
                  style={{ flex: 1, color: "#FFFFFF", fontSize: 14, paddingTop: 10, paddingBottom: 10, maxHeight: 88 }}
                />
                <Pressable
                  onPress={send}
                  disabled={!draft.trim() || sending}
                  style={{ width: 35, height: 35, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: draft.trim() && !sending ? "#287BFF" : "rgba(255,255,255,0.09)" }}
                >
                  {sending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="arrow-up" size={19} color={draft.trim() ? "#FFFFFF" : "#7F8DA2"} />}
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

// ==================================================
// REACTION SHEET
// ==================================================

const ReactionSheet = ({
  visible,
  moment,
  onClose,
  onPick,
}) => (
  <Sheet
    visible={visible}
    onClose={onClose}
    title="React"
  >
    <View className="flex-row flex-wrap px-5 gap-3">
      {REACTION_SET.map((e) => (
        <Pressable
          key={e}
          onPress={() => onPick(e)}
          className={`w-14 h-14 rounded-full items-center justify-center ${
            moment?.my_reaction === e
              ? "bg-[#247cff]/30 border border-[#247cff]"
              : "bg-white/8 border border-white/12"
          }`}
        >
          <Text style={{ fontSize: 26 }}>{e}</Text>
        </Pressable>
      ))}
    </View>
  </Sheet>
);

// ==================================================
// VIEWS SHEET
// ==================================================

const ViewsSheet = ({ visible, moment, onClose }) => {
  const [list, setList] = useState([]);
  const [likes, setLikes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!visible || !moment?.id) return;

    let active = true;
    setLoading(true);
    setErr("");

    Promise.all([
      MomentsAPI.viewers(moment.id),
      MomentsAPI.reactions(moment.id),
    ])
      .then(([viewsData, reactionsData]) => {
        if (!active) return;
        setList(viewsData.viewers || []);
        setLikes(
          (reactionsData.reactions || [])
            .filter((reaction) => reaction.reaction === "❤️")
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
        );
      })
      .catch((e) => {
        if (active) setErr(e.message || "Unable to load status activity.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [visible, moment?.id]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Status activity"
      backgroundColor="#1A1B1F"
    >
      <ScrollView
        style={{ maxHeight: 440 }}
        contentContainerClassName="px-5 gap-3 pb-5"
      >
        <View className="flex-row items-center justify-between mt-1 mb-1">
          <Text className="text-white text-[13px] font-bold">
            Views ({list.length})
          </Text>
          <Text className="text-[#9AA3B2] text-[11px]">
            ❤️ {likes.length} likes
          </Text>
        </View>

        {loading && <ActivityIndicator color="#247cff" />}

        {err && (
          <Text className="text-[#ff6b6b] text-[12px] text-center py-3">
            {err}
          </Text>
        )}

        {!loading && !err && !list.length && (
          <Text className="text-[#71809a] text-[12px] py-2">
            No views yet.
          </Text>
        )}

        {list.map((v) => (
          <View
            key={v.user_id}
            className="flex-row items-center"
            style={{ paddingHorizontal: 12, paddingVertical: 10 }}
          >
            <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" }}>
              {v.has_active_status ? (
                <LinearGradient
                  colors={v.has_unseen_status
                    ? ["#FFFFFF", "#C9D3FF", "#343B9A", "#020662", "#111A79", "#FFFFFF"]
                    : ["#AEB4BE", "#777F8B", "#505762", "#353B44", "#505762", "#AEB4BE"]}
                  locations={[0, 0.22, 0.43, 0.68, 0.88, 1]}
                  start={{ x: 0.05, y: 0 }}
                  end={{ x: 0.95, y: 1 }}
                  style={{ width: 46, height: 46, borderRadius: 23, padding: 2.5, alignItems: "center", justifyContent: "center" }}
                >
                  <View style={{ width: 41, height: 41, borderRadius: 21, overflow: "hidden", borderWidth: 2, borderColor: "#1A1B1F", alignItems: "center", justifyContent: "center" }}>
                    <Avatar uri={v.profile_photo} name={v.name || v.username} size={37} />
                  </View>
                </LinearGradient>
              ) : (
                <Avatar uri={v.profile_photo} name={v.name || v.username} size={40} />
              )}
            </View>
            <View className="ml-3 flex-1">
              <Text className="text-white text-[14px] font-semibold" numberOfLines={1}>
                {v.name || v.username}
              </Text>
              <Text className="text-[#87909D] text-[12px]" numberOfLines={1}>
                @{v.username || "user"}
              </Text>
              <Text className="text-[#68717E] text-[10px]" numberOfLines={1}>
                ID: {v.user_id}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end", justifyContent: "center", marginLeft: 8, minWidth: 48 }}>
              <Text style={{ color: "#AAB4C3", fontSize: 10, marginBottom: 5 }}>
                {when(v.viewed_at)}
              </Text>
              <Ionicons
                name={likes.some((item) => String(item.user_id) === String(v.user_id)) ? "heart" : "heart-outline"}
                size={22}
                color={likes.some((item) => String(item.user_id) === String(v.user_id)) ? "#E52D50" : "#7D8795"}
              />
            </View>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
};

const QuickStatusAction = ({
  icon,
  label,
  active,
  onPressIn,
  onPressOut,
  onPress,
  disabled = false,
}) => (
  <Pressable
    onPressIn={onPressIn}
    onPressOut={onPressOut}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={{
      minWidth: active ? 76 : 42,
      height: 42,
      paddingHorizontal: active ? 10 : 0,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: active ? 6 : 0,
      backgroundColor: disabled ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.13)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.16)",
      opacity: disabled ? 0.4 : 1,
      transform: [{ scale: active ? 1.12 : 1 }],
    }}
  >
    <Ionicons name={icon} size={20} color="#fff" />
    {active && (
      <Text style={{ color: "#fff", fontSize: 12, fontWeight: "600" }}>
        {label}
      </Text>
    )}
  </Pressable>
);

// ==================================================
// MORE SHEET
// ==================================================

const MoreSheet = ({
  visible,
  isMine,
  moment,
  muted,
  onToggleMute,
  onClose,
  onShare,
  onArchive,
  onDelete,
  onReport,
}) => (
  <Sheet
    visible={visible}
    onClose={onClose}
    title="More"
  >
    <View className="px-3">
      {moment?.moment_type === "video" && (
        <Row
          icon={
            muted
              ? "volume-mute-outline"
              : "volume-high-outline"
          }
          label={muted ? "Unmute" : "Mute"}
          onPress={() => {
            onToggleMute();
            onClose();
          }}
        />
      )}

      <Row
        icon="share-outline"
        label="Share"
        onPress={() => {
          onClose();
          onShare();
        }}
      />

      {isMine && (
        <>
          <Row
            icon="archive-outline"
            label="Archive"
            onPress={onArchive}
          />

          <Row
            icon="trash-outline"
            label="Delete"
            danger
            onPress={onDelete}
          />
        </>
      )}

      {!isMine && (
        <Row
          icon="flag-outline"
          label="Report"
          danger
          onPress={onReport}
        />
      )}
    </View>
  </Sheet>
);

// ==================================================
// COMMON ROW
// ==================================================

const Row = ({
  icon,
  label,
  onPress,
  danger,
}) => {
  const isDelete = icon === "trash-outline";

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center h-14 px-3 rounded-xl active:bg-white/5"
    >
      <View
        className={`w-9 h-9 rounded-xl items-center justify-center ${
          isDelete
            ? ""
            : danger
            ? "bg-red-500/15"
            : "bg-white/8"
        }`}
      >
        <Ionicons
          name={icon}
          size={18}
          color={
            isDelete
              ? "#ffffff"
              : danger
              ? "#ff6b6b"
              : "#dbe4f3"
          }
        />
      </View>

      <Text
        className={`ml-3 text-[15px] font-medium ${
          isDelete
            ? "text-white"
            : danger
            ? "text-danger"
            : "text-ink"
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
};
