import { useEffect } from "react";
import { getChatSocket } from "../../socket/socketClient";
import { CALL_RING_TIMEOUT_MS } from "../webrtcConfig";
import { isValidUserId, getErrorMessage } from "./helpers";

export function useCallSignaling({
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
}) {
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

  // -------------------------------------------------------
  // SOCKET EVENTS
  // -------------------------------------------------------

  useEffect(() => {
    const liveSocket = getChatSocket() || socket;

    if (!liveSocket || typeof liveSocket.on !== "function") {
      return undefined;
    }

    // -----------------------------------------------------
    // INCOMING CALL
    // -----------------------------------------------------

    const onIncoming = (payload = {}) => {
      const fromId = Number(payload.from);

      if (!isValidUserId(fromId)) return;

      if (callStateRef.current !== "idle") {
        liveSocket.emit("call:reject", {
          to: fromId,
        });
        return;
      }

      const incomingPeer = {
        id: fromId,
        name: payload.fromName || "Unknown",
        photo: payload.fromPhoto || null,
      };

      updatePeer(incomingPeer);

      updateCallType(payload.callType === "video" ? "video" : "audio");

      updateCallState("ringing");
      // Lets the caller show "Ringing..." instead of "Calling...".
      liveSocket.emit("call:ringing", { to: fromId });

      setIsIncoming(true);
      setError(null);

      // Start incoming ringtone.
      startIncomingRingtone();

      ringTimerRef.current = setTimeout(
        () => {
          if (callStateRef.current === "ringing" && Number(peerRef.current?.id) === fromId) {
            liveSocket.emit("call:reject", {
              to: fromId,
            });

            endCallRef.current?.(false);
          }
        },
        payload.ringTimeout ? Number(payload.ringTimeout) * 1000 : CALL_RING_TIMEOUT_MS,
      );
    };

    // -----------------------------------------------------
    // CALLER RECEIVES ACCEPTED EVENT
    // -----------------------------------------------------

    const onAccepted = async (payload = {}) => {
      const fromId = Number(payload.from);

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId ||
        callStateRef.current !== "calling"
      ) {
        return;
      }

      try {
        clearTimeout(ringTimerRef.current);
        ringTimerRef.current = null;

        updateCallState("connecting");

        const pc = pcRef.current;

        if (!pc) {
          throw new Error("Peer connection unavailable");
        }

        const offer = await pc.createOffer();

        await pc.setLocalDescription(offer);

        const activeSocket = getChatSocket();

        if (!activeSocket?.connected) {
          throw new Error("Chat socket disconnected");
        }

        activeSocket.emit("webrtc:offer", {
          to: fromId,
          offer,
        });

        startHeartbeat(fromId);
        startConnectTimeout();
      } catch (err) {
        const message = getErrorMessage(err, "Could not create call offer");

        endCallRef.current?.(true);
        setError(message);
      }
    };

    // The other phone is online and ringing.
    const onRinging = (payload = {}) => {
      if (callStateRef.current !== "calling") return;
      if (Number(peerRef.current?.id) !== Number(payload.from)) return;

      updatePeer({ ...peerRef.current, ringing: true });
    };

    // -----------------------------------------------------
    // CALL REJECTED
    // -----------------------------------------------------

    const onRejected = (payload = {}) => {
      const fromId = Number(payload.from);

      if (!isValidUserId(fromId) || Number(peerRef.current?.id) !== fromId) {
        return;
      }

      endCallRef.current?.(false);
      setError("Call was rejected");
    };

    // -----------------------------------------------------
    // CALL ENDED
    // -----------------------------------------------------

    const onEnded = (payload = {}) => {
      const fromId = Number(payload.from);

      if (!isValidUserId(fromId) || Number(peerRef.current?.id) !== fromId) {
        return;
      }

      endCallRef.current?.(false);
    };

    // -----------------------------------------------------
    // RECEIVE OFFER
    // -----------------------------------------------------

    const onOffer = async (payload = {}) => {
      const fromId = Number(payload.from);

      if (!isValidUserId(fromId) || Number(peerRef.current?.id) !== fromId || !payload.offer) {
        return;
      }

      try {
        const pc = pcRef.current;

        if (!pc) {
          throw new Error("Peer connection unavailable");
        }

        // Ignore a duplicate offer while the first is still being answered.
        if (pc.answering || pc.signalingState !== "stable") return;
        pc.answering = true;

        await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));

        await flushPendingCandidates(pc);

        const answer = await pc.createAnswer();

        await pc.setLocalDescription(answer);

        const activeSocket = getChatSocket();

        if (!activeSocket?.connected) {
          throw new Error("Chat socket disconnected");
        }

        activeSocket.emit("webrtc:answer", {
          to: fromId,
          answer,
        });
      } catch (err) {
        const message = getErrorMessage(err, "Could not answer call");

        endCallRef.current?.(true);
        setError(message);
      } finally {
        if (pcRef.current) pcRef.current.answering = false;
      }
    };

    // -----------------------------------------------------
    // RECEIVE ANSWER
    // -----------------------------------------------------

    const onAnswer = async (payload = {}) => {
      const fromId = Number(payload.from);

      if (!isValidUserId(fromId) || Number(peerRef.current?.id) !== fromId || !payload.answer) {
        return;
      }

      try {
        const pc = pcRef.current;

        if (!pc) return;

        // A repeated answer is ignored.
        if (pc.signalingState !== "have-local-offer") return;

        await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));

        await flushPendingCandidates(pc);
      } catch (err) {
        const message = getErrorMessage(err, "Could not set remote answer");

        endCallRef.current?.(true);
        setError(message);
      }
    };

    // -----------------------------------------------------
    // RECEIVE ICE CANDIDATE
    // -----------------------------------------------------

    const onIceCandidate = async (payload = {}) => {
      const fromId = Number(payload.from);

      if (!isValidUserId(fromId) || Number(peerRef.current?.id) !== fromId || !payload.candidate) {
        return;
      }

      try {
        const pc = pcRef.current;

        if (!pc) return;

        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } else {
          pendingCandidatesRef.current.push(payload.candidate);
        }
      } catch (err) {
        console.warn("[WebRTC] ICE candidate error:", err?.message);
      }
    };

    // -----------------------------------------------------
    // REGISTER SOCKET EVENTS
    // -----------------------------------------------------

    liveSocket.on("call:incoming", onIncoming);
    liveSocket.on("call:ringing", onRinging);
    liveSocket.on("call:accepted", onAccepted);
    liveSocket.on("call:rejected", onRejected);
    liveSocket.on("call:ended", onEnded);

    liveSocket.on("webrtc:offer", onOffer);
    liveSocket.on("webrtc:answer", onAnswer);
    liveSocket.on("webrtc:ice-candidate", onIceCandidate);

    // -----------------------------------------------------
    // SOCKET CLEANUP
    // -----------------------------------------------------

    return () => {
      liveSocket.off("call:incoming", onIncoming);
      liveSocket.off("call:ringing", onRinging);
      liveSocket.off("call:accepted", onAccepted);
      liveSocket.off("call:rejected", onRejected);
      liveSocket.off("call:ended", onEnded);

      liveSocket.off("webrtc:offer", onOffer);
      liveSocket.off("webrtc:answer", onAnswer);
      liveSocket.off("webrtc:ice-candidate", onIceCandidate);
    };
  }, [
    socket,
    updatePeer,
    updateCallType,
    updateCallState,
    flushPendingCandidates,
    startHeartbeat,
    startConnectTimeout,
    startIncomingRingtone,
  ]);

  // -------------------------------------------------------
  // UNMOUNT CLEANUP
  // -------------------------------------------------------

  useEffect(() => {
    return () => {
      endCallRef.current?.(false);
    };
  }, []);
}
