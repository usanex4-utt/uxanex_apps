// =========================================================
// USANEX — WEBRTC CALLING
// File: src/lib/webrtc/useWebRTC.web.js
// Browser / Web
// =========================================================

import { useCallback, useRef, useState } from "react";
import { getChatSocket } from "../socket/socketClient";

import { CALL_HEARTBEAT_INTERVAL_MS } from "./webrtcConfig";
import { isValidUserId } from "./useWebRTCWeb/helpers";
import { useStartConnectTimeout } from "./useWebRTCWeb/useStartConnectTimeout";
import { useCallSignaling } from "./useWebRTCWeb/useCallSignaling";
import { useStopIncomingRingtone } from "./useWebRTCWeb/useStopIncomingRingtone";
import { useStopScreenShare } from "./useWebRTCWeb/useStopScreenShare";

// =========================================================
// HOOK
// =========================================================

export function useWebRTC(socket, currentUser) {
  // -------------------------------------------------------
  // STATE
  // -------------------------------------------------------

  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const [callState, setCallState] = useState("idle");
  const [callType, setCallType] = useState(null);

  const [peer, setPeer] = useState(null);
  const [isIncoming, setIsIncoming] = useState(false);

  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);

  const [callDuration, setCallDuration] = useState(0);
  const [error, setError] = useState(null);

  // -------------------------------------------------------
  // REFS
  // -------------------------------------------------------

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);

  const peerRef = useRef(null);
  const callStateRef = useRef("idle");
  const callTypeRef = useRef(null);

  const pendingCandidatesRef = useRef([]);

  const ringTimerRef = useRef(null);
  const connectTimerRef = useRef(null);
  const durationTimerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const networkRecoveryTimerRef = useRef(null);

  const {
    updateCallState,
    stopIncomingRingtone,
    clearCallTimers,
    screenStreamRef,
    cameraTrackBeforeShareRef,
    updatePeer,
    updateCallType,
    endCallRef,
    ensureConnectedSocket,
    startLocalStream,
    emitWithAck,
    stopScreenShareRef,
    startIncomingRingtone,
    clearError,
    unlockCallAudio,
  } = useStopIncomingRingtone({
    callStateRef,
    setCallState,
    peerRef,
    setPeer,
    callTypeRef,
    setCallType,
    setError,
    ringTimerRef,
    connectTimerRef,
    networkRecoveryTimerRef,
    durationTimerRef,
    heartbeatTimerRef,
    socket,
    localStreamRef,
    setLocalStream,
  });

  // -------------------------------------------------------
  // HEARTBEAT
  // Backend expects 15-second heartbeat.
  // -------------------------------------------------------

  const startHeartbeat = useCallback((targetId) => {
    clearInterval(heartbeatTimerRef.current);
    heartbeatTimerRef.current = null;

    if (!isValidUserId(targetId)) return;

    heartbeatTimerRef.current = setInterval(() => {
      const liveSocket = getChatSocket();

      if (liveSocket?.connected && callStateRef.current !== "idle") {
        liveSocket.emit("call:heartbeat", {
          to: Number(targetId),
        });
      }
    }, CALL_HEARTBEAT_INTERVAL_MS);
  }, []);

  // -------------------------------------------------------
  // END CALL
  // -------------------------------------------------------

  const endCall = useCallback(
    (notifyPeer = true) => {
      const activePeer = peerRef.current;
      const previousState = callStateRef.current;

      // Set idle immediately to prevent duplicate events.
      updateCallState("idle");

      // Always stop incoming ringtone.
      stopIncomingRingtone();

      if (notifyPeer && activePeer?.id && previousState !== "idle") {
        const liveSocket = getChatSocket();

        if (liveSocket?.connected) {
          liveSocket.emit("call:end", {
            to: Number(activePeer.id),
          });
        }
      }

      clearCallTimers();

      // Stop screen sharing and release retained camera track.
      const activeScreenStream = screenStreamRef.current;
      const retainedCameraTrack = cameraTrackBeforeShareRef.current;

      activeScreenStream?.getTracks().forEach((track) => {
        try {
          track.onended = null;
          track.stop();
        } catch {}
      });

      if (retainedCameraTrack) {
        try {
          retainedCameraTrack.stop();
        } catch {}
      }

      screenStreamRef.current = null;
      cameraTrackBeforeShareRef.current = null;

      setIsScreenSharing(false);

      // Stop local media.
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {}
        });

        localStreamRef.current = null;
      }

      // Close peer connection.
      if (pcRef.current) {
        try {
          pcRef.current.onicecandidate = null;
          pcRef.current.ontrack = null;
          pcRef.current.onconnectionstatechange = null;
          pcRef.current.oniceconnectionstatechange = null;
          pcRef.current.close();
        } catch {}

        pcRef.current = null;
      }

      pendingCandidatesRef.current = [];

      setLocalStream(null);
      setRemoteStream(null);

      updatePeer(null);
      updateCallType(null);

      setIsIncoming(false);
      setIsMuted(false);
      setIsVideoEnabled(true);

      setCallDuration(0);
      setError(null);
    },
    [clearCallTimers, updateCallState, updatePeer, updateCallType, stopIncomingRingtone],
  );

  endCallRef.current = endCall;

  // -------------------------------------------------------
  // FLUSH PENDING ICE CANDIDATES
  // -------------------------------------------------------

  const flushPendingCandidates = useCallback(async (pc) => {
    if (!pc?.remoteDescription) return;

    const candidates = [...pendingCandidatesRef.current];
    pendingCandidatesRef.current = [];

    for (const candidate of candidates) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.warn("[WebRTC] Could not add queued ICE candidate:", err?.message);
      }
    }
  }, []);

  const { startConnectTimeout, initiateCall, acceptCall, rejectCall, toggleMute } =
    useStartConnectTimeout({
      pcRef,
      peerRef,
      setRemoteStream,
      connectTimerRef,
      networkRecoveryTimerRef,
      updateCallState,
      endCallRef,
      callStateRef,
      setError,
      ensureConnectedSocket,
      updatePeer,
      updateCallType,
      setIsIncoming,
      startLocalStream,
      emitWithAck,
      ringTimerRef,
      stopIncomingRingtone,
      callTypeRef,
      startHeartbeat,
      localStreamRef,
      isMuted,
      setIsMuted,
    });

  // -------------------------------------------------------
  // VIDEO ON / OFF
  // -------------------------------------------------------

  const toggleVideo = useCallback(() => {
    const stream = localStreamRef.current;

    if (!stream) return;

    const nextEnabled = !isVideoEnabled;

    stream.getVideoTracks().forEach((track) => {
      track.enabled = nextEnabled;
    });

    setIsVideoEnabled(nextEnabled);
  }, [isVideoEnabled]);

  const { switchCamera, startScreenShare, stopScreenShare } = useStopScreenShare({
    screenStreamRef,
    cameraTrackBeforeShareRef,
    localStreamRef,
    pcRef,
    setLocalStream,
    setError,
    setIsScreenSharing,
    stopScreenShareRef,
    callStateRef,
    callTypeRef,
  });
  useCallSignaling({
    callState,
    setCallDuration,
    durationTimerRef,
    socket,
    callStateRef,
    updatePeer,
    updateCallType,
    updateCallState,
    setIsIncoming,
    setError,
    startIncomingRingtone,
    ringTimerRef,
    peerRef,
    endCallRef,
    pcRef,
    startHeartbeat,
    startConnectTimeout,
    flushPendingCandidates,
    pendingCandidatesRef,
  });

  // -------------------------------------------------------
  // PUBLIC API
  // -------------------------------------------------------

  return {
    localStream,
    remoteStream,

    callState,
    callType,
    peer,
    isIncoming,

    isMuted,
    isVideoEnabled,

    callDuration,
    error,
    clearError,

    initiateCall,
    acceptCall,
    rejectCall,
    endCall,

    toggleMute,
    toggleVideo,
    switchCamera,
    unlockCallAudio,
    isScreenSharing,
    startScreenShare,
    stopScreenShare,
  };
}
