import { useEffect, useRef, useState } from "react";
import { View, Text, Image, Pressable, Share, Alert, Animated } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../../api/client";
import { EP } from "../../../api/endpoints";
import {
  getAuthor,
  normalizeUrl,
  getPostId,
  MAX_WIDTH,
  getMedia,
  timeAgo,
  BottomSheet,
  SheetRow,
  REPORT_REASONS,
} from "./helpers";
import MusicBadge from "../../../components/music/MusicBadge";
import { PostMedia } from "./PostMedia";
import { PostActions } from "./PostActions";

export function PostCard({
  post,
  navigation,
  onLike,
  onSave,
  onRepost,
  onShare,
  onFeedback,
  onReport,
  liking,
  interactionBusy,
}) {
  const author = getAuthor(post);
  const username = author.username || author.name || "UtaNexa User";
  const userId = author.user_id || author.id;
  const avatar = normalizeUrl(
    author.profile_photo || author.profile_image || author.avatar || author.photo_url,
  );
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

  useEffect(() => {
    setFollowing(Boolean(author.is_following));
  }, [author.is_following]);
  useEffect(() => {
    if (tickerWidth <= 0) {
      ticker.setValue(0);
      return undefined;
    }
    ticker.setValue(130);
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(350),
        Animated.timing(ticker, {
          toValue: -tickerWidth,
          duration: Math.max(3500, tickerWidth * 35),
          useNativeDriver: true,
        }),
        Animated.delay(250),
        Animated.timing(ticker, { toValue: 130, duration: 0, useNativeDriver: true }),
      ]),
    );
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
      const result = await Share.share({
        message: caption
          ? username + ": " + caption
          : "Check out this post by " + username + " on UtaNexa!",
      });
      if (result?.action === Share.sharedAction) await onShare(post);
    } catch (error) {}
  };
  const openComments = () => {
    const id = getPostId(post);
    if (id) navigation.navigate("PostComments", { postId: id });
  };
  const openProfile = () => {
    if (userId) navigation.navigate("Profile", { userId, user: author });
  };

  return (
    <View className="mb-7 w-full self-center" style={{ maxWidth: MAX_WIDTH }}>
      <View className="flex-row items-center px-4 mb-3">
        <Pressable
          onPress={openProfile}
          className="w-10 h-10 rounded-full overflow-visible items-center justify-center"
        >
          {hasStatus && (
            <View className="absolute -inset-[3px] rounded-full border-[2px] border-[#4D8DFF]" />
          )}
          <View className="w-10 h-10 rounded-full overflow-hidden bg-[#202632] items-center justify-center">
            {avatar ? (
              <Image source={{ uri: avatar }} style={{ width: 40, height: 40 }} />
            ) : (
              <Ionicons name="person" size={20} color="#AAB3C2" />
            )}
          </View>
        </Pressable>
        <View className="flex-1 ml-3 min-w-0">
          <Text className="text-white font-bold text-[14px]" numberOfLines={1}>
            {username}
          </Text>
          <View style={{ height: 16, overflow: "hidden", maxWidth: 130, justifyContent: "center" }}>
            <Animated.Text
              numberOfLines={1}
              style={{
                color: "#929BAA",
                fontSize: 11,
                transform: [{ translateX: ticker }],
                width: tickerWidth > 120 ? tickerWidth : undefined,
              }}
            >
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
            <Text className="text-white text-[12px] font-semibold">
              {followBusy ? "..." : following ? "Following" : "Follow"}
            </Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => setMenuVisible(true)}
          className="w-9 h-9 items-center justify-center"
          accessibilityLabel="Post menu"
        >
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
      <MusicBadge kind="post" id={getPostId(post)} className="mx-4 mt-2" />
      {!!caption && (
        <Text className="text-white text-[13px] px-4 mt-2" numberOfLines={1} ellipsizeMode="tail">
          {caption}
        </Text>
      )}
      <Text className="text-[#858B98] text-[11px] px-4 mt-1">{timeAgo(post?.created_at)}</Text>

      <BottomSheet visible={menuVisible} onClose={() => setMenuVisible(false)}>
        <SheetRow
          icon="person-circle-outline"
          label="Visit Profile"
          onPress={() => {
            setMenuVisible(false);
            openProfile();
          }}
        />
        {!isOwnPost && (
          <>
            <SheetRow
              icon="thumbs-up-outline"
              label={
                post?.recommendation_feedback === "interested" ? "Remove Interested" : "Interested"
              }
              onPress={() => chooseFeedback("interested")}
            />
            <SheetRow
              icon="eye-off-outline"
              label={
                post?.recommendation_feedback === "not_interested"
                  ? "Undo Not Interested"
                  : "Not Interested"
              }
              onPress={() => chooseFeedback("not_interested")}
            />
            <SheetRow
              icon="flag-outline"
              label="Report"
              color="#FF7777"
              onPress={() => {
                setMenuVisible(false);
                setReportVisible(true);
              }}
            />
          </>
        )}
      </BottomSheet>

      <BottomSheet visible={reportVisible} onClose={() => setReportVisible(false)}>
        <Text className="text-white text-[17px] font-bold mb-1">Report Post</Text>
        <Text className="text-[#A3A3A3] text-[12px] mb-3">Why are you reporting this post?</Text>
        {REPORT_REASONS.map((reason) => (
          <SheetRow
            key={reason}
            icon="flag-outline"
            label={reason}
            onPress={() => chooseReport(reason)}
          />
        ))}
      </BottomSheet>
    </View>
  );
}
