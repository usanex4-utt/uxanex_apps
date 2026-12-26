import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    View, Text, Image, Pressable, FlatList,
    ActivityIndicator, Share, Alert, useWindowDimensions, Animated, Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, absUrl } from "../../api/client";
import { EP } from "../../api/endpoints";
import PostSkeleton from "./PostSkeleton";

const MAX_WIDTH = 600;
const REPORT_REASONS = ["Spam", "Nudity or sexual content", "Violence", "Hate or harassment", "False information", "Other"];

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
        user_id: nested.user_id ?? post?.author_user_id ?? post?.user_id,
        username: nested.username || nested.user_name || post?.username,
        name: nested.name || post?.name,
        profile_photo: nested.profile_photo || post?.profile_photo,
        is_following: nested.is_following ?? post?.is_following,
        has_status: nested.has_status ?? nested.has_story ?? nested.has_active_moment ?? post?.has_status ?? post?.has_story ?? post?.has_active_moment ?? false,
    };
};

const getPostId = (post) => post?.id ?? post?.post_id ?? post?.uuid;
const isLiked = (post) => Boolean(post?.is_liked ?? post?.liked_by_me ?? post?.has_liked ?? false);
const isSaved = (post) => Boolean(post?.is_saved ?? false);
const isReposted = (post) => Boolean(post?.is_reposted ?? false);
const getLikes = (post) => Number(post?.likes_count ?? post?.like_count ?? post?.total_likes ?? 0);
const formatCount = (value) => Number(value ?? 0).toLocaleString("en-IN");

const timeAgo = (value) => {
    const hasTimezone = typeof value === "string" && (value.toUpperCase().endsWith("Z") || value.slice(10).includes("+") || value.slice(10).includes("-"));
    const normalized = typeof value === "string" && !hasTimezone ? `${value}Z` : value;
    const timestamp = normalized ? new Date(normalized).getTime() : NaN;
    if (!Number.isFinite(timestamp)) return "";
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} minutes ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 5) return `${weeks} ${weeks === 1 ? "week" : "weeks"} ago`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;
    const years = Math.floor(days / 365);
    return `${years} ${years === 1 ? "year" : "years"} ago`;
};

function PostMedia({ media }) {
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    // Fixed pixel size: "100%" height can collapse to 0 inside a horizontal list
    const width = Math.min(screenWidth, MAX_WIDTH) - 24;
    const height = Math.min(width * 1.25, screenHeight * 0.6);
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
                    <Text className="text-[#697386] text-[10px] mt-1" numberOfLines={3}>{item.url}</Text>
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
        <View className="self-center rounded-[22px] overflow-hidden bg-[#111827]" style={{ width, height }}>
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
                    onMomentumScrollEnd={(e) => setActive(Math.round(e.nativeEvent.contentOffset.x / width))}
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
                        <Text className="text-white text-[11px] font-bold">{active + 1}/{media.length}</Text>
                    </View>
                    <View className="absolute bottom-3 self-center flex-row gap-1.5">
                        {media.map((item, i) => (
                            <View key={item.url} className={`h-1.5 rounded-full ${active === i ? "w-4 bg-white" : "w-1.5 bg-white/50"}`} />
                        ))}
                    </View>
                </>
            )}
        </View>
    );
}

function PostsHeader({ activeFeed, onChangeFeed, onCreate }) {
    return (
        <View className="w-full self-center px-4 pt-2" style={{ maxWidth: MAX_WIDTH }}>
            <View className="flex-row items-center justify-between">
                <Text className="text-white text-[26px] font-extrabold">Posts</Text>
                <Pressable
                    onPress={onCreate}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Create post"
                    className="w-10 h-10 rounded-full bg-[#1685FF] items-center justify-center active:opacity-75"
                >
                    <Ionicons name="add" size={26} color="#FFFFFF" />
                </Pressable>
            </View>
            <View className="flex-row mt-1">
                {[["for_you", "For You"], ["following", "Following"]].map(([key, label]) => (
                    <Pressable key={key} onPress={() => onChangeFeed(key)} className="mr-6 py-2">
                        <Text className={"text-[15px] font-bold " + (activeFeed === key ? "text-white" : "text-[#858B98]")}>{label}</Text>
                        <View className={"h-[2px] mt-1 rounded-full " + (activeFeed === key ? "bg-[#1685FF]" : "bg-transparent")} />
                    </Pressable>
                ))}
            </View>
        </View>
    );
}

