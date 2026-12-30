import { useMemo, useRef, useState, useCallback, useEffect } from "react";

import { Text, Pressable, useWindowDimensions, Alert, Share } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api, absUrl, getSessionToken } from "../../api/client";
import { EP } from "../../api/endpoints";
import { CPP_API } from "./reelDetailsScreen/helpers";

import { renderViewerChrome } from "./profileReelsViewerScreen/renderViewerChrome";
import { useUpdateReelPreference } from "./profileReelsViewerScreen/useUpdateReelPreference";
import { useToggleSave } from "./profileReelsViewerScreen/useToggleSave";

export default function ProfileReelsViewerScreen({ navigation, route }) {
  const { height } = useWindowDimensions();

  const initialReels = useMemo(
    () => (Array.isArray(route.params?.reels) ? route.params.reels : []),
    [route.params?.reels],
  );

  const [reels, setReels] = useState(initialReels);

  const [downloadingId, setDownloadingId] = useState(null);

  const [activeIndex, setActiveIndex] = useState(() => {
    const id = route.params?.startReelId;

    const index = initialReels.findIndex((r) => String(r.id) === String(id));

    return index >= 0 ? index : 0;
  });

  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [reelPreferences, setReelPreferences] = useState({
    hide_reel_counts: false,
    disable_reel_downloads: false,
  });

  const [liked, setLiked] = useState(() => {
    const result = {};

    initialReels.forEach((r) => {
      result[String(r.id)] = !!(r.is_liked || r.liked);
    });

    return result;
  });

  const [saved, setSaved] = useState(() => {
    const result = {};

    initialReels.forEach((r) => {
      result[String(r.id)] = !!(r.is_saved || r.saved);
    });

    return result;
  });

  const [sheet, setSheet] = useState(null);
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [cLoading, setCLoading] = useState(false);

  const listRef = useRef(null);
  const videoRefs = useRef({});
  const autoScrollHandledRef = useRef(new Set());

  const isOwner = !!route.params?.isOwner;
  const profileUser = route.params?.profileUser || {};

  const currentReel = reels[activeIndex];

  // Count plays from a profile too, so they show up in view and location analytics.
  useEffect(() => {
    if (!currentReel?.id || isOwner) return;
    (async () => {
      try {
        const token = await getSessionToken();
        await fetch(`${CPP_API}/api/reels/${encodeURIComponent(String(currentReel.id))}/view`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
      } catch (_) {
        // View analytics must not interrupt playback.
      }
    })();
  }, [currentReel?.id, isOwner]);

  const {
    togglePause,
    onViewableItemsChanged,
    viewabilityConfig,
    updateReelPreference,
    handleDownload,
    updateReelDownloadPreference,
  } = useUpdateReelPreference({
    isOwner,
    setReelPreferences,
    setReels,
    setSheet,
    downloadingId,
    setDownloadingId,
    route,
    navigation,
    setActiveIndex,
    setPaused,
    reels,
    activeIndex,
    videoRefs,
    paused,
    currentReel,
  });

  // Toggle mute
  const toggleMute = useCallback(() => {
    setMuted((previous) => !previous);
  }, []);

  // Auto-scroll after video ends
  const handleVideoEnd = useCallback(
    (endedReelId) => {
      if (!autoScroll) return;

      const currentId = String(reels[activeIndex]?.id || "");

      const endedId = String(endedReelId || "");

      if (!currentId || endedId !== currentId) return;

      if (autoScrollHandledRef.current.has(endedId)) {
        return;
      }

      autoScrollHandledRef.current.add(endedId);

      const nextIndex = activeIndex + 1;

      if (nextIndex >= reels.length) {
        setAutoScroll(false);
        return;
      }

      listRef.current?.scrollToIndex({
        index: nextIndex,
        animated: true,
      });
    },
    [autoScroll, activeIndex, reels],
  );

  // Like reel
  const toggleLike = useCallback(
    async (reel) => {
      if (!reel?.id) return;

      const id = String(reel.id);
      const next = !liked[id];

      setLiked((previous) => ({
        ...previous,
        [id]: next,
      }));

      setReels((previous) =>
        previous.map((r) =>
          String(r.id) === id
            ? {
                ...r,
                likes_count: Math.max(
                  0,
                  Number(r.likes_count || r.like_count || 0) + (next ? 1 : -1),
                ),
              }
            : r,
        ),
      );

      try {
        await api(next ? EP.reelLike(reel.id) : EP.reelUnlike(reel.id), {
          method: next ? "POST" : "DELETE",
        });
      } catch (error) {
        setLiked((previous) => ({
          ...previous,
          [id]: !next,
        }));

        setReels((previous) =>
          previous.map((r) =>
            String(r.id) === id
              ? {
                  ...r,
                  likes_count: Math.max(
                    0,
                    Number(r.likes_count || r.like_count || 0) + (next ? -1 : 1),
                  ),
                }
              : r,
          ),
        );

        Alert.alert("Like update failed", error.message || "Try again.");
      }
    },
    [liked],
  );

  const { openComments, handleRepost, toggleSave, sendComment, likeComment, deleteComment } =
    useToggleSave({
      saved,
      setSaved,
      setSheet,
      setComments,
      setDraft,
      setReplyTo,
      setCLoading,
      sheet,
      draft,
      replyTo,
      setReels,
    });

  // Share reel
  const handleShare = useCallback(async (reel) => {
    if (!reel?.id) return;

    try {
      await api(EP.reelShare(reel.id), {
        method: "POST",
        body: {
          share_type: "direct",
        },
      });

      const url = absUrl(reel.video_url);

      await Share.share({
        message: `Check out this Reel on UtaNexa: ${url}`,
      });
    } catch (error) {
      Alert.alert("Share failed", error.message || "Try again.");
    }
  }, []);

  // Delete current reel
  const deleteCurrentReel = useCallback(() => {
    if (!isOwner || !currentReel || deleting) return;

    Alert.alert(
      "Delete Reel?",
      "This Reel and its media will be deleted. Historical records will be preserved.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",

          onPress: async () => {
            setDeleting(true);

            try {
              await api(EP.reelDelete(currentReel.id), {
                method: "DELETE",
              });

              setReels((previous) =>
                previous.filter((r) => String(r.id) !== String(currentReel.id)),
              );

              if (reels.length <= 1) {
                navigation.goBack();
              } else {
                setActiveIndex((previous) => Math.max(0, Math.min(previous, reels.length - 2)));
              }
            } catch (error) {
              Alert.alert("Delete failed", error.message || "Please try again.");
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  }, [isOwner, currentReel, deleting, navigation, reels.length]);

  // Open more options
  const openMore = useCallback(
    (reel) => {
      if (!isOwner || !reel?.id) return;

      setSheet({
        type: "your-reel-options",
        reel,
      });
    },
    [isOwner],
  );

  // Empty state
  if (!reels.length) {
    return (
      <SafeAreaView className="flex-1 bg-[#050b18] items-center justify-center">
        <Ionicons name="film-outline" size={45} color="#8a9bb5" />

        <Text className="text-white text-base mt-3">No Reels available.</Text>

        <Pressable onPress={() => navigation.goBack()} className="mt-5">
          <Text className="text-[#1685ff] font-bold">Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return renderViewerChrome({
    listRef,
    reels,
    activeIndex,
    height,
    profileUser,
    muted,
    paused,
    liked,
    saved,
    togglePause,
    toggleLike,
    openComments,
    handleRepost,
    handleShare,
    toggleSave,
    openMore,
    videoRefs,
    isOwner,
    reelPreferences,
    fullScreen,
    autoScroll,
    handleVideoEnd,
    onViewableItemsChanged,
    viewabilityConfig,
    setFullScreen,
    navigation,
    toggleMute,
    sheet,
    setSheet,
    comments,
    cLoading,
    draft,
    setDraft,
    sendComment,
    likeComment,
    deleteComment,
    setReplyTo,
    replyTo,
    deleteCurrentReel,
    setAutoScroll,
    updateReelPreference,
    handleDownload,
    downloadingId,
    updateReelDownloadPreference,
  });
}
