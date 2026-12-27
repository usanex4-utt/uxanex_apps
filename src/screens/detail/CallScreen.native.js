
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Image,
  PanResponder,
  BackHandler,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { RTCView } from "react-native-webrtc";
import { absUrl } from "../../api/client";

const fmtDuration = (s) => {
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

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
  } = rtc;

  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isVideo = callType === "video";
  const connected = callState === "connected";
  const landscape = width > height;
  const shortSide = Math.min(width, height);

  const buttonCount = isVideo ? 5 : 3;
  const gap = clamp(Math.round(width * 0.035), 8, 24);

  const buttonSize = clamp(
    Math.floor(
      (Math.min(width, 520) - 32 - gap * (buttonCount - 1)) / buttonCount
    ),
    40,
    64
  );

  const iconSize = Math.round(buttonSize * 0.42);
  const avatarSize = clamp(Math.round(shortSide * 0.34), 88, 200);
  const pipWidth = clamp(Math.round(shortSide * 0.28), 90, 180);
  const pipHeight = Math.round(pipWidth * (landscape ? 0.75 : 1.36));

  const peerPhoto = peer?.photo ? absUrl(peer.photo) : null;
  const peerInitial = (peer?.name || "U").charAt(0).toUpperCase();

  // Swap local and remote video positions.
  const [isLocalMain, setIsLocalMain] = useState(false);

  // Prevent back navigation underneath an active call.
  useEffect(() => {
    const sub = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true
    );
    return () => sub.remove();
  }, []);

  // ---- Draggable and tappable video preview ----------------------------

  const bounds = {
    minX: insets.left + 12,
    maxX: Math.max(
      insets.left + 12,
      width - insets.right - pipWidth - 12
    ),
    minY: insets.top + 56,
    maxY: Math.max(
      insets.top + 56,
      height - insets.bottom - pipHeight - buttonSize - 48
    ),
  };

  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;

  const [pip, setPip] = useState(null);

  const pipX = clamp(pip?.x ?? bounds.maxX, bounds.minX, bounds.maxX);
  const pipY = clamp(pip?.y ?? bounds.minY, bounds.minY, bounds.maxY);

  const positionRef = useRef({ x: pipX, y: pipY });
  positionRef.current = { x: pipX, y: pipY };

  const dragStart = useRef({ x: 0, y: 0 });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        dragStart.current = { ...positionRef.current };
      },

      onPanResponderMove: (_event, gesture) => {
        const b = boundsRef.current;

        setPip({
          x: clamp(
            dragStart.current.x + gesture.dx,
            b.minX,
            b.maxX
          ),
          y: clamp(
            dragStart.current.y + gesture.dy,
            b.minY,
            b.maxY
          ),
        });
      },

      // A small movement means tap; a larger movement means drag.
      onPanResponderRelease: (_event, gesture) => {
        const moved = Math.abs(gesture.dx) + Math.abs(gesture.dy);

        if (moved < 10) {
          setIsLocalMain((previous) => !previous);
        }
      },
    })
  ).current;

  const status = connected
    ? fmtDuration(callDuration)
    : callState === "calling"
      ? "Calling..."
      : callState === "ringing"
        ? "Ringing..."
        : "Connecting...";

  const showRemoteVideo = isVideo && connected && !!remoteStream;
  const showSelfPreview = isVideo && !connected && !!localStream;

  // Main full-screen video.
  const mainStream = showRemoteVideo
    ? isLocalMain && localStream
      ? localStream
      : remoteStream
    : localStream;

  const mainIsLocal = showRemoteVideo
    ? isLocalMain && !!localStream
    : showSelfPreview;

  // Small preview shows the opposite video.
  const pipStream = isLocalMain ? remoteStream : localStream;
  const pipIsLocal = !isLocalMain;

  const button = (
    icon,
    onPress,
    {
      active,
      danger,
      label,
      rotate,
      activeBackgroundColor,
      activeIconColor,
    } = {}
  ) => (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        {
          width: buttonSize,
          height: buttonSize,
          borderRadius: buttonSize / 2,
        },
        active &&
          (activeBackgroundColor
            ? { backgroundColor: activeBackgroundColor }
            : styles.buttonActive),
        danger && styles.buttonDanger,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons
        name={icon}
        size={iconSize}
        color={
          danger
            ? "#fff"
            : active
              ? activeIconColor || "#05070b"
              : "#fff"
        }
        style={rotate ? styles.hangupIcon : null}
      />
    </Pressable>
  );

  return (
    <View style={styles.root}>
      {/* Full-screen video */}
      {(showRemoteVideo || showSelfPreview) && mainStream && (
        <RTCView
          streamURL={mainStream.toURL()}
          style={StyleSheet.absoluteFill}
          objectFit="cover"
          mirror={mainIsLocal}
          zOrder={0}
        />
      )}

      {/* Avatar and call status */}
      {!showRemoteVideo && (
        <View
          style={[
            styles.center,
            {
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + buttonSize + 40,
            },
          ]}
          pointerEvents="none"
        >
          {peerPhoto ? (
            <Image
              source={{ uri: peerPhoto }}
              style={{
                width: avatarSize,
                height: avatarSize,
                borderRadius: avatarSize / 2,
              }}
            />
          ) : (
            <View
              style={[
                styles.avatarFallback,
                {
                  width: avatarSize,
                  height: avatarSize,
                  borderRadius: avatarSize / 2,
                },
              ]}
            >
              <Text
                style={[
                  styles.initial,
                  { fontSize: avatarSize * 0.4 },
                ]}
              >
                {peerInitial}
              </Text>
            </View>
          )}

          <Text
            style={[styles.name, landscape && styles.nameCompact]}
            numberOfLines={1}
          >
            {peer?.name || "Unknown"}
          </Text>

          <Text style={styles.status}>{status}</Text>
        </View>
      )}

      {/* Remote user name and call duration */}
      {showRemoteVideo && (
        <View
          style={[styles.topBar, { top: insets.top + 8 }]}
          pointerEvents="none"
        >
          <Text style={styles.pill} numberOfLines={1}>
            {peer?.name || "Unknown"} · {status}
          </Text>
        </View>
      )}

      {/* Tappable and draggable small video preview */}
      {showRemoteVideo &&
        localStream &&
        remoteStream &&
        isVideoEnabled && (
          <View
            {...panResponder.panHandlers}
            style={[
              styles.pip,
              {
                left: pipX,
                top: pipY,
                width: pipWidth,
                height: pipHeight,
              },
            ]}
          >
            <RTCView
              streamURL={pipStream.toURL()}
              style={styles.fill}
              objectFit="cover"
              mirror={pipIsLocal}
              zOrder={1}
            />
          </View>
        )}

      {/* Call controls */}
      <View
        style={[
          styles.controls,
          {
            gap,
            bottom: insets.bottom + (landscape ? 10 : 24),
            paddingHorizontal: 16,
          },
        ]}
      >
        {callState !== "calling" && (
          <>
            {button(isMuted ? "mic-off" : "mic", toggleMute, {
              active: isMuted,
              label: "Mute",
            })}

            {button(
              isSpeakerOn ? "volume-high" : "volume-medium",
              toggleSpeaker,
              {
                active: isSpeakerOn,
                activeBackgroundColor: "#16a34a",
                activeIconColor: "#ffffff",
                label: "Speaker",
              }
            )}

            {isVideo &&
              button(
                isVideoEnabled ? "videocam" : "videocam-off",
                toggleVideo,
                {
                  active: !isVideoEnabled,
                  label: "Camera",
                }
              )}

            {isVideo &&
              button("camera-reverse", switchCamera, {
                label: "Switch camera",
              })}
          </>
        )}

        {/* End call */}
        {button("call", () => endCall(), {
          danger: true,
          rotate: true,
          label: "End call",
        })}
      </View>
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

  fill: {
    flex: 1,
  },

  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1e2534",
  },

  initial: {
    color: "#fff",
    fontWeight: "800",
  },

  name: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 20,
    textShadowColor: "#000",
    textShadowRadius: 6,
  },

  nameCompact: {
    fontSize: 20,
    marginTop: 10,
  },

  status: {
    color: "#cbd5e1",
    fontSize: 15,
    marginTop: 8,
    textShadowColor: "#000",
    textShadowRadius: 6,
  },

  topBar: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
  },

  pill: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: "hidden",
  },

  pip: {
    position: "absolute",
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
    backgroundColor: "#000",
    zIndex: 20,
    elevation: 20,
  },

  controls: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 30,
    elevation: 30,
  },

  button: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(40,48,64,0.85)",
  },

  buttonActive: {
    backgroundColor: "rgba(255,255,255,0.92)",
  },

  buttonDanger: {
    backgroundColor: "#e53950",
  },

  pressed: {
    opacity: 0.7,
  },

  hangupIcon: {
    transform: [{ rotate: "135deg" }],
  },
});
