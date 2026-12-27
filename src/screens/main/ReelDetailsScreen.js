import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Image, Pressable, ScrollView, FlatList, ActivityIndicator, StyleSheet, Modal, Alert, Share, Platform, Dimensions } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { Video, ResizeMode } from "expo-av";
import { BlurView } from "expo-blur";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, getSessionToken } from "../../api/client";
import { EP } from "../../api/endpoints";

const CPP_API = "https://utanexa-cpp-api-204j.onrender.com";
const ACTIONS = [
  ["likes", "Like", "heart-outline"],
  ["comments", "Comments", "chatbubble-outline"],
  ["repost", "Reposts", "repeat-outline"],
  ["save", "Saved", "bookmark-outline"],
  ["share", "Shares", "share-social-outline"],
];
const RANGES = [["all", "Since upload"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"]];

function formatVideoTime(ms = 0) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes + ':' + String(seconds).padStart(2, '0');
}

function BarGraph({ points = [] }) {
  const maxValue = Math.max(1, ...points.map(p => Number(p.value) || 0));
  const axisMax = Math.ceil(maxValue / 4) * 4 || 4;
  const ticks = [axisMax, axisMax * 0.75, axisMax * 0.5, axisMax * 0.25, 0];
  if (!points.length) return <Text style={styles.empty}>No recorded activity in this period.</Text>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chartScroll}>
      <View style={styles.chart}>
        <View style={styles.chartAxis}>
          {ticks.map((tick, i) => (
            <Text key={i} style={[styles.axisValue, { bottom: 24 + i * 34 - 6 }]}>{Math.round(tick)}</Text>
          ))}
        </View>
        {[0, 1, 2, 3, 4].map(i => <View key={i} style={[styles.gridLine, { bottom: 24 + i * 34 }]} />)}
        {points.map((point, index) => {
          const value = Number(point.value) || 0;
          const rawDate = String(point.date || "");
          const date = rawDate.length >= 10
            ? new Date(rawDate + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
            : rawDate;
          return (
            <View key={point.date || index} style={styles.barColumn}>
              <Text style={styles.barValue}>{value.toLocaleString("en-IN")}</Text>
              <View style={[styles.bar, { height: Math.max(3, 136 * value / axisMax) }]} />
              <Text style={styles.barLabel}>{date}</Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

export default function ReelDetailsScreen({ route, navigation }) {
  const [post, setPost] = useState(route.params?.reel || {});
  const postId = post.id;
  const reelSequence = route.params?.reels?.length ? route.params.reels : [route.params?.reel || post];
  const [fullScreenIndex, setFullScreenIndex] = useState(() => {
    const startId = route.params?.reel?.id;
    const found = reelSequence.findIndex(item => String(item?.id) === String(startId));
    return found >= 0 ? found : 0;
  });
  const fullScreenHeight = Dimensions.get("window").height;
  const videoListRef = useRef(null);
  const [metric, setMetric] = useState("views");
  const [range, setRange] = useState("all");
  const [analytics, setAnalytics] = useState(null);
  const [viewsCount, setViewsCount] = useState(() => Number(post.views_count ?? post.view_count ?? post.views ?? 0));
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
    requestAnimationFrame(() => performanceRef.current?.measureLayout(
      scrollRef.current,
      (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }),
      () => {}
    ));
  };
  const isOwner = !!(route.params?.isOwner || post.is_owner || post.is_mine);
  const reelMenuItems = [
    ["share-outline", "Share"],
    ...(isOwner ? [["create-outline", "Edit Reel"]] : []),
    ["expand-outline", "View Full Screen"],
    ...(isOwner ? [[disableDownloads ? "lock-open-outline" : "lock-closed-outline", disableDownloads ? "Allow Downloading" : "Turn Off Downloading"]] : []),
    ["download-outline", "Download Reel"],
    ...(isOwner ? [[hideCounts ? "eye-outline" : "eye-off-outline", hideCounts ? "Show Count" : "Hide Count"]] : []),
    ["link-outline", "Copy Link"],
    ...(isOwner ? [["trash-outline", "Delete Reel"]] : []),
  ];

  const getReelLink = () => post.share_url || post.url || videoUri || `https://uxanexapps.vercel.app/reels/${encodeURIComponent(String(postId || ""))}`;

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
        Alert.alert("Download setting", next ? "Downloading is turned off." : "Downloading is allowed.");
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
        Alert.alert("Count visibility", next ? "Reel counts are now hidden." : "Reel counts are now visible.");
        return;
      }
      if (label === "Download Reel") {
        if (!postId || downloading) return;
        if (disableDownloads && !isOwner) throw new Error("The owner has turned off Reel downloads.");
        setDownloading(true);
        const request = await api(EP.reelDownload(postId), { method: "POST" });
        if (!request?.success) throw new Error(request?.detail || "Download request failed.");
        let downloadUrl = request.download_url;
        let filename = request.filename || `utanexa-reel-${postId}.mp4`;
        if (request.status === "pending") {
          if (!request.download_id) throw new Error("Download ID was not returned.");
          let ready = false;
          for (let attempt = 0; attempt < 60; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            const status = await api(EP.reelDownloadStatus(request.download_id));
            if (status.status === "completed" && status.download_url) {
              downloadUrl = status.download_url;
              filename = status.filename || filename;
              ready = true;
              break;
            }
            if (status.status === "failed") throw new Error(status.error || "Reel processing failed.");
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
        Alert.alert("Delete Reel?", "This Reel will be permanently deleted. This cannot be undone.", [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: async () => {
            try {
              await api(EP.reelDelete(postId), { method: "DELETE" });
              navigation.goBack();
            } catch (error) {
              Alert.alert("Delete failed", error.message || "Please try again.");
            }
          }},
        ]);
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
      const response = await fetch(`${CPP_API}/api/reels/${encodeURIComponent(postId)}/analytics?${qs}`, {
        headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Analytics could not be loaded");
      setAnalytics(data);
      const reportedViews = data?.summary?.views ?? data?.views ?? data?.total_views;
      if (reportedViews !== undefined && reportedViews !== null && Number.isFinite(Number(reportedViews))) {
        setViewsCount(Number(reportedViews));
      }
    } catch (e) {
      setError(e.message || "Analytics unavailable");
      setAnalytics(null);
    } finally {
      setLoading(false);
    }
  }, [postId, metric, range]);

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
          headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        });
      } catch (_) { /* View tracking must not block the details page. */ }
    })();
  }, [postId]);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);
  useEffect(() => { if (showComments) loadComments(); }, [showComments, loadComments]);

  const imageUri = post.thumbnail_url || post.poster_url || null;
  const videoUri = post.video_url || post.processed_video_url || null;
  const caption = post.caption || post.title || "Reel";
  const summary = analytics?.summary || {};
  const countFor = key => Number(summary[key] ?? post[`${key}_count`] ?? (key === "likes" ? post.like_count : key === "comments" ? post.comment_count : key === "repost" ? post.repost_count : key === "save" ? post.save_count : key === "share" ? post.share_count : 0) ?? 0).toLocaleString("en-IN");
  const totalViews = Number(viewsCount).toLocaleString("en-IN");

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.headerSide}>
          <Ionicons name="arrow-back" size={23} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Reel Details</Text>
        <Pressable onPress={() => setShowMenu(true)} hitSlop={14} style={styles.headerSide}>
          <View style={styles.menuLines}><View style={styles.menuLineLong} /><View style={styles.menuLineMedium} /><View style={styles.menuLineShort} /></View>
        </Pressable>
      </View>

      <Modal visible={showMenu} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setShowMenu(false)}>
        <View style={styles.menuModalRoot}>
          <Pressable style={styles.menuBackdrop} onPress={() => setShowMenu(false)} />
          <View style={styles.menuPanel}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {reelMenuItems.map(([icon, label]) => (
                <Pressable key={label} style={styles.menuOption} disabled={downloading && label === "Download Reel"} onPress={() => handleReelMenuAction(label)}>
                  <Ionicons name={icon} size={23} color={label === "Delete Reel" ? "#ef6666" : "#eee"} />
                  <Text style={[styles.menuOptionText, label === "Delete Reel" && styles.deleteOptionText]}>{label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.page}>
        <View style={styles.postCard}>
          <View style={styles.reelSummaryRow}>
            <View style={styles.reelMediaColumn}>
              {videoUri ? (
                <Pressable style={styles.videoPreviewFrame} onPress={() => { setShowVideo(true); setVideoPlaying(true); }}>
                  <Video source={{ uri: videoUri }} style={StyleSheet.absoluteFillObject} resizeMode={ResizeMode.COVER} useNativeControls={false} shouldPlay={false} isLooping={false} />
                  <View style={styles.previewPlay}><Ionicons name="play" size={30} color="#111" /></View>
                </Pressable>
              ) : imageUri ? <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" /> : <View style={[styles.photo, styles.noPhoto]}><Ionicons name="videocam-outline" size={30} color="#777" /></View>}
            </View>
            <View style={styles.reelMetaColumn}>
              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>CAPTION</Text>
                <Text style={styles.caption}>{caption}</Text>
              </View>
              <View style={styles.metaDivider} />
              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>UPLOADED</Text>
                <Text style={styles.metaValue}>{post.created_at ? new Date(post.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Date unavailable"}</Text>
              </View>
              <View style={styles.metaDivider} />
              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>VIEWS</Text>
                <Pressable onPress={openViewsGraph} accessibilityRole="button" accessibilityLabel={`Show views graph, ${totalViews} views`} hitSlop={10}><Text style={styles.metaViews}>{totalViews}</Text></Pressable>
              </View>
            </View>
          </View>

          <View style={styles.separator} />
          <View style={styles.actionsRow}>
            {ACTIONS.map(([key, label, icon]) => (
              <Pressable key={key} style={styles.action} onPress={() => {
                if (key === "comments") {
                  setShowComments(true);
                  return;
                }
                setShowComments(false);
                setMetric(key);
              }}>
                <View style={styles.actionTop}>
                  <Ionicons name={icon} size={17} color={metric === key && !showComments ? "#c77dff" : "#bfc2c8"} />
                  <Text style={styles.actionCount}>{countFor(key)}</Text>
                </View>
                <Text style={[styles.actionLabel, metric === key && !showComments && styles.actionLabelActive]} numberOfLines={1}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.separator} />

          {showComments ? (
            <View style={styles.performance}>
              <Text style={styles.sectionTitle}>Comments</Text>
              {commentsLoading ? <ActivityIndicator color="#c77dff" style={{ margin: 22 }} /> :
                comments.length ? comments.map((comment, index) => (
                  <View key={comment.id || index} style={styles.comment}>
                    <Text style={styles.commentUser}>{comment.username || comment.name || comment.user_id || "User"}</Text>
                    <Text style={styles.commentText}>{comment.content || comment.text || ""}</Text>
                    <Text style={styles.commentDate}>{comment.created_at ? new Date(comment.created_at).toLocaleString("en-IN") : ""}</Text>
                  </View>
                )) : <Text style={styles.empty}>No comments yet.</Text>}
            </View>
          ) : (
            <View ref={performanceRef} collapsable={false} style={styles.performance}>
              <View style={styles.performanceHeading}>
                <Text style={styles.sectionTitle}>Reel Performance & {metric === "views" ? "Views" : ACTIONS.find(a => a[0] === metric)?.[1] || "Views"}</Text>
                <Pressable onPress={openViewsGraph} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Show views graph, ${totalViews} views`}><Text style={styles.viewsTotal}>{`Views: ${totalViews}`}</Text></Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeRow}>
                {RANGES.map(([key, label]) => (
                  <Pressable key={key} onPress={() => setRange(key)} style={[styles.rangeChip, range === key && styles.rangeSelected]}>
                    <Text style={[styles.rangeText, range === key && styles.rangeTextSelected]}>{label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              {loading ? <ActivityIndicator color="#c77dff" style={{ margin: 28 }} /> :
                error ? <Text style={styles.error}>{error}</Text> : <BarGraph points={analytics?.graph?.points || []} />}
              <Text style={styles.note}>Showing activity recorded in the database since it was tracked. No historical data is generated.</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {showVideo && (
        <View style={styles.videoOverlay}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { backgroundColor: "rgba(0,0,0,0.94)" }]} />
          <FlatList
            ref={videoListRef}
            style={StyleSheet.absoluteFillObject}
            contentContainerStyle={{ flexGrow: 1 }}
            data={reelSequence}
            extraData={fullScreenIndex}
            keyExtractor={(item, index) => String(item?.id || index)}
            initialScrollIndex={fullScreenIndex}
            initialNumToRender={Math.min(3, reelSequence.length)}
            maxToRenderPerBatch={2}
            updateCellsBatchingPeriod={16}
            windowSize={3}
            removeClippedSubviews={false}
            getItemLayout={(_, index) => ({ length: fullScreenHeight, offset: fullScreenHeight * index, index })}
            onScrollToIndexFailed={({ index }) => {
              setTimeout(() => {
                try { videoListRef.current?.scrollToIndex({ index, animated: false }); } catch (_) {}
              }, 80);
            }}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={fullScreenHeight}
            snapToAlignment="start"
            disableIntervalMomentum
            onMomentumScrollEnd={(event) => {
              const nextIndex = Math.max(0, Math.min(reelSequence.length - 1, Math.round(event.nativeEvent.contentOffset.y / fullScreenHeight)));
              const nextReel = reelSequence[nextIndex];
              if (!nextReel?.id) return;
              setFullScreenIndex(nextIndex);
              setPost(nextReel);
              setViewsCount(Number(nextReel.views_count ?? nextReel.view_count ?? nextReel.views ?? 0));
              setMetric("views");
              setShowComments(false);
              setVideoPosition(0);
              setVideoDuration(0);
              setVideoPlaying(true);
            }}
            renderItem={({ item, index }) => {
              const source = item?.video_url || item?.processed_video_url;
              return (
                <View style={{ height: fullScreenHeight, width: "100%", flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#080808" }}>
                  <View style={[styles.videoPlayer, { height: Math.min(fullScreenHeight * 0.82, 760), width: Math.min(Dimensions.get("window").width * 0.88, (Math.min(fullScreenHeight * 0.82, 760)) * 9 / 16) }]}>
                    {source ? (
                      <Video
                        source={{ uri: source }}
                        style={StyleSheet.absoluteFillObject}
                        resizeMode={videoFit ? ResizeMode.CONTAIN : ResizeMode.COVER}
                        useNativeControls={false}
                        shouldPlay={videoPlaying && index === fullScreenIndex}
                        isLooping={videoLoop}
                        isMuted={videoMuted}
                        rate={videoRate}
                        onPlaybackStatusUpdate={(status) => {
                          if (index === fullScreenIndex && status.isLoaded) {
                            setVideoPosition(status.positionMillis || 0);
                            setVideoDuration(status.durationMillis || 0);
                            if (status.didJustFinish && !videoLoop) setVideoPlaying(false);
                          }
                        }}
                      />
                    ) : <View style={[StyleSheet.absoluteFillObject, { backgroundColor: "#050505", alignItems: "center", justifyContent: "center" }]}><Text style={{ color: "#ddd" }}>Video unavailable</Text></View>}
                    {index === fullScreenIndex && (
                      <>
                        <Pressable style={styles.videoTapSurface} onPress={() => setVideoPlaying(value => !value)} />
                        <View style={styles.playerTopControls}>
                          <Pressable style={styles.playerIconButton} onPress={() => setVideoMuted(value => !value)}>
                            <Ionicons name={videoMuted ? "volume-mute" : "volume-high"} size={22} color="#fff" />
                          </Pressable>
                        </View>
                        <View style={styles.playerBottomControls}>
                          <View style={styles.videoTimeRow}>
                            <Text style={styles.videoTime}>{formatVideoTime(videoPosition)}</Text>
                            <Text style={styles.videoTime}>{formatVideoTime(videoDuration)}</Text>
                          </View>
                        </View>
                      </>
                    )}
                  </View>
                </View>
              );
            }}
          />
          <Pressable style={styles.videoDismiss} onPress={() => {
            videoRef.current?.pauseAsync();
            setVideoPlaying(false);
            setVideoMenuOpen(false);
            setShowVideo(false);
            navigation.setParams({ reel: post });
          }}>
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#090909" },
  header: { height: 54, paddingHorizontal: 17, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerSide: { width: 34, alignItems: "center", justifyContent: "center" },
  menuLines: { width: 24, height: 22, alignItems: "flex-end", justifyContent: "center", gap: 4 },
  menuLineLong: { width: 24, height: 2, borderRadius: 2, backgroundColor: "#fff" },
  menuLineMedium: { width: 17, height: 2, borderRadius: 2, backgroundColor: "#fff" },
  menuLineShort: { width: 12, height: 2, borderRadius: 2, backgroundColor: "#fff" },
  headerTitle: { color: "#fff", fontSize: 17, fontWeight: "600" },
  menuModalRoot: { flex: 1, flexDirection: "row", justifyContent: "flex-end" },
  menuBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.42)" },
  menuPanel: { width: "66%", maxWidth: 320, maxHeight: "72%", alignSelf: "flex-start", marginTop: 58, marginRight: 12, backgroundColor: "rgba(31,31,31,0.97)", borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", paddingHorizontal: 13, paddingTop: 6, paddingBottom: 6, elevation: 18, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 14 },
  menuOption: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 1, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.10)" },
  menuOptionText: { color: "#f1f1f1", fontSize: 15, fontWeight: "500", flex: 1, flexShrink: 1 },
  deleteOptionText: { color: "#ff7777" },
  page: { paddingHorizontal: 15, paddingTop: 8, paddingBottom: 34 },
  postCard: { borderWidth: 0, borderColor: "transparent", borderRadius: 20, padding: 15, backgroundColor: "#111" },
  reelSummaryRow: { flexDirection: "row", alignItems: "stretch", gap: 13 },
  reelMediaColumn: { width: "38%" },
  photo: { width: "100%", aspectRatio: 0.52, borderRadius: 12, backgroundColor: "#1b1b1b" },
  videoPreviewFrame: { width: "100%", aspectRatio: 0.52, borderRadius: 12, backgroundColor: "#000", overflow: "hidden", position: "relative" },
  previewPlay: { position: "absolute", alignSelf: "center", top: "43%", width: 58, height: 58, borderRadius: 29, backgroundColor: "rgba(255,255,255,0.86)", alignItems: "center", justifyContent: "center" },
  videoOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 50, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.22)", paddingHorizontal: 18 },
  videoPlayer: { width: "88%", aspectRatio: 9 / 16, maxHeight: "82%", borderRadius: 14, overflow: "hidden", backgroundColor: "#000" },
  playerTopControls: { position: "absolute", top: 10, left: 10, right: 10, zIndex: 3, flexDirection: "row", alignItems: "center", justifyContent: "flex-start" },
  playerIconButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.62)" },
  videoTapSurface: { ...StyleSheet.absoluteFillObject, zIndex: 1, alignItems: "center", justifyContent: "center" },
  centerPlayIcon: { position: "absolute", top: 10, left: 10, width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(0,0,0,0.62)", alignItems: "center", justifyContent: "center" },
  playerBottomControls: { position: "absolute", bottom: 12, left: 12, right: 12, zIndex: 3 },
  videoTimeRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 2 },
  videoTime: { color: "#fff", fontSize: 10, fontVariant: ["tabular-nums"], textShadowColor: "#000", textShadowRadius: 3 },
  videoOptionsMenu: { position: "absolute", top: 56, right: 10, width: 205, zIndex: 5, backgroundColor: "rgba(25,25,25,0.97)", borderRadius: 13, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
  videoOptionsHeading: { color: "#aaa", fontSize: 11, fontWeight: "700", paddingVertical: 6 },
  videoOption: { minHeight: 37, flexDirection: "row", alignItems: "center", gap: 9 },
  videoOptionText: { color: "#fff", fontSize: 12, flex: 1 },
  speedChoices: { flexDirection: "row", gap: 7 },
  speedChoice: { color: "#aaa", fontSize: 11, paddingVertical: 5, paddingHorizontal: 4 },
  speedChoiceActive: { color: "#e0a2ff", fontWeight: "800" },
  videoDismiss: { position: "absolute", top: 18, right: 18, zIndex: 55, width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(20,20,20,0.82)", alignItems: "center", justifyContent: "center" },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  reelMetaColumn: { flex: 1, justifyContent: "space-between", minWidth: 0, paddingVertical: 2 },
  metaBlock: { gap: 5 },
  metaLabel: { color: "#888", fontSize: 9, letterSpacing: 0.8, fontWeight: "700" },
  caption: { color: "#f4f4f4", fontSize: 14, lineHeight: 19, fontWeight: "500" },
  metaValue: { color: "#c7c7c7", fontSize: 11, lineHeight: 15 },
  metaViews: { color: "#fff", fontSize: 23, lineHeight: 28, fontWeight: "700" },
  metaDivider: { height: 1, backgroundColor: "#303030", marginVertical: 7 },
  separator: { height: 1, backgroundColor: "#343434", marginVertical: 13 },
  actionsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  action: { flex: 1, alignItems: "center", minWidth: 0, paddingVertical: 2 },
  actionTop: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  actionCount: { color: "#e5e5e5", fontSize: 11, fontWeight: "600" },
  actionLabel: { color: "#bfc2c8", fontSize: 10, marginTop: 4 },
  actionLabelActive: { color: "#d49aff" },
  performance: { paddingTop: 4 },
  performanceHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 15 },
  sectionTitle: { color: "#f3f3f3", fontSize: 16, fontWeight: "700", flexShrink: 1 },
  viewsTotal: { color: "#aaa", fontSize: 12, marginLeft: 8 },
  rangeRow: { flexGrow: 0, marginBottom: 10 },
  rangeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: "#222", marginRight: 7 },
  rangeSelected: { backgroundColor: "#49315a" },
  rangeText: { color: "#aaa", fontSize: 11 },
  rangeTextSelected: { color: "#f0d8ff" },
  chartScroll: { paddingTop: 8, paddingBottom: 2 },
  chart: { minHeight: 190, flexDirection: "row", alignItems: "flex-end", paddingLeft: 38, paddingRight: 4, paddingBottom: 24, position: "relative" },
  chartAxis: { position: "absolute", left: 0, top: 0, bottom: 24, width: 32, zIndex: 2 },
  axisValue: { position: "absolute", left: 0, color: "#aaa", fontSize: 9, fontVariant: ["tabular-nums"] },
  gridLine: { position: "absolute", left: 0, right: 0, height: 1, backgroundColor: "#303030" },
  barColumn: { width: 31, height: 166, marginRight: 9, alignItems: "center", justifyContent: "flex-end" },
  barValue: { color: "#e2e2e2", fontSize: 9, marginBottom: 4, fontVariant: ["tabular-nums"] },
  bar: { width: 17, backgroundColor: "#bd69ed", borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barLabel: { color: "#b5b5b5", fontSize: 9, marginTop: 7, position: "absolute", bottom: -20, textAlign: "center", width: 42 },
  empty: { color: "#929292", fontSize: 12, paddingVertical: 20 },
  note: { color: "#777", fontSize: 10, lineHeight: 15, marginTop: 10 },
  error: { color: "#ff9292", fontSize: 12, paddingVertical: 16 },
  comment: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#292929" },
  commentUser: { color: "#eee", fontWeight: "700", fontSize: 13 },
  commentText: { color: "#ddd", fontSize: 13, marginTop: 4 },
  commentDate: { color: "#888", fontSize: 10, marginTop: 5 },
});
