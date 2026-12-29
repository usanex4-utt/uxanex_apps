
import { useEffect, useRef } from "react";
import {
  View,
  Text,
  Animated,
  Image,
  Platform,
  Pressable,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "../ui";

const containerShadow =
  Platform.OS === "web"
    ? {
        boxShadow: "0px 4px 12px rgba(0, 0, 0, 0.35)",
      }
    : {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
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

  const isReaction = type === "message_reaction";
  const isCouple = type === "couple";

  const iconName =
    isCouple || isReaction ? "heart" : "chatbubble-ellipses";

  const iconColor = isReaction
    ? "#FFFFFF"
    : isCouple
      ? "#ff4d8d"
      : "#247cff";

  const borderColor = isCouple ? "#ff4d8d" : "#247cff";

  return (
    <Animated.View
      pointerEvents={visible ? "auto" : "none"}
      style={[
        {
          position: "absolute",
          top: Math.max(insets.top, 12) + 12,
          left: 16,
          right: 16,
          zIndex: 999999,
          elevation: 30,
          transform: [{ translateY }],
          opacity,
          borderLeftColor: isReaction ? "transparent" : borderColor,
          backgroundColor: isReaction
            ? "rgba(26,26,26,0.96)"
            : "#0f172a",
          borderWidth: 1,
          borderColor: "#1e293b",
          borderLeftWidth: isReaction ? 1 : 4,
          borderRadius: 16,
          padding: 14,
          flexDirection: "row",
          alignItems: "center",
          ...containerShadow,
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        disabled={!visible}
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          minWidth: 0,
        }}
      >
        {/* Sender profile photo with original UtaNexa logo */}
        {profilePhoto ? (
          <View
            style={{
              width: 42,
              height: 42,
              marginRight: 14,
              position: "relative",
              flexShrink: 0,
              overflow: "visible",
            }}
          >
            {/* Sender DP */}
            <Avatar
              uri={profilePhoto}
              name={title || "User"}
              size={42}
            />

            {/* Original UtaNexa logo - bottom right */}
            <View
              style={{
                position: "absolute",
                right: -3,
                bottom: -3,
                width: 19,
                height: 19,
                borderRadius: 10,
                backgroundColor: "#ffffff",
                borderWidth: 1.5,
                borderColor: "#ffffff",
                overflow: "hidden",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 10,
                elevation: 5,
                ...(Platform.OS === "web"
                  ? {
                      boxShadow: "0px 2px 5px rgba(0,0,0,0.4)",
                    }
                  : {}),
              }}
            >
              <Image
                source={require("../../../assets/utanexa-logo.png")}
                resizeMode="contain"
                style={{
                  width: 17,
                  height: 17,
                  borderRadius: 9,
                }}
              />
            </View>
          </View>
        ) : (
          <View
            style={{
              width: 42,
              height: 42,
              marginRight: 12,
              backgroundColor: `${iconColor}20`,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 21,
              flexShrink: 0,
            }}
          >
            <Ionicons
              name={iconName}
              size={22}
              color={iconColor}
            />
          </View>
        )}

        {/* Notification content */}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{
              color: "#ffffff",
              fontSize: 14,
              fontWeight: "700",
              marginBottom: 3,
            }}
          >
            {title || "New Message"}
          </Text>

          <Text
            numberOfLines={2}
            style={{
              color: "#94a3b8",
              fontSize: 13,
              lineHeight: 18,
            }}
          >
            {message || "You have a new message"}
          </Text>
        </View>
      </Pressable>

      {isReaction && emoji ? (
        <Text style={{ fontSize: 25, marginLeft: 8 }}>
          {emoji}
        </Text>
      ) : null}

      {/* Close button */}
      <Pressable
        onPress={onClose}
        disabled={!visible}
        hitSlop={10}
        style={{
          marginLeft: 8,
          padding: 4,
        }}
      >
        <Ionicons
          name="close"
          size={18}
          color="#9ca3af"
        />
      </Pressable>
    </Animated.View>
  );
}
