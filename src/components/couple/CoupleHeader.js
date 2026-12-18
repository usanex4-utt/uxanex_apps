import React from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Avatar } from "../ui";
import { parseTime } from "../chat/chatUtils";

export default function CoupleHeader({ partner, onBack, conn, typing, online, lastSeen, mood, accent }) {
  const live = conn === "open" && (online || typing);
  const status = conn === "denied" ? "Unavailable"
    : conn !== "open" ? (conn === "connecting" ? "Connecting…" : "Reconnecting…")
    : typing ? "typing…"
    : online ? "online"
    : (() => {
        const d = parseTime(lastSeen);
        return d ? (() => {
          const hour = d.getHours();
          const hour12 = hour % 12 || 12;
          const minute = String(d.getMinutes()).padStart(2, "0");
          const period = hour >= 12 ? "PM" : "AM";
          return `last seen ${d.toLocaleDateString([], { day: "numeric", month: "short" })} ${hour12}:${minute} ${period}`;
        })() : "Couple chat";
      })();

  return (
    <View className="h-[64px] flex-row items-center px-3 overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.10)", borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.20)" }}>
      <BlurView intensity={42} tint="light" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      <View pointerEvents="none" style={{ position: "absolute", left: -30, top: -38, width: 150, height: 130, borderRadius: 90, overflow: "hidden" }}>
        <LinearGradient colors={["rgba(255,90,190,0.52)", "rgba(255,105,190,0.20)", "rgba(255,105,190,0.00)"]} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
      </View>
      <View pointerEvents="none" style={{ position: "absolute", right: -28, top: -42, width: 155, height: 138, borderRadius: 90, overflow: "hidden" }}>
        <LinearGradient colors={["rgba(255,205,70,0.48)", "rgba(255,190,55,0.20)", "rgba(255,190,55,0.00)"]} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1 }} />
      </View>
      <Pressable onPress={onBack} className="w-10 h-10 rounded-full items-center justify-center active:opacity-70" style={{ backgroundColor: "rgba(255,255,255,0.22)", borderWidth: 1, borderColor: "rgba(255,255,255,0.42)" }}>
        <Ionicons name="chevron-back" size={22} color="#382b3b" />
      </Pressable>
      <View className="ml-2.5">
        <View className="p-0.5 rounded-full border-2" style={{ borderColor: live ? "#2f9e6a" : `${accent}88`, backgroundColor: "rgba(255,255,255,0.22)" }}>
          <Avatar uri={partner.profile_photo} name={partner.name || "P"} size={36} />
        </View>
      </View>
      <View className="flex-1 ml-3">
        <Text className="text-[#382b3b] text-[16px] font-bold" numberOfLines={1}>{partner.name || partner.username || "Partner"}</Text>
        <Text className="text-[12px] mt-0.5" numberOfLines={1} style={{ color: live ? "#218653" : "#746879" }}>{status}</Text>
      </View>
      <View className="flex-row items-center pl-3 pr-3 h-9 rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.24)", borderWidth: 1, borderColor: "rgba(255,255,255,0.38)" }}>
        <Text className="text-[#493747] text-[12px] font-bold">{mood[1]}</Text>
      </View>
    </View>
  );
}