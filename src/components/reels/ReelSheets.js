import {
  View,
  Text,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "../ui";
import { fmt } from "../../lib/fmt";
import useResponsive from "../../hooks/useResponsive";
import { isMine, timeAgo, SheetShell, SheetHandle } from "./reelSheets/helpers";
export { ReelMenuSheet } from "./reelSheets/ReelMenuSheet";
export { YourReelOptionsSheet } from "./reelSheets/YourReelOptionsSheet";

// ============================================
// REEL COMMENTS SHEET
// ============================================

export const ReelCommentsSheet = ({
  visible,
  sheet,
  openUser,
  likeComment,
  setReplyTo,
  replyTo,
  onClose,
  comments = [],
  cLoading,
  draft,
  setDraft,
  sendComment,
  deleteComment,
  user,
}) => {
  const insets = useSafeAreaInsets();
  const { isSmall } = useResponsive();

  const canDeleteComment = typeof deleteComment === "function";
  const hasDraft = !!draft?.trim();

  const avatarSize = isSmall ? 32 : 36;
  const replyAvatarSize = isSmall ? 26 : 28;

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      panelClassName="h-[82%] w-full max-w-none self-center rounded-t-[22px] border-0 bg-[#101010]"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <View className="items-center pt-2.5 pb-1">
          <View className="w-10 h-1 rounded-full bg-white/25" />
        </View>

        {/* Bottom-sheet comments header */}
        <View className="h-14 flex-row items-center justify-center border-b border-white/10">
          <Text className="text-white font-bold text-[16px] sm:text-[17px]">Comments</Text>

          {sheet?.reel?.comment_count ? (
            <View className="ml-2 px-2 py-0.5 rounded-full bg-white/10">
              <Text className="text-[#cfd8e6] text-[11px] font-semibold">
                {fmt(sheet.reel.comment_count)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Comments list */}
        {cLoading ? (
          <ActivityIndicator color="#247cff" className="mt-8" />
        ) : (
          <FlatList
            className="flex-1"
            data={comments.filter((c) => !c.parent_comment_id)}
            keyExtractor={(c) => String(c.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="px-4 py-4 gap-4 sm:px-5 sm:py-5 sm:gap-5"
            ListEmptyComponent={
              <View className="items-center pt-10 px-6">
                <Ionicons name="chatbubbles-outline" size={34} color="#5d6a80" />

                <Text className="text-[#9aa7bb] text-[13px] mt-3 text-center">
                  No comments yet. Start the conversation.
                </Text>
              </View>
            }
            renderItem={({ item: c }) => {
              const canDeleteThisComment = canDeleteComment && isMine(c, user);

              const replies = comments.filter(
                (reply) => String(reply.parent_comment_id) === String(c.id),
              );

              return (
                <View className="flex-row items-start">
                  {/* Comment avatar */}
                  <Pressable onPress={() => openUser?.(c.user?.user_id ?? c.user?.id)}>
                    <Avatar
                      uri={c.user?.profile_photo}
                      name={c.user?.name || c.user?.username}
                      size={avatarSize}
                    />
                  </Pressable>

                  <View className="flex-1 min-w-0 ml-2.5 sm:ml-3">
                    {/* Main comment */}
                    <View className="flex-row items-start">
                      <View className="flex-1 min-w-0 self-start px-0 py-1">
                        <View className="flex-row items-center flex-wrap gap-x-2 mb-0.5">
                          <Pressable
                            onPress={() => openUser?.(c.user?.user_id ?? c.user?.id)}
                            className="shrink"
                          >
                            <Text
                              numberOfLines={1}
                              className="text-[#8fb4ff] text-[12px] font-semibold"
                            >
                              @{c.user?.username}
                            </Text>
                          </Pressable>

                          <Text className="text-[#71809a] text-[11px]">
                            {timeAgo(c.created_at)}
                          </Text>
                        </View>

                        <Text className="text-white text-[13px] leading-[19px] sm:text-[14px] sm:leading-5">
                          {c.content}
                        </Text>

                        <View className="flex-row items-center flex-wrap mt-2 gap-x-4 gap-y-1">
                          <Pressable onPress={() => likeComment?.(c)}>
                            <Text className="text-[#9aa7bb] text-[12px] font-semibold">
                              {c.liked ? "♥ Liked" : "♡ Like"} · {fmt(c.likes_count)}
                            </Text>
                          </Pressable>

                          <Pressable onPress={() => setReplyTo?.(c)}>
                            <Text className="text-[#8fb4ff] text-[12px] font-semibold">Reply</Text>
                          </Pressable>
                        </View>
                      </View>

                      {/* DELETE OWN COMMENT */}
                      {canDeleteThisComment && (
                        <Pressable
                          onPress={() => deleteComment(c)}
                          hitSlop={12}
                          className="ml-2 mt-2 p-1 active:opacity-60"
                        >
                          <Ionicons name="trash-outline" size={17} color="#ff626b" />
                        </Pressable>
                      )}
                    </View>

                    {/* Replies */}
                    {replies.map((reply) => {
                      const canDeleteThisReply = canDeleteComment && isMine(reply, user);

                      return (
                        <View
                          key={String(reply.id)}
                          className="flex-row items-start mt-3 ml-1 sm:ml-2"
                        >
                          <Pressable
                            onPress={() => openUser?.(reply.user?.user_id ?? reply.user?.id)}
                          >
                            <Avatar
                              uri={reply.user?.profile_photo}
                              name={reply.user?.name || reply.user?.username}
                              size={replyAvatarSize}
                            />
                          </Pressable>

                          <View className="flex-1 min-w-0 ml-2">
                            <View className="flex-row items-start">
                              <View className="flex-1 min-w-0 px-0 py-1">
                                <View className="flex-row items-center flex-wrap gap-x-2">
                                  <Pressable
                                    onPress={() =>
                                      openUser?.(reply.user?.user_id ?? reply.user?.id)
                                    }
                                    className="shrink"
                                  >
                                    <Text
                                      numberOfLines={1}
                                      className="text-[#8fb4ff] text-[12px] font-semibold"
                                    >
                                      @{reply.user?.username}
                                    </Text>
                                  </Pressable>

                                  <Text className="text-[#71809a] text-[11px]">
                                    {timeAgo(reply.created_at)}
                                  </Text>
                                </View>

                                <Text className="text-white text-[12.5px] leading-[18px] sm:text-[13px] sm:leading-5">
                                  {reply.content}
                                </Text>

                                <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1 mt-2">
                                  <Pressable onPress={() => likeComment?.(reply)}>
                                    <Text className="text-[#9aa7bb] text-[12px]">
                                      {reply.liked ? "♥ Liked" : "♡ Like"} ·{" "}
                                      {fmt(reply.likes_count)}
                                    </Text>
                                  </Pressable>

                                  <Pressable onPress={() => setReplyTo?.(c)}>
                                    <Text className="text-[#8fb4ff] text-[12px] font-semibold">
                                      Reply
                                    </Text>
                                  </Pressable>
                                </View>
                              </View>

                              {/* DELETE OWN REPLY */}
                              {canDeleteThisReply && (
                                <Pressable
                                  onPress={() => deleteComment(reply)}
                                  hitSlop={12}
                                  className="ml-2 mt-2 p-1 active:opacity-60"
                                >
                                  <Ionicons name="trash-outline" size={16} color="#ff626b" />
                                </Pressable>
                              )}
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            }}
          />
        )}

        {/* Reply preview */}
        {replyTo && (
          <View className="flex-row items-center justify-between px-3 sm:px-4 py-2 bg-[#121b2e]">
            <View className="flex-row items-center gap-2 flex-1 min-w-0">
              <Avatar
                uri={replyTo.user?.profile_photo}
                name={replyTo.user?.name || replyTo.user?.username}
                size={30}
              />

              <Text numberOfLines={1} className="text-[#8fb4ff] text-[12px] flex-1">
                Replying to @{replyTo.user?.username}
              </Text>
            </View>

            <Pressable onPress={() => setReplyTo(null)} hitSlop={10} className="ml-2">
              <Ionicons name="close" size={18} color="#9aa7bb" />
            </Pressable>
          </View>
        )}

        {/* Comment input */}
        <View
          className="flex-row items-center gap-2 sm:gap-2.5 px-4 sm:px-5 pt-3 border-t border-white/10 bg-[#101010]"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <TextInput
            value={draft}
            onChangeText={setDraft}
            maxLength={2000}
            placeholder="Add a comment…"
            placeholderTextColor="#71809a"
            className="flex-1 min-w-0 h-11 sm:h-12 px-4 rounded-full bg-[#1A1A1A] border border-white/10 text-white text-[14px]"
            onSubmitEditing={sendComment}
            returnKeyType="send"
          />

          <Pressable
            onPress={sendComment}
            disabled={!hasDraft}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full items-center justify-center ${
              hasDraft ? "bg-brand active:opacity-80" : "bg-white/10"
            }`}
          >
            <Ionicons name="arrow-up" size={20} color={hasDraft ? "#fff" : "#5d6a80"} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SheetShell>
  );
};
