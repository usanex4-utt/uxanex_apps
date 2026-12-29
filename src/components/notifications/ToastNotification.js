import { useEffect, useRef } from "react";

import { View, Text, Animated, Image, Platform, Pressable } from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "../ui";

// Platform-specific shadow
const containerShadow =
  Platform.OS === "web"
    ? {
        boxShadow: "0px 4px 8px rgba(0, 0, 0, 0.3)",
      }
    : {
        shadowColor: "#000",
        shadowOffset: {
          width: 0,
          height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 30,
      };

export default function ToastNotification({
  visible,
  title,
  message,
  onPress,
  onClose,
  type = "chat",
  profilePhoto,
  emoji,
}) {
  const insets = useSafeAreaInsets();

  const translateY = useRef(new Animated.Value(-150)).current;

  const opacity = useRef(new Animated.Value(0)).current;

  // Animation
  useEffect(() => {
    translateY.stopAnimation();
    opacity.stopAnimation();

    if (visible) {
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: Platform.OS !== "web",
          tension: 50,
          friction: 8,
        }),

        Animated.timing(opacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -150,
          duration: 250,
          useNativeDriver: Platform.OS !== "web",
        }),

        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]).start();
    }

    return () => {
      translateY.stopAnimation();
      opacity.stopAnimation();
    };
  }, [visible, translateY, opacity]);

  // Notification type
  const isReaction = type === "message_reaction";
  const isCouple = type === "couple";

  const iconName = isCouple || isReaction ? "heart" : "chatbubble-ellipses";

  const iconColor = isReaction ? "#FFFFFF" : isCouple ? "#ff4d8d" : "#247cff";

  const borderColor = isCouple ? "#ff4d8d" : "#247cff";

  return (
    <Animated.View
      style={[
        {
          top: Math.max(insets.top, 12) + 12,
          transform: [{ translateY }],
          opacity,
          borderLeftColor: isReaction ? "transparent" : borderColor,
          backgroundColor: isReaction ? "rgba(26,26,26,0.90)" : undefined,
          // ✅ FIX: prop → style.pointerEvents
          pointerEvents: visible ? "auto" : "none",
          ...containerShadow,
        },
      ]}
      className={
        isReaction
          ? "absolute left-4 right-4 z-[999999] flex-row items-center rounded-2xl p-3.5"
          : "absolute left-4 right-4 z-[999999] flex-row items-center rounded-2xl border border-slate-800 border-l-4 bg-slate-900 p-3.5"
      }
    >
      {/* Main Pressable */}
      <Pressable onPress={onPress} disabled={!visible} className="flex-1 flex-row items-center">
        {/* Sender photo with the UtaNexa logo, else an icon */}
        {!isReaction && profilePhoto ? (
          <View className="mr-3">
            <Avatar uri={profilePhoto} name={title || "User"} size={42} />
            <Image
              source={require("../../../assets/utanexa-logo.png")}
              style={{ position: "absolute", right: -4, bottom: -4, width: 18, height: 18, borderRadius: 9 }}
            />
          </View>
        ) : isReaction ? (
          <View className="mr-3">
            <Avatar uri={profilePhoto} name={title || "User"} size={42} />
          </View>
        ) : (
          <View
            style={{ backgroundColor: `${iconColor}20` }}
            className="mr-3 h-10 w-10 items-center justify-center rounded-full"
          >
            <Ionicons name={iconName} size={22} color={iconColor} />
          </View>
        )}

        {/* Content */}
        <View className="flex-1">
          <Text className="mb-0.5 text-sm font-bold text-white" numberOfLines={1}>
            {title || "New Message"}
          </Text>

          <Text className="text-[13px] leading-[18px] text-slate-400" numberOfLines={2}>
            {message || "You have a new message"}
          </Text>
        </View>
      </Pressable>

      {isReaction && emoji ? <Text style={{ fontSize: 25, marginLeft: 8 }}>{emoji}</Text> : null}

      {/* Close Button */}
      <Pressable onPress={onClose} disabled={!visible} className="ml-2 p-1" hitSlop={10}>
        <Ionicons name="close" size={18} color="#9ca3af" />
      </Pressable>
    </Animated.View>
  );
}
