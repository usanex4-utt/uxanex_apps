import React, { useCallback, useState } from "react";
import {
    View,
    Text,
    Image,
    Pressable,
    FlatList,
    RefreshControl,
    ActivityIndicator,
    Share,
    Alert,
    Dimensions,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, absUrl } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const IMAGE_WIDTH = SCREEN_WIDTH - 24;

const COLORS = {
    background: "#05070B",
    text: "#FFFFFF",
    muted: "#929BAA",
    accent: "#8B5CF6",
    pink: "#F43F5E",
};

const getPosts = (response) => {
    if (Array.isArray(response)) return response;

    const lists = [
        response?.posts,
        response?.items,
        response?.results,
        response?.feed,
        response?.data?.posts,
        response?.data,
    ];

    return lists.find(Array.isArray) || [];
};

const normalizeUrl = (value) => {
    if (typeof value !== "string") return "";

    const url = value.trim();

    if (!url) return "";

    if (url.startsWith("//")) {
        return `https:${url}`;
    }

    if (/^https?:\/\//i.test(url)) {
        return url;
    }

    try {
        return absUrl(url);
    } catch {
        return url;
    }
};

/**
 * Important:
 * If media is an empty array, fall back to media_url.
 * Backend may return media_url even when PostMedia rows are absent.
 */

const getMedia = (post) => {
    const source =
        post?.media ??
        post?.images ??
        post?.attachments ??
        [];

    let items = [];

    if (Array.isArray(source)) {
        items = source
            .map((item) => {
                if (typeof item === "string") {
                    const url = normalizeUrl(item);

                    return url
                        ? { url, type: "image" }
                        : null;
                }

                const url = normalizeUrl(
                    item?.url ||
                    item?.ufsUrl ||
                    item?.ufs_url ||
                    item?.media_url ||
                    item?.file_url ||
                    item?.image_url ||
                    item?.src
                );

                const rawType = String(
                    item?.type ||
                    item?.media_type ||
                    ""
                ).toLowerCase();

                const mimeType = String(
                    item?.mimeType ||
                    item?.mime_type ||
                    ""
                ).toLowerCase();

                const type =
                    rawType === "video" ||
                        mimeType.startsWith("video/")
                        ? "video"
                        : "image";

                return url ? { url, type } : null;
            })
            .filter(Boolean);
    }

    // Fallback when media array is empty
    if (items.length === 0) {
        const fallbackUrl = normalizeUrl(
            post?.media_url ||
            post?.image_url ||
            post?.image ||
            post?.url
        );

        if (fallbackUrl) {
            const mediaType = String(
                post?.media_type || ""
            ).toLowerCase();

            items = [{
                url: fallbackUrl,
                type: mediaType === "video" ? "video" : "image",
            }];
        }
    }

    // Remove duplicate URLs
    const seen = new Set();

    return items.filter((item) => {
        if (!item.url || seen.has(item.url)) {
            return false;
        }

        seen.add(item.url);
        return true;
    });
};


const getAuthor = (post) => {
    const nested =
        post?.user ||
        post?.author ||
        post?.owner ||
        post?.creator ||
        {};

    // Your backend returns author information at root level.
    return {
        ...nested,
        id: nested?.id ?? post?.user_id,
        user_id: nested?.user_id ?? post?.user_id,
        username:
            nested?.username ||
            nested?.user_name ||
            post?.username,
        name: nested?.name || post?.name,
        profile_photo:
            nested?.profile_photo ||
            post?.profile_photo,
    };
};

const getPostId = (post) =>
    post?.id ?? post?.post_id ?? post?.uuid;

const formatDate = (value) => {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
    });
};

