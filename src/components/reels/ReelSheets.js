import React from "react";
import {
  View,
  Animated,
  Text,
  Modal,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "../ui";
import { fmt } from "../../lib/fmt";
import useResponsive from "../../hooks/useResponsive";

// ============================================
// USER ID NORMALIZATION
// ============================================

const normalizeId = (id) => {
  if (id === null || id === undefined) return null;
  return String(id).trim();
};

const getCurrentUserId = (user) => normalizeId(user?.user_id ?? user?.id);

const getAuthorId = (item) =>
  normalizeId(item?.user_id ?? item?.user?.user_id ?? item?.user?.id);

const isMine = (item, user) => {
  const currentUserId = getCurrentUserId(user);
  const authorId = getAuthorId(item);

  return (
    currentUserId !== null && authorId !== null && currentUserId === authorId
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

  const mins = Math.max(0, Math.floor((Date.now() - t) / 60000));

  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;

  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;

  return `${Math.floor(hrs / 24)}d`;
};

// ============================================
// SHEET SHELL
// Backdrop + bottom-anchored panel. On wide screens the panel is capped
// and centered so sheets never stretch across a tablet / browser.
// ============================================

const SHEET_MAX_W = "w-full max-w-[560px] self-center";

const SheetShell = ({ visible, onClose, panelClassName = "", children }) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
    statusBarTranslucent
    supportedOrientations={[
      "portrait",
      "portrait-upside-down",
      "landscape",
      "landscape-left",
      "landscape-right",
    ]}
  >
    <Pressable className="flex-1 bg-black/60 justify-end" onPress={onClose}>
      <Pressable
        className={`${SHEET_MAX_W} border-t border-white/10 rounded-t-[24px] sm:rounded-t-[28px] ${panelClassName}`}
        onPress={() => {}}
      >
        {children}
      </Pressable>
    </Pressable>
  </Modal>
);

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

const MenuRow = ({ icon, label, onPress, danger, chevron }) => {
  const isDelete = icon === "trash-outline";

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center h-14 active:opacity-60"
    >
      <View
        className={`w-9 h-9 rounded-xl items-center justify-center ${
          isDelete ? "" : danger ? "bg-red-500/15" : "bg-white/8"
        }`}
      >
        <Ionicons
          name={icon}
          size={18}
          color={isDelete ? "#ffffff" : danger ? "#ff6b6b" : "#dbe4f3"}
        />
      </View>

      <Text
        numberOfLines={1}
        className={`flex-1 ml-3 text-[14px] sm:text-[15px] font-medium ${
          isDelete ? "text-white" : danger ? "text-danger" : "text-ink"
        }`}
      >
        {label}
      </Text>

      {chevron && (
        <Ionicons name="chevron-forward" size={16} color="#5d6a80" />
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
      panelClassName="h-[78%] md:h-[80%] bg-[#0b1220]"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <SheetHandle />

        {/* Header */}
        <View className="h-11 flex-row items-center justify-center border-b border-white/10">
          <Text className="text-white font-bold text-[14px] sm:text-[15px]">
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
          <ActivityIndicator color="#247cff" className="mt-8" />
        ) : (
          <FlatList
            className="flex-1"
            data={comments.filter((c) => !c.parent_comment_id)}
            keyExtractor={(c) => String(c.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="px-3 py-3 gap-3 sm:px-4 sm:py-4 sm:gap-4"
            ListEmptyComponent={
              <View className="items-center pt-10 px-6">
                <Ionicons
                  name="chatbubbles-outline"
                  size={34}
                  color="#5d6a80"
                />

                <Text className="text-[#9aa7bb] text-[13px] mt-3 text-center">
                  No comments yet. Start the conversation.
                </Text>
              </View>
            }
            renderItem={({ item: c }) => {
              const canDeleteThisComment = canDeleteComment && isMine(c, user);

              const replies = comments.filter(
                (reply) => String(reply.parent_comment_id) === String(c.id)
              );

              return (
                <View className="flex-row items-start">
                  {/* Comment avatar */}
                  <Pressable
                    onPress={() => openUser?.(c.user?.user_id ?? c.user?.id)}
                  >
                    <Avatar
                      uri={c.user?.profile_photo}
                      name={c.user?.name || c.user?.username}
                      size={avatarSize}
                    />
                  </Pressable>

                  <View className="flex-1 min-w-0 ml-2.5 sm:ml-3">
                    {/* Main comment */}
                    <View className="flex-row items-start">
                      <View className="flex-1 min-w-0 self-start bg-[#121b2e] rounded-2xl rounded-tl-md px-3 py-2 sm:px-3.5 sm:py-2.5">
                        <View className="flex-row items-center flex-wrap gap-x-2 mb-0.5">
                          <Pressable
                            onPress={() =>
                              openUser?.(c.user?.user_id ?? c.user?.id)
                            }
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
                              {c.liked ? "♥ Liked" : "♡ Like"} ·{" "}
                              {fmt(c.likes_count)}
                            </Text>
                          </Pressable>

                          <Pressable onPress={() => setReplyTo?.(c)}>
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
                        canDeleteComment && isMine(reply, user);

                      return (
                        <View
                          key={String(reply.id)}
                          className="flex-row items-start mt-3 ml-1 sm:ml-2"
                        >
                          <Pressable
                            onPress={() =>
                              openUser?.(
                                reply.user?.user_id ?? reply.user?.id
                              )
                            }
                          >
                            <Avatar
                              uri={reply.user?.profile_photo}
                              name={reply.user?.name || reply.user?.username}
                              size={replyAvatarSize}
                            />
                          </Pressable>

                          <View className="flex-1 min-w-0 ml-2">
                            <View className="flex-row items-start">
                              <View className="flex-1 min-w-0 bg-[#121b2e] rounded-xl px-3 py-2">
                                <View className="flex-row items-center flex-wrap gap-x-2">
                                  <Pressable
                                    onPress={() =>
                                      openUser?.(
                                        reply.user?.user_id ?? reply.user?.id
                                      )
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
          <View className="flex-row items-center justify-between px-3 sm:px-4 py-2 bg-[#121b2e]">
            <View className="flex-row items-center gap-2 flex-1 min-w-0">
              <Avatar
                uri={replyTo.user?.profile_photo}
                name={replyTo.user?.name || replyTo.user?.username}
                size={30}
              />

              <Text
                numberOfLines={1}
                className="text-[#8fb4ff] text-[12px] flex-1"
              >
                Replying to @{replyTo.user?.username}
              </Text>
            </View>

            <Pressable
              onPress={() => setReplyTo(null)}
              hitSlop={10}
              className="ml-2"
            >
              <Ionicons name="close" size={18} color="#9aa7bb" />
            </Pressable>
          </View>
        )}

        {/* Comment input */}
        <View
          className="flex-row items-center gap-2 sm:gap-2.5 px-3 sm:px-3.5 pt-2.5 border-t border-white/10 bg-[#0b1220]"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <TextInput
            value={draft}
            onChangeText={setDraft}
            maxLength={2000}
            placeholder="Add a comment…"
            placeholderTextColor="#71809a"
            className="flex-1 min-w-0 h-10 sm:h-11 px-4 rounded-full bg-[#121b2e] border border-white/10 text-white text-[14px]"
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
            <Ionicons
              name="arrow-up"
              size={20}
              color={hasDraft ? "#fff" : "#5d6a80"}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SheetShell>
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
  const insets = useSafeAreaInsets();
  const reel = sheet?.reel;

  const isOwner = isMine(reel, user);

  const canDownload = typeof download === "function" && !reel?.disable_download;
  const canReport = typeof report === "function";
  const canRemove = typeof remove === "function";
  const canNotInterested = typeof notInterested === "function";

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      panelClassName="bg-[#0b1220] px-4 sm:px-5 max-h-[85%]"
    >
      <View style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
        <SheetHandle />

        {sheet?.type === "report" ? (
          <>
            <View className="flex-row items-center pt-3 pb-2">
              <Pressable
                onPress={() => setSheet({ type: "menu", reel: sheet.reel })}
                hitSlop={10}
                className="mr-3 active:opacity-60"
              >
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </Pressable>

              <Text className="flex-1 text-white text-[16px] sm:text-[17px] font-bold">
                Why are you reporting this?
              </Text>
            </View>

            <Text className="text-[#9aa7bb] text-[12px] mb-2">
              Your report is anonymous.
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {REPORT_REASONS.map((r) => (
                <MenuRow
                  key={r}
                  icon="flag-outline"
                  label={r}
                  chevron
                  onPress={() => report?.(sheet.reel, r)}
                />
              ))}
            </ScrollView>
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
                      onPress={() => setSheet({ type: "report", reel })}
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
      </View>
    </SheetShell>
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
  <Pressable onPress={onPress} className="flex-row items-center h-11">
    <View className="w-8 items-center justify-center">
      <Ionicons name={icon} size={19} color={danger ? "#ff626b" : "#cbd5e1"} />
    </View>

    <Text
      numberOfLines={1}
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
      <Ionicons name="chevron-forward" size={15} color="#64748b" />
    )}
  </Pressable>
);

// ============================================
// YOUR REEL OPTIONS SIDE PANEL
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
}) => {
  const insets = useSafeAreaInsets();
  const slideX = React.useRef(new Animated.Value(420)).current;

  React.useEffect(() => {
    if (visible) {
      slideX.setValue(420);
      Animated.spring(slideX, { toValue: 0, useNativeDriver: true, damping: 24, stiffness: 220, mass: 0.8 }).start();
    } else {
      slideX.setValue(420);
    }
  }, [visible, slideX]);

  const copyReelLink = async () => {
    const link = reel?.share_url || reel?.url || reel?.video_url;
    if (!link) return;
    try {
      await Clipboard.setStringAsync(String(link));
      onClose?.();
    } catch (error) {
      console.warn("Unable to copy Reel link:", error);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      supportedOrientations={[
        "portrait",
        "portrait-upside-down",
        "landscape",
        "landscape-left",
        "landscape-right",
      ]}
    >
      <View className="flex-1 flex-row justify-end">
        <Pressable
          className="absolute inset-0 bg-black/35"
          onPress={onClose}
        />

        <Animated.View
          className="h-full w-[84%] max-w-[390px] border-l border-white/10 bg-[#101827]/90"
          style={{ paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom, 14), transform: [{ translateX: slideX }] }}
        >
          <Pressable onPress={() => {}} className="flex-1">
          <View className="flex-row items-center justify-between px-4 pb-4 border-b border-white/10">
            <View className="flex-row items-center flex-1">
              <View className="w-11 h-11 rounded-xl bg-white/10 items-center justify-center mr-3">
                <Ionicons name="film-outline" size={23} color="#e5e7eb" />
              </View>
              <View className="flex-1">
                <Text className="text-white text-[17px] font-bold">Reel Options</Text>
                <Text className="text-white/55 text-[11px] mt-0.5">Choose an action for this reel</Text>
              </View>
            </View>
            <Pressable onPress={onClose} hitSlop={12} className="w-9 h-9 rounded-full bg-white/10 items-center justify-center">
              <Ionicons name="close" size={21} color="#e5e7eb" />
            </Pressable>
          </View>

          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerClassName="px-4 pt-2 pb-3"
          >
            <YourReelOptionRow icon="share-social-outline" label="Share" onPress={onShare} />
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="repeat-outline" label="Repost" onPress={onRepost} />
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="bookmark-outline" label="Save" onPress={onSave} />
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="create-outline" label="Edit Reel" onPress={onEdit} />
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="play-circle-outline" label="Auto Scroll" toggle value={autoScroll} onPress={onToggleAutoScroll} />
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="scan-outline" label="View Full Screen" onPress={onFullScreen} />
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="download-outline" label="Turn Off Downloading" toggle value={disableDownloads} onPress={onToggleDownloads} />
            {!reel?.disable_download && (
              <>
                <View className="h-px bg-white/10" />
                <Pressable
                  onPress={onDownload}
                  disabled={isDownloading}
                  className="flex-row items-center h-12 active:opacity-60"
                >
                  <View className="w-8 items-center justify-center">
                    {isDownloading ? (
                      <ActivityIndicator size="small" color="#cbd5e1" />
                    ) : (
                      <Ionicons name="cloud-download-outline" size={20} color="#e5e7eb" />
                    )}
                  </View>
                  <Text className="flex-1 ml-3 text-[14px] font-semibold text-white">
                    {isDownloading ? "Downloading..." : "Download Reel"}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
                </Pressable>
              </>
            )}
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="eye-off-outline" label="Hide Count" toggle value={hideCounts} onPress={onToggleHideCounts} />
            <View className="h-px bg-white/10" />
            <YourReelOptionRow icon="link-outline" label="Copy Link" onPress={copyReelLink} />
          </ScrollView>

          <View className="px-4 pt-2 border-t border-white/10">
            <YourReelOptionRow icon="trash-outline" label="Delete Reel" danger onPress={onDelete} />
          </View>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
};
