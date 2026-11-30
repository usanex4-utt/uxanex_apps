import React from "react";
import {
  View,
  Text,
  Modal,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { Avatar } from "../ui";
import { fmt } from "../../lib/fmt";
// ============================================
// USER ID NORMALIZATION
// ============================================

const normalizeId = (id) => {
  if (id === null || id === undefined) return null;
  return String(id).trim();
};

const getCurrentUserId = (user) => {
  return normalizeId(user?.user_id ?? user?.id);
};

const getAuthorId = (item) => {
  return normalizeId(
    item?.user_id ??
    item?.user?.user_id ??
    item?.user?.id
  );
};

const isMine = (item, user) => {
  const currentUserId = getCurrentUserId(user);
  const authorId = getAuthorId(item);

  return (
    currentUserId !== null &&
    authorId !== null &&
    currentUserId === authorId
  );
};

// ============================================
// CONSTANTS
// ============================================

const REPORT_REASONS = [
  "Spam",
  "Nudity",
  "Violence",
  "Hate or harassment",
  "False information",
  "Other",
];

// ============================================
// HELPERS
// ============================================

const timeAgo = (value) => {
  const t = new Date(value).getTime();

  if (!Number.isFinite(t)) return "";

  const mins = Math.max(
    0,
    Math.floor((Date.now() - t) / 60000)
  );

  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;

  const hrs = Math.floor(mins / 60);

  if (hrs < 24) return `${hrs}h`;

  const days = Math.floor(hrs / 24);

  return `${days}d`;
};

// ============================================
// SHEET HANDLE
// ============================================

const SheetHandle = () => (
  <View className="items-center pt-2.5 pb-1">
    <View className="w-10 h-1 rounded-full bg-white/20" />
  </View>
);

// ============================================
// MENU ROW
// ============================================

const MenuRow = ({
  icon,
  label,
  onPress,
  danger,
  chevron,
}) => {
  const isDelete = icon === "trash-outline";

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center h-14 active:opacity-60"
    >
      <View
        className={`w-9 h-9 rounded-xl items-center justify-center ${
          isDelete
            ? ""
            : danger
            ? "bg-red-500/15"
            : "bg-white/8"
        }`}
      >
        <Ionicons
          name={icon}
          size={18}
          color={
            isDelete
              ? "#ffffff"
              : danger
              ? "#ff6b6b"
              : "#dbe4f3"
          }
        />
      </View>

      <Text
        className={`flex-1 ml-3 text-[15px] font-medium ${
          isDelete
            ? "text-white"
            : danger
            ? "text-danger"
            : "text-ink"
        }`}
      >
        {label}
      </Text>

      {chevron && (
        <Ionicons
          name="chevron-forward"
          size={16}
          color="#5d6a80"
        />
      )}
    </Pressable>
  );
};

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
  const canDeleteComment =
    typeof deleteComment === "function";

  const currentUserId = getCurrentUserId(user);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 bg-black/60 justify-end"
        onPress={onClose}
      >
        <Pressable
          className="h-[72%] bg-[#0b1220] rounded-t-[28px] border-t border-white/10"
          onPress={() => {}}
        >
          <KeyboardAvoidingView
            behavior={
              Platform.OS === "ios" ? "padding" : undefined
            }
            className="flex-1"
          >
            <SheetHandle />

            {/* Header */}
            <View className="h-11 flex-row items-center justify-center border-b border-white/10">
              <Text className="text-white font-bold text-[15px]">
                Comments
              </Text>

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
              <ActivityIndicator
                color="#247cff"
                className="mt-8"
              />
            ) : (
              <FlatList
                data={comments.filter(
                  (c) => !c.parent_comment_id
                )}
                keyExtractor={(c) => String(c.id)}
                keyboardShouldPersistTaps="handled"
                contentContainerClassName="px-4 py-4 gap-4"
                ListEmptyComponent={
                  <View className="items-center pt-10">
                    <Ionicons
                      name="chatbubbles-outline"
                      size={34}
                      color="#5d6a80"
                    />

                    <Text className="text-[#9aa7bb] text-[13px] mt-3">
                      No comments yet. Start the conversation.
                    </Text>
                  </View>
                }
                renderItem={({ item: c }) => {
                  const canDeleteThisComment =
                    canDeleteComment && isMine(c, user);

                  const replies = comments.filter(
                    (reply) =>
                      String(reply.parent_comment_id) ===
                      String(c.id)
                  );

                  return (
                    <View className="flex-row items-start">
                      {/* Comment avatar */}
                      <Pressable
                        onPress={() =>
                          openUser?.(c.user?.user_id ?? c.user?.id)
                        }
                      >
                        <Avatar
                          uri={c.user?.profile_photo}
                          name={
                            c.user?.name ||
                            c.user?.username
                          }
                          size={36}
                        />
                      </Pressable>

                      <View className="flex-1 ml-3">
                        {/* Main comment */}
                        <View className="flex-row items-start">
                          <View className="flex-1 self-start max-w-full bg-[#121b2e] rounded-2xl rounded-tl-md px-3.5 py-2.5">
                            <View className="flex-row items-center gap-2 mb-0.5">
                              <Pressable
                                onPress={() =>
                                  openUser?.(
                                    c.user?.user_id ?? c.user?.id
                                  )
                                }
                              >
                                <Text className="text-[#8fb4ff] text-[12px] font-semibold">
                                  @{c.user?.username}
                                </Text>
                              </Pressable>

                              <Text className="text-[#71809a] text-[11px]">
                                {timeAgo(c.created_at)}
                              </Text>
                            </View>

                            <Text className="text-white text-[14px] leading-5">
                              {c.content}
                            </Text>

                            <View className="flex-row items-center mt-2 gap-4">
                              <Pressable
                                onPress={() =>
                                  likeComment?.(c)
                                }
                              >
                                <Text className="text-[#9aa7bb] text-[12px] font-semibold">
                                  {c.liked ? "♥ Liked" : "♡ Like"} ·{" "}
                                  {fmt(c.likes_count)}
                                </Text>
                              </Pressable>

                              <Pressable
                                onPress={() => setReplyTo?.(c)}
                              >
                                <Text className="text-[#8fb4ff] text-[12px] font-semibold">
                                  Reply
                                </Text>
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
                              <Ionicons
                                name="trash-outline"
                                size={17}
                                color="#ff626b"
                              />
                            </Pressable>
                          )}
                        </View>

                        {/* Replies */}
                        {replies.map((reply) => {
                          const canDeleteThisReply =
                            canDeleteComment &&
                            isMine(reply, user);

                          return (
                            <View
                              key={String(reply.id)}
                              className="flex-row items-start mt-3 ml-2"
                            >
                              <Pressable
                                onPress={() =>
                                  openUser?.(
                                    reply.user?.user_id ??
                                    reply.user?.id
                                  )
                                }
                              >
                                <Avatar
                                  uri={reply.user?.profile_photo}
                                  name={
                                    reply.user?.name ||
                                    reply.user?.username
                                  }
                                  size={28}
                                />
                              </Pressable>

                              <View className="flex-1 ml-2">
                                <View className="flex-row items-start">
                                  <View className="flex-1 bg-[#121b2e] rounded-xl px-3 py-2">
                                    <View className="flex-row items-center gap-2">
                                      <Pressable
                                        onPress={() =>
                                          openUser?.(
                                            reply.user?.user_id ??
                                            reply.user?.id
                                          )
                                        }
                                      >
                                        <Text className="text-[#8fb4ff] text-[12px] font-semibold">
                                          @{reply.user?.username}
                                        </Text>
                                      </Pressable>

                                      <Text className="text-[#71809a] text-[11px]">
                                        {timeAgo(reply.created_at)}
                                      </Text>
                                    </View>

                                    <Text className="text-white text-[13px] leading-5">
                                      {reply.content}
                                    </Text>

                                    <Pressable
                                      onPress={() =>
                                        likeComment?.(reply)
                                      }
                                      className="mt-2 self-start"
                                    >
                                      <Text className="text-[#9aa7bb] text-[12px]">
                                        {reply.liked
                                          ? "♥ Liked"
                                          : "♡ Like"}{" "}
                                        · {fmt(reply.likes_count)}
                                      </Text>
                                    </Pressable>

                                    <Pressable
                                      onPress={() =>
                                        setReplyTo?.(c)
                                      }
                                      className="mt-2 ml-3 self-start"
                                    >
                                      <Text className="text-[#8fb4ff] text-[12px] font-semibold">
                                        Reply
                                      </Text>
                                    </Pressable>
                                  </View>

                                  {/* DELETE OWN REPLY */}
                                  {canDeleteThisReply && (
                                    <Pressable
                                      onPress={() =>
                                        deleteComment(reply)
                                      }
                                      hitSlop={12}
                                      className="ml-2 mt-2 p-1 active:opacity-60"
                                    >
                                      <Ionicons
                                        name="trash-outline"
                                        size={16}
                                        color="#ff626b"
                                      />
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
              <View className="flex-row items-center justify-between px-4 py-2 bg-[#121b2e]">
                <View className="flex-row items-center gap-2">
                  <Avatar
                    uri={replyTo.user?.profile_photo}
                    name={
                      replyTo.user?.name ||
                      replyTo.user?.username
                    }
                    size={30}
                  />

                  <Text className="text-[#8fb4ff] text-[12px]">
                    Replying to @{replyTo.user?.username}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setReplyTo(null)}
                >
                  <Ionicons
                    name="close"
                    size={18}
                    color="#9aa7bb"
                  />
                </Pressable>
              </View>
            )}

            {/* Comment input */}
            <View className="flex-row items-center gap-2.5 px-3.5 pt-2.5 pb-6 border-t border-white/10 bg-[#0b1220]">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                maxLength={2000}
                placeholder="Add a comment…"
                placeholderTextColor="#71809a"
                className="flex-1 h-11 px-4 rounded-full bg-[#121b2e] border border-white/10 text-white text-[14px]"
                onSubmitEditing={sendComment}
                returnKeyType="send"
              />

              <Pressable
                onPress={sendComment}
                disabled={!draft.trim()}
                className={`w-11 h-11 rounded-full items-center justify-center ${
                  draft.trim()
                    ? "bg-brand active:opacity-80"
                    : "bg-white/10"
                }`}
              >
                <Ionicons
                  name="arrow-up"
                  size={20}
                  color={
                    draft.trim() ? "#fff" : "#5d6a80"
                  }
                />
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ============================================
// REEL MENU SHEET
// ============================================

export const ReelMenuSheet = ({
  visible,
  sheet,
  setSheet,
  onClose,
  notInterested,
  report,
  remove,
  download,
  user,
}) => {
  const reel = sheet?.reel;

  // FIX: support user.id and user.user_id
  const isOwner = isMine(reel, user);

  const canDownload =
    typeof download === "function" &&
    !reel?.disable_download;

  const canReport = typeof report === "function";
  const canRemove = typeof remove === "function";

  const canNotInterested =
    typeof notInterested === "function";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 bg-black/60 justify-end"
        onPress={onClose}
      >
        <Pressable
          className="bg-[#0b1220] rounded-t-[28px] border-t border-white/10 px-5 pb-9"
          onPress={() => {}}
        >
          <SheetHandle />

          {sheet?.type === "report" ? (
            <>
              <View className="flex-row items-center pt-3 pb-2">
                <Pressable
                  onPress={() =>
                    setSheet({
                      type: "menu",
                      reel: sheet.reel,
                    })
                  }
                  hitSlop={10}
                  className="mr-3 active:opacity-60"
                >
                  <Ionicons
                    name="chevron-back"
                    size={22}
                    color="#fff"
                  />
                </Pressable>

                <Text className="text-white text-[17px] font-bold">
                  Why are you reporting this?
                </Text>
              </View>

              <Text className="text-[#9aa7bb] text-[12px] mb-2">
                Your report is anonymous.
              </Text>

              {REPORT_REASONS.map((r) => (
                <MenuRow
                  key={r}
                  icon="flag-outline"
                  label={r}
                  chevron
                  onPress={() => report?.(sheet.reel, r)}
                />
              ))}
            </>
          ) : (
            <>
              <View className="pt-2">
                {canDownload && (
                  <MenuRow
                    icon="download-outline"
                    label="Download"
                    onPress={() => {
                      onClose?.();
                      download(reel);
                    }}
                  />
                )}

                {/* OWNER: DELETE REEL */}
                {isOwner ? (
                  canRemove && (
                    <MenuRow
                      icon="trash-outline"
                      label="Delete reel"
                      danger
                      onPress={() => {
                        onClose?.();
                        remove(reel);
                      }}
                    />
                  )
                ) : (
                  <>
                    {canNotInterested && (
                      <MenuRow
                        icon="eye-off-outline"
                        label="Not interested"
                        onPress={() => {
                          onClose?.();
                          notInterested(reel);
                        }}
                      />
                    )}

                    {canReport && (
                      <MenuRow
                        icon="flag-outline"
                        label="Report"
                        danger
                        onPress={() =>
                          setSheet({
                            type: "report",
                            reel,
                          })
                        }
                      />
                    )}
                  </>
                )}
              </View>

              <Pressable
                onPress={onClose}
                className="h-12 mt-3 rounded-2xl bg-white/8 items-center justify-center active:opacity-70"
              >
                <Text className="text-white text-[15px] font-semibold">
                  Cancel
                </Text>
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ============================================
// YOUR REEL OPTION ROW
// ============================================

const YourReelOptionRow = ({
  icon,
  label,
  onPress,
  danger = false,
  value,
  toggle = false,
}) => (
  <Pressable
    onPress={onPress}
    className="flex-row items-center h-11"
  >
    <View className="w-8 items-center justify-center">
      <Ionicons
        name={icon}
        size={19}
        color={danger ? "#ff626b" : "#cbd5e1"}
      />
    </View>

    <Text
      className={`flex-1 ml-3 text-[13px] font-medium ${
        danger ? "text-[#ff626b]" : "text-white"
      }`}
    >
      {label}
    </Text>

    {toggle ? (
      <View
        className={`w-10 h-[22px] rounded-full justify-center px-[3px] ${
          value ? "bg-[#247cff]" : "bg-white/20"
        }`}
      >
        <View
          className={`w-4 h-4 rounded-full bg-white ${
            value ? "self-end" : "self-start"
          }`}
        />
      </View>
    ) : (
      <Ionicons
        name="chevron-forward"
        size={15}
        color="#64748b"
      />
    )}
  </Pressable>
);

// ============================================
// YOUR REEL OPTIONS SHEET
// ============================================

export const YourReelOptionsSheet = ({
  visible,
  reel,
  onClose,
  onEdit,
  onShare,
  onRepost,
  onSave,
  autoScroll,
  onToggleAutoScroll,
  onFullScreen,
  disableDownloads,
  onToggleDownloads,
  onDownload,
  isDownloading,
  hideCounts,
  onToggleHideCounts,
  onDelete,
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
  >
    <Pressable
      className="flex-1 bg-black/60 justify-end"
      onPress={onClose}
    >
      <Pressable
        className="h-[75%] bg-[#101827] rounded-t-[26px] border-t border-white/10 px-4"
        onPress={() => {}}
      >
        <SheetHandle />

        <View className="h-11 flex-row items-center justify-between border-b border-white/10">
          <Text className="text-white text-[16px] font-bold">
            Reel Options
          </Text>

          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons
              name="close"
              size={23}
              color="#cbd5e1"
            />
          </Pressable>
        </View>

        {/* Quick actions */}
        <View className="flex-row items-center justify-around py-3 border-b border-white/10">
          <Pressable
            onPress={onShare}
            className="items-center flex-1"
          >
            <Ionicons
              name="share-social-outline"
              size={21}
              color="#dbeafe"
            />
            <Text className="text-white text-[11px] mt-1">
              Share
            </Text>
          </Pressable>

          <Pressable
            onPress={onRepost}
            className="items-center flex-1"
          >
            <Ionicons
              name="repeat-outline"
              size={21}
              color="#dbeafe"
            />
            <Text className="text-white text-[11px] mt-1">
              Repost
            </Text>
          </Pressable>

          <Pressable
            onPress={onSave}
            className="items-center flex-1"
          >
            <Ionicons
              name="bookmark-outline"
              size={21}
              color="#dbeafe"
            />
            <Text className="text-white text-[11px] mt-1">
              Save
            </Text>
          </Pressable>
        </View>

        {/* Reel settings */}
        <View className="pt-1">
          <YourReelOptionRow
            icon="create-outline"
            label="Edit Reel"
            onPress={onEdit}
          />

          <View className="h-px bg-white/5" />

          <YourReelOptionRow
            icon="play-circle-outline"
            label="Auto Scroll"
            toggle
            value={autoScroll}
            onPress={onToggleAutoScroll}
          />

          <YourReelOptionRow
            icon="scan-outline"
            label="View Full Screen"
            onPress={onFullScreen}
          />

          <View className="h-px bg-white/5" />

          <YourReelOptionRow
            icon="download-outline"
            label="Turn Off Downloading"
            toggle
            value={disableDownloads}
            onPress={onToggleDownloads}
          />

          {!reel?.disable_download && (
            <Pressable
              onPress={onDownload}
              disabled={isDownloading}
              className="flex-row items-center h-11"
            >
              <View className="w-8 items-center justify-center">
                {isDownloading ? (
                  <ActivityIndicator
                    size="small"
                    color="#3b82f6"
                  />
                ) : (
                  <Ionicons
                    name="cloud-download-outline"
                    size={19}
                    color="#cbd5e1"
                  />
                )}
              </View>

              <Text className="flex-1 ml-3 text-[13px] font-medium text-white">
                {isDownloading
                  ? "Downloading..."
                  : "Download Reel"}
              </Text>
            </Pressable>
          )}

          <View className="h-px bg-white/5" />

          <YourReelOptionRow
            icon="eye-off-outline"
            label="Hide Count"
            toggle
            value={hideCounts}
            onPress={onToggleHideCounts}
          />
        </View>

        <View className="flex-1" />

        {/* Delete Reel */}
        <View className="border-t border-white/10 pb-5 pt-2">
          <YourReelOptionRow
            icon="trash-outline"
            label="Delete Reel"
            danger
            onPress={onDelete}
          />
        </View>
      </Pressable>
    </Pressable>
  </Modal>
);