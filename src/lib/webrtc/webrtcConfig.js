// =========================================================
// USANEX — WEBRTC CONFIGURATION
// File: src/lib/webrtc/webrtcConfig.js
// =========================================================

// ---------------------------------------------------------
// ICE SERVERS
// ---------------------------------------------------------

export const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
    // STUN alone fails on many mobile networks. Set these to add a TURN relay.
    ...(process.env.EXPO_PUBLIC_TURN_URL
      ? [
          {
            urls: process.env.EXPO_PUBLIC_TURN_URL.split(","),
            username: process.env.EXPO_PUBLIC_TURN_USERNAME,
            credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL,
          },
        ]
      : []),
  ],
};

// ---------------------------------------------------------
// CALL TIMINGS
// Compatible with Node calling backend.
// ---------------------------------------------------------

export const CALL_RING_TIMEOUT_MS = 45_000;

export const CALL_HEARTBEAT_INTERVAL_MS = 15_000;

export const CALL_CONNECT_TIMEOUT_MS = 45_000;

export const CALL_SOCKET_TIMEOUT_MS = 8_000;

export const CALL_NETWORK_RECOVERY_MS = 8_000;
