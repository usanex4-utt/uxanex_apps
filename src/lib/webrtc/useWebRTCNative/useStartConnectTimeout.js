import { useCallback } from "react";
import { RTCPeerConnection, MediaStream } from "react-native-webrtc";
import { getChatSocket } from "../../socket/socketClient";
import IncomingCall from "../../../../modules/incoming-call";
import {
  ICE_SERVERS,
  CALL_RING_TIMEOUT_MS,
  CALL_CONNECT_TIMEOUT_MS,
  CALL_NETWORK_RECOVERY_MS,
} from "../webrtcConfig";
import { isValidUserId, getErrorMessage } from "./helpers";

export function useStartConnectTimeout({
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
}) {
  // -------------------------------------------------------
  // PEER CONNECTION
  // -------------------------------------------------------

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) {
      return pcRef.current;
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    pcRef.current = pc;

    // ICE candidate.
    pc.onicecandidate = (event) => {
      if (!event.candidate) return;

      const activePeer = peerRef.current;
      const liveSocket = getChatSocket();

      if (!activePeer?.id || !isValidUserId(activePeer.id) || !liveSocket?.connected) {
        return;
      }

      liveSocket.emit("webrtc:ice-candidate", {
        to: Number(activePeer.id),
        candidate: event.candidate,
      });
    };

    // Remote audio/video stream.
    pc.ontrack = (event) => {
      let stream = event.streams?.[0];

      if (!stream && event.track) {
        stream = new MediaStream([event.track]);
      }

      if (stream) {
        setRemoteStream(stream);
      }
    };

    // Connection state.
    const handleConnectionState = () => {
      if (pcRef.current !== pc) return;

      const state = pc.connectionState;

      if (state === "connected") {
        clearTimeout(connectTimerRef.current);
        clearTimeout(networkRecoveryTimerRef.current);

        connectTimerRef.current = null;
        networkRecoveryTimerRef.current = null;

        updateCallState("connected");
        return;
      }

      if (state === "failed" || state === "closed") {
        endCallRef.current?.(true);
        return;
      }

      if (state === "disconnected") {
        clearTimeout(networkRecoveryTimerRef.current);

        networkRecoveryTimerRef.current = setTimeout(() => {
          if (pcRef.current === pc && pc.connectionState !== "connected") {
            endCallRef.current?.(true);
          }
        }, CALL_NETWORK_RECOVERY_MS);
      }
    };

    pc.onconnectionstatechange = handleConnectionState;

    // ICE state fallback.
    pc.oniceconnectionstatechange = () => {
      if (pcRef.current !== pc) return;

      const state = pc.iceConnectionState;

      if (state === "connected" || state === "completed") {
        clearTimeout(networkRecoveryTimerRef.current);
        networkRecoveryTimerRef.current = null;

        clearTimeout(connectTimerRef.current);
        connectTimerRef.current = null;

        updateCallState("connected");
      } else if (state === "failed") {
        endCallRef.current?.(true);
      } else if (state === "disconnected") {
        clearTimeout(networkRecoveryTimerRef.current);

        networkRecoveryTimerRef.current = setTimeout(() => {
          if (
            pcRef.current === pc &&
            pc.iceConnectionState !== "connected" &&
            pc.iceConnectionState !== "completed"
          ) {
            endCallRef.current?.(true);
          }
        }, CALL_NETWORK_RECOVERY_MS);
      }
    };

    return pc;
  }, [updateCallState]);

  // -------------------------------------------------------
  // CONNECT TIMEOUT
  // -------------------------------------------------------

  const startConnectTimeout = useCallback(() => {
    clearTimeout(connectTimerRef.current);

    connectTimerRef.current = setTimeout(() => {
      if (callStateRef.current !== "connected") {
        setError("Call connection timed out");

        endCallRef.current?.(true);
      }
    }, CALL_CONNECT_TIMEOUT_MS);
  }, []);

  // -------------------------------------------------------
  // OUTGOING CALL
  // -------------------------------------------------------

  const initiateCall = useCallback(
    async (targetPeer, type = "video") => {
      if (callStateRef.current !== "idle") {
        setError("Already in a call");
        return;
      }

      const targetId = Number(targetPeer?.db_id ?? targetPeer?.id);

      if (!Number.isSafeInteger(targetId) || targetId <= 0 || targetId > 2147483647) {
        setError("Invalid database user ID. Please refresh contacts.");
        return;
      }

      if (!isValidUserId(targetId)) {
        setError("Invalid user");
        return;
      }

      if (type !== "audio" && type !== "video") {
        setError("Invalid call type");
        return;
      }

      try {
        setError(null);

        const liveSocket = await ensureConnectedSocket();

        updatePeer({
          ...targetPeer,
          id: targetId,
          ringing: false,
        });

        updateCallType(type);

        setIsIncoming(false);
        updateCallState("calling");

        const stream = await startLocalStream(type === "video");

        // Hung up while the permission dialog / camera was opening.
        if (callStateRef.current !== "calling") {
          stream.getTracks().forEach((track) => track.stop());
          localStreamRef.current = null;
          setLocalStream(null);
          return;
        }

        const pc = createPeerConnection();

        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });

        const response = await emitWithAck(liveSocket, "call:initiate", {
          to: targetId,
          callType: type,
        });

        if (response.status !== "ringing") {
          throw new Error("Call could not be started");
        }

        if (callStateRef.current !== "calling") {
          if (callStateRef.current === "idle") {
            liveSocket.emit("call:end", { to: targetId });
          }
          return;
        }

        // Start outgoing ringback after server confirms ringing.
        startOutgoingRingback();

        ringTimerRef.current = setTimeout(
          () => {
            if (callStateRef.current === "calling") {
              setError("No answer");

              endCallRef.current?.(true);
            }
          },
          response.ringTimeout
            ? Number(response.ringTimeout) * 1000 + 1000
            : CALL_RING_TIMEOUT_MS + 1000,
        );
      } catch (err) {
        setError(getErrorMessage(err, "Could not start call"));

        endCallRef.current?.(false);
      }
    },
    [
      ensureConnectedSocket,
      updatePeer,
      updateCallType,
      updateCallState,
      startLocalStream,
      createPeerConnection,
      emitWithAck,
      startOutgoingRingback,
    ],
  );

  // -------------------------------------------------------
  // ACCEPT INCOMING CALL
  // -------------------------------------------------------

  const acceptCall = useCallback(async () => {
    const activePeer = peerRef.current;

    if (!activePeer?.id || !isValidUserId(activePeer.id)) {
      setError("Invalid caller");
      return;
    }

    if (callStateRef.current !== "ringing" || acceptingRef.current) {
      return;
    }

    acceptingRef.current = true;

    try {
      setError(null);

      const liveSocket = await ensureConnectedSocket();

      const stream = await startLocalStream(callTypeRef.current === "video");

      // Caller hung up while the camera / microphone was opening.
      if (callStateRef.current !== "ringing") {
        stream.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
        setLocalStream(null);
        return;
      }

      const pc = createPeerConnection();

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      const response = await emitWithAck(liveSocket, "call:accept", {
        to: Number(activePeer.id),
      });

      if (response.status !== "accepted") {
        throw new Error("Call could not be accepted");
      }

      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;

      stopIncomingRingtone();
      IncomingCall.cancel(activePeer.callId);

      startCallAudio(callTypeRef.current || "audio");

      updateCallState("connecting");

      startHeartbeat(activePeer.id);
      startConnectTimeout();
    } catch (err) {
      setError(getErrorMessage(err, "Could not accept call"));

      endCallRef.current?.(false);
    } finally {
      acceptingRef.current = false;
    }
  }, [
    ensureConnectedSocket,
    startLocalStream,
    createPeerConnection,
    emitWithAck,
    updateCallState,
    startHeartbeat,
    startConnectTimeout,
    stopIncomingRingtone,
    startCallAudio,
  ]);

  acceptCallRef.current = acceptCall;

  return { startConnectTimeout, initiateCall, acceptCall };
}
