import React, { memo, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, Image, Platform } from "react-native";
import { Avatar } from "../ui";
import { api } from "../../api/client";
import { EP } from "../../api/endpoints";


// Normalize IDs to avoid number/string mismatch
const normalizeId = (id) => {
  if (id === null || id === undefined) return null;
  return String(id).trim();
};

const ConnectionRow = ({ item, user, navigation, onLongPress, isSelected = false, selectionMode = false, onPressSelect }) => {
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const webLongPressTriggered = useRef(false);
  const browserHoldTimer = useRef(null);
  const browserHoldFired = useRef(false);
  const clearBrowserHold = () => { if (browserHoldTimer.current) { clearTimeout(browserHoldTimer.current); browserHoldTimer.current = null; } };
  const startBrowserTouchHold = () => {
    if (Platform.OS !== "web" || selectionMode || !onLongPress) return;
    clearBrowserHold(); browserHoldFired.current = false;
    browserHoldTimer.current = setTimeout(() => { browserHoldFired.current = true; webLongPressTriggered.current = true; onLongPress(); }, 550);
  };
  const startBrowserPointerHold = (event) => {
    if (Platform.OS !== "web" || event?.pointerType !== "mouse" || selectionMode || !onLongPress) return;
    clearBrowserHold(); browserHoldFired.current = false;
    browserHoldTimer.current = setTimeout(() => { browserHoldFired.current = true; webLongPressTriggered.current = true; onLongPress(); }, 550);
  };
  const finishBrowserHold = () => clearBrowserHold();
  useEffect(() => () => clearBrowserHold(), []);


  // Support both user_id and id
  const currentUserId = normalizeId(
    user?.user_id ?? user?.id
  );

  const targetUserId = normalizeId(
    item?.user_id ?? item?.id
  );

  // True when this row belongs to the logged-in user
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
        if (active) {
          setIsFollowing(Boolean(data?.is_following));
        }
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
      await api(
        isFollowing ? EP.unfollow : EP.follow,
        {
          method: "POST",
          body: { user_id: targetUserId },
        }
      );

      setIsFollowing((previous) => !previous);
    } catch (error) {
      console.warn("Follow action failed:", error?.message);
    } finally {
      setFollowLoading(false);
    }
  };

  const openProfile = () => {
    if (isOwnProfile) {
      navigation.navigate("Tabs", {
        screen: "Profile",
      });
    } else {
      navigation.navigate("UserProfile", {
        userId: targetUserId,
      });
    }
  };
  const openChat = () => {
    if (!targetUserId) return;

    navigation.navigate("Chat", {
      user_id: String(targetUserId),
      user: {
        ...item,
        user_id: String(targetUserId),
      },
    });
  };



  return (
    <Pressable
      onPress={() => {
        if (webLongPressTriggered.current) {
          webLongPressTriggered.current = false;
          return;
        }
        if (selectionMode) onPressSelect?.();
        else openChat();
      }}
      onLongPress={Platform.OS === "web" ? undefined : (selectionMode ? undefined : onLongPress)}
      onPressIn={startBrowserTouchHold}
      onPressOut={finishBrowserHold}
      onContextMenu={(event) => {
        event?.preventDefault?.();
        if (!selectionMode && onLongPress && !browserHoldFired.current) {
          clearBrowserHold(); browserHoldFired.current = true; webLongPressTriggered.current = true; onLongPress();
        }
      }}
      delayLongPress={550}
      className="flex-row items-center mx-0 mb-0.5 p-3.5 rounded-3xl"
      style={({ pressed }) => ({
        backgroundColor: isSelected ? "rgba(255,255,255,0.07)" : pressed ? "rgba(255,255,255,0.035)" : "transparent",
        borderWidth: 0,
        borderColor: "transparent",
        transform: [{ scale: 1 }],
        opacity: 1,
      })}
    >
      {/* Profile Avatar */}
      <Pressable
        onPress={() => {
          if (webLongPressTriggered.current) { webLongPressTriggered.current = false; return; }
          if (selectionMode) onPressSelect?.();
          else openProfile();
        }}
        onPressIn={startBrowserTouchHold}
        onPressOut={finishBrowserHold}
        className="active:opacity-80"
        hitSlop={5}
      >
        <Avatar
          uri={item.profile_photo}
          name={item.name || item.username}
          size={50}
        />
      </Pressable>

     {/* User Information */}
<View className="flex-1 ml-3.5">
  <View className="flex-row items-center">
    <Text
      className="text-ink text-[16px] font-bold"
      numberOfLines={1}
    >
      {item.name || item.username}
    </Text>

    {!!item.ai_spirit_available && (
     <Pressable
  onPress={() => {
    if (webLongPressTriggered.current) { webLongPressTriggered.current = false; return; }
    if (selectionMode) onPressSelect?.();
    else navigation.navigate("AiSpirit", {
      ownerId: item.id,
      ownerName: item.name || item.username,
      isOwner: false,
    });
  }}
  onPressIn={startBrowserTouchHold}
  onPressOut={finishBrowserHold}
  hitSlop={10}
  className="ml-2 w-9 h-9 rounded-full items-center justify-center"
  style={{
    backgroundColor: "rgba(139,92,246,0.16)",
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.65)",
    shadowColor: "#a78bfa",
    shadowOpacity: 0.7,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 0 },
    elevation: 7,
    overflow: "visible",
    marginRight: 10,
  }}
>
  <Image
    source={require("../../../assets/loading.gif")}
    style={{
      width: 29,
      height: 29,
    }}
    resizeMode="contain"
  />

  <Text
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
    }}
  >
    AI
  </Text>
