import { View, Text, Pressable, Image, Animated } from "react-native";
import { absUrl } from "../../../api/client";
import { chatController } from "../../../store/controllers/chatController";
import { chatReactionDeleted } from "../../../store/slices/chatSlice";

export function renderReactionToast({
  reactionToast,
  reactionToastOpacity,
  peerNumericId,
  dispatch,
  setReactionToast,
}) {
  return reactionToast ? (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: 78,
        alignItems: "center",
        opacity: reactionToastOpacity,
        zIndex: 30,
        elevation: 12,
      }}
    >
      <View
        style={{
          maxWidth: "94%",
          minWidth: 220,
          paddingHorizontal: 11,
          paddingVertical: 9,
          borderRadius: 24,
          backgroundColor: "rgba(41,43,50,0.82)",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {reactionToast.actor?.profile_photo ? (
            <Image
              source={{ uri: absUrl(reactionToast.actor.profile_photo) }}
              style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#454B5B" }}
            />
          ) : (
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: "#454B5B",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>
                {String(reactionToast.actor?.name || reactionToast.actor?.username || "?")
                  .slice(0, 1)
                  .toUpperCase()}
              </Text>
            </View>
          )}
          <Text
            numberOfLines={1}
            style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700", flexShrink: 1 }}
          >
            {reactionToast.actor?.name || reactionToast.actor?.username || "Someone"}
          </Text>
          <Pressable
            onPress={async () => {
              const result = await chatController.deleteReaction({
                peerId: peerNumericId,
                messageId: reactionToast.message?.id,
              });
              if (!result?.success) {
                console.warn("[chat] reaction delete failed:", result?.error);
              } else {
                dispatch(
                  chatReactionDeleted({
                    message_id: reactionToast.message?.id,
                    reaction_id: result?.data?.reaction_id ?? result?.data?.id,
                    actor_id: reactionToast.actor?.id,
                  }),
                );
                setReactionToast(null);
              }
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Remove reaction"
          >
            <Text style={{ fontSize: 23 }}>{reactionToast.emoji}</Text>
          </Pressable>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            marginTop: 5,
            marginLeft: 40,
            gap: 8,
          }}
        >
          <Text numberOfLines={2} style={{ color: "#E6E8ED", fontSize: 12, flex: 1 }}>
            {reactionToast.message?.content ||
              (reactionToast.message?.media_type === "image"
                ? "Photo"
                : reactionToast.message?.media_type === "video"
                  ? "Video"
                  : "Message")}
          </Text>
          {reactionToast.message?.created_at ? (
            <Text style={{ color: "#AEB4C0", fontSize: 10, flexShrink: 0 }}>
              {new Date(reactionToast.message.created_at).toLocaleTimeString("en-IN", {
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
              })}
            </Text>
          ) : null}
        </View>
      </View>
    </Animated.View>
  ) : null;
}
