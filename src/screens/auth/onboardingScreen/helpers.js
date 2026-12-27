import { View, Text, Animated, Image } from "react-native";
import tw from "twrnc";
import LogoImage from "../../../../assets/logo.jpeg";

export const SLIDES = [
  {
    key: "nexa",
    title: "Meet Nexa AI",
    subtitle: "Smart • Helpful • Always With You",
    description:
      "Your smart friend who chats, helps, guides and makes every moment more fun and easy.",
    buttonText: "Next",
    accent: "#167BFF",
    gradient: ["#167BFF", "#3159F5"],
    icon: "sparkles",
    chips: [
      { icon: "chatbubble-ellipses", label: "Chat", top: "10%", left: "-2%", phase: 0 },
      { icon: "bulb", label: "Ideas", top: "42%", right: "-4%", phase: 1 },
      { icon: "flash", label: "Instant", bottom: "8%", left: "6%", phase: 1 },
    ],
  },
  {
    key: "safety",
    title: "Your Safety, Our Priority",
    subtitle: "Private • Secure • Trusted",
    description:
      "Your chats, photos and moments stay protected with end-to-end encryption, always.",
    buttonText: "Next",
    accent: "#22C1A0",
    gradient: ["#22C1A0", "#167BFF"],
    icon: "shield-checkmark",
    chips: [
      { icon: "lock-closed", label: "Encrypted", top: "14%", right: "-2%", phase: 1 },
      { icon: "eye-off", label: "Private", top: "48%", left: "-4%", phase: 0 },
      { icon: "key", label: "Secure", bottom: "8%", right: "4%", phase: 0 },
    ],
  },
  {
    key: "welcome",
    title: "Welcome to UtaNexa",
    subtitle: "Connect • Couple • Chat • Reels • Nexa AI",
    description:
      "Where friendships grow, love feels special, and every moment becomes a beautiful memory.",
    buttonText: "Get Started",
    accent: "#9338E8",
    gradient: ["#3159F5", "#9338E8"],
    icon: "heart",
    chips: [
      { icon: "videocam", label: "Reels", top: "10%", left: "2%", phase: 0 },
      { icon: "people", label: "Friends", top: "44%", right: "-4%", phase: 1 },
      { icon: "chatbubbles", label: "Couple", bottom: "8%", left: "-2%", phase: 1 },
    ],
  },
];

export const AUTO_SLIDE_MS = 5000;

export const MAX_CONTENT_WIDTH = 520;

/* LOGO */
export function Logo({ compact }) {
  const size = compact ? 36 : 44;

  return (
    <View style={tw`flex-row items-center`}>
      <Image
        source={LogoImage}
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.3,
        }}
        resizeMode="contain"
      />

      <Text
        style={[
          tw`text-white font-extrabold ml-2.5`,
          {
            fontSize: compact ? 18 : 21,
            letterSpacing: 0.3,
          },
        ]}
      >
        Uta<Text style={{ color: "#3C8DFF" }}>Nexa</Text>
      </Text>
    </View>
  );
}

/* BACKGROUND GLOW */
export function Glow({ size, color, style }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", width: size, height: size }, style]}
    >
      {[1, 0.82, 0.64, 0.46, 0.3].map((r, k) => (
        <Animated.View
          key={k}
          style={{
            position: "absolute",
            width: size * r,
            height: size * r,
            borderRadius: size,
            top: (size - size * r) / 2,
            left: (size - size * r) / 2,
            backgroundColor: color,
            opacity: 0.05,
          }}
        />
      ))}
    </Animated.View>
  );
}
