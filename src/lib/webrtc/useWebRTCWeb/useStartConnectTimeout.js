import { useCallback } from "react";
import { getChatSocket } from "../../socket/socketClient";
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
  emitWithAck,
  ringTimerRef,
  stopIncomingRingtone,
  callTypeRef,
  startHeartbeat,
  localStreamRef,
  isMuted,
  setIsMuted,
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

    // ICE candidates.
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

    // Remote media.
    pc.ontrack = (event) => {
      const incomingStream = event.streams?.[0];

      if (incomingStream) {
        setRemoteStream(incomingStream);
      } else if (event.track) {
        setRemoteStream((previousStream) => {
          const stream = previousStream || new MediaStream();

          if (!stream.getTracks().some((track) => track.id === event.track.id)) {
            stream.addTrack(event.track);
          }

          return stream;
        });
      }
    };

    // Connection state.
    pc.onconnectionstatechange = () => {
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

    // ICE connection fallback.
    pc.oniceconnectionstatechange = () => {
      if (pcRef.current !== pc) return;

      const state = pc.iceConnectionState;

      if (state === "connected" || state === "completed") {
        clearTimeout(networkRecoveryTimerRef.current);
        clearTimeout(connectTimerRef.current);

        networkRecoveryTimerRef.current = null;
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
        setError("Invalid contact ID for call");
        return;
      }

      if (type !== "audio" && type !== "video") {
        setError("Invalid call type");
        return;
      }

      const normalizedPeer = {
        id: targetId,
        name: targetPeer?.name || targetPeer?.username || "User",
        photo: targetPeer?.photo || null,
      };

      try {
        setError(null);

        const liveSocket = await ensureConnectedSocket();

        updatePeer(normalizedPeer);
        updateCallType(type);

        setIsIncoming(false);
        updateCallState("calling");

        const stream = await startLocalStream(type === "video");

        const pc = createPeerConnection();

        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });

        // Backend derives caller profile information.
        const response = await emitWithAck(liveSocket, "call:initiate", {
          to: targetId,
          callType: type,
        });

        if (response.status !== "ringing") {
          throw new Error("Call could not be started");
        }

        if (callStateRef.current !== "calling") return;

        ringTimerRef.current = setTimeout(
          () => {
            if (callStateRef.current === "calling") {
              setError("No answer");
              endCallRef.current?.(true);
            }
          },
          response.ringTimeout ? Number(response.ringTimeout) * 1000 : CALL_RING_TIMEOUT_MS,
        );
      } catch (err) {
        const message = getErrorMessage(err, "Could not start call");

        endCallRef.current?.(false);
        setError(message);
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
    ],
  );

  // -------------------------------------------------------
  // ACCEPT CALL
  // -------------------------------------------------------

  const acceptCall = useCallback(async () => {
    const activePeer = peerRef.current;

    if (!activePeer?.id || !isValidUserId(activePeer.id)) {
      setError("Invalid caller ID");
      return;
    }

    if (callStateRef.current !== "ringing") {
      return;
    }

    try {
      setError(null);

      // Stop ringtone immediately when Accept is pressed.
      stopIncomingRingtone();

      const liveSocket = await ensureConnectedSocket();

      const stream = await startLocalStream(callTypeRef.current === "video");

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

      updateCallState("connecting");

      startHeartbeat(activePeer.id);
      startConnectTimeout();
    } catch (err) {
      const message = getErrorMessage(err, "Could not accept call");

      endCallRef.current?.(false);
      setError(message);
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
  ]);

  // -------------------------------------------------------
  // REJECT CALL
  // -------------------------------------------------------

  const rejectCall = useCallback(() => {
    const activePeer = peerRef.current;
    const liveSocket = getChatSocket();

    if (activePeer?.id && isValidUserId(activePeer.id) && liveSocket?.connected) {
      liveSocket.emit("call:reject", {
        to: Number(activePeer.id),
      });
    }

    endCallRef.current?.(false);
  }, []);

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

  return { startConnectTimeout, initiateCall, acceptCall, rejectCall, toggleMute };
}
