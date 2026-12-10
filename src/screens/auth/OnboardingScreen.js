import React, { useState } from "react";
import { View, Text, Pressable, StatusBar } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const PAGES = [
  {
    title: "Welcome to UtaNexa",
    description: "Your world. Your connections. Discover a place to connect, communicate and share your moments.",
    items: [
      ["people-outline", "Connect with people"],
      ["chatbubble-ellipses-outline", "Chat with friends"],
      ["play-circle-outline", "Explore Reels"],
      ["sparkles-outline", "Discover NEXA AI"],
    ],
  },
  {
    title: "Your Account & Privacy",
    description: "Keep your account secure and stay in control of your personal information.",
    items: [
      ["lock-closed-outline", "Use a strong password"],
      ["person-circle-outline", "Complete your profile"],
      ["shield-checkmark-outline", "Review your privacy settings"],
      ["key-outline", "Never share login details"],
    ],
  },
  {
    title: "Connect & Chat",
    description: "Stay in touch with people who matter and communicate respectfully.",
    items: [
      ["people-outline", "Connect with friends"],
      ["chatbubbles-outline", "Send private messages"],
      ["images-outline", "Share photos and videos"],
      ["hand-left-outline", "Respect other people"],
    ],
  },
  {
    title: "Reels & NEXA AI",
    description: "Explore short videos, share your creativity and discover the NEXA AI feature inside UtaNexa.",
    items: [
      ["play-outline", "Watch and explore Reels"],
      ["videocam-outline", "Create and share content"],
      ["sparkles-outline", "Explore NEXA AI"],
      ["copyright-outline", "Share content responsibly"],
    ],
  },
  {
    title: "Safety & Community",
    description: "Help make UtaNexa a safe, respectful and welcoming community for everyone.",
    items: [
      ["flag-outline", "Report inappropriate content"],
      ["ban-outline", "Block unwanted accounts"],
      ["heart-outline", "Treat everyone with respect"],
      ["shield-outline", "Protect your privacy"],
    ],
  },
];

export default function OnboardingScreen({ onComplete }) {
  const [page, setPage] = useState(0);
  const current = PAGES[page];
  const lastPage = page === PAGES.length - 1;

  return (
    <View style={{ flex: 1, backgroundColor: "#080C16", paddingHorizontal: 24, paddingTop: 22, paddingBottom: 24 }}>
      <StatusBar barStyle="light-content" backgroundColor="#080C16" />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: "#FFFFFF", fontSize: 21, fontWeight: "800", letterSpacing: 0.3 }}>UtaNexa</Text>
        <Text style={{ color: "#929BAA", fontSize: 13 }}>{page + 1} / {PAGES.length}</Text>
      </View>

      <View style={{ flexDirection: "row", gap: 6, marginTop: 22 }}>
        {PAGES.map((_, index) => (
          <View key={index} style={{ flex: 1, height: 3, borderRadius: 3, backgroundColor: index <= page ? "#FFFFFF" : "#303846" }} />
        ))}
      </View>

      <View style={{ flex: 1, justifyContent: "center" }}>
        <View style={{ width: 76, height: 76, borderRadius: 22, backgroundColor: "#151D2A", alignItems: "center", justifyContent: "center", marginBottom: 28 }}>
          <Ionicons name={page === 0 ? "planet-outline" : page === 1 ? "shield-checkmark-outline" : page === 2 ? "chatbubbles-outline" : page === 3 ? "play-circle-outline" : "people-outline"} size={36} color="#FFFFFF" />
        </View>

        <Text style={{ color: "#FFFFFF", fontSize: 29, fontWeight: "800", lineHeight: 36 }}>{current.title}</Text>
        <Text style={{ color: "#A8B1BF", fontSize: 15, lineHeight: 23, marginTop: 12 }}>{current.description}</Text>

        <View style={{ backgroundColor: "#111925", borderColor: "#263242", borderWidth: 1, borderRadius: 16, padding: 18, marginTop: 28 }}>
          {current.items.map(([icon, label], index) => (
            <View key={label} style={{ flexDirection: "row", alignItems: "center", marginBottom: index === current.items.length - 1 ? 0 : 19 }}>
              <Ionicons name={icon} size={20} color="#DCE5F0" style={{ width: 30 }} />
              <Text style={{ color: "#E8EDF4", fontSize: 14, fontWeight: "500" }}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable onPress={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0} style={{ paddingVertical: 14, paddingHorizontal: 8, opacity: page === 0 ? 0.25 : 1 }}>
          <Text style={{ color: "#C4CCD7", fontSize: 15, fontWeight: "600" }}>Back</Text>
        </Pressable>
        <Pressable onPress={() => (lastPage ? onComplete() : setPage((value) => Math.min(PAGES.length - 1, value + 1)))} style={{ backgroundColor: "#FFFFFF", borderRadius: 12, paddingVertical: 14, paddingHorizontal: 28, minWidth: 132, alignItems: "center" }}>
          <Text style={{ color: "#080C16", fontSize: 15, fontWeight: "800" }}>{lastPage ? "Start Now" : "Next  →"}</Text>
        </Pressable>
      </View>
    </View>
  );
}
