// src/components/call/IncomingCallModal.js
import { useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  Animated,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../api/client";

export default function IncomingCallModal({ peer, callType, onAccept, onReject }) {
  const pulse = useRef(new Animated.Value(1)).current;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 360;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.08, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const photo = peer?.photo ? absUrl(peer.photo) : null;
  const initial = (peer?.name || "U").charAt(0).toUpperCase();

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: insets.top + 8,
          paddingLeft: insets.left + (compact ? 8 : 16),
          paddingRight: insets.right + (compact ? 8 : 16),
        },
      ]}
      pointerEvents="box-none"
    >
      <View style={[styles.card, compact && styles.cardCompact]}>
        <Animated.View style={[styles.avatarBox, { transform: [{ scale: pulse }] }]}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
          )}
        </Animated.View>

        <View style={{ flex: 1, minWidth: 0, marginLeft: compact ? 8 : 14 }}>
          <Text style={styles.name} numberOfLines={1}>
            {peer?.name || "Unknown"}
          </Text>
          <Text style={styles.subtitle} numberOfLines={2}>
            Incoming {callType === "video" ? "video" : "voice"} call…
          </Text>
        </View>

        <Pressable onPress={onReject} style={[styles.btn, styles.btnRed]}>
          <Ionicons
            name="call"
            size={20}
            color="#fff"
            style={{ transform: [{ rotate: "135deg" }] }}
          />
        </Pressable>

        <Pressable onPress={onAccept} style={[styles.btn, styles.btnGreen]}>
          <Ionicons name="call" size={20} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 9999,
    elevation: 9999,
  },
  cardCompact: { padding: 8 },
  card: {
    width: "100%",
    maxWidth: 520,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(20,26,38,0.96)",
    borderRadius: 22,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  avatarBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#1e2534",
  },
  avatar: { width: 52, height: 52 },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 22, fontWeight: "800" },
  name: { color: "#fff", fontSize: 16, fontWeight: "800" },
  subtitle: { color: "#a0b0c8", fontSize: 12, marginTop: 3 },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  btnRed: { backgroundColor: "#e53950" },
  btnGreen: { backgroundColor: "#22c55e" },
});
