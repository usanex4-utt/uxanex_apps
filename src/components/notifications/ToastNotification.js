
import React, { useEffect, useRef } from "react";

import {
  View,
  Text,
  Animated,
  StyleSheet,
  Platform,
  Pressable,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ToastNotification({
  visible,
  title,
  message,
  onPress,
  onClose,
  type = "chat",
}) {
  const insets = useSafeAreaInsets();

  const translateY = useRef(
    new Animated.Value(-150)
  ).current;

  const opacity = useRef(
    new Animated.Value(0)
  ).current;

  // ANIMATION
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

  // NOTIFICATION TYPE
  const isCouple = type === "couple";

  const iconName = isCouple
    ? "heart"
    : "chatbubble-ellipses";

  const iconColor = isCouple
    ? "#ff4d8d"
    : "#247cff";

  const borderColor = isCouple
    ? "#ff4d8d"
    : "#247cff";

  // RENDER
  return (
    <Animated.View
      style={[
        styles.container,
        {
          top: Math.max(insets.top, 12) + 12,
          transform: [{ translateY }],
          opacity,
          borderLeftColor: borderColor,

          // FIX: pointerEvents moved inside style
          pointerEvents: visible ? "auto" : "none",
        },
      ]}
    >
      {/* MAIN PRESSABLE */}
      <Pressable
        onPress={onPress}
        style={styles.pressable}
      >
        {/* ICON */}
        <View
          style={[
            styles.iconBox,
            {
              backgroundColor: `${iconColor}20`,
            },
          ]}
        >
          <Ionicons
            name={iconName}
            size={22}
            color={iconColor}
          />
        </View>

        {/* CONTENT */}
        <View style={styles.content}>
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {title || "New Message"}
          </Text>

          <Text
            style={styles.message}
            numberOfLines={2}
          >
            {message || "You have a new message"}
          </Text>
        </View>
      </Pressable>

      {/* CLOSE BUTTON */}
      <Pressable
        onPress={onClose}
        style={styles.closeBtn}
        hitSlop={10}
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

// STYLES
const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 16,
    right: 16,

    backgroundColor: "#0f172a",

    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1e293b",
    borderLeftWidth: 4,

    flexDirection: "row",
    alignItems: "center",

    padding: 14,

    zIndex: 999999,
    elevation: 30,

    ...Platform.select({
      web: {
        boxShadow: "0px 4px 8px rgba(0, 0, 0, 0.3)",
      },

      default: {
        shadowColor: "#000",
        shadowOffset: {
          width: 0,
          height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
    }),
  },

  pressable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },

  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,

    alignItems: "center",
    justifyContent: "center",

    marginRight: 12,
  },

  content: {
    flex: 1,
  },

  title: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 2,
  },

  message: {
    color: "#94a3b8",
    fontSize: 13,
    lineHeight: 18,
  },

  closeBtn: {
    padding: 4,
    marginLeft: 8,
  },
});
