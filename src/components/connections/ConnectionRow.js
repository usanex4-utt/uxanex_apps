import React, { memo, useEffect, useState } from "react";
import { View, Text, Pressable, InteractionManager } from "react-native";
import { Avatar } from "../ui";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";

// ── Module-level cache (5-minute TTL) ──────────────
// Avoids one /follow-status request per row on mount.
const FOLLOW_CACHE_TTL_MS = 5 * 60 * 1000;
const followCache = new Map(); // key: `${currentUserId}:${targetUserId}`

const cacheKey = (from, to) => `${from}:${to}`;

const getCached = (from, to) => {
  const entry = followCache.get(cacheKey(from, to));
  if (!entry) return undefined;
  if (Date.now() - entry.at > FOLLOW_CACHE_TTL_MS) {
    followCache.delete(cacheKey(from, to));
    return undefined;
  }
  return entry.value;
};

const setCached = (from, to, value) => {
  followCache.set(cacheKey(from, to), { value, at: Date.now() });
};

// Normalize IDs
const normalizeId = (id) => {
  if (id === null || id === undefined) return null;
  return String(id).trim();
};

const ConnectionRow = ({
  item,
  user,
  navigation,
  onLongPress,
  isFollowing: isFollowingProp, // optional prop — skips fetch if provided
}) => {
  const [isFollowing, setIsFollowing] = useState(
    Boolean(isFollowingProp)
  );
  const [followLoading, setFollowLoading] = useState(false);

  const currentUserId = normalizeId(user?.user_id ?? user?.id);
  const targetUserId = normalizeId(item?.user_id ?? item?.id);

  const isOwnProfile =
    currentUserId !== null &&
    targetUserId !== null &&
    currentUserId === targetUserId;

  const fam = item?.category === "family";

  const getLastMessageTime = (dateValue) => {
    if (!dateValue) return "";
    const normalizedDate =
      typeof dateValue === "string" &&
      !/(Z|[+-]\d{2}:\d{2})$/i.test(dateValue)
        ? `${dateValue}Z`
        : dateValue;
    const date = new Date(normalizedDate);
    if (Number.isNaN(date.getTime())) return "";

    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

    if (isToday) {
      return date.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
    }
    if (isYesterday) return "Yesterday";
    return date.toLocaleDateString([], {
      day: "numeric",
      month: "short",
    });
  };

  // Fetch follow status only for other users, only if not provided.
  useEffect(() => {
    if (!targetUserId || isOwnProfile) {
      setIsFollowing(false);
      return;
    }

    // Parent provided the value — no fetch needed.
    if (typeof isFollowingProp === "boolean") {
      setIsFollowing(isFollowingProp);
      return;
    }

    // Cache hit — instant, no network.
    const cached = getCached(currentUserId, targetUserId);
    if (typeof cached === "boolean") {
      setIsFollowing(cached);
      return;
    }

    let active = true;

    // Stagger requests so we don't fire N in parallel on mount.
    const task = InteractionManager.runAfterInteractions(() => {
      api(EP.followStatus(encodeURIComponent(targetUserId)))
        .then((data) => {
          const value = Boolean(data?.is_following);
          setCached(currentUserId, targetUserId, value);
          if (active) setIsFollowing(value);
        })
        .catch((err) => {
          console.warn("Follow status error:", err?.message);
        });
    });

    return () => {
      active = false;
      task.cancel?.();
    };
  }, [currentUserId, targetUserId, isOwnProfile, isFollowingProp]);

  const handleFollowToggle = async () => {
    if (isOwnProfile || !targetUserId || followLoading) return;
    setFollowLoading(true);
    try {
      await api(isFollowing ? EP.unfollow : EP.follow, {
        method: "POST",
        body: { user_id: targetUserId },
      });
      const next = !isFollowing;
      setIsFollowing(next);
      // Keep cache in sync so other rows update too.
      setCached(currentUserId, targetUserId, next);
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
      user: { ...item, user_id: String(targetUserId) },
      user_id: String(targetUserId),
    });
  };

  

  return (
    <Pressable
      onPress={openChat}
      onLongPress={onLongPress}
      className="flex-row items-center mx-0 mb-0.5 p-3.5 rounded-3xl"
      style={({ pressed }) => ({
        backgroundColor: pressed
          ? "rgba(47,124,255,0.18)"
          : "transparent",
        transform: [{ scale: pressed ? 0.97 : 1 }],
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <Pressable
        onPress={openProfile}
        className="active:opacity-80"
        hitSlop={5}
      >
        <View className="p-0.5 rounded-full border border-brand/40">
          <Avatar
            uri={item.profile_photo}
            name={item.name || item.username}
            size={50}
          />
        </View>
      </Pressable>

      <View className="flex-1 ml-3.5">
        <Text
          className="text-ink text-[16px] font-bold"
          numberOfLines={1}
        >
          {item.name || item.username}
        </Text>

        <View className="flex-row items-center mt-1">
          <Text
            className="text-muted text-[12px] flex-shrink"
            numberOfLines={1}
          >
            @{item.username}
          </Text>

          {item.category ? (
            <View
              className={`ml-2 px-2 py-0.5 rounded-full border ${
                fam
                  ? "bg-[#ed80dc]/12 border-[#ed80dc]/30"
                  : "bg-brand/12 border-brand/30"
              }`}
            >
              <Text
                className={`text-[10px] font-bold capitalize ${
                  fam ? "text-[#f29be4]" : "text-[#6aa8ff]"
                }`}
              >
                {item.category}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View className="items-end ml-2">
        <View className="flex-row items-center mb-2">
          {!!item.last_message_at && (
            <Text className="text-muted text-[10px]">
              {getLastMessageTime(item.last_message_at)}
            </Text>
          )}
          {Number(item.unread_count) > 0 && (
            <View className="ml-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand items-center justify-center">
              <Text className="text-white text-[10px] font-bold">
                {Number(item.unread_count) > 99
                  ? "99+"
                  : item.unread_count}
              </Text>
            </View>
          )}
        </View>

        {!isOwnProfile && targetUserId && (
          <Pressable
            onPress={handleFollowToggle}
            disabled={followLoading}
            className={`px-3 py-2 rounded-full ${
              isFollowing
                ? "border border-white/20 bg-white/5"
                : "bg-brand"
            }`}
          >
            <Text
              className={`text-[12px] font-bold ${
                isFollowing ? "text-ink" : "text-white"
              }`}
            >
              {followLoading ? "..." : isFollowing ? "Following" : "Follow"}
            </Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
};

export default memo(ConnectionRow);