function PostActions({ post, onLike, onComment, onShare, onRepost, onSave, liking, interactionBusy }) {
    const { width } = useWindowDimensions();
    const gap = width < 360 ? 10 : 20;
    const id = getPostId(post);
    const actions = [
        { key: "like", icon: isLiked(post) ? "heart" : "heart-outline", color: isLiked(post) ? "#F43F5E" : "#FFFFFF", count: getLikes(post), onPress: () => onLike(post), disabled: liking },
        { key: "comment", icon: "chatbubble-outline", color: "#FFFFFF", count: post?.comments_count ?? post?.comment_count ?? post?.total_comments, onPress: onComment },
        { key: "share", icon: "paper-plane-outline", color: "#FFFFFF", count: post?.share_count, onPress: onShare },
        { key: "repost", icon: "repeat-outline", color: isReposted(post) ? "#22C55E" : "#FFFFFF", count: post?.repost_count, onPress: () => onRepost(post), disabled: interactionBusy === `repost-${id}` },
    ];

    return (
        <View className="flex-row items-center justify-between px-4 mt-3">
            <View className="flex-row items-center flex-1" style={{ gap }}>
                {actions.map((action) => (
                    <Pressable key={action.key} onPress={action.onPress} disabled={action.disabled} hitSlop={6} accessibilityLabel={action.key} className="flex-row items-center py-1">
                        <Ionicons name={action.icon} size={23} color={action.color} />
                        <Text className="text-white text-[12px] ml-1">{formatCount(action.count)}</Text>
                    </Pressable>
                ))}
            </View>
            <Pressable onPress={() => onSave(post)} disabled={interactionBusy === `save-${id}`} hitSlop={6} accessibilityLabel="save" className="flex-row items-center py-1 pl-3">
                <Ionicons name={isSaved(post) ? "bookmark" : "bookmark-outline"} size={22} color={isSaved(post) ? "#FBBF24" : "#FFFFFF"} />
                <Text className="text-white text-[12px] ml-1">{formatCount(post?.save_count ?? post?.saved_count)}</Text>
            </Pressable>
        </View>
    );
}

function BottomSheet({ visible, onClose, children }) {
    return (
        <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
            <Pressable className="flex-1 justify-end" style={{ backgroundColor: "rgba(0,0,0,0.48)" }} onPress={onClose}>
                <Pressable
                    onPress={() => {}}
                    className="w-full self-center rounded-t-[26px] px-5 pt-3 pb-7"
                    style={{ maxWidth: MAX_WIDTH, backgroundColor: "rgba(26,26,26,0.97)", borderTopWidth: 1, borderColor: "rgba(255,255,255,0.10)" }}
                >
                    <View className="self-center w-10 h-1 rounded-full bg-white/30 mb-4" />
                    {children}
                </Pressable>
            </Pressable>
        </Modal>
    );
}

function SheetRow({ icon, label, onPress, color = "#FFFFFF" }) {
    return (
        <Pressable onPress={onPress} className="h-[52px] flex-row items-center">
            <Ionicons name={icon} size={21} color={color} />
            <Text className="text-[15px] font-semibold ml-3" style={{ color }}>{label}</Text>
        </Pressable>
    );
}

