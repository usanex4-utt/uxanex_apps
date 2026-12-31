import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Image, Pressable, ScrollView, ActivityIndicator, Modal, Share, Alert, TextInput } from "react-native";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import Marquee from "../../components/music/Marquee";
import MuteButton from "../../components/music/MuteButton";
import { usePostMusic } from "../../components/music/usePostMusic";
import { api, getSessionToken } from "../../api/client";
import { EP } from "../../api/endpoints";
import { CPP_API, ACTIONS, RANGES } from "./postDetailsScreen/helpers";
import { BarGraph } from "./postDetailsScreen/BarGraph";
import { styles } from "./postDetailsScreen/styles";
import { styles as reelMenuStyles } from "./reelDetailsScreen/styles";

export default function PostDetailsScreen({ route, navigation }) {
  const post = route.params?.post || {};
  const postId = post.id;
  const focused = useIsFocused();
  const { track, muted, toggleMute } = usePostMusic(postId, focused);
  const [metric, setMetric] = useState("views");
  const [range, setRange] = useState("all");
  const [analytics, setAnalytics] = useState(null);
  const [viewsCount, setViewsCount] = useState(() =>
    Number(post.views_count ?? post.view_count ?? post.views ?? 0),
  );
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showComments, setShowComments] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showFullScreen, setShowFullScreen] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editCaption, setEditCaption] = useState(String(post.title || post.caption || post.content || ""));
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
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

  const loadAnalytics = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError("");
    try {
      const token = await getSessionToken();
      const qs = new URLSearchParams({ metric, range });
      const response = await fetch(
        `${CPP_API}/api/posts/${encodeURIComponent(postId)}/analytics?${qs}`,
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
    if (showComments) loadComments();
  }, [showComments, loadComments]);

  const imageUri = post.media_url || post.media?.[0]?.url || post.image_url;
  const caption = post.title || post.caption || post.content || "Post";
  const summary = analytics?.summary || {};
  const countFor = (key) =>
    Number(
      summary[key] ??
        post[`${key}_count`] ??
        (key === "likes" ? post.like_count : key === "comments" ? post.comment_count : 0) ??
        0,
    ).toLocaleString("en-IN");
  const totalViews = Number(viewsCount).toLocaleString("en-IN");
  const postLink =
    post.share_url ||
    post.url ||
    `https://uxanexapps.vercel.app/posts/${encodeURIComponent(String(postId || ""))}`;
  const handlePostMenuAction = async (label) => {
    setShowMenu(false);
    try {
      if (label === "Share Post") {
        await Share.share({ message: `Check out this post on UtaNexa: ${postLink}` });
      } else if (label === "Copy Link") {
        await Clipboard.setStringAsync(postLink);
        Alert.alert("Copied", "Post link copied.");
      } else if (label === "Edit") {
        setEditCaption(String(post.title || post.caption || post.content || ""));
        setShowEdit(true);
      } else if (label === "Full screen") {
        setShowFullScreen(true);
      } else if (label === "Delete") {
        if (!postId) throw new Error("Post ID is missing.");
        setShowDeleteConfirm(true);
      }
    } catch (e) {
      Alert.alert("Post action failed", e?.message || "Please try again.");
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.headerSide}>
          <Ionicons name="arrow-back" size={23} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Post Details</Text>
        <Pressable onPress={() => setShowMenu(true)} hitSlop={14} style={styles.headerSide}>
          <View style={styles.menuLines}>
            <View style={styles.menuLineLong} />
            <View style={styles.menuLineMedium} />
            <View style={styles.menuLineShort} />
          </View>
        </Pressable>
      </View>


      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowMenu(false)}
      >
        <View style={reelMenuStyles.menuModalRoot}>
          <Pressable style={reelMenuStyles.menuBackdrop} onPress={() => setShowMenu(false)} />
          <View style={reelMenuStyles.menuPanel}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                ["create-outline", "Edit"],
                ["expand-outline", "Full screen"],
                ["share-outline", "Share Post"],
                ["link-outline", "Copy Link"],
                ["trash-outline", "Delete"],
              ].map(([icon, label]) => (
                <Pressable
                  key={label}
                  style={reelMenuStyles.menuOption}
                  onPress={() => handlePostMenuAction(label)}
                >
                  <Ionicons name={icon} size={23} color={label === "Delete" ? "#ef6666" : "#eee"} />
                  <Text style={[reelMenuStyles.menuOptionText, label === "Delete" && reelMenuStyles.deleteOptionText]}>{label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showFullScreen} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setShowFullScreen(false)}>
        <View style={{ flex: 1, backgroundColor: "#000", justifyContent: "center" }}>
          {imageUri ? <Image source={{ uri: imageUri }} style={{ width: "100%", height: "100%" }} resizeMode="contain" /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#aaa" }}>Photo unavailable</Text></View>}
          <Pressable onPress={() => setShowFullScreen(false)} style={{ position: "absolute", top: 44, right: 18, width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(30,30,30,0.8)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="close" size={26} color="#fff" />
          </Pressable>
        </View>
      </Modal>
      <Modal visible={showEdit} transparent animationType="fade" statusBarTranslucent onRequestClose={() => !savingEdit && setShowEdit(false)}>
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24, backgroundColor: "rgba(0,0,0,0.65)" }}>
          <View style={{ backgroundColor: "#1b1b1b", borderRadius: 18, padding: 18 }}>
            <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700", marginBottom: 12 }}>Edit Post</Text>
            <TextInput value={editCaption} onChangeText={setEditCaption} editable={!savingEdit} multiline maxLength={5000} placeholder="Write a caption…" placeholderTextColor="#888" textAlignVertical="top" style={{ minHeight: 120, color: "#fff", backgroundColor: "#282828", borderRadius: 12, padding: 12 }} />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 12, marginTop: 16 }}>
              <Pressable disabled={savingEdit} onPress={() => setShowEdit(false)} style={{ paddingHorizontal: 16, paddingVertical: 11 }}><Text style={{ color: "#ccc", fontWeight: "600" }}>Cancel</Text></Pressable>
              <Pressable disabled={savingEdit} onPress={async () => {
                setSavingEdit(true);
                try {
                  await api(EP.postDelete(postId), { method: "PATCH", body: { caption: editCaption.trim() } });
                  setShowEdit(false);
                  Alert.alert("Saved", "Post caption updated.");
                } catch (error) {
                  Alert.alert("Update failed", error?.message || "Please try again.");
                } finally {
                  setSavingEdit(false);
                }
              }} style={{ paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10, backgroundColor: "#247dfe" }}>
                {savingEdit ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ color: "#fff", fontWeight: "700" }}>Save</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={showDeleteConfirm}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => !deletingPost && setShowDeleteConfirm(false)}
      >
        <View style={reelMenuStyles.deleteConfirmRoot}>
          <Pressable
            style={reelMenuStyles.deleteConfirmBackdrop}
            disabled={deletingPost}
            onPress={() => setShowDeleteConfirm(false)}
          />
          <View style={reelMenuStyles.deleteConfirmCard}>
            <Text style={reelMenuStyles.deleteConfirmTitle}>Delete this Post?</Text>
            <Text style={reelMenuStyles.deleteConfirmMessage}>
              Are you sure you want to permanently delete this Post? This action cannot be undone.
            </Text>
            <View style={reelMenuStyles.deleteConfirmActions}>
              <Pressable
                disabled={deletingPost}
                style={reelMenuStyles.deleteCancelButton}
                onPress={() => setShowDeleteConfirm(false)}
              >
                <Text style={reelMenuStyles.deleteCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={deletingPost}
                style={reelMenuStyles.deleteConfirmButton}
                onPress={async () => {
                  if (deletingPost) return;
                  setDeletingPost(true);
                  try {
                    const result = await api(EP.postDelete(postId), { method: "DELETE" });
                    if (result?.success !== true || result?.deleted !== true) {
                      throw new Error("Server did not confirm post deletion.");
                    }
                    setShowDeleteConfirm(false);
                    navigation.goBack();
                  } catch (error) {
                    Alert.alert("Delete failed", error?.message || "Please try again.");
                  } finally {
                    setDeletingPost(false);
                  }
                }}
              >
                {deletingPost ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={reelMenuStyles.deleteConfirmButtonText}>Delete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.page}>
        <View style={styles.postCard}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={[styles.photo, styles.noPhoto]}>
              <Ionicons name="image-outline" size={38} color="#777" />
            </View>
          )}

          {track && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, marginTop: 10 }}>
              <View style={{ flex: 1 }}>
                <Marquee text={`♫ ${track.title} · ${track.artist}`} style={{ color: "#bfc2c8", fontSize: 12 }} />
              </View>
              <MuteButton muted={muted} onPress={toggleMute} />
            </View>
          )}
          <Text style={styles.caption}>{caption}</Text>
          <Text style={styles.uploaded}>
            Uploaded:{" "}
            {post.created_at
              ? new Date(post.created_at).toLocaleString("en-IN", {
                  dateStyle: "long",
                  timeStyle: "short",
                })
              : "Date unavailable"}
          </Text>
          <Pressable
            onPress={openViewsGraph}
            accessibilityRole="button"
            accessibilityLabel={`Show views graph, ${totalViews} views`}
            style={styles.postViewsTap}
          >
            <Text style={styles.metaViews}>VIEWS {totalViews}</Text>
          </Pressable>

          <View style={styles.separator} />
          <View style={styles.actionsRow}>
            {ACTIONS.map(([key, label, icon]) => (
              <Pressable
                key={key}
                style={styles.action}
                onPress={() => {
                  if (key === "comments") {
                    navigation.navigate("PostComments", { postId, type: "post" });
                    return;
                  }
                  setShowComments(false);
                  setMetric(key);
                }}
              >
                <View style={styles.actionTop}>
                  <Ionicons
                    name={icon}
                    size={17}
                    color={metric === key && !showComments ? "#c77dff" : "#bfc2c8"}
                  />
                  <Text style={styles.actionCount}>{countFor(key)}</Text>
                </View>
                <Text
                  style={[
                    styles.actionLabel,
                    metric === key && !showComments && styles.actionLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.separator} />

          {showComments ? (
            <View style={styles.performance}>
              <Text style={styles.sectionTitle}>Comments</Text>
              {commentsLoading ? (
                <ActivityIndicator color="#c77dff" style={{ margin: 22 }} />
              ) : comments.length ? (
                comments.map((comment, index) => (
                  <View key={comment.id || index} style={styles.comment}>
                    <Text style={styles.commentUser}>
                      {comment.username || comment.name || comment.user_id || "User"}
                    </Text>
                    <Text style={styles.commentText}>{comment.content || comment.text || ""}</Text>
                    <Text style={styles.commentDate}>
                      {comment.created_at
                        ? new Date(comment.created_at).toLocaleString("en-IN")
                        : ""}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.empty}>No comments yet.</Text>
              )}
            </View>
          ) : (
            <View ref={performanceRef} collapsable={false} style={styles.performance}>
              <View style={styles.performanceHeading}>
                <Text style={styles.sectionTitle}>
                  Post Performance &{" "}
                  {metric === "views"
                    ? "Views"
                    : ACTIONS.find((a) => a[0] === metric)?.[1] || "Views"}
                </Text>
                <Pressable
                  onPress={openViewsGraph}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Show views graph, ${totalViews} views`}
                >
                  <Text style={styles.viewsTotal}>{`Views: ${totalViews}`}</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeRow}>
                {RANGES.map(([key, label]) => (
                  <Pressable
                    key={key}
                    onPress={() => setRange(key)}
                    style={[styles.rangeChip, range === key && styles.rangeSelected]}
                  >
                    <Text style={[styles.rangeText, range === key && styles.rangeTextSelected]}>
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              {loading ? (
                <ActivityIndicator color="#c77dff" style={{ margin: 28 }} />
              ) : error ? (
                <Text style={styles.error}>{error}</Text>
              ) : (
                <BarGraph points={analytics?.graph?.points || []} />
              )}
              <Text style={styles.note}>
                Showing activity recorded in the database since it was tracked. No historical data
                is generated.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
