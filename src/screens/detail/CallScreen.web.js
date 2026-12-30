// src/screens/detail/CallScreen.web.js
import { useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, Image, PanResponder } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { absUrl } from "../../api/client";
import { fmtDuration } from "./callScreenWeb/helpers";
import { VideoEl } from "./callScreenWeb/VideoEl";
import { AudioEl } from "./callScreenWeb/AudioEl";
import { styles } from "./callScreenWeb/styles";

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
  // Tapping the small video swaps it with the big one.
  const [isLocalMain, setIsLocalMain] = useState(false);
  const swapped = isLocalMain && isVideo && connected && !!localStream && !!remoteStream;
  const mainStream = swapped ? localStream : remoteStream;
  const pipStream = swapped ? remoteStream : localStream;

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

        updatePipPosition(start.x + gesture.dx, start.y + gesture.dy);

        if (Math.abs(gesture.dx) + Math.abs(gesture.dy) < 10) {
          setIsLocalMain((previous) => !previous);
        }
      },
    }),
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
          stream={mainStream}
          muted={swapped}
          mirror={swapped && !isScreenSharing}
          style={StyleSheet.absoluteFill}
          contain={true}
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
                ? peer?.ringing
                  ? "Ringing…"
                  : "Calling…"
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
            stream={pipStream}
            muted={!swapped}
            mirror={!swapped && !isScreenSharing}
            contain={isScreenSharing}
            style={{ flex: 1 }}
          />

          {isScreenSharing && !swapped && (
            <View style={styles.sharingLabel}>
              <Ionicons name="desktop-outline" size={12} color="#fff" />
              <Text style={styles.sharingLabelText}>Sharing screen</Text>
            </View>
          )}
        </View>
      )}

      {/* Top bar */}
      <SafeAreaView edges={["top"]} style={styles.topBar}>
        {connected && (
          <View style={styles.statusPill}>
            <View style={styles.liveDot} />

            <Text style={styles.durationTop}>{fmtDuration(callDuration)}</Text>
          </View>
        )}
      </SafeAreaView>

      {/* Bottom controls */}
      <SafeAreaView edges={["bottom"]} style={styles.bottomBar}>
        {incoming ? (
          <View style={styles.row}>
            <Pressable style={[styles.circle, styles.circleRed]} onPress={rejectCall}>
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
                style={[styles.smallCircle, isMuted && styles.smallActive]}
                onPress={toggleMute}
              >
                <Ionicons name={isMuted ? "mic-off" : "mic"} size={22} color="#fff" />
              </Pressable>

              {/* Camera */}
              {isVideo && (
                <Pressable
                  style={[styles.smallCircle, !isVideoEnabled && styles.smallActive]}
                  onPress={toggleVideo}
                >
                  <Ionicons
                    name={isVideoEnabled ? "videocam" : "videocam-off"}
                    size={22}
                    color="#fff"
                  />
                </Pressable>
              )}

              {/* Camera switch */}
              {isVideo && (
                <Pressable style={styles.smallCircle} onPress={switchCamera}>
                  <Ionicons name="camera-reverse" size={22} color="#fff" />
                </Pressable>
              )}

              {/* Screen sharing */}
              {isVideo && (
                <Pressable
                  style={[styles.smallCircle, isScreenSharing && styles.screenActive]}
                  onPress={isScreenSharing ? stopScreenShare : startScreenShare}
                >
                  <Ionicons
                    name={isScreenSharing ? "stop-circle" : "desktop-outline"}
                    size={22}
                    color="#fff"
                  />
                </Pressable>
              )}

              {/* End call */}
              <Pressable style={[styles.smallCircle, styles.circleRed]} onPress={endCall}>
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
                <Ionicons name="radio-button-on" size={10} color="#a78bfa" /> Your screen is being
                shared
              </Text>
            )}
          </View>
        ) : (
          <View style={styles.row}>
            <Pressable style={[styles.circle, styles.circleRed]} onPress={endCall}>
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
