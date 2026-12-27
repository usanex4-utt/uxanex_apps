import { View, Text, Pressable, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getPostId, isLiked, getLikes, isReposted, formatCount, isSaved } from "./helpers";

export function PostActions({
  post,
  onLike,
  onComment,
  onShare,
  onRepost,
  onSave,
  liking,
  interactionBusy,
}) {
  const { width } = useWindowDimensions();
  const gap = width < 360 ? 10 : 20;
  const id = getPostId(post);
  const actions = [
    {
      key: "like",
      icon: isLiked(post) ? "heart" : "heart-outline",
      color: isLiked(post) ? "#F43F5E" : "#FFFFFF",
      count: getLikes(post),
      onPress: () => onLike(post),
      disabled: liking,
    },
    {
      key: "comment",
      icon: "chatbubble-outline",
      color: "#FFFFFF",
      count: post?.comments_count ?? post?.comment_count ?? post?.total_comments,
      onPress: onComment,
    },
    {
      key: "share",
      icon: "paper-plane-outline",
      color: "#FFFFFF",
      count: post?.share_count,
      onPress: onShare,
    },
    {
      key: "repost",
      icon: "repeat-outline",
      color: isReposted(post) ? "#22C55E" : "#FFFFFF",
      count: post?.repost_count,
      onPress: () => onRepost(post),
      disabled: interactionBusy === `repost-${id}`,
    },
  ];

  return (
    <View className="flex-row items-center justify-between px-4 mt-3">
      <View className="flex-row items-center flex-1" style={{ gap }}>
        {actions.map((action) => (
          <Pressable
            key={action.key}
            onPress={action.onPress}
            disabled={action.disabled}
            hitSlop={6}
            accessibilityLabel={action.key}
            className="flex-row items-center py-1"
          >
            <Ionicons name={action.icon} size={23} color={action.color} />
            <Text className="text-white text-[12px] ml-1">{formatCount(action.count)}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={() => onSave(post)}
        disabled={interactionBusy === `save-${id}`}
        hitSlop={6}
        accessibilityLabel="save"
        className="flex-row items-center py-1 pl-3"
      >
        <Ionicons
          name={isSaved(post) ? "bookmark" : "bookmark-outline"}
          size={22}
          color={isSaved(post) ? "#FBBF24" : "#FFFFFF"}
        />
        <Text className="text-white text-[12px] ml-1">
          {formatCount(post?.save_count ?? post?.saved_count)}
        </Text>
      </Pressable>
    </View>
  );
}
