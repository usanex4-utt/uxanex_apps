import { memo, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Image, useWindowDimensions, Alert } from "react-native";
import { Avatar } from "../ui";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

const MAX_LETTERS = 12;

// 12 letters se lamba ho to ".." lagao (emoji beech se nahi katega)
const shortName = (value, max = MAX_LETTERS) => {
  const clean = String(value ?? "").trim();
  const letters = Array.from(clean);
  if (letters.length <= max) return clean;
  return `${letters.slice(0, max).join("").trimEnd()}..`;
};

// Normalize IDs to avoid number/string mismatch
const normalizeId = (id) => {
  if (id === null || id === undefined) return null;
  return String(id).trim();
};

const parseDate = (value) => {
  const normalized =
    typeof value === "string" && !/(Z|[+-]\d{2}:\d{2})$/i.test(value) ? `${value}Z` : value;
  return new Date(normalized);
};

const getLastMessageTime = (dateValue) => {
  if (!dateValue) return "";

  const date = parseDate(dateValue);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return date.toLocaleDateString([], { day: "numeric", month: "short" });
};

const ConnectionRow = ({
  item,
  user,
  navigation,
  onLongPress,
  isSelected = false,
  selectionMode = false,
  onPressSelect,
}) => {
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const longPressTriggeredRef = useRef(false);

  // Responsive sizes
  const { width } = useWindowDimensions();
  const isNarrow = width < 360;
  const avatarSize = isNarrow ? 44 : 50;
  const nameSize = isNarrow ? 14 : 16;
  const aiSize = isNarrow ? 30 : 36;
  const aiIconSize = isNarrow ? 24 : 29;

  // Use React Native Pressable's native long-press recognizer. It works
  // across touch devices and React Native Web; the context-menu fallback
  // covers desktop/mobile browsers that emit a native contextmenu event.
  const handleCardLongPress = () => {
    if (selectionMode || !onLongPress) return;
    longPressTriggeredRef.current = true;
    onLongPress();
  };

  const handleContextMenu = (event) => {
    event?.preventDefault?.();
    handleCardLongPress();
  };

  // Long press ke baad wala tap ignore karo
  const handlePress = (action) => () => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    if (selectionMode) onPressSelect?.();
    else action();
  };

  const currentUserId = normalizeId(user?.user_id ?? user?.id);
  const targetUserId = normalizeId(item?.user_id ?? item?.id);

  const isOwnProfile =
    currentUserId !== null && targetUserId !== null && currentUserId === targetUserId;

  const fam = item?.category === "family";
  const fullName = item.name || item.username;
  const unread = Number(item.unread_count) || 0;
  const isUnread = unread > 0 || (item._reactionAt >= 0 && !item._reactionIsRead);

  // Fetch follow status only for other users
  useEffect(() => {
    let active = true;

    if (!targetUserId || isOwnProfile) {
      setIsFollowing(false);
      return () => {
        active = false;
      };
    }

    api(EP.followStatus(encodeURIComponent(targetUserId)))
      .then((data) => {
        if (active) setIsFollowing(Boolean(data?.is_following));
      })
      .catch((error) => {
        console.warn("Follow status error:", error?.message);
      });

    return () => {
      active = false;
    };
  }, [targetUserId, isOwnProfile]);

  const handleFollowToggle = async () => {
    if (isOwnProfile || !targetUserId || followLoading) return;

    setFollowLoading(true);

    try {
      await api(isFollowing ? EP.unfollow : EP.follow, {
        method: "POST",
        body: { user_id: targetUserId },
      });
      setIsFollowing((previous) => !previous);
    } catch (error) {
      console.warn("Follow action failed:", error?.message);
    } finally {
      setFollowLoading(false);
    }
  };

  const openProfile = () => {
    if (isOwnProfile) {
      navigation.navigate("Tabs", { screen: "Profile" });
    } else {
      navigation.navigate("UserProfile", { userId: targetUserId });
    }
  };

  const openChat = () => {
    if (!targetUserId) return;

    navigation.navigate("Chat", {
      user_id: targetUserId,
      user: { ...item, user_id: targetUserId },
      ...(item._reactionMessageId ? { targetMessageId: String(item._reactionMessageId) } : {}),
      ...(item._reactionNotificationId
        ? { reactionNotificationId: item._reactionNotificationId }
        : {}),
    });
  };

  const openAiSpirit = () => {
    navigation.navigate("AiSpirit", {
      ownerId: item.id,
      ownerName: fullName,
      isOwner: false,
    });
  };

  return (
    <Pressable
      onPress={handlePress(openChat)}
      onLongPress={handleCardLongPress}
      delayLongPress={600}
      onContextMenu={handleContextMenu}
      className={`flex-row items-center mb-0.5 py-3.5 rounded-3xl ${
        isNarrow ? "px-3" : "px-5"
      } active:bg-white/5` }
      style={
        isSelected
          ? {
              borderWidth: 1,
              borderColor: "rgba(36,125,254,0.35)",
            }
          : undefined
      }
    >
      {/* Avatar */}
      <Pressable
        onPress={handlePress(openProfile)}
        className="active:opacity-80"
        hitSlop={5}
      >
        <Avatar uri={item.profile_photo} name={fullName} size={avatarSize} />
      </Pressable>

      {/* User Information */}
      <View className={`flex-1 min-w-0 ${isNarrow ? "ml-2.5" : "ml-3.5"}`}>
        <View className="flex-row items-center">
          <Text
            className="text-ink font-bold shrink"
            style={{ fontSize: nameSize }}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {shortName(fullName)}
          </Text>

          {!!item.ai_spirit_available && (
            <Pressable
              onPress={handlePress(openAiSpirit)}
              hitSlop={10}
              className="ml-2 rounded-full items-center justify-center"
              style={{
                width: aiSize,
                height: aiSize,
                marginRight: 16,
                backgroundColor: "rgba(139,92,246,0.16)",
                borderWidth: 1,
                borderColor: "rgba(167,139,250,0.65)",
                shadowColor: "#a78bfa",
                shadowOpacity: 0.7,
                shadowRadius: 9,
                shadowOffset: { width: 0, height: 0 },
                elevation: 7,
                overflow: "visible",
              }}
            >
              <Image
                source={require("../../../assets/loading.gif")}
                style={{ width: aiIconSize, height: aiIconSize }}
                resizeMode="contain"
              />

              <Text
                allowFontScaling={false}
                style={{
                  position: "absolute",
                  right: -16,
                  top: 8,
                  fontSize: 9,
                  fontWeight: "900",
                  color: "#ffffff",
                  backgroundColor: "#8b5cf6",
                  paddingHorizontal: 4,
                  paddingVertical: 2,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: "#c4b5fd",
                  overflow: "hidden",
                }}
              >
                AI
              </Text>
            </Pressable>
          )}
        </View>

        <View className="flex-row items-center mt-1">
          <Text
            className="text-muted text-[12px] shrink"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            @{shortName(item.username)}
          </Text>

          {item.category ? (
            <View
              className={`ml-2 px-2 py-0.5 rounded-full border ${
                fam ? "bg-[#ed80dc]/12 border-[#ed80dc]/30" : "bg-brand/12 border-brand/30"
              }`}
            >
              <Text
                className={`text-[10px] font-bold capitalize ${
                  fam ? "text-[#f29be4]" : "text-[#6aa8ff]"
                }`}
                maxFontSizeMultiplier={1.2}
              >
                {item.category}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Right Side: Time, Unread Count, Archive Menu & Follow */}
      <View className="items-end ml-2 shrink-0">
        <View className="flex-row items-center mb-2">
          {!!item.last_message_at && (
            <Text
              maxFontSizeMultiplier={1.2}
              style={{
                color: isUnread ? "#168BFF" : "#8B93A3",
                fontSize: 10,
                fontWeight: isUnread ? "800" : "400",
              }}
            >
              {getLastMessageTime(item.last_message_at)}
            </Text>
          )}

          {unread > 0 && (
            <View
              style={{
                marginLeft: 6,
                minWidth: 18,
                height: 18,
                paddingHorizontal: 4,
                borderRadius: 10,
                backgroundColor: "#2F7CFF",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                allowFontScaling={false}
                style={{
                  color: "#FFFFFF",
                  fontSize: 9,
                  fontWeight: "800",
                  lineHeight: 11,
                }}
              >
                {unread > 99 ? "99+" : unread}
              </Text>
            </View>
          )}
        </View>

        {!isOwnProfile && !!targetUserId && (\n          <Pressable\n            onPress={handlePress(() => Alert.alert(\n              item.is_archived ? "Unarchive conversation?" : "Archive conversation?",\n              item.is_archived ? "This conversation will return to your connection list." : "This conversation will move to Archived.",\n              [\n                { text: "Cancel", style: "cancel" },\n                { text: item.is_archived ? "Unarchive" : "Archive", onPress: () => onToggleArchive?.(item) },\n              ],\n            ))}\n            hitSlop={8}\n            className="mb-2 p-1"\n          >\n            <Text style={{ color: "#9AA7BB", fontSize: 18, fontWeight: "700" }}>⋮</Text>\n          </Pressable>\n        )}\n\n        {!isOwnProfile && !!targetUserId && (
          <Pressable
            onPress={handlePress(handleFollowToggle)}
            disabled={followLoading}
            className={`h-9 rounded-[12px] items-center justify-center self-end active:opacity-80 ${
              isNarrow ? "px-2" : "px-3"
            }`}
            style={{
              backgroundColor: isFollowing ? "transparent" : "#247DFE",
              borderWidth: 1.5,
              borderColor: isFollowing ? "#F3F4F6" : "#247DFE",
            }}
          >
            <Text className="text-white text-[12px] font-semibold" maxFontSizeMultiplier={1.2}>
              {followLoading ? "..." : isFollowing ? "Following" : "Follow"}
            </Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
};

// Callback props are ignored on purpose: they only close over `item` and a
// stable toggle function, so a new function identity changes nothing on screen.
export default memo(
  ConnectionRow,
  (prev, next) =>
    prev.item === next.item &&
    prev.user === next.user &&
    prev.navigation === next.navigation &&
    prev.isSelected === next.isSelected &&
    prev.selectionMode === next.selectionMode &&\n    prev.onToggleArchive === next.onToggleArchive,
);
