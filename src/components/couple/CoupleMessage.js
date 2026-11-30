import React from "react";
import { View, Text, Pressable, Image, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Video, ResizeMode } from "expo-av";

import { absUrl } from "../../api/client";
import { parseTime } from "../chat/chatUtils";

// Message delivery status
const tick = (item) => {
  if (item.status === "seen") {
    return ["checkmark-done", "#e8f9ff"];
  }

  if (item.status === "delivered") {
    return ["checkmark-done", "rgba(255,255,255,0.75)"];
  }

  if (item.status === "sent") {
    return ["checkmark", "rgba(255,255,255,0.75)"];
  }

  return ["time-outline", "rgba(255,255,255,0.75)"];
};

// Normalize user IDs
const normalizeId = (id) => {
  if (id === null || id === undefined) return null;
  return String(id).trim();
};

export default function CoupleMessage({ item, user, accent }) {
  // Support both user.id and user.user_id
  const currentUserId = normalizeId(
    user?.user_id ?? user?.id
  );

  const senderId = normalizeId(item?.sender_id);

  // Correct sender identification
  const mine =
    currentUserId !== null &&
    senderId !== null &&
    currentUserId === senderId;

  // Message status
  const [ti, tc] = mine
    ? tick(item)
    : [null, null];

  // Message time
  const parsedTime = parseTime(item?.created_at);

  const t = parsedTime
    ? parsedTime.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  // Media handling
  const url = item?.media_url
    ? absUrl(item.media_url)
    : null;

  const isImg = item?.media_type === "image";
  const isVid = item?.media_type === "video";

  const hasMedia = Boolean(
    item?.media_url && (isImg || isVid)
  );

  const isPending = Boolean(item?.pending);

  return (
    <View
      className={`max-w-[80%] rounded-[22px] overflow-hidden ${
        hasMedia && !item?.content
          ? "p-1"
          : "px-4 pt-2.5 pb-2"
      } ${
        mine
          ? "self-end rounded-br-md"
          : "self-start bg-white border border-black/5 rounded-bl-md"
      } ${isPending ? "opacity-70" : ""}`}
      style={
        mine
          ? { backgroundColor: accent }
          : undefined
      }
    >
      {/* Image message */}
      {isImg && url ? (
        <Pressable
          onPress={() => Linking.openURL(url)}
        >
          <Image
            source={{ uri: url }}
            className="w-[200px] h-[200px] rounded-xl mb-1"
            resizeMode="cover"
          />
        </Pressable>
      ) : null}

      {/* Video message */}
      {isVid && url ? (
        <Video
          source={{ uri: url }}
          useNativeControls
          resizeMode={ResizeMode.CONTAIN}
          style={{
            width: 200,
            height: 200,
            borderRadius: 12,
            marginBottom: 4,
            backgroundColor: "#000",
          }}
        />
      ) : null}

      {/* Audio / Document message */}
      {item?.media_url && !isImg && !isVid ? (
        <Pressable
          onPress={() => Linking.openURL(url)}
          className="flex-row items-center mb-1.5 pr-3 py-2 pl-2 rounded-xl bg-black/10 active:opacity-70"
        >
          <View className="w-8 h-8 rounded-lg bg-white/20 items-center justify-center">
            <Ionicons
              name={
                item.media_type === "audio"
                  ? "musical-notes"
                  : "document-text"
              }
              size={16}
              color={mine ? "#fff" : accent}
            />
          </View>

          <Text
            className={`text-[13px] font-semibold ml-2.5 ${
              mine
                ? "text-white"
                : "text-[#382b3b]"
            }`}
          >
            {item.media_type === "audio"
              ? "Play audio"
              : "Open file"}
          </Text>
        </Pressable>
      ) : null}

      {/* Text message */}
      {item?.content ? (
        <Text
          className={`text-[15px] leading-[21px] ${
            mine
              ? "text-white"
              : "text-[#382b3b]"
          }`}
        >
          {item.content}
        </Text>
      ) : null}

      {/* Time and read receipts */}
      <View
        className={`flex-row justify-end items-center gap-1 ${
          hasMedia && !item?.content
            ? "pr-2 pb-1"
            : "mt-0.5"
        }`}
      >
        <Text
          className={`text-[10px] ${
            mine
              ? "text-white/75"
              : "text-[#968b98]"
          }`}
        >
          {t}
        </Text>

        {mine && ti ? (
          <Ionicons
            name={ti}
            size={14}
            color={tc}
          />
        ) : null}
      </View>
    </View>
  );
}
