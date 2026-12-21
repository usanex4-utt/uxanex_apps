
import React, {
  useCallback,
  useState,
} from "react";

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

import { api } from "../../api/client";
import { EP } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const COLORS = {
  background: "#05070B",
  card: "#10151E",
  text: "#FFFFFF",
  muted: "#929BAA",
  border: "rgba(255,255,255,0.08)",
  accent: "#8B5CF6",
  pink: "#F43F8E",
};

const getPosts = (response) => {
  if (Array.isArray(response)) return response;

  const possibleLists = [
    response?.posts,
    response?.items,
    response?.results,
    response?.data,
    response?.feed,
  ];

  return possibleLists.find(Array.isArray) || [];
};

const getMedia = (post) => {
  const source =
    post?.media ||
    post?.images ||
    post?.attachments ||
    [];

  if (Array.isArray(source)) {
    return source
      .map((item) => {
        if (typeof item === "string") return item;

        return (
          item?.url ||
          item?.media_url ||
          item?.file_url ||
          item?.src
        );
      })
      .filter(Boolean);
  }

  const single =
    post?.image_url ||
    post?.media_url ||
    post?.image ||
    post?.url;

  return single ? [single] : [];
};

const getAuthor = (post) =>
  post?.user ||
  post?.author ||
  post?.owner ||
  post?.creator ||
  {};

const getPostId = (post) =>
  post?.id ??
  post?.post_id ??
  post?.uuid;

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

  const author = getAuthor(post);
  const media = getMedia(post);

  const username =
    author?.username ||
    author?.user_name ||
    author?.name ||
    "UtaNexa User";

  const avatar =
    author?.profile_photo ||
    author?.profile_image ||
    author?.avatar ||
    author?.photo_url;

  const caption = post?.caption || post?.description || "";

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

  const liked =
    Boolean(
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
    post?.created_at ||
    post?.createdAt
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
    Alert.alert(
      "Comments",
      "Comments section can be connected to your post comments API."
    );
  };

  return (
    <View className="mb-7">

      {/* POST HEADER */}
      <View className="flex-row items-center px-4 mb-3">

        <Pressable
          onPress={() => {
            if (author?.id || author?.user_id) {
              navigation.navigate("Profile", {
                userId: author?.user_id || author?.id,
                user: author,
              });
            }
          }}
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

      {/* POST IMAGE */}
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
              `${item}-${index}`
            }
            onMomentumScrollEnd={(event) => {
              const index = Math.round(
                event.nativeEvent.contentOffset.x /
                (SCREEN_WIDTH - 24)
              );

              setActiveImage(index);
            }}
            renderItem={({ item }) => (
              <Image
                source={{ uri: item }}
                style={{
                  width: SCREEN_WIDTH - 24,
                  height: "100%",
                }}
                resizeMode="cover"
              />
            )}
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

        {/* MULTI IMAGE INDICATOR */}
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
                className={`h-1.5 rounded-full ${
                  activeImage === index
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
            color={liked ? "#F43F5E" : "#FFFFFF"}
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

        <View className="w-9 h-9 items-center justify-center">
          <Ionicons
            name="globe-outline"
            size={20}
            color="#929BAA"
          />
        </View>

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

      {/* POST DATE */}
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

      setPosts(getPosts(response));
    } catch (err) {
      console.log("Posts feed error:", err?.message || err);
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

      // Optimistic update
      setPosts((current) =>
        current.map((item) => {
          if (String(getPostId(item)) !== String(id)) {
            return item;
          }

          return {
            ...item,
            is_liked: !wasLiked,
            likes_count: Math.max(
              0,
              oldCount + (wasLiked ? -1 : 1)
            ),
          };
        })
      );

      try {
        await api(EP.postLike(id), {
          method: "POST",
        });
      } catch (err) {
        // Restore original state if request fails
        setPosts((current) =>
          current.map((item) =>
            String(getPostId(item)) === String(id)
              ? {
                  ...item,
                  is_liked: wasLiked,
                  likes_count: oldCount,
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
        liking={String(likingId) === String(getPostId(item))}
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

      {/* TOP HEADER */}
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