function PostCard({
    post,
    navigation,
    onLike,
    liking,
}) {
    const [activeImage, setActiveImage] = useState(0);
    const [failedImages, setFailedImages] = useState({});

    const author = getAuthor(post);
    const media = getMedia(post);

    const username =
        author?.username ||
        author?.name ||
        "UtaNexa User";

    const avatar = normalizeUrl(
        author?.profile_photo ||
        author?.profile_image ||
        author?.avatar ||
        author?.photo_url
    );

    const caption =
        post?.caption ||
        post?.content ||
        post?.description ||
        "";

    const likes = Number(
        post?.likes_count ??
        post?.like_count ??
        post?.total_likes ??
        0
    );

    const comments = Number(
        post?.comments_count ??
        post?.comment_count ??
        post?.total_comments ??
        0
    );

    const liked = Boolean(
        post?.is_liked ??
        post?.liked_by_me ??
        post?.has_liked ??
        false
    );

    const location =
        post?.location ||
        post?.place_name ||
        "";

    const postDate = formatDate(
        post?.created_at || post?.createdAt
    );

    const sharePost = async () => {
        try {
            await Share.share({
                message: caption
                    ? `${username}: ${caption}`
                    : `Check out this post by ${username} on UtaNexa!`,
            });
        } catch (error) {
            console.log("Post share error:", error);
        }
    };

    const openComments = () => {
        const id = getPostId(post);

        if (!id) return;

        navigation.navigate("PostComments", {
            postId: id,
        });
    };

    const openProfile = () => {
        if (author?.user_id || author?.id) {
            navigation.navigate("Profile", {
                userId: author.user_id || author.id,
                user: author,
            });
        }
    };

    return (
        <View className="mb-7">

            {/* HEADER */}
            <View className="flex-row items-center px-4 mb-3">

                <Pressable
                    onPress={openProfile}
                    className="w-10 h-10 rounded-full overflow-hidden bg-[#202632] border border-white/10"
                >
                    {avatar ? (
                        <Image
                            source={{ uri: avatar }}
                            className="w-full h-full"
                            resizeMode="cover"
                        />
                    ) : (
                        <View className="flex-1 items-center justify-center">
                            <Ionicons
                                name="person"
                                size={20}
                                color="#AAB3C2"
                            />
                        </View>
                    )}
                </Pressable>

                <View className="flex-1 ml-3">
                    <Text
                        className="text-white font-bold text-[14px]"
                        numberOfLines={1}
                    >
                        {username}
                    </Text>

                    <Text className="text-[#929BAA] text-[11px] mt-0.5">
                        {location || postDate || "UtaNexa"}
                    </Text>
                </View>

                <Pressable
                    onPress={() =>
                        Alert.alert(
                            "Post options",
                            "More post options coming soon."
                        )
                    }
                    className="w-9 h-9 items-center justify-center"
                >
                    <Ionicons
                        name="ellipsis-horizontal"
                        size={22}
                        color="#FFFFFF"
                    />
                </Pressable>

            </View>

            {/* MEDIA */}
            <View
                className="mx-3 rounded-[22px] overflow-hidden bg-[#111827]"
                style={{
                    height: SCREEN_WIDTH * 1.02,
                    maxHeight: 480,
                }}
            >
                {media.length > 0 ? (
                    <FlatList
                        data={media}
                        horizontal
                        pagingEnabled
                        nestedScrollEnabled
                        showsHorizontalScrollIndicator={false}
                        keyExtractor={(item, index) =>
                            `${item.url}-${index}`
                        }
                        onMomentumScrollEnd={(event) => {
                            const index = Math.round(
                                event.nativeEvent.contentOffset.x /
                                IMAGE_WIDTH
                            );

                            setActiveImage(index);
                        }}
                        renderItem={({ item, index }) => {
                            const isVideo = item.type === "video";

                            return (
                                <View
                                    style={{
                                        width: IMAGE_WIDTH,
                                        height: "100%",
                                        backgroundColor: "#111827",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    {isVideo ? (
                                        <View className="items-center">
                                            <Ionicons
                                                name="videocam"
                                                size={48}
                                                color="#FFFFFF"
                                            />
                                            <Text className="text-white text-xs mt-2">
                                                Video
                                            </Text>
                                            <Text
                                                className="text-[#929BAA] text-[10px] mt-1"
                                                numberOfLines={1}
                                            >
                                                {item.url}
                                            </Text>
                                        </View>
                                    ) : failedImages[index] ? (
                                        <View className="items-center px-5">
                                            <Ionicons
                                                name="image-outline"
                                                size={42}
                                                color="#8792A5"
                                            />
                                            <Text className="text-[#929BAA] text-xs mt-3">
                                                Unable to load image
                                            </Text>
                                            <Pressable
                                                onPress={() => {
                                                    setFailedImages((old) => ({
                                                        ...old,
                                                        [index]: false,
                                                    }));
                                                }}
                                                className="mt-3 px-4 py-2 rounded-full bg-white/10"
                                            >
                                                <Text className="text-white text-xs">
                                                    Retry
                                                </Text>
                                            </Pressable>
                                        </View>
                                    ) : (
                                        <Image
                                            source={{ uri: item.url }}
                                            style={{
                                                width: IMAGE_WIDTH,
                                                height: "100%",
                                                backgroundColor: "#111827",
                                            }}
                                            resizeMode="cover"
                                            onLoad={() => {
                                                console.log("[Posts] Image loaded:", item.url);
                                            }}
                                            onError={(event) => {
                                                console.log(
                                                    "[Posts] Image load failed:",
                                                    item.url,
                                                    event?.nativeEvent?.error
                                                );

                                                setFailedImages((old) => ({
                                                    ...old,
                                                    [index]: true,
                                                }));
                                            }}
                                        />
                                    )}
                                </View>
                            );
                        }}
                    />
                ) : (
                    <View className="flex-1 items-center justify-center">
                        <Ionicons
                            name="image-outline"
                            size={45}
                            color="#687386"
                        />
                        <Text className="text-[#929BAA] text-xs mt-2">
                            No image available
                        </Text>
                    </View>
                )}

                {/* IMAGE COUNT */}
                {media.length > 1 && (
                    <View className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/65">
                        <Text className="text-white text-[11px] font-bold">
                            {activeImage + 1}/{media.length}
                        </Text>
                    </View>
                )}

                {/* IMAGE DOTS */}
                {media.length > 1 && (
                    <View className="absolute bottom-3 self-center flex-row gap-1.5">
                        {media.map((_, index) => (
                            <View
                                key={index}
                                className={`h-1.5 rounded-full ${activeImage === index
                                    ? "w-4 bg-white"
                                    : "w-1.5 bg-white/50"
                                    }`}
                            />
                        ))}
                    </View>
                )}
            </View>

            {/* ACTIONS */}
            <View className="flex-row items-center px-4 mt-3">

                <Pressable
                    onPress={() => onLike(post)}
                    disabled={liking}
                    className="flex-row items-center mr-5"
                >
                    <Ionicons
                        name={liked ? "heart" : "heart-outline"}
                        size={25}
                        color={liked ? COLORS.pink : "#FFFFFF"}
                    />

                    <Text className="text-white text-[12px] ml-1.5">
                        {likes.toLocaleString("en-IN")}
                    </Text>
                </Pressable>

                <Pressable
                    onPress={openComments}
                    className="flex-row items-center mr-5"
                >
                    <Ionicons
                        name="chatbubble-outline"
                        size={23}
                        color="#FFFFFF"
                    />

                    <Text className="text-white text-[12px] ml-1.5">
                        {comments.toLocaleString("en-IN")}
                    </Text>
                </Pressable>

                <Pressable
                    onPress={sharePost}
                    className="w-9 h-9 items-center justify-center"
                >
                    <Ionicons
                        name="paper-plane-outline"
                        size={23}
                        color="#FFFFFF"
                    />
                </Pressable>

                <View className="flex-1" />

                <Ionicons
                    name="globe-outline"
                    size={20}
                    color="#929BAA"
                />

            </View>

            {/* CAPTION */}
            {!!caption && (
                <View className="px-4 mt-2">
                    <Text
                        className="text-white text-[13px] leading-[20px]"
                        numberOfLines={4}
                    >
                        <Text className="font-bold">
                            {username}{" "}
                        </Text>
                        {caption}
                    </Text>
                </View>
            )}

            {!!postDate && (
                <Text className="text-[#697386] text-[10px] px-4 mt-2">
                    {postDate.toUpperCase()}
                </Text>
            )}

        </View>
    );
}

export default function PostsScreen({ navigation }) {
    const { user } = useAuth();

    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [likingId, setLikingId] = useState(null);
    const [error, setError] = useState("");

    const loadPosts = useCallback(async () => {
        try {
            setError("");

            const response = await api(EP.postsFeed);
            const list = getPosts(response);

            console.log(
                "[Posts] Loaded posts:",
                list.length
            );

            // Debug media URLs without exposing session data.
            list.forEach((post) => {
                console.log(
                    "[Posts] Post media:",
                    getPostId(post),
                    getMedia(post).map((item) => item.url)
                );
            });

            setPosts(list);
        } catch (err) {
            console.log(
                "Posts feed error:",
                err?.message || err
            );

            setError(err?.message || "Unable to load posts.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadPosts();
        }, [loadPosts])
    );

    const refresh = useCallback(() => {
        setRefreshing(true);
        loadPosts();
    }, [loadPosts]);

    const handleLike = useCallback(
        async (post) => {
            const id = getPostId(post);

            if (!id || likingId) return;

            setLikingId(id);

            const wasLiked = Boolean(
                post?.is_liked ??
                post?.liked_by_me ??
                post?.has_liked ??
                false
            );

            const oldCount = Number(
                post?.likes_count ??
                post?.like_count ??
                post?.total_likes ??
                0
            );

            setPosts((current) =>
                current.map((item) => {
                    if (
                        String(getPostId(item)) !== String(id)
                    ) {
                        return item;
                    }

                    return {
                        ...item,
                        is_liked: !wasLiked,
                        like_count: Math.max(
                            0,
                            oldCount + (wasLiked ? -1 : 1)
                        ),
                    };
                })
            );

            try {
                const result = await api(EP.postLike(id), {
                    method: "POST",
                });

                setPosts((current) =>
                    current.map((item) =>
                        String(getPostId(item)) === String(id)
                            ? {
                                ...item,
                                is_liked: result?.is_liked ?? !wasLiked,
                                like_count:
                                    result?.like_count ??
                                    Math.max(
                                        0,
                                        oldCount + (wasLiked ? -1 : 1)
                                    ),
                            }
                            : item
                    )
                );
            } catch (err) {
                setPosts((current) =>
                    current.map((item) =>
                        String(getPostId(item)) === String(id)
                            ? {
                                ...item,
                                is_liked: wasLiked,
                                like_count: oldCount,
                            }
                            : item
                    )
                );

                Alert.alert(
                    "Like failed",
                    err?.message || "Please try again."
                );
            } finally {
                setLikingId(null);
            }
        },
        [likingId]
    );

    const renderPost = useCallback(
        ({ item }) => (
            <PostCard
                post={item}
                navigation={navigation}
                onLike={handleLike}
                liking={
                    String(likingId) ===
                    String(getPostId(item))
                }
            />
        ),
        [navigation, handleLike, likingId]
    );

    return (
        <SafeAreaView
            className="flex-1"
            style={{ backgroundColor: COLORS.background }}
            edges={["top"]}
        >

            {/* HEADER */}
            <View className="h-[58px] px-5 flex-row items-center justify-between border-b border-white/[0.06]">
                <View>
                    <Text className="text-white text-[23px] font-extrabold tracking-tight">
                        Uta<Text style={{ color: COLORS.accent }}>Nexa</Text>
                    </Text>

                    <Text className="text-[#778295] text-[10px] tracking-[2px]">
                        COMMUNITY POSTS
                    </Text>
                </View>

                <View className="flex-row items-center gap-3">
                    <Pressable
                        onPress={() => navigation.navigate("PostCreate")}
                        className="w-10 h-10 rounded-full items-center justify-center"
                        style={{
                            backgroundColor: "rgba(139,92,246,0.16)",
                            borderWidth: 1,
                            borderColor: "rgba(139,92,246,0.3)",
                        }}
                    >
                        <Ionicons
                            name="add"
                            size={25}
                            color="#A78BFA"
                        />
                    </Pressable>

                    <Pressable
                        onPress={refresh}
                        className="w-10 h-10 rounded-full bg-white/[0.05] items-center justify-center"
                    >
                        <Ionicons
                            name="refresh-outline"
                            size={20}
                            color="#FFFFFF"
                        />
                    </Pressable>
                </View>
            </View>

            {/* FEED */}
            {loading && posts.length === 0 ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator
                        size="large"
                        color={COLORS.accent}
                    />

                    <Text className="text-[#929BAA] text-xs mt-3">
                        Loading posts...
                    </Text>
                </View>
            ) : error && posts.length === 0 ? (
                <View className="flex-1 items-center justify-center px-8">
                    <Ionicons
                        name="cloud-offline-outline"
                        size={45}
                        color="#7C8493"
                    />

                    <Text className="text-white font-bold text-lg mt-4">
                        Couldn't load posts
                    </Text>

                    <Text className="text-[#929BAA] text-center text-sm mt-2">
                        {error}
                    </Text>

                    <Pressable
                        onPress={loadPosts}
                        className="mt-5 px-6 py-3 rounded-full"
                        style={{ backgroundColor: COLORS.accent }}
                    >
                        <Text className="text-white font-bold">
                            Try again
                        </Text>
                    </Pressable>
                </View>
            ) : (
                <FlatList
                    data={posts}
                    keyExtractor={(item, index) =>
                        String(getPostId(item) ?? index)
                    }
                    renderItem={renderPost}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingTop: 16,
                        paddingBottom: 35,
                        flexGrow: posts.length === 0 ? 1 : 0,
                    }}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={refresh}
                            tintColor={COLORS.accent}
                            colors={[COLORS.accent]}
                            progressBackgroundColor="#151B27"
                        />
                    }
                    ListEmptyComponent={
                        <View className="flex-1 items-center justify-center px-8 py-20">
                            <View className="w-20 h-20 rounded-full bg-white/[0.05] items-center justify-center">
                                <Ionicons
                                    name="images-outline"
                                    size={35}
                                    color="#A78BFA"
                                />
                            </View>

                            <Text className="text-white text-xl font-extrabold mt-5">
                                No posts yet
                            </Text>

                            <Text className="text-[#929BAA] text-center text-sm mt-2 leading-5">
                                Share your first photo and let your UtaNexa community see it.
                            </Text>

                            <Pressable
                                onPress={() => navigation.navigate("PostCreate")}
                                className="mt-6 px-6 py-3 rounded-full"
                                style={{ backgroundColor: COLORS.accent }}
                            >
                                <Text className="text-white font-bold">
                                    Create your first post
                                </Text>
                            </Pressable>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
}


