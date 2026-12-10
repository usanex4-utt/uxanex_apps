import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

const PAGES = [
  {
    title: "Welcome to UtaNexa",
    subtitle: "Connect • Couple • Chat • Reels • Nexa AI",
    description:
      "Where friendships grow, love feels special, and every moment becomes a beautiful memory.",
    kind: "welcome",
    button: "Get Started",
  },
  {
    title: "Your Safety, Our Priority",
    subtitle: "Private • Secure • Trusted",
    description:
      "Your chats, photos and moments matter. Protect your account, review your privacy settings, and choose what you share.",
    kind: "security",
    button: "Next",
  },
  {
    title: "Meet Nexa AI",
    subtitle: "Smart • Helpful • Always With You",
    description:
      "Your smart friend who chats, helps, guides and makes every moment more fun and easy.",
    kind: "nexa",
    button: "Get Started",
  },
];

function Artwork({ kind, size }) {
  const iconSize = Math.min(112, Math.max(82, size * 0.25));
  const mainIcon =
    kind === "security"
      ? "shield-checkmark"
      : kind === "nexa"
      ? "sparkles"
      : "people";
  const accentIcons =
    kind === "security"
      ? ["key", "finger-print", "lock-closed", "checkmark-circle"]
      : kind === "nexa"
      ? ["chatbubble-ellipses", "bulb", "heart", "sparkles"]
      : ["chatbubble-ellipses", "heart", "infinite", "sparkles"];

  return (
    <View
      style={{
        height: size,
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: size * 0.78,
          height: size * 0.78,
          borderRadius: size,
          backgroundColor: "#071D52",
          opacity: 0.72,
        }}
      />
      <View
        style={{
          width: size * 0.54,
          height: size * 0.54,
          borderRadius: size * 0.28,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0C2454",
          borderWidth: 2,
          borderColor: "#258BFF",
          shadowColor: "#168BFF",
          shadowOpacity: 0.9,
          shadowRadius: 28,
          elevation: 18,
        }}
      >
        <LinearGradient
          colors={["#25C8FF", "#1769F8", "#7138E8"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: "88%",
            height: "88%",
            borderRadius: size * 0.23,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={mainIcon} size={iconSize} color="#FFFFFF" />
        </LinearGradient>
      </View>

      {accentIcons.map((name, index) => {
        const positions = [
          { top: "12%", left: "13%" },
          { top: "16%", right: "13%" },
          { bottom: "13%", left: "15%" },
          { bottom: "12%", right: "14%" },
        ];
        return (
          <View
            key={name + index}
            style={{
              position: "absolute",
              ...positions[index],
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#101D45",
              borderWidth: 1,
              borderColor: "#397FEA",
            }}
          >
            <Ionicons
              name={name}
              size={25}
              color={kind === "welcome" && index === 1 ? "#FF91C8" : "#9FEAFF"}
            />
          </View>
        );
      })}
    </View>
  );
}

export default function OnboardingScreen({ onComplete }) {
  const [page, setPage] = useState(0);
  const { height, width } = useWindowDimensions();
  const current = PAGES[page];
  const compact = height < 760;
  const artworkSize = Math.min(compact ? 250 : 330, width * 0.82);

  const goNext = () => {
    if (page === PAGES.length - 1) {
      onComplete?.();
    } else {
      setPage((value) => Math.min(PAGES.length - 1, value + 1));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          paddingHorizontal: 24,
          paddingTop: compact ? 24 : 38,
          paddingBottom: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={require("../../assets/logo.jpeg")}
          resizeMode="contain"
          style={{
            width: compact ? 88 : 108,
            height: compact ? 88 : 108,
            borderRadius: 22,
          }}
        />

        <Text
          style={{
            color: "#FFFFFF",
            fontSize: compact ? 27 : 32,
            fontWeight: "800",
            textAlign: "center",
            marginTop: compact ? 20 : 28,
            letterSpacing: 0.2,
          }}
        >
          {current.title}
        </Text>

        <Text
          style={{
            color: "#8EA8D8",
            fontSize: compact ? 16 : 19,
            textAlign: "center",
            marginTop: 18,
            letterSpacing: 0.25,
          }}
        >
          {current.subtitle}
        </Text>

        <Artwork kind={current.kind} size={artworkSize} />

        <Text
          style={{
            color: "#D5E4FA",
            fontSize: compact ? 17 : 19,
            lineHeight: compact ? 25 : 29,
            textAlign: "center",
            marginTop: compact ? 8 : 18,
            maxWidth: 680,
          }}
        >
          {current.description}
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            marginTop: 22,
            marginBottom: 18,
            gap: 8,
          }}
        >
          {PAGES.map((item, index) => (
            <View
              key={item.kind}
              style={{
                width: index === page ? 22 : 7,
                height: 7,
                borderRadius: 8,
                backgroundColor: index === page ? "#42A5FF" : "#34415A",
              }}
            />
          ))}
        </View>

        <Pressable
          onPress={goNext}
          accessibilityRole="button"
          accessibilityLabel={current.button}
          style={{ width: "100%", maxWidth: 620 }}
        >
          <LinearGradient
            colors={["#087BFF", "#334DEB", "#873BE7"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              minHeight: compact ? 62 : 72,
              borderRadius: 40,
              borderWidth: 1.5,
              borderColor: "#B9DFFF",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              shadowColor: "#287BFF",
              shadowOpacity: 0.55,
              shadowRadius: 18,
              elevation: 12,
            }}
          >
            <Text
              style={{
                color: "#FFFFFF",
                fontSize: compact ? 23 : 27,
                fontWeight: "800",
              }}
            >
              {current.button}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={compact ? 24 : 28}
              color="#FFFFFF"
              style={{ marginLeft: 18 }}
            />
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </View>
  );
}
