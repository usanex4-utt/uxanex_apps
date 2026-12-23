import React, { useCallback, useState } from "react";
import {
    View, Text, Image, Pressable, FlatList, RefreshControl,
    ActivityIndicator, Share, Alert, useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, absUrl } from "../../api/client";
import { EP } from "../../api/endpoints";
import PostSkeleton from "./PostSkeleton";
const getPosts = (res) => {
    if (Array.isArray(res)) return res;
    return [res?.posts, res?.items, res?.results, res?.feed, res?.data?.posts, res?.data]
        .find(Array.isArray) || [];
};

const normalizeUrl = (value) => {
    if (typeof value !== "string" || !value.trim()) return "";
    const url = value.trim();
    if (/^(data|file|content):/i.test(url)) return url;
    if (url.startsWith("//")) return `https:${url}`.replace(/ /g, "%20");
    if (/^https?:\/\//i.test(url)) return url.replace(/ /g, "%20");
    const path = url.replace(/\\/g, "/");
    try {
        return absUrl(path).replace(/ /g, "%20");
    } catch {
        return path;
    }
};

const pickUrl = (item) =>
    typeof item === "string"
        ? item
        : item?.url || item?.ufsUrl || item?.ufs_url || item?.media_url ||
        item?.file_url || item?.image_url || item?.src;

const getMedia = (post) => {
    const source = post?.media ?? post?.images ?? post?.attachments ?? [];
    let items = (Array.isArray(source) ? source : [])
        .map((item) => {
            const type = String(item?.type || item?.media_type || "").toLowerCase();
            const mime = String(item?.mimeType || item?.mime_type || "").toLowerCase();
            return {
                url: normalizeUrl(pickUrl(item)),
                type: type === "video" || mime.startsWith("video/") ? "video" : "image",
            };
        })
        .filter((item) => item.url);

    if (!items.length) {
        const url = normalizeUrl(post?.media_url || post?.image_url || post?.image || post?.url);
        const isVideo = String(post?.media_type || "").toLowerCase() === "video";
        if (url) items = [{ url, type: isVideo ? "video" : "image" }];
    }

    const seen = new Set();
    return items.filter((item) => !seen.has(item.url) && seen.add(item.url));
};

const getAuthor = (post) => {
    const nested = post?.user || post?.author || post?.owner || post?.creator || {};
    return {
        ...nested,
        id: nested.id ?? post?.user_id,
        user_id: nested.user_id ?? post?.user_id,
        username: nested.username || nested.user_name || post?.username,
        name: nested.name || post?.name,
        profile_photo: nested.profile_photo || post?.profile_photo,
    };
};

const getPostId = (post) => post?.id ?? post?.post_id ?? post?.uuid;

const isLiked = (post) =>
    Boolean(post?.is_liked ?? post?.liked_by_me ?? post?.has_liked ?? false);

const isSaved = (post) => Boolean(post?.is_saved ?? false);
const isReposted = (post) => Boolean(post?.is_reposted ?? false);

const getLikes = (post) =>
    Number(post?.likes_count ?? post?.like_count ?? post?.total_likes ?? 0);

const formatDate = (value) => {
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

function PostMedia({ media }) {
    const { width: screen } = useWindowDimensions();
    // Fixed pixel size: "100%" height can collapse to 0 inside a horizontal list
    const width = screen - 24;
    const height = Math.min(screen * 1.02, 480);
    const [active, setActive] = useState(0);
    const [failed, setFailed] = useState({});

    const renderItem = ({ item }) => (
        <View style={{ width, height }} className="items-center justify-center bg-[#111827]">
            {item.type === "video" ? (
                <View className="items-center">
                    <Ionicons name="videocam" size={48} color="#FFFFFF" />
                    <Text className="text-white text-xs mt-2">Video</Text>
                </View>
            ) : failed[item.url] ? (
                <View className="items-center px-5">
                    <Ionicons name="image-outline" size={42} color="#8792A5" />
                    <Text className="text-[#929BAA] text-xs mt-3">Unable to load image</Text>
                    <Text className="text-[#697386] text-[10px] mt-1" numberOfLines={3}>
                        {item.url}
                    </Text>
                    <Pressable
                        onPress={() => setFailed((old) => ({ ...old, [item.url]: false }))}
                        className="mt-3 px-4 py-2 rounded-full bg-white/10"
                    >
                        <Text className="text-white text-xs">Retry</Text>
                    </Pressable>
                </View>
            ) : (
                <Image
                    source={{ uri: item.url }}
                    style={{ width, height }}
                    resizeMode="cover"
                    onError={(e) => {
                        console.log("[Posts] Image failed:", item.url, e?.nativeEvent?.error);
                        setFailed((old) => ({ ...old, [item.url]: true }));
                    }}
                />
            )}
        </View>
    );

    return (
        <View className="mx-3 rounded-[22px] overflow-hidden bg-[#111827]" style={{ width, height }}>
            {media.length ? (
                <FlatList
                    data={media}
                    horizontal
                    pagingEnabled
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    keyExtractor={(item) => item.url}
                    renderItem={renderItem}
                    extraData={failed}
                    onMomentumScrollEnd={(e) =>
                        setActive(Math.round(e.nativeEvent.contentOffset.x / width))
                    }
                />
            ) : (
                <View className="flex-1 items-center justify-center">
                    <Ionicons name="image-outline" size={45} color="#687386" />
                    <Text className="text-[#929BAA] text-xs mt-2">No image available</Text>
                </View>
            )}

            {media.length > 1 && (
                <>
                    <View className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/65">
                        <Text className="text-white text-[11px] font-bold">
                            {active + 1}/{media.length}
                        </Text>
                    </View>
                    <View className="absolute bottom-3 self-center flex-row gap-1.5">
                        {media.map((item, i) => (
                            <View
                                key={item.url}
                                className={`h-1.5 rounded-full ${active === i ? "w-4 bg-white" : "w-1.5 bg-white/50"}`}
                            />
                        ))}
                    </View>
                </>
            )}
        </View>
    );
}

function PostCard({ post, navigation, onLike, onSave, onRepost, onShare, onFeedback, liking, interactionBusy }) {
    const author = getAuthor(post);
    const username = author.username || author.name || "UtaNexa User";
    const avatar = normalizeUrl(
        author.profile_photo || author.profile_image || author.avatar || author.photo_url
    );
    const caption = post?.caption || post?.content || post?.description || "";
    const comments = Number(
        post?.comments_count ?? post?.comment_count ?? post?.total_comments ?? 0
    );
    const liked = isLiked(post);
    const location = post?.location || post?.place_name || "";
    const date = formatDate(post?.created_at || post?.createdAt);

    const openPostOptions = () => {
        const current = post?.recommendation_feedback;
        const options = [
            { text: current === "interested" ? "Remove Interested" : "Interested", onPress: () => onFeedback(post, current === "interested" ? "none" : "interested") },
            { text: current === "not_interested" ? "Remove Not Interested" : "Not Interested", style: "destructive", onPress: () => onFeedback(post, current === "not_interested" ? "none" : "not_interested") },
            { text: "Cancel", style: "cancel" },
        ];
        Alert.alert("Post preferences", "Help us personalize your Posts feed.", options);
    };

    const sharePost = async () => {
        try {
            const result = await Share.share({
                message: caption
                    ? `${username}: ${caption}`
                    : `Check out this post by ${username} on UtaNexa!`,
            });
            if (result?.action === Share.sharedAction) {
                await onShare(post);
            }
        } catch (error) {
            console.log("Post share error:", error);
        }
    };

    const openComments = () => {
        const id = getPostId(post);
        if (id) navigation.navigate("PostComments", { postId: id });
    };

    const openProfile = () => {
        const userId = author.user_id || author.id;
        if (userId) navigation.navigate("Profile", { userId, user: author });
    };

    return (
        <View className="mb-7">
            <View className="flex-row items-center px-4 mb-3">
                <Pressable
                    onPress={openProfile}
                    className="w-10 h-10 rounded-full overflow-hidden bg-[#202632] border border-white/10 items-center justify-center"
                >
                    {avatar ? (
                        <Image source={{ uri: avatar }} style={{ width: 40, height: 40 }} />
                    ) : (
                        <Ionicons name="person" size={20} color="#AAB3C2" />
                    )}
                </Pressable>
                <View className="flex-1 ml-3">
                    <Text className="text-white font-bold text-[14px]" numberOfLines={1}>
                        {username}
                    </Text>
                    <Text className="text-[#929BAA] text-[11px] mt-0.5">
                        {location || date || "UtaNexa"}
                    </Text>
                </View>
                <Pressable
                    onPress={openPostOptions}
                    className="w-9 h-9 items-center justify-center"
                >
                    <Ionicons name="ellipsis-horizontal" size={22} color="#FFFFFF" />
                </Pressable>
            </View>

            <PostMedia media={getMedia(post)} />

            <View className="flex-row items-center px-4 mt-3">
                <Pressable
                    onPress={() => onLike(post)}
                    disabled={liking}
                    className="flex-row items-center mr-5"
                >
                    <Ionicons
                        name={liked ? "heart" : "heart-outline"}
                        size={25}
                        color={liked ? "#F43F5E" : "#FFFFFF"}
                    />
                    <Text className="text-white text-[12px] ml-1.5">
                        {getLikes(post).toLocaleString("en-IN")}
                    </Text>
                </Pressable>
                <Pressable onPress={openComments} className="flex-row items-center mr-5">
                    <Ionicons name="chatbubble-outline" size={23} color="#FFFFFF" />
                    <Text className="text-white text-[12px] ml-1.5">
                        {comments.toLocaleString("en-IN")}
                    </Text>
                </Pressable>
                <Pressable onPress={sharePost} className="flex-row items-center mr-2">
                    <Ionicons name="paper-plane-outline" size={22} color="#FFFFFF" />
                    <Text className="text-white text-[11px] ml-1">{Number(post?.share_count ?? 0).toLocaleString("en-IN")}</Text>
                </Pressable>
                <Pressable
                    onPress={() => onRepost(post)}
                    disabled={interactionBusy === `repost-${getPostId(post)}`}
                    className="flex-row items-center mr-1"
                >
                    <Ionicons name="repeat-outline" size={22} color={isReposted(post) ? "#22C55E" : "#FFFFFF"} />
                    <Text className="text-white text-[11px] ml-1">{Number(post?.repost_count ?? 0).toLocaleString("en-IN")}</Text>
                </Pressable>
                <View className="flex-1" />
                <Pressable
                    onPress={() => onSave(post)}
                    disabled={interactionBusy === `save-${getPostId(post)}`}
                    className="w-9 h-9 items-center justify-center"
                >
                    <Ionicons name={isSaved(post) ? "bookmark" : "bookmark-outline"} size={22} color={isSaved(post) ? "#FBBF24" : "#FFFFFF"} />
                </Pressable>
                <Ionicons name="globe-outline" size={20} color="#929BAA" />
            </View>

            {!!caption && (
                <Text className="text-white text-[13px] leading-[20px] px-4 mt-2" numberOfLines={4}>
                    <Text className="font-bold">{username} </Text>
                    {caption}
                </Text>
            )}
            {!!date && (
                <Text className="text-[#697386] text-[10px] px-4 mt-2">{date.toUpperCase()}</Text>
            )}
        </View>
    );
}

export default function PostsScreen({ navigation }) {
    const [posts, setPosts] = useState([]);
    const [activeFeed, setActiveFeed] = useState("for_you");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [likingId, setLikingId] = useState(null);
    const [interactionBusy, setInteractionBusy] = useState(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [nextOffset, setNextOffset] = useState(0);
    const [error, setError] = useState("");

    const loadPosts = useCallback(async () => {
        try {
            setError("");
            const list = getPosts(await api(`${EP.postsFeed}?feed_type=${activeFeed}&limit=30&offset=0`));
            list.forEach((post) =>
                console.log("[Posts] Media:", getPostId(post), getMedia(post).map((m) => m.url))
            );
            setPosts(list);
            setNextOffset(list.length);
            setHasMore(list.length === 30);
        } catch (err) {
            console.log("Posts feed error:", err?.message || err);
            setError(err?.message || "Unable to load posts.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [activeFeed]);

    const loadMorePosts = useCallback(async () => {
        if (loadingMore || !hasMore) return;
        setLoadingMore(true);
        try {
            const list = getPosts(await api(`${EP.postsFeed}?feed_type=${activeFeed}&limit=30&offset=${nextOffset}`));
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

    useFocusEffect(useCallback(() => { loadPosts(); }, [loadPosts]));

    const refresh = useCallback(() => {
        setRefreshing(true);
        loadPosts();
    }, [loadPosts]);

    const setLike = (id, liked, count) =>
        setPosts((current) =>
            current.map((item) =>
                String(getPostId(item)) === String(id)
                    ? { ...item, is_liked: liked, like_count: count, likes_count: count }
                    : item
            )
        );

    const handleLike = useCallback(
        async (post) => {
            const id = getPostId(post);
            if (!id || likingId) return;
            setLikingId(id);

            const wasLiked = isLiked(post);
            const oldCount = getLikes(post);
            const newCount = Math.max(0, oldCount + (wasLiked ? -1 : 1));
            setLike(id, !wasLiked, newCount);

            try {
                const result = await api(EP.postLike(id), { method: "POST" });
                setLike(
                    id,
                    result?.is_liked ?? !wasLiked,
                    result?.likes_count ?? result?.like_count ?? newCount
                );
            } catch (err) {
                setLike(id, wasLiked, oldCount);
                Alert.alert("Like failed", err?.message || "Please try again.");
            } finally {
                setLikingId(null);
            }
        },
        [likingId]
    );

    const handlePostAction = useCallback(async (post, action) => {
        const id = getPostId(post);
        if (!id || interactionBusy) return;
        const key = `${action}-${id}`;
        const field = action === "save" ? "is_saved" : "is_reposted";
        const previous = Boolean(post?.[field]);
        setInteractionBusy(key);
        if (action !== "share") {
            setPosts((current) => current.map((item) =>
                String(getPostId(item)) === String(id) ? { ...item, [field]: !previous } : item
            ));
        }
        try {
            const result = await api(EP.postInteraction(id, action), { method: "POST" });
            if (action !== "share") {
                setPosts((current) => current.map((item) =>
                    String(getPostId(item)) === String(id)
                        ? { ...item, [field]: Boolean(result?.active) }
                        : item
                ));
            } else if (result?.created) {
                setPosts((current) => current.map((item) =>
                    String(getPostId(item)) === String(id)
                        ? { ...item, share_count: Number(item?.share_count ?? 0) + 1 }
                        : item
                ));
            }
        } catch (err) {
            if (action !== "share") {
                setPosts((current) => current.map((item) =>
                    String(getPostId(item)) === String(id) ? { ...item, [field]: previous } : item
                ));
            }
            Alert.alert("Post action failed", err?.message || "Please try again.");
        } finally {
            setInteractionBusy(null);
        }
    }, [interactionBusy]);


    const handleRecommendationFeedback = useCallback(async (post, feedback) => {
        const id = getPostId(post);
        if (!id) return;
        const previous = post?.recommendation_feedback ?? null;
        setPosts((current) => current.map((item) =>
            String(getPostId(item)) === String(id) ? { ...item, recommendation_feedback: feedback === "none" ? null : feedback } : item
        ));
        try {
            await api(EP.postRecommendationFeedback(id), {
                method: "POST",
                body: { feedback },
            });
            if (feedback === "not_interested") {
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
            }
        } catch (err) {
            setPosts((current) => current.map((item) =>
                String(getPostId(item)) === String(id) ? { ...item, recommendation_feedback: previous } : item
            ));
            Alert.alert("Preference not saved", err?.message || "Please try again.");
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
                liking={String(likingId) === String(getPostId(item))}
                interactionBusy={interactionBusy}
            />
        ),
        [navigation, handleLike, handlePostAction, handleRecommendationFeedback, likingId, interactionBusy]
    );

    const createPost = () => navigation.navigate("PostCreate");

    return (
        <SafeAreaView className="flex-1 bg-[#05070B]" style={{ backgroundColor: "#05070B" }} edges={["top"]}>
            <View className="h-[58px] px-5 flex-row items-center justify-between border-b border-white/[0.06]">
                <Text className="text-white text-[24px] font-extrabold tracking-tight">Posts</Text>
                <View className="flex-row items-center gap-3">
                    <Pressable
                        onPress={createPost}
                        className="w-10 h-10 rounded-full items-center justify-center bg-[#1685FF] border border-[#1685FF]"
                    >
                        <Ionicons name="add" size={25} color="#FFFFFF" />
                    </Pressable>

                </View>
            </View>

            <View className="flex-row px-4 pt-3 pb-2 gap-2">
                <Pressable
                    onPress={() => { setActiveFeed("following"); setPosts([]); setNextOffset(0); setHasMore(true); setLoading(true); }}
                    className={`flex-1 py-2.5 rounded-full items-center ${activeFeed === "following" ? "bg-white" : "bg-white/[0.07]"}`}
                >
                    <Text className={`text-[13px] font-bold ${activeFeed === "following" ? "text-black" : "text-white"}`}>Following</Text>
                </Pressable>
                <Pressable
                    onPress={() => { setActiveFeed("for_you"); setPosts([]); setNextOffset(0); setHasMore(true); setLoading(true); }}
                    className={`flex-1 py-2.5 rounded-full items-center ${activeFeed === "for_you" ? "bg-white" : "bg-white/[0.07]"}`}
                >
                    <Text className={`text-[13px] font-bold ${activeFeed === "for_you" ? "text-black" : "text-white"}`}>For You</Text>
                </Pressable>
            </View>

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
                    onEndReached={loadMorePosts}
                    onEndReachedThreshold={0.5}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingTop: 16, paddingBottom: 35, flexGrow: posts.length ? 0 : 1 }}
                    ListFooterComponent={loadingMore ? <ActivityIndicator color="#FFFFFF" style={{ paddingVertical: 18 }} /> : null}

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