// src/screens/detail/CallScreen.js
import React from "react";
import { View, Text, Pressable, StyleSheet, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { RTCView } from "react-native-webrtc";
import { absUrl } from "../../api/client";

const fmtDuration = (s) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

export default function CallScreen({ rtc }) {
  const {
    callState,
    callType,
    peer,
    localStream,
    remoteStream,
    isMuted,
    isVideoEnabled,
    isSpeakerOn,
    callDuration,
    endCall,
    toggleMute,
    toggleVideo,
    toggleSpeaker,
    switchCamera,
    acceptCall,
    rejectCall,
    isIncoming,
  } = rtc;

  const isVideo = callType === "video";
  const connected = callState === "connected";
  const incoming = callState === "ringing" && isIncoming;

  const peerPhoto = peer?.photo ? absUrl(peer.photo) : null;
  const peerInitial = (peer?.name || "U").charAt(0).toUpperCase();

  return (
    <View style={styles.root}>
      {/* Remote video / avatar */}
      {remoteStream && isVideo ? (
        <RTCView
          streamURL={remoteStream.toURL()}
          style={StyleSheet.absoluteFill}
          objectFit="cover"
          mirror={false}
        />
      ) : (
        <View style={styles.audioFallback}>
          {peerPhoto ? (
            <Image source={{ uri: peerPhoto }} style={styles.bigAvatar} />
          ) : (
            <View style={[styles.bigAvatar, styles.avatarFallback]}>
              <Text style={styles.bigInitial}>{peerInitial}</Text>
            </View>
          )}
          <Text style={styles.peerName}>{peer?.name || "Unknown"}</Text>
          <Text style={styles.stateLabel}>
            {connected
              ? fmtDuration(callDuration)
              : callState === "calling"
              ? "Calling…"
              : callState === "connecting"
              ? "Connecting…"
              : "Ringing…"}
          </Text>
        </View>
      )}

      {/* Local pip */}
      {isVideo && localStream && connected && (
        <View style={styles.pip}>
          <RTCView
            streamURL={localStream.toURL()}
            style={{ flex: 1 }}
            objectFit="cover"
            mirror
          />
        </View>
      )}

      {/* Top bar */}
      <SafeAreaView edges={["top"]} style={styles.topBar}>
        {connected && isVideo && (
          <Text style={styles.durationTop}>{fmtDuration(callDuration)}</Text>
        )}
      </SafeAreaView>

      {/* Bottom controls */}
      <SafeAreaView edges={["bottom"]} style={styles.bottomBar}>
        {incoming ? (
          <View style={styles.row}>
            <Pressable style={[styles.circle, styles.circleRed]} onPress={rejectCall}>
              <Ionicons name="call" size={26} color="#fff" style={{ transform: [{ rotate: "135deg" }] }} />
            </Pressable>
            <Pressable style={[styles.circle, styles.circleGreen]} onPress={acceptCall}>
              <Ionicons name="call" size={26} color="#fff" />
            </Pressable>
          </View>
        ) : connected ? (
          <View style={styles.row}>
            <Pressable style={[styles.smallCircle, isMuted && styles.smallActive]} onPress={toggleMute}>
              <Ionicons name={isMuted ? "mic-off" : "mic"} size={22} color="#fff" />
            </Pressable>

            <Pressable
              style={[
                styles.smallCircle,
                isSpeakerOn && styles.smallActive,
              ]}
              onPress={toggleSpeaker}
            >
              <Ionicons
                name={isSpeakerOn ? "volume-high" : "volume-medium"}
                size={22}
                color="#fff"
              />
            </Pressable>

            {isVideo && (
              <Pressable
                style={[styles.smallCircle, !isVideoEnabled && styles.smallActive]}
                onPress={toggleVideo}
              >
                <Ionicons name={isVideoEnabled ? "videocam" : "videocam-off"} size={22} color="#fff" />
              </Pressable>
            )}

            {isVideo && (
              <Pressable style={styles.smallCircle} onPress={switchCamera}>
                <Ionicons name="camera-reverse" size={22} color="#fff" />
              </Pressable>
            )}

            <Pressable style={[styles.smallCircle, styles.circleRed]} onPress={endCall}>
              <Ionicons name="call" size={22} color="#fff" style={{ transform: [{ rotate: "135deg" }] }} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.row}>
            <Pressable style={[styles.circle, styles.circleRed]} onPress={endCall}>
              <Ionicons name="call" size={26} color="#fff" style={{ transform: [{ rotate: "135deg" }] }} />
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, backgroundColor: "#05070b", zIndex: 9998, elevation: 9998 },
  audioFallback: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  bigAvatar: { width: 140, height: 140, borderRadius: 70, backgroundColor: "#1e2534" },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  bigInitial: { color: "#fff", fontSize: 56, fontWeight: "800" },
  peerName: { color: "#fff", fontSize: 24, fontWeight: "800", marginTop: 20 },
  stateLabel: { color: "#9aa7bb", fontSize: 15, marginTop: 8 },
  pip: {
    position: "absolute",
    top: 72,
    right: 16,
    width: 110,
    height: 150,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "#000",
  },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", paddingVertical: 12 },
  durationTop: { color: "#fff", fontSize: 14, fontWeight: "700", backgroundColor: "rgba(0,0,0,0.45)", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingVertical: 24 },
  row: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 18 },
  circle: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center" },
  smallCircle: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.18)" },
  smallActive: { backgroundColor: "rgba(255,255,255,0.5)" },
  circleRed: { backgroundColor: "#e53950" },
  circleGreen: { backgroundColor: "#22c55e" },
});
