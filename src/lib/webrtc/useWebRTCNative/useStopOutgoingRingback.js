import { useCallback, useEffect, useRef } from "react";
import { RTCIceCandidate } from "react-native-webrtc";
import { AppState } from "react-native";
import { getChatSocket } from "../../socket/socketClient";
import IncomingCall from "../../../../modules/incoming-call";
import { CALL_RING_TIMEOUT_MS } from "../webrtcConfig";
import { isValidUserId, isForeground } from "./helpers";
import { useUpdateCallState } from "./useUpdateCallState";
import { useStartConnectTimeout } from "./useStartConnectTimeout";
import { acceptedFromNotification } from "../notificationAccept";

export function useStopOutgoingRingback({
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
}) {
  // -------------------------------------------------------
  // REFS
  // -------------------------------------------------------

  const pcRef = useRef(null);

  const localStreamRef = useRef(null);
  const peerRef = useRef(null);

  const callStateRef = useRef("idle");
  const callTypeRef = useRef(null);

  const pendingCandidatesRef = useRef([]);

  const acceptingRef = useRef(false);

  const ringTimerRef = useRef(null);
  const connectTimerRef = useRef(null);
  const durationTimerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const networkRecoveryTimerRef = useRef(null);

  const endCallRef = useRef(null);
  const acceptCallRef = useRef(null);
  const pendingAcceptRef = useRef(null);

  const {
    stopOutgoingRingback,
    stopCallAudio,
    stopIncomingRingtone,
    updateCallState,
    clearCallTimers,
    updatePeer,
    updateCallType,
    ensureConnectedSocket,
    startLocalStream,
    emitWithAck,
    startOutgoingRingback,
    startCallAudio,
    startHeartbeat,
    startIncomingRingtone,
    toggleSpeaker,
  } = useUpdateCallState({
    callStateRef,
    setCallState,
    peerRef,
    setPeer,
    callTypeRef,
    setCallType,
    setIsSpeakerOn,
    isSpeakerOn,
    ringTimerRef,
    connectTimerRef,
    networkRecoveryTimerRef,
    durationTimerRef,
    heartbeatTimerRef,
    localStreamRef,
    setLocalStream,
  });

  // -------------------------------------------------------
  // END CALL
  // -------------------------------------------------------

  const endCall = useCallback(
    (notifyPeer = true) => {
      const activePeer = peerRef.current;
      const previousState = callStateRef.current;

      if (previousState === "idle" && !pcRef.current && !localStreamRef.current) {
        stopOutgoingRingback();
        stopCallAudio();
        stopIncomingRingtone();
        return;
      }

      // Update state first.
      updateCallState("idle");
      IncomingCall.cancel(activePeer?.callId);

      acceptingRef.current = false;

      if (notifyPeer && activePeer?.id && previousState !== "idle") {
        const liveSocket = getChatSocket();

        if (liveSocket?.connected) {
          liveSocket.emit("call:end", {
            to: Number(activePeer.id),
          });
        }
      }

      clearCallTimers();

      // Stop all call audio.
      stopOutgoingRingback();
      stopCallAudio();
      stopIncomingRingtone();

      // Stop local tracks.
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch (error) {
            console.warn("[WEBRTC] Track cleanup error:", error);
          }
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
        } catch (error) {
          console.warn("[WEBRTC] Peer cleanup error:", error);
        }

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
      setIsSpeakerOn(false);

      setCallDuration(0);
      // `error` is kept so "No answer" / "Call was rejected" stay visible.
    },
    [
      clearCallTimers,
      updateCallState,
      updatePeer,
      updateCallType,
      stopOutgoingRingback,
      stopCallAudio,
      stopIncomingRingtone,
    ],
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
        console.warn("[WEBRTC] Could not add queued ICE candidate:", err?.message);
      }
    }
  }, []);

  const { startConnectTimeout, initiateCall, acceptCall } = useStartConnectTimeout({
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
    localStreamRef,
    setLocalStream,
    emitWithAck,
    startOutgoingRingback,
    ringTimerRef,
    acceptingRef,
    callTypeRef,
    stopIncomingRingtone,
    startCallAudio,
    startHeartbeat,
    acceptCallRef,
  });

  // -------------------------------------------------------
  // ANSWERED FROM THE LOCK SCREEN / NOTIFICATION
  // -------------------------------------------------------

  const tryAutoAccept = useCallback(() => {
    const action = IncomingCall.consumePendingAction();

    if (action?.action === "accept") {
      // Group invites use the same notification; GroupCall joins the room.
      acceptedFromNotification(action.callId);
      pendingAcceptRef.current = { ...action, at: Date.now() };
    }

    const pending = pendingAcceptRef.current;

    if (!pending) return false;

    if (Date.now() - pending.at > CALL_RING_TIMEOUT_MS) {
      pendingAcceptRef.current = null;
      return false;
    }

    // Camera / mic need the app in front, and the caller must be known.
    if (
      !isForeground() ||
      callStateRef.current !== "ringing" ||
      peerRef.current?.callId !== pending.callId
    ) {
      return false;
    }

    pendingAcceptRef.current = null;
    acceptCallRef.current?.();
    return true;
  }, []);

  useEffect(() => {
    tryAutoAccept();
  }, [callState, tryAutoAccept]);

  useEffect(() => {
    const appState = AppState.addEventListener("change", (next) => {
      if (next !== "active") return;

      const liveSocket = getChatSocket();

      if (tryAutoAccept() || acceptingRef.current) return;

      if (callStateRef.current === "ringing") {
        // Hand over from the system notification to the in-app screen.
        IncomingCall.cancel(peerRef.current?.callId);
        startIncomingRingtone();
      } else if (callStateRef.current === "idle") {
        if (liveSocket?.connected) liveSocket.emit("call:sync");
      }
    });

    const action = IncomingCall.addActionListener(() => tryAutoAccept());

    return () => {
      appState.remove();
      action.remove();
    };
  }, [tryAutoAccept, startIncomingRingtone]);

  // Keep mic / camera alive if the screen is locked mid-call.
  useEffect(() => {
    if (callState === "idle") {
      IncomingCall.stopOngoing();
    } else if (callState === "connecting" && isForeground()) {
      IncomingCall.startOngoing(callTypeRef.current === "video");
    }
  }, [callState]);

  // -------------------------------------------------------
  // REJECT INCOMING CALL
  // -------------------------------------------------------

  const rejectCall = useCallback(() => {
    const activePeer = peerRef.current;
    const liveSocket = getChatSocket();

    stopIncomingRingtone();

    if (activePeer?.id && isValidUserId(activePeer.id) && liveSocket?.connected) {
      liveSocket.emit("call:reject", {
        to: Number(activePeer.id),
      });
    }

    endCallRef.current?.(false);
  }, [stopIncomingRingtone]);

  return {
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
  };
}
