import React from "react";
import { View, Text, Pressable, Image, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Video, ResizeMode } from "expo-av";
import { absUrl } from "../../api/client";
import { parseTime } from "../chat/chatUtils";

const tick = (item) => {
  const status = String(item?.status || "").toLowerCase();

  if (status === "seen" || status === "read") {
    return ["checkmark-done", "#ff69b4"];
  }
  if (status === "delivered") {
    return ["checkmark-done", "rgba(255,255,255,0.9)"];
  }
  if (status === "sent") {
    return ["checkmark", "rgba(255,255,255,0.9)"];
  }
  return ["time-outline", "rgba(255,255,255,0.75)"];
};

export default function CoupleMessage({ item, user, accent, isMine }) {
  const [ti, tc] = isMine ? tick(item) : [null, null];

  const parsedTime = parseTime(item?.created_at);
  const t = parsedTime
    ? parsedTime.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const url = item?.media_url ? absUrl(item.media_url) : null;
  const isImg = item?.media_type === "image";
  const isVid = item?.media_type === "video";
  const hasMedia = Boolean(item?.media_url && (isImg || isVid));
  const isPending = Boolean(item?.pending);

  return (
    <View
      className={`max-w-[80%] rounded-[22px] overflow-hidden ${
        hasMedia && !item?.content ? "p-1" : "px-4 pt-2.5 pb-2"
      } ${isMine ? "rounded-br-md" : "rounded-bl-md"} ${
        isPending ? "opacity-70" : ""
      }`}
      style={{
        backgroundColor: isMine
          ? "rgba(31,105,205,0.96)"
          : "rgba(250,252,255,0.94)",
        borderWidth: 1,
        borderColor: isMine
          ? "rgba(135,190,255,0.55)"
          : "rgba(255,255,255,0.95)",
        shadowColor: isMine ? "#1d5da8" : "#66758a",
        shadowOpacity: 0.16,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
      }}
    >
      {isImg && url ? (
        <Pressable onPress={() => Linking.openURL(url)}>
          <Image
            source={{ uri: url }}
            className="w-[200px] h-[200px] rounded-xl mb-1"
            resizeMode="cover"
          />
        </Pressable>
      ) : null}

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

      {item?.media_url && !isImg && !isVid ? (
        <Pressable
          onPress={() => Linking.openURL(url)}
          className="flex-row items-center mb-1.5 pr-3 py-2 pl-2 rounded-xl bg-black/10 active:opacity-70"
        >
          <View className="w-8 h-8 rounded-lg bg-white/20 items-center justify-center">
            <Ionicons
              name={item.media_type === "audio" ? "musical-notes" : "document-text"}
              size={16}
              color={isMine ? "#fff" : accent}
            />
          </View>

          <Text
            className={`text-[13px] font-semibold ml-2.5 ${
              isMine ? "text-white" : "text-[#382b3b]"
            }`}
          >
            {item.media_type === "audio" ? "Play audio" : "Open file"}
          </Text>
        </Pressable>
      ) : null}

      {item?.content ? (
        <Text
          className={`text-[15px] leading-[21px] ${
            isMine ? "text-white" : "text-[#382b3b]"
          }`}
        >
          {item.content}
        </Text>
      ) : null}

      <View
        className={`flex-row justify-end items-center gap-1 ${
          hasMedia && !item?.content ? "pr-2 pb-1" : "mt-0.5"
        }`}
      >
        <Text
          className={`text-[10px] ${
            isMine ? "text-white/75" : "text-[#968b98]"
          }`}
        >
          {t}
        </Text>

        {isMine && ti ? (
          <Ionicons name={ti} size={15} color={tc} />
        ) : null}
      </View>
    </View>
  );
}
