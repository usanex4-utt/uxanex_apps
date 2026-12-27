import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Image, Pressable, ScrollView, ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, getSessionToken } from "../../api/client";

const CPP_API = "https://utanexa-cpp-api-204j.onrender.com";
const ACTIONS = [
  ["likes", "Like", "heart-outline"],
  ["comments", "Comments", "chatbubble-outline"],
  ["repost", "Reposts", "repeat-outline"],
  ["save", "Saved", "bookmark-outline"],
  ["share", "Shares", "share-social-outline"],
];
const RANGES = [["all", "Since upload"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"]];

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
            <Text key={i} style={[styles.axisValue, { bottom: 24 + i * 34 - 6 }]}>{Math.round(tick).toLocaleString("en-IN")}</Text>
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

export default function PostDetailsScreen({ route, navigation }) {
  const post = route.params?.post || {};
  const postId = post.id;
  const [metric, setMetric] = useState("views");
  const [range, setRange] = useState("all");
  const [analytics, setAnalytics] = useState(null);
  const [viewsCount, setViewsCount] = useState(() => Number(post.views_count ?? post.view_count ?? post.views ?? 0));
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showComments, setShowComments] = useState(false);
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

  const loadAnalytics = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError("");
    try {
      const token = await getSessionToken();
      const qs = new URLSearchParams({ metric, range });
      const response = await fetch(`${CPP_API}/api/posts/${encodeURIComponent(postId)}/analytics?${qs}`, {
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
      const data = await api(`/api/posts/${postId}/comments`);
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
        await fetch(`${CPP_API}/api/posts/${encodeURIComponent(postId)}/view`, {
          method: "POST",
          headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        });
      } catch (_) { /* View tracking must not block the details page. */ }
    })();
  }, [postId]);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);
  useEffect(() => { if (showComments) loadComments(); }, [showComments, loadComments]);

  const imageUri = post.media_url || post.media?.[0]?.url || post.image_url;
  const caption = post.title || post.caption || post.content || "Post";
  const summary = analytics?.summary || {};
  const countFor = key => Number(summary[key] ?? post[`${key}_count`] ?? (key === "likes" ? post.like_count : key === "comments" ? post.comment_count : 0) ?? 0).toLocaleString("en-IN");
  const totalViews = Number(viewsCount).toLocaleString("en-IN");

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.headerSide}>
          <Ionicons name="arrow-back" size={23} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Post Details</Text>
        <Pressable onPress={() => {}} hitSlop={10} style={styles.headerSide}>
          <View style={styles.menuLines}><View style={styles.menuLineLong} /><View style={styles.menuLineMedium} /><View style={styles.menuLineShort} /></View>
        </Pressable>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.page}>
        <View style={styles.postCard}>
          {imageUri ? <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" /> : <View style={[styles.photo, styles.noPhoto]}><Ionicons name="image-outline" size={38} color="#777" /></View>}

          <Text style={styles.caption}>{caption}</Text>
          <Text style={styles.uploaded}>Uploaded: {post.created_at ? new Date(post.created_at).toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" }) : "Date unavailable"}</Text>
          <Pressable onPress={openViewsGraph} accessibilityRole="button" accessibilityLabel={`Show views graph, ${totalViews} views`} style={styles.postViewsTap}>
            <Text style={styles.metaViews}>VIEWS  {totalViews}</Text>
          </Pressable>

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
                <Text style={styles.sectionTitle}>Post Performance & {metric === "views" ? "Views" : ACTIONS.find(a => a[0] === metric)?.[1] || "Views"}</Text>
                <Pressable onPress={metric === "views" ? openViewsGraph : undefined} disabled={metric !== "views"} hitSlop={8}><Text style={styles.viewsTotal}>{metric === "views" ? `Views: ${totalViews}` : countFor(metric)}</Text></Pressable>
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
  page: { paddingHorizontal: 15, paddingTop: 8, paddingBottom: 34 },
  postCard: { borderWidth: 0, borderColor: "transparent", borderRadius: 20, padding: 15, backgroundColor: "#111" },
  photo: { width: "100%", aspectRatio: 1.14, borderRadius: 15, backgroundColor: "#1b1b1b" },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  caption: { color: "#f4f4f4", fontSize: 16, lineHeight: 22, marginTop: 15, fontWeight: "500" },
  uploaded: { color: "#999", fontSize: 13, marginTop: 9, marginBottom: 15 },
  viewsTap: { alignSelf: "flex-start", paddingVertical: 5, paddingRight: 18 },
  metaLabel: { color: "#888", fontSize: 10, letterSpacing: 0.8, fontWeight: "700" },
  metaViews: { color: "#fff", fontSize: 23, lineHeight: 28, fontWeight: "700" },
  postViewsTap: { alignSelf: "flex-start", paddingVertical: 5, marginBottom: 4 },
  metaViews: { color: "#fff", fontSize: 21, lineHeight: 27, fontWeight: "700" },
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
