import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Share, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { api, getSessionToken } from "../../api/client";
import { EP } from "../../api/endpoints";
import { CPP_API } from "./reelDetailsScreen/helpers";
import { renderSafe } from "./reelDetailsScreen/renderSafe";

export default function ReelDetailsScreen({ route, navigation }) {
  const [post, setPost] = useState(route.params?.reel || {});
  const postId = post.id;
  const [metric, setMetric] = useState("views");
  const [range, setRange] = useState("all");
  const [analytics, setAnalytics] = useState(null);
  const [audienceAnalytics, setAudienceAnalytics] = useState(null);
  const [audienceLoading, setAudienceLoading] = useState(false);
  const [viewsCount, setViewsCount] = useState(() =>
    Number(post.views_count ?? post.view_count ?? post.views ?? 0),
  );
  useEffect(() => {
    const nextReel = route.params?.reel;
    if (nextReel?.id && String(nextReel.id) !== String(post.id)) setPost(nextReel);
  }, [route.params?.reel?.id]);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showComments, setShowComments] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingReel, setDeletingReel] = useState(false);
  const [hideCounts, setHideCounts] = useState(!!post.hide_counts);
  const [disableDownloads, setDisableDownloads] = useState(!!post.disable_download);
  const [downloading, setDownloading] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoMenuOpen, setVideoMenuOpen] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [videoLoop, setVideoLoop] = useState(true);
  const [videoFit, setVideoFit] = useState(false);
  const [videoRate, setVideoRate] = useState(1);
  const [videoPosition, setVideoPosition] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoTrackWidth, setVideoTrackWidth] = useState(1);
  const videoRef = useRef(null);
  const detailsScrollRef = useRef(null);
  const graphOffset = useRef(0);
  const scrollRef = useRef(null);
  const performanceRef = useRef(null);
  const openViewsGraph = () => {
    setShowComments(false);
    setMetric("views");
    requestAnimationFrame(() =>
      performanceRef.current?.measureLayout(
        scrollRef.current,
        (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }),
        () => {},
      ),
    );
  };
  const isOwner = !!(route.params?.isOwner || post.is_owner || post.is_mine);
  const reelMenuItems = [
    ["share-outline", "Share"],
    ...(isOwner ? [["create-outline", "Edit Reel"]] : []),
    ["expand-outline", "View Full Screen"],
    ...(isOwner
      ? [
          [
            disableDownloads ? "lock-open-outline" : "lock-closed-outline",
            disableDownloads ? "Allow Downloading" : "Turn Off Downloading",
          ],
        ]
      : []),
    ["download-outline", "Download Reel"],
    ...(isOwner
      ? [[hideCounts ? "eye-outline" : "eye-off-outline", hideCounts ? "Show Count" : "Hide Count"]]
      : []),
    ["link-outline", "Copy Link"],
    ...(isOwner ? [["trash-outline", "Delete Reel"]] : []),
  ];

  const getReelLink = () =>
    post.share_url ||
    post.url ||
    videoUri ||
    `https://uxanexapps.vercel.app/reels/${encodeURIComponent(String(postId || ""))}`;

  const handleReelMenuAction = async (label) => {
    setShowMenu(false);
    try {
      if (label === "Share") {
        await Share.share({ message: `Check out this Reel on UtaNexa: ${getReelLink()}` });
        return;
      }
      if (label === "Copy Link") {
        await Clipboard.setStringAsync(getReelLink());
        Alert.alert("Copied", "Reel link copied.");
        return;
      }
      if (label === "View Full Screen") {
        if (!videoUri) {
          Alert.alert("Unavailable", "This Reel has no playable video.");
          return;
        }
        setShowVideo(true);
        setVideoPlaying(true);
        return;
      }
      if (label === "Edit Reel") {
        if (!isOwner) throw new Error("Only the Reel owner can edit this Reel.");
        navigation.navigate("MyReelEditor", { reel: post });
        return;
      }
      if (label === "Turn Off Downloading" || label === "Allow Downloading") {
        if (!isOwner) throw new Error("Only the Reel owner can change this setting.");
        const next = !disableDownloads;
        const data = await api(EP.reelDownloadPreference(postId), {
          method: "PATCH",
          body: { disable_download: next },
        });
        if (!data?.success) throw new Error("Download setting could not be saved.");
        setDisableDownloads(!!data.disable_download);
        Alert.alert(
          "Download setting",
          next ? "Downloading is turned off." : "Downloading is allowed.",
        );
        return;
      }
      if (label === "Hide Count" || label === "Show Count") {
        if (!isOwner) throw new Error("Only the Reel owner can change count visibility.");
        const next = !hideCounts;
        const data = await api(EP.reelPreferences, {
          method: "PATCH",
          body: { hide_reel_counts: next },
        });
        if (!data?.success) throw new Error("Count visibility could not be saved.");
        setHideCounts(next);
        Alert.alert(
          "Count visibility",
          next ? "Reel counts are now hidden." : "Reel counts are now visible.",
        );
        return;
      }
      if (label === "Download Reel") {
        if (!postId || downloading) return;
        if (disableDownloads && !isOwner)
          throw new Error("The owner has turned off Reel downloads.");
        setDownloading(true);
        const request = await api(EP.reelDownload(postId), { method: "POST" });
        if (!request?.success) throw new Error(request?.detail || "Download request failed.");
        let downloadUrl = request.download_url;
        let filename = request.filename || `utanexa-reel-${postId}.mp4`;
        if (request.status === "pending") {
          if (!request.download_id) throw new Error("Download ID was not returned.");
          let ready = false;
          for (let attempt = 0; attempt < 60; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
            const status = await api(EP.reelDownloadStatus(request.download_id));
            if (status.status === "completed" && status.download_url) {
              downloadUrl = status.download_url;
              filename = status.filename || filename;
              ready = true;
              break;
            }
            if (status.status === "failed")
              throw new Error(status.error || "Reel processing failed.");
          }
          if (!ready) throw new Error("Download is taking longer than expected. Please try again.");
        }
        if (!downloadUrl) throw new Error("Download URL was not received.");
        if (Platform.OS === "web") {
          const response = await fetch(downloadUrl);
          if (!response.ok) throw new Error("Could not download Reel.");
          const blob = await response.blob();
          const blobUrl = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = blobUrl;
          anchor.download = filename;
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
        } else {
          const permission = await MediaLibrary.requestPermissionsAsync();
          if (!permission.granted) throw new Error("Allow gallery access to save the Reel.");
          const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
          if (!directory) throw new Error("Device storage is unavailable.");
          const result = await FileSystem.downloadAsync(downloadUrl, `${directory}${filename}`);
          if (result.status !== 200) throw new Error("Reel download failed.");
          const asset = await MediaLibrary.createAssetAsync(result.uri);
          await MediaLibrary.createAlbumAsync("UtaNexa", asset, false).catch(async () => {
            const album = await MediaLibrary.getAlbumAsync("UtaNexa");
            if (album) await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
          });
        }
        Alert.alert("Download complete", "Reel saved successfully.");
        return;
      }
      if (label === "Delete Reel") {
        if (!isOwner) throw new Error("Only the Reel owner can delete this Reel.");
        if (!postId) throw new Error("Reel ID is missing. This Reel cannot be deleted.");
        setShowDeleteConfirm(true);
      }
    } catch (error) {
      Alert.alert("Reel action failed", error?.message || "Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const loadAnalytics = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError("");
    try {
      const token = await getSessionToken();
      const qs = new URLSearchParams({ metric, range });
      const response = await fetch(
        `${CPP_API}/api/reels/${encodeURIComponent(postId)}/analytics?${qs}`,
        {
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Analytics could not be loaded");
      setAnalytics(data);
      const reportedViews = data?.summary?.views ?? data?.views ?? data?.total_views;
      if (
        reportedViews !== undefined &&
        reportedViews !== null &&
        Number.isFinite(Number(reportedViews))
      ) {
        setViewsCount(Number(reportedViews));
      }
    } catch (e) {
      setError(e.message || "Analytics unavailable");
      setAnalytics(null);
    } finally {
      setLoading(false);
    }
  }, [postId, metric, range]);

  const loadAudienceAnalytics = useCallback(async () => {
    if (!postId || !isOwner) {
      setAudienceAnalytics(null);
      return;
    }
    setAudienceLoading(true);
    try {
      const token = await getSessionToken();
      const response = await fetch(
        `${CPP_API}/api/reels/${encodeURIComponent(String(postId))}/audience`,
        {
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Audience analytics unavailable");
      setAudienceAnalytics(data);
    } catch (_) {
      setAudienceAnalytics(null);
    } finally {
      setAudienceLoading(false);
    }
  }, [postId, isOwner]);

  const loadComments = useCallback(async () => {
    if (!postId) return;
    setCommentsLoading(true);
    try {
      const data = await api(`/api/reels/${postId}/comments`);
      setComments(Array.isArray(data.comments) ? data.comments : Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message || "Comments could not be loaded");
    } finally {
      setCommentsLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    (async () => {
      try {
        const token = await getSessionToken();
        await fetch(`${CPP_API}/api/reels/${encodeURIComponent(postId)}/view`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
      } catch (_) {
        /* View tracking must not block the details page. */
      }
    })();
  }, [postId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);
  useEffect(() => {
    loadAudienceAnalytics();
  }, [loadAudienceAnalytics]);
  useEffect(() => {
    if (showComments) loadComments();
  }, [showComments, loadComments]);

  const imageUri = post.thumbnail_url || post.poster_url || null;
  const videoUri = post.video_url || post.processed_video_url || null;
  const caption = post.caption || post.title || "Reel";
  const summary = analytics?.summary || {};
  const countFor = (key) =>
    Number(
      summary[key] ??
        post[`${key}_count`] ??
        (key === "likes"
          ? post.like_count
          : key === "comments"
            ? post.comment_count
            : key === "repost"
              ? post.repost_count
              : key === "save"
                ? post.save_count
                : key === "share"
                  ? post.share_count
                  : 0) ??
        0,
    ).toLocaleString("en-IN");
  const totalViews = Number(viewsCount).toLocaleString("en-IN");

  return renderSafe({
    navigation,
    setShowMenu,
    showMenu,
    reelMenuItems,
    downloading,
    handleReelMenuAction,
    showDeleteConfirm,
    deletingReel,
    setShowDeleteConfirm,
    setDeletingReel,
    postId,
    scrollRef,
    videoUri,
    setShowVideo,
    setVideoPlaying,
    imageUri,
    caption,
    post,
    openViewsGraph,
    totalViews,
    setShowComments,
    setMetric,
    metric,
    showComments,
    countFor,
    commentsLoading,
    comments,
    performanceRef,
    setRange,
    range,
    loading,
    error,
    analytics,
    audienceAnalytics,
    audienceLoading,
    isOwner,
    showVideo,
    videoRef,
    videoFit,
    videoPlaying,
    videoLoop,
    videoMuted,
    videoRate,
    setVideoPosition,
    setVideoDuration,
    setVideoMuted,
    videoPosition,
    videoDuration,
    setVideoMenuOpen,
  });
}
