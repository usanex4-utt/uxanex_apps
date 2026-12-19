// src/components/chat/ChatHeader.js
import React, { useCallback, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Avatar } from "../ui";
import { useCall } from "../../context/CallContext";

// Bar height without status-bar inset.
// Message list paddingTop = insets.top + CHAT_HEADER_HEIGHT
export const CHAT_HEADER_HEIGHT = 64;

/* Standalone round button (back / menu / search mode) */
const Btn = React.memo(function Btn({ icon, onPress, label, compact = false }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`${
        compact ? "w-9 h-9" : "w-10 h-10"
      } rounded-full items-center justify-center border border-white/10 bg-[#151515] active:opacity-60`}
    >
      <Ionicons name={icon} size={compact ? 18 : 20} color="#f2f2f2" />
    </Pressable>
  );
});

/* Borderless icon that lives INSIDE the capsule */
const InnerBtn = React.memo(function InnerBtn({
  icon,
  onPress,
  label,
  compact = false,
  color = "#f2f2f2",
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`${
        compact ? "w-8 h-8" : "w-9 h-9"
      } rounded-full items-center justify-center active:bg-white/10`}
    >
      <Ionicons name={icon} size={compact ? 18 : 20} color={color} />
    </Pressable>
  );
});

export default function ChatHeader({
  peer,
  name,
  status,
  live,
  online,
  error,
  searchOpen,
  query,
  setQuery,
  setSearchOpen,
  onMenu,
  onCouple,
  onBack,
  onProfile,
}) {
  const callCtx = useCall();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const compact = width < 380;
  const showCouple = width >= 340; // below this, put couple inside the menu

  const displayName = name || peer?.name || peer?.username || "User";
  const isOnline = !!online && !error;

  const startCall = useCallback(
    (type) => {
      const numericId = Number(peer?.id ?? peer?.db_id ?? peer?.user_id);

      if (!Number.isFinite(numericId) || numericId <= 0) {
        console.warn("[ChatHeader] invalid peer numeric id", { peer, name });
        Alert.alert(
          "Call failed",
          "Invalid contact ID. Please reopen the chat and try again."
        );
        return;
      }

      if (typeof callCtx?.initiateCall !== "function") {
        console.warn("[ChatHeader] CallProvider missing");
        Alert.alert("Call unavailable", "Calling is not ready yet.");
        return;
      }

      callCtx.initiateCall(
        {
          id: numericId,
          name: displayName,
          photo: peer?.profile_photo || null,
        },
        type
      );
    },
    [peer, name, displayName, callCtx]
  );

  const barStyle = useMemo(
    () => ({ height: insets.top + CHAT_HEADER_HEIGHT, paddingTop: insets.top }),
    [insets.top]
  );

  /* ---------------- Search mode ---------------- */
  if (searchOpen) {
    return (
      <View
        style={barStyle}
        className="flex-row items-center px-3 bg-black border-b border-white/5"
      >
        <Btn
          icon="chevron-back"
          label="Close search"
          compact={compact}
          onPress={() => {
            setSearchOpen(false);
            setQuery("");
          }}
        />

        <View className="flex-1 ml-2 h-11 flex-row items-center rounded-full bg-[#151515] border border-white/10 px-3">
          <Ionicons name="search" size={16} color="#858585" />
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder={`Search in chat with ${displayName}`}
            placeholderTextColor="#858585"
            returnKeyType="search"
            className="flex-1 ml-2 text-white text-[14px] py-0"
          />
          {!!query && (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#858585" />
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  /* ---------------- Normal mode ---------------- */
  return (
    <View
      style={barStyle}
      className={`absolute top-0 left-0 right-0 z-50 flex-row items-center bg-transparent ${
        compact ? "px-2" : "px-3"
      }`}
    >
      {/* Back */}
      <Btn
        icon="chevron-back"
        label="Back"
        compact={compact}
        onPress={onBack}
      />

      {/* ONE capsule: profile + name + status + couple + audio + video */}
      <View
        className={`flex-1 min-w-0 flex-row items-center rounded-full border border-white/10 bg-[#151515] ${
          compact ? "h-12 mx-1.5 pl-1.5 pr-1" : "h-14 mx-2 pl-2 pr-1.5"
        }`}
      >
        {/* Avatar + name + last seen (tappable) */}
        <Pressable
          onPress={onProfile}
          accessibilityRole="button"
          accessibilityLabel={`Open ${displayName}'s profile`}
          className="flex-1 min-w-0 flex-row items-center active:opacity-80"
        >
          <View>
            <Avatar
              uri={peer?.profile_photo}
              name={displayName}
              size={compact ? 32 : 38}
            />
            <View
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#151515] ${
                isOnline ? "bg-[#43d9a3]" : "bg-[#626262]"
              }`}
            />
          </View>

          <View className="flex-1 min-w-0 ml-2.5 mr-1">
            <Text
              className="text-white text-[14px] font-bold"
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {displayName}
            </Text>
            {!!status && (
              <Text
                className={`text-[11px] mt-0.5 ${
                  live ? "text-[#43d9a3] font-medium" : "text-[#a0a0a0]"
                }`}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {status}
              </Text>
            )}
          </View>
        </Pressable>

        {/* Thin divider */}
        <View className="w-px h-6 bg-white/10 mx-1" />

        {/* Actions inside the same border */}
        <View className="flex-row items-center">
          {showCouple && (
            <InnerBtn
              icon="heart-circle-outline"
              label="Couple space"
              compact={compact}
              onPress={onCouple}
              color="#ff7aa8"
            />
          )}
          <InnerBtn
            icon="call-outline"
            label="Voice call"
            compact={compact}
            onPress={() => startCall("audio")}
            color="#06a1b2"
          />
          <InnerBtn
            icon="videocam-outline"
            label="Video call"
            compact={compact}
            onPress={() => startCall("video")}
            color="#06a1b2"
          />
        </View>
      </View>

      {/* Menu */}
      <Btn
        icon="ellipsis-vertical"
        label="More options"
        compact={compact}
        onPress={onMenu}
      />
    </View>
  );
}