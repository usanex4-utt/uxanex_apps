
// src/screens/detail/CallScreen.web.js
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Image,
  PanResponder,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../api/client";

const fmtDuration = (s) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;

  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

function VideoEl({ stream, muted, mirror, style, contain = false }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;

    if (!el) return;

    if (el.srcObject !== stream) {
      el.srcObject = stream || null;
    }

    if (stream) {
      const playPromise = el.play?.();

      if (playPromise?.catch) {
        playPromise.catch(() => { });
      }
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={!!muted}
      style={{
        ...StyleSheet.flatten(style),
        objectFit: contain ? "contain" : "cover",
        transform: mirror ? "scaleX(-1)" : "none",
        backgroundColor: "#000",
        width: "100%",
        height: "100%",
      }}
    />
  );
}
function AudioEl({ stream }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    el.srcObject = stream || null;
    el.muted = false;
    el.volume = 1;

    if (stream) {
      const playAudio = async () => {
        try {
          await el.play();
          console.log("[CALL AUDIO] Remote audio playback started", {
            audioTracks: stream.getAudioTracks().length,
          });
        } catch (error) {
          console.warn(
            "[CALL AUDIO] Remote playback blocked:",
            error?.name,
            error?.message
          );
        }
      };

      playAudio();
    }

    return () => {
      el.pause();
      el.srcObject = null;
    };
  }, [stream]);

  return (
    <audio
      ref={ref}
      autoPlay
      playsInline
      muted={false}
      controls={false}
      style={{ display: "none" }}
    />
  );
}
export default function CallScreen({ rtc }) {

  const {
    callState,
    callType,
    peer,
    localStream,
    remoteStream,
    isMuted,
    isVideoEnabled,
    isScreenSharing,
    callDuration,
    endCall,
    toggleMute,
    toggleVideo,
    switchCamera,
    startScreenShare,
    stopScreenShare,
    acceptCall,
    rejectCall,
    isIncoming,
  } = rtc;


  const unlockCallAudio = rtc.unlockCallAudio;
  const isVideo = callType === "video";
  const connected = callState === "connected";
  const incoming = callState === "ringing" && isIncoming;

  const peerPhoto = peer?.photo ? absUrl(peer.photo) : null;
  const peerInitial = (peer?.name || "U").charAt(0).toUpperCase();
  // Draggable local video preview
  const [pipPosition, setPipPosition] = useState(null);

  const rootSize = useRef({ width: 0, height: 0 });
  const positionRef = useRef({ x: 0, y: 72 });
  const dragStartRef = useRef({ x: 0, y: 72 });

  const pipSizeRef = useRef({ width: 110, height: 150 });
  pipSizeRef.current = {
    width: isScreenSharing ? 180 : 110,
    height: isScreenSharing ? 130 : 150,
  };

  const updatePipPosition = (x, y) => {
    const { width, height } = rootSize.current;
    const pip = pipSizeRef.current;

    const maxX = Math.max(0, width - pip.width);
    const maxY = Math.max(0, height - pip.height);

    const next = {
      x: Math.max(0, Math.min(x, maxX)),
      y: Math.max(0, Math.min(y, maxY)),
    };

    positionRef.current = next;
    setPipPosition(next);
  };

  const pipPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        dragStartRef.current = { ...positionRef.current };
      },
      onPanResponderMove: (_event, gesture) => {
        const start = dragStartRef.current;
        const { width, height } = rootSize.current;
        const pip = pipSizeRef.current;

        const maxX = Math.max(0, width - pip.width);
        const maxY = Math.max(0, height - pip.height);

        const next = {
          x: Math.max(0, Math.min(start.x + gesture.dx, maxX)),
          y: Math.max(0, Math.min(start.y + gesture.dy, maxY)),
        };

        setPipPosition(next);
      },

      onPanResponderRelease: (_event, gesture) => {
        const start = dragStartRef.current;

        updatePipPosition(
          start.x + gesture.dx,
          start.y + gesture.dy
        );
      },
    })
  ).current;
  return (
    <View
      style={styles.root}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        rootSize.current = { width, height };

        if (!pipPosition) {
          updatePipPosition(width - 126, 72);
        }
      }}
    >
      {remoteStream && !isVideo && <AudioEl stream={remoteStream} />}
      {/* Remote video */}
      {remoteStream && isVideo ? (
        <VideoEl
          stream={remoteStream}
          style={StyleSheet.absoluteFill}
          contain={true}
        />
      ) : (
        <View style={styles.audioFallback}>
          {peerPhoto ? (
            <Image
              source={{ uri: peerPhoto }}
              style={styles.bigAvatar}
            />
          ) : (
            <View style={[styles.bigAvatar, styles.avatarFallback]}>
              <Text style={styles.bigInitial}>
                {peerInitial}
              </Text>
            </View>
          )}

          <Text style={styles.peerName}>
            {peer?.name || "Unknown"}
          </Text>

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

      {/* Local camera / screen preview */}
      {isVideo && localStream && connected && (
        <View
          {...pipPanResponder.panHandlers}
          style={[
            styles.pip,
            isScreenSharing && styles.screenPip,
            pipPosition
              ? {
                left: pipPosition.x,
                top: pipPosition.y,
                right: undefined,
              }
              : null,
          ]}
        >
          <VideoEl
            stream={localStream}
            muted
            mirror={!isScreenSharing}
            contain={isScreenSharing}
            style={{ flex: 1 }}
          />

          {isScreenSharing && (
            <View style={styles.sharingLabel}>
              <Ionicons name="desktop-outline" size={12} color="#fff" />
              <Text style={styles.sharingLabelText}>
                Sharing screen
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Top bar */}
      <SafeAreaView edges={["top"]} style={styles.topBar}>
        {connected && (
          <View style={styles.statusPill}>
            <View style={styles.liveDot} />

            <Text style={styles.durationTop}>
              {fmtDuration(callDuration)}
            </Text>
          </View>
        )}
      </SafeAreaView>

      {/* Bottom controls */}
      <SafeAreaView edges={["bottom"]} style={styles.bottomBar}>
        {incoming ? (
          <View style={styles.row}>
            <Pressable
              style={[styles.circle, styles.circleRed]}
              onPress={rejectCall}
            >
              <Ionicons
                name="call"
                size={26}
                color="#fff"
                style={{ transform: [{ rotate: "135deg" }] }}
              />
            </Pressable>

            <Pressable
              style={[styles.circle, styles.circleGreen]}
              onPress={async () => {
                await unlockCallAudio?.();
                await acceptCall();
              }}
            >
              <Ionicons name="call" size={26} color="#fff" />
            </Pressable>
          </View>
        ) : connected ? (
          <View style={styles.controlsPanel}>
            <View style={styles.row}>
              {/* Microphone */}
              <Pressable
                style={[
                  styles.smallCircle,
                  isMuted && styles.smallActive,
                ]}
                onPress={toggleMute}
              >
                <Ionicons
                  name={isMuted ? "mic-off" : "mic"}
                  size={22}
                  color="#fff"
                />
              </Pressable>

              {/* Camera */}
              {isVideo && (
                <Pressable
                  style={[
                    styles.smallCircle,
                    !isVideoEnabled && styles.smallActive,
                  ]}
                  onPress={toggleVideo}
                >
                  <Ionicons
                    name={
                      isVideoEnabled
                        ? "videocam"
                        : "videocam-off"
                    }
                    size={22}
                    color="#fff"
                  />
                </Pressable>
              )}

              {/* Camera switch */}
              {isVideo && (
                <Pressable
                  style={styles.smallCircle}
                  onPress={switchCamera}
                >
                  <Ionicons
                    name="camera-reverse"
                    size={22}
                    color="#fff"
                  />
                </Pressable>
              )}

              {/* Screen sharing */}
              {isVideo && (
                <Pressable
                  style={[
                    styles.smallCircle,
                    isScreenSharing && styles.screenActive,
                  ]}
                  onPress={
                    isScreenSharing
                      ? stopScreenShare
                      : startScreenShare
                  }
                >
                  <Ionicons
                    name={
                      isScreenSharing
                        ? "stop-circle"
                        : "desktop-outline"
                    }
                    size={22}
                    color="#fff"
                  />
                </Pressable>
              )}

              {/* End call */}
              <Pressable
                style={[styles.smallCircle, styles.circleRed]}
                onPress={endCall}
              >
                <Ionicons
                  name="call"
                  size={22}
                  color="#fff"
                  style={{ transform: [{ rotate: "135deg" }] }}
                />
              </Pressable>
            </View>

            {isScreenSharing && (
              <Text style={styles.screenStatus}>
                <Ionicons
                  name="radio-button-on"
                  size={10}
                  color="#a78bfa"
                />
                {" "}Your screen is being shared
              </Text>
            )}
          </View>
        ) : (
          <View style={styles.row}>
            <Pressable
              style={[styles.circle, styles.circleRed]}
              onPress={endCall}
            >
              <Ionicons
                name="call"
                size={26}
                color="#fff"
                style={{ transform: [{ rotate: "135deg" }] }}
              />
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#05070b",
    zIndex: 9998,
    elevation: 9998,
  },

  audioFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  bigAvatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#1e2534",
  },

  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },

  bigInitial: {
    color: "#fff",
    fontSize: 56,
    fontWeight: "800",
  },

  peerName: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 20,
  },

  stateLabel: {
    color: "#9aa7bb",
    fontSize: 15,
    marginTop: 8,
  },

  pip: {
    position: "absolute",
    width: 110,
    height: 150,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "#000",
  },

  screenPip: {
    width: 180,
    height: 130,
  },

  sharingLabel: {
    position: "absolute",
    bottom: 5,
    left: 5,
    right: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: "rgba(109,40,217,0.9)",
  },

  sharingLabelText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
  },

  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingVertical: 12,
  },

  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#22c55e",
  },

  durationTop: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },

  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 24,
  },

  controlsPanel: {
    alignItems: "center",
    gap: 12,
  },

  row: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
  },

  circle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
  },

  smallCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
  },

  smallActive: {
    backgroundColor: "#64748b",
  },

  screenActive: {
    backgroundColor: "#7c3aed",
  },

  circleRed: {
    backgroundColor: "#e53950",
  },

  circleGreen: {
    backgroundColor: "#22c55e",
  },

  screenStatus: {
    color: "#ddd6fe",
    fontSize: 12,
    fontWeight: "600",
  },
});