function PostCard({ post, navigation, onLike, onSave, onRepost, onShare, onFeedback, onReport, liking, interactionBusy }) {
    const author = getAuthor(post);
    const username = author.username || author.name || "UtaNexa User";
    const userId = author.user_id || author.id;
    const avatar = normalizeUrl(author.profile_photo || author.profile_image || author.avatar || author.photo_url);
    const caption = post?.caption || post?.content || post?.description || "";
    const isOwnPost = Boolean(post?.is_own_post || post?.is_owner || author?.is_me);
    const hasStatus = Boolean(author.has_status);
    const [following, setFollowing] = useState(Boolean(author.is_following));
    const [followBusy, setFollowBusy] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);
    const [reportVisible, setReportVisible] = useState(false);
    const ticker = useRef(new Animated.Value(0)).current;
    const userIdLabel = String(author.user_id || author.id || "");
    const tickerText = userIdLabel ? `@${userIdLabel}` : "";
    const tickerWidth = Math.max(0, tickerText.length * 7);

    useEffect(() => { setFollowing(Boolean(author.is_following)); }, [author.is_following]);
    useEffect(() => {
        if (tickerWidth <= 0) { ticker.setValue(0); return undefined; }
        ticker.setValue(130);
        const animation = Animated.loop(Animated.sequence([
            Animated.delay(350),
            Animated.timing(ticker, { toValue: -tickerWidth, duration: Math.max(3500, tickerWidth * 35), useNativeDriver: true }),
            Animated.delay(250),
            Animated.timing(ticker, { toValue: 130, duration: 0, useNativeDriver: true }),
        ]));
        animation.start();
        return () => animation.stop();
    }, [ticker, tickerWidth]);

    const toggleFollow = async () => {
        if (!userId || isOwnPost || followBusy) return;
        const previous = following;
        setFollowing(!previous);
        setFollowBusy(true);
        try {
            await api(previous ? EP.unfollow : EP.follow, { method: "POST", body: { user_id: userId } });
        } catch (error) {
            setFollowing(previous);
            Alert.alert("Follow failed", error?.message || "Please try again.");
        } finally {
            setFollowBusy(false);
        }
    };

    const chooseFeedback = (value) => {
        setMenuVisible(false);
        onFeedback(post, post?.recommendation_feedback === value ? "none" : value);
    };
    const chooseReport = async (reason) => {
        setReportVisible(false);
        setMenuVisible(false);
        await onReport(post, reason);
    };
    const sharePost = async () => {
        try {
            const result = await Share.share({ message: caption ? username + ": " + caption : "Check out this post by " + username + " on UtaNexa!" });
            if (result?.action === Share.sharedAction) await onShare(post);
        } catch (error) {
            console.log("Post share error:", error);
        }
    };
    const openComments = () => { const id = getPostId(post); if (id) navigation.navigate("PostComments", { postId: id }); };
    const openProfile = () => { if (userId) navigation.navigate("Profile", { userId, user: author }); };

    return (
        <View className="mb-7 w-full self-center" style={{ maxWidth: MAX_WIDTH }}>
            <View className="flex-row items-center px-4 mb-3">
                <Pressable onPress={openProfile} className="w-10 h-10 rounded-full overflow-visible items-center justify-center">
                    {hasStatus && <View className="absolute -inset-[3px] rounded-full border-[2px] border-[#4D8DFF]" />}
                    <View className="w-10 h-10 rounded-full overflow-hidden bg-[#202632] items-center justify-center">
                        {avatar ? <Image source={{ uri: avatar }} style={{ width: 40, height: 40 }} /> : <Ionicons name="person" size={20} color="#AAB3C2" />}
                    </View>
                </Pressable>
                <View className="flex-1 ml-3 min-w-0">
                    <Text className="text-white font-bold text-[14px]" numberOfLines={1}>{username}</Text>
                    <View style={{ height: 16, overflow: "hidden", maxWidth: 130, justifyContent: "center" }}>
                        <Animated.Text numberOfLines={1} style={{ color: "#929BAA", fontSize: 11, transform: [{ translateX: ticker }], width: tickerWidth > 120 ? tickerWidth : undefined }}>
                            {tickerText}
                        </Animated.Text>
                    </View>
                </View>
                {!isOwnPost && !!userId && (
                    <Pressable
                        onPress={toggleFollow}
                        disabled={followBusy}
                        className="px-3 py-2 mr-2 rounded-[12px] items-center justify-center active:opacity-75"
                        style={{ backgroundColor: "transparent", borderWidth: 1.5, borderColor: "#F3F4F6" }}
                    >
                        <Text className="text-white text-[12px] font-semibold">{followBusy ? "..." : following ? "Following" : "Follow"}</Text>
                    </Pressable>
                )}
                <Pressable onPress={() => setMenuVisible(true)} className="w-9 h-9 items-center justify-center" accessibilityLabel="Post menu">
                    <View className="w-[21px] items-start">
                        <View className="h-[2px] w-[21px] rounded-full bg-white" />
                        <View className="h-[2px] w-[11px] rounded-full bg-white mt-[5px]" />
                    </View>
                </Pressable>
            </View>

            <PostMedia media={getMedia(post)} />
            <PostActions
                post={post}
                onLike={onLike}
                onComment={openComments}
                onShare={sharePost}
                onRepost={onRepost}
                onSave={onSave}
                liking={liking}
                interactionBusy={interactionBusy}
            />
            {!!caption && <Text className="text-white text-[13px] px-4 mt-2" numberOfLines={1} ellipsizeMode="tail">{caption}</Text>}
            <Text className="text-[#858B98] text-[11px] px-4 mt-1">{timeAgo(post?.created_at)}</Text>

            <BottomSheet visible={menuVisible} onClose={() => setMenuVisible(false)}>
                <SheetRow icon="person-circle-outline" label="Visit Profile" onPress={() => { setMenuVisible(false); openProfile(); }} />
                {!isOwnPost && (
                    <>
                        <SheetRow icon="thumbs-up-outline" label={post?.recommendation_feedback === "interested" ? "Remove Interested" : "Interested"} onPress={() => chooseFeedback("interested")} />
                        <SheetRow icon="eye-off-outline" label={post?.recommendation_feedback === "not_interested" ? "Undo Not Interested" : "Not Interested"} onPress={() => chooseFeedback("not_interested")} />
                        <SheetRow icon="flag-outline" label="Report" color="#FF7777" onPress={() => { setMenuVisible(false); setReportVisible(true); }} />
                    </>
                )}
            </BottomSheet>

            <BottomSheet visible={reportVisible} onClose={() => setReportVisible(false)}>
                <Text className="text-white text-[17px] font-bold mb-1">Report Post</Text>
                <Text className="text-[#A3A3A3] text-[12px] mb-3">Why are you reporting this post?</Text>
                {REPORT_REASONS.map((reason) => (
                    <SheetRow key={reason} icon="flag-outline" label={reason} onPress={() => chooseReport(reason)} />
                ))}
            </BottomSheet>
        </View>
    );
}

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

    const updatePost = (id, changes) =>
        setPosts((current) => current.map((item) =>
            String(getPostId(item)) === String(id) ? { ...item, ...changes(item) } : item
        ));

    const loadPosts = useCallback(async () => {
        try {
            setError("");
            const list = getPosts(await api(`${EP.postsFeed}?feed_type=${activeFeed}&limit=30&offset=0`));
            list.forEach((post) => console.log("[Posts] Media:", getPostId(post), getMedia(post).map((m) => m.url)));
            setPosts(list);
            setNextOffset(list.length);
            setHasMore(list.length === 30);
        } catch (err) {
            console.log("Posts feed error:", err?.message || err);
            setError(err?.message || "Unable to load posts.");
        } finally {
            setLoading(false);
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

    const changeFeed = (feed) => {
        if (feed === activeFeed) return;
        setActiveFeed(feed);
        setPosts([]);
        setNextOffset(0);
        setHasMore(true);
        setLoading(true);
    };

    const handleLike = useCallback(async (post) => {
        const id = getPostId(post);
        if (!id || likingId) return;
        setLikingId(id);
        const wasLiked = isLiked(post);
        const oldCount = getLikes(post);
        const newCount = Math.max(0, oldCount + (wasLiked ? -1 : 1));
        const setLike = (liked, count) => updatePost(id, () => ({ is_liked: liked, like_count: count, likes_count: count }));
        setLike(!wasLiked, newCount);
        try {
            const result = await api(EP.postLike(id), { method: "POST" });
            setLike(result?.is_liked ?? !wasLiked, result?.likes_count ?? result?.like_count ?? newCount);
        } catch (err) {
            setLike(wasLiked, oldCount);
            Alert.alert("Like failed", err?.message || "Please try again.");
        } finally {
            setLikingId(null);
        }
    }, [likingId]);

    const handlePostAction = useCallback(async (post, action) => {
        const id = getPostId(post);
        if (!id || interactionBusy) return;
        const field = action === "save" ? "is_saved" : "is_reposted";
        const previous = Boolean(post?.[field]);
        setInteractionBusy(`${action}-${id}`);
        if (action !== "share") updatePost(id, () => ({ [field]: !previous }));
        try {
            const result = await api(EP.postInteraction(id, action), { method: "POST" });
            if (action !== "share") {
                updatePost(id, () => ({ [field]: Boolean(result?.active) }));
            } else if (result?.created) {
                updatePost(id, (item) => ({ share_count: Number(item?.share_count ?? 0) + 1 }));
            }
        } catch (err) {
            if (action !== "share") updatePost(id, () => ({ [field]: previous }));
            Alert.alert("Post action failed", err?.message || "Please try again.");
        } finally {
            setInteractionBusy(null);
        }
    }, [interactionBusy]);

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
                            await api(EP.postRecommendationFeedback(id), { method: "POST", body: { feedback: previous || "none" } });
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
            />
        ),
        [navigation, handleLike, handlePostAction, handleRecommendationFeedback, handlePostReport, likingId, interactionBusy]
    );

    const createPost = () => navigation.navigate("PostCreate");

    return (
        <SafeAreaView className="flex-1 bg-[#05070B]" style={{ backgroundColor: "#05070B" }} edges={["top"]}>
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
                    onEndReached={loadMorePosts}
                    onEndReachedThreshold={0.5}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingTop: 12, paddingBottom: 35, flexGrow: posts.length ? 0 : 1 }}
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