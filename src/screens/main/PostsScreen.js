import { useCallback, useRef, useState } from "react";
import { View, Text, Pressable, FlatList, ActivityIndicator, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import PostSkeleton from "./PostSkeleton";
import { getPosts, getPostId, isLiked, getLikes } from "./postsScreen/helpers";
import { PostsHeader } from "./postsScreen/PostsHeader";
import { PostCard } from "./postsScreen/PostCard";

export default function PostsScreen({ navigation }) {
  const [posts, setPosts] = useState([]);
  const [activeFeed, setActiveFeed] = useState("for_you");
  const [loading, setLoading] = useState(true);
  const [likingId, setLikingId] = useState(null);
  const [interactionBusy, setInteractionBusy] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [nextOffset, setNextOffset] = useState(0);
  const [error, setError] = useState("");
  const [visibleId, setVisibleId] = useState(); // undefined: the list has not reported yet
  const focused = useIsFocused();

  // The post that is mostly on screen plays its song. FlatList needs stable values here.
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60, minimumViewTime: 200 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    const first = viewableItems[0];
    setVisibleId(first ? String(getPostId(first.item)) : null);
  }).current;

  // Web reports visible items only after a scroll, so start with the first post.
  const activeId = visibleId === undefined ? String(getPostId(posts[0])) : visibleId;

  const updatePost = (id, changes) =>
    setPosts((current) =>
      current.map((item) =>
        String(getPostId(item)) === String(id) ? { ...item, ...changes(item) } : item,
      ),
    );

  const loadPosts = useCallback(async () => {
    try {
      setError("");
      const list = getPosts(await api(`${EP.postsFeed}?feed_type=${activeFeed}&limit=30&offset=0`));
      list.forEach((post) => {});
      setPosts(list);
      setNextOffset(list.length);
      setHasMore(list.length === 30);
    } catch (err) {
      setError(err?.message || "Unable to load posts.");
    } finally {
      setLoading(false);
    }
  }, [activeFeed]);

  const loadMorePosts = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const list = getPosts(
        await api(`${EP.postsFeed}?feed_type=${activeFeed}&limit=30&offset=${nextOffset}`),
      );
      setPosts((current) => {
        const seen = new Set(current.map((post) => String(getPostId(post))));
        return [...current, ...list.filter((post) => !seen.has(String(getPostId(post))))];
      });
      setNextOffset((current) => current + list.length);
      setHasMore(list.length === 30);
    } catch (err) {
      Alert.alert("Couldn't load more posts", err?.message || "Please try again.");
    } finally {
      setLoadingMore(false);
    }
  }, [activeFeed, hasMore, loadingMore, nextOffset]);

  useFocusEffect(
    useCallback(() => {
      loadPosts();
    }, [loadPosts]),
  );

  const changeFeed = (feed) => {
    if (feed === activeFeed) return;
    setActiveFeed(feed);
    setPosts([]);
    setVisibleId(undefined);
    setNextOffset(0);
    setHasMore(true);
    setLoading(true);
  };

  const handleLike = useCallback(
    async (post) => {
      const id = getPostId(post);
      if (!id || likingId) return;
      setLikingId(id);
      const wasLiked = isLiked(post);
      const oldCount = getLikes(post);
      const newCount = Math.max(0, oldCount + (wasLiked ? -1 : 1));
      const setLike = (liked, count) =>
        updatePost(id, () => ({ is_liked: liked, like_count: count, likes_count: count }));
      setLike(!wasLiked, newCount);
      try {
        const result = await api(EP.postLike(id), { method: "POST" });
        setLike(
          result?.is_liked ?? !wasLiked,
          result?.likes_count ?? result?.like_count ?? newCount,
        );
      } catch (err) {
        setLike(wasLiked, oldCount);
        Alert.alert("Like failed", err?.message || "Please try again.");
      } finally {
        setLikingId(null);
      }
    },
    [likingId],
  );

  const handlePostAction = useCallback(
    async (post, action) => {
      const id = getPostId(post);
      if (!id || interactionBusy) return;
      const field = action === "save" ? "is_saved" : "is_reposted";
      const previous = Boolean(post?.[field]);
      const countField = action === "save" ? "save_count" : "repost_count";
      const previousCount = Number(
        action === "save"
          ? post?.save_count ?? post?.saved_count ?? 0
          : post?.repost_count ?? 0,
      );
      setInteractionBusy(`${action}-${id}`);
      if (action !== "share") {
        updatePost(id, () => ({
          [field]: !previous,
          [countField]: Math.max(0, previousCount + (previous ? -1 : 1)),
          ...(action === "save" ? { saved_count: Math.max(0, previousCount + (previous ? -1 : 1)) } : {}),
        }));
      }
      try {
        const result = await api(EP.postInteraction(id, action), { method: "POST" });
        if (action !== "share") {
          const active = Boolean(result?.active);
          const count = Math.max(0, previousCount + (active === previous ? 0 : active ? 1 : -1));
          updatePost(id, () => ({
            [field]: active,
            [countField]: result?.[countField] ?? count,
            ...(action === "save" ? { saved_count: result?.save_count ?? count } : {}),
          }));
        } else if (result?.created) {
          updatePost(id, (item) => ({ share_count: Number(item?.share_count ?? 0) + 1 }));
        }
      } catch (err) {
        if (action !== "share") {
          updatePost(id, () => ({
            [field]: previous,
            [countField]: previousCount,
            ...(action === "save" ? { saved_count: previousCount } : {}),
          }));
        }
        Alert.alert("Post action failed", err?.message || "Please try again.");
      } finally {
        setInteractionBusy(null);
      }
    },
    [interactionBusy],
  );

  const handleRecommendationFeedback = useCallback(async (post, feedback) => {
    const id = getPostId(post);
    if (!id) return;
    const previous = post?.recommendation_feedback ?? null;
    updatePost(id, () => ({ recommendation_feedback: feedback === "none" ? null : feedback }));
    try {
      await api(EP.postRecommendationFeedback(id), { method: "POST", body: { feedback } });
      if (feedback !== "not_interested") return;
      setPosts((current) => current.filter((item) => String(getPostId(item)) !== String(id)));
      Alert.alert("Post hidden", "You can undo this preference now.", [
        {
          text: "Undo",
          onPress: async () => {
            try {
              await api(EP.postRecommendationFeedback(id), {
                method: "POST",
                body: { feedback: previous || "none" },
              });
              setPosts((current) => [
                { ...post, recommendation_feedback: previous },
                ...current.filter((item) => String(getPostId(item)) !== String(id)),
              ]);
            } catch (undoError) {
              Alert.alert("Undo failed", undoError?.message || "Please try again.");
            }
          },
        },
        { text: "OK", style: "cancel" },
      ]);
    } catch (err) {
      updatePost(id, () => ({ recommendation_feedback: previous }));
      Alert.alert("Preference not saved", err?.message || "Please try again.");
    }
  }, []);

  const handlePostReport = useCallback(async (post, reason) => {
    const id = getPostId(post);
    if (!id) return;
    try {
      await api(EP.postReport(id), { method: "POST", body: { reason, description: "" } });
      Alert.alert("Report submitted", "Thank you. Our team will review this post.");
    } catch (err) {
      Alert.alert("Could not report", err?.message || "Please try again.");
    }
  }, []);

  const renderPost = useCallback(
    ({ item }) => (
      <PostCard
        post={item}
        navigation={navigation}
        onLike={handleLike}
        onSave={(post) => handlePostAction(post, "save")}
        onRepost={(post) => handlePostAction(post, "repost")}
        onShare={(post) => handlePostAction(post, "share")}
        onFeedback={handleRecommendationFeedback}
        onReport={handlePostReport}
        liking={String(likingId) === String(getPostId(item))}
        interactionBusy={interactionBusy}
        active={focused && activeId === String(getPostId(item))}
      />
    ),
    [
      navigation,
      handleLike,
      handlePostAction,
      handleRecommendationFeedback,
      handlePostReport,
      likingId,
      interactionBusy,
      focused,
      activeId,
    ],
  );

  const createPost = () => navigation.navigate("CreateCamera", { mode: "post" });

  return (
    <SafeAreaView
      className="flex-1 bg-[#05070B]"
      style={{ backgroundColor: "#05070B" }}
      edges={["top"]}
    >
      <PostsHeader activeFeed={activeFeed} onChangeFeed={changeFeed} onCreate={createPost} />

      {loading && !posts.length ? (
        <PostSkeleton />
      ) : error && !posts.length ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="cloud-offline-outline" size={45} color="#7C8493" />
          <Text className="text-white font-bold text-lg mt-4">Couldn't load posts</Text>
          <Text className="text-[#929BAA] text-center text-sm mt-2">{error}</Text>
          <Pressable onPress={loadPosts} className="mt-5 px-6 py-3 rounded-full bg-[#8B5CF6]">
            <Text className="text-white font-bold">Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item, index) => String(getPostId(item) ?? index)}
          renderItem={renderPost}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged}
          onEndReached={loadMorePosts}
          onEndReachedThreshold={0.5}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: 12,
            paddingBottom: 35,
            flexGrow: posts.length ? 0 : 1,
          }}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color="#FFFFFF" style={{ paddingVertical: 18 }} />
            ) : null
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-8 py-20">
              <View className="w-20 h-20 rounded-full bg-white/[0.05] items-center justify-center">
                <Ionicons name="images-outline" size={35} color="#1685FF" />
              </View>
              <Text className="text-white text-xl font-extrabold mt-5">No posts yet</Text>
              <Text className="text-[#929BAA] text-center text-sm mt-2 leading-5">
                Share your first photo and let your UtaNexa community see it.
              </Text>
              <Pressable onPress={createPost} className="mt-6 px-6 py-3 rounded-full bg-[#1685FF]">
                <Text className="text-white font-bold">Create your first post</Text>
              </Pressable>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