</Pressable>
    )}
  </View>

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
      {/* Right Side: Time, Unread Count & Follow */}
      <View className="items-end ml-2">

        <View className="flex-row items-center mb-2">
          {!!item.last_message_at && (
            <Text
              style={{
                color:
                  Number(item.unread_count) > 0
                    ? "#168BFF"
                    : "#8B93A3",
                fontSize: 10,
                fontWeight:
                  Number(item.unread_count) > 0
                    ? "800"
                    : "400",
              }}
            >
              {getLastMessageTime(item.last_message_at)}
            </Text>
          )}

          {Number(item.unread_count) > 0 && (
            <View
              style={{
                marginLeft: 6,
                width: Number(item.unread_count) > 9 ? 22 : 18,
                height: 18,
                borderRadius: 10,
                backgroundColor: "#2F7CFF",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: "#FFFFFF",
                  fontSize: 9,
                  fontWeight: "800",
                  lineHeight: 11,
                }}
              >
                {Number(item.unread_count) > 99
                  ? "99+"
                  : item.unread_count}
              </Text>
            </View>
          )}
        </View>


        {/* Never show Follow button on own profile */}
        {!isOwnProfile && targetUserId && (
          <Pressable
            onPress={() => {
              if (webLongPressTriggered.current) { webLongPressTriggered.current = false; return; }
              if (selectionMode) onPressSelect?.();
              else handleFollowToggle();
            }}
            onPressIn={startBrowserTouchHold}
            onPressOut={finishBrowserHold}
            disabled={selectionMode || followLoading}
            className="min-w-0 h-9 px-3 rounded-[12px] items-center justify-center self-end active:opacity-80"
            style={
              isFollowing
                ? {
                  backgroundColor: "transparent",
                  borderWidth: 1.5,
                  borderColor: "#F3F4F6",
                }
                : {
                  backgroundColor: "#247DFE",
                  borderWidth: 1.5,
                  borderColor: "#247DFE",
                }
            }
          >
            <Text className="text-white text-[12px] font-semibold">
              {followLoading
                ? "..."
                : isFollowing
                  ? "Following"
                  : "Follow"}
            </Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
};

export default memo(ConnectionRow);
