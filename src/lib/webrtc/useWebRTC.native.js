// =========================================================
// USANEX — NATIVE WEBRTC CALLING
// File: src/lib/webrtc/useWebRTC.native.js
// Android / iOS
// =========================================================

import { useCallback, useEffect, useState } from "react";

import { useCallSignaling } from "./useWebRTCNative/useCallSignaling";
import { useStopOutgoingRingback } from "./useWebRTCNative/useStopOutgoingRingback";

// =========================================================
// HOOK
// =========================================================

export function useWebRTC(socket, currentUser) {
  // -------------------------------------------------------
  // STATE
  // -------------------------------------------------------

  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const [callState, setCallState] = useState("idle");
  const [callType, setCallType] = useState(null);

  const [peer, setPeer] = useState(null);
  const [isIncoming, setIsIncoming] = useState(false);

  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);

  const [callDuration, setCallDuration] = useState(0);
  const [error, setError] = useState(null);

  const {
    localStreamRef,
    durationTimerRef,
    callStateRef,
    peerRef,
    endCallRef,
    updatePeer,
    updateCallType,
    updateCallState,
    startIncomingRingtone,
    callTypeRef,
    ringTimerRef,
    stopOutgoingRingback,
    startCallAudio,
    pcRef,
    startHeartbeat,
    startConnectTimeout,
    flushPendingCandidates,
    pendingCandidatesRef,
    initiateCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleSpeaker,
  } = useStopOutgoingRingback({
    setCallState,
    setPeer,
    setCallType,
    setIsSpeakerOn,
    isSpeakerOn,
    setLocalStream,
    setRemoteStream,
    setIsIncoming,
    setIsMuted,
    setIsVideoEnabled,
    setCallDuration,
    setError,
    callState,
  });

  // -------------------------------------------------------
  // MUTE / UNMUTE
  // -------------------------------------------------------

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;

    if (!stream) return;

    const nextMuted = !isMuted;

    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });

    setIsMuted(nextMuted);
  }, [isMuted]);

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

  // -------------------------------------------------------
  // SWITCH CAMERA
  // -------------------------------------------------------

  const switchCamera = useCallback(() => {
    const stream = localStreamRef.current;

    if (!stream) return;

    const track = stream.getVideoTracks()[0];

    if (track && typeof track._switchCamera === "function") {
      track._switchCamera();
    }
  }, []);

  // -------------------------------------------------------
  // CALL DURATION
  // -------------------------------------------------------

  useEffect(() => {
    if (callState !== "connected") {
      return undefined;
    }

    setCallDuration(0);

    durationTimerRef.current = setInterval(() => {
      setCallDuration((duration) => duration + 1);
    }, 1000);

    return () => {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    };
  }, [callState]);

  useCallSignaling({
    socket,
    callStateRef,
    peerRef,
    endCallRef,
    updatePeer,
    updateCallType,
    updateCallState,
    setIsIncoming,
    setError,
    startIncomingRingtone,
    callTypeRef,
    ringTimerRef,
    stopOutgoingRingback,
    startCallAudio,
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
    isSpeakerOn,

    callDuration,
    error,

    clearError: () => setError(null),

    initiateCall,
    acceptCall,
    rejectCall,
    endCall,

    toggleMute,
    toggleVideo,
    toggleSpeaker,
    switchCamera,
  };
}
