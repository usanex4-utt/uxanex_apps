// ICE servers — same as stranger chat + one extra
export const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
  ],
};

// Auto-reject a ringing call after 30s of no answer
export const CALL_RING_TIMEOUT_MS = 30_000;

// If the call isn't "connected" within this window after accept, abort
export const CALL_CONNECT_TIMEOUT_MS = 45_000;