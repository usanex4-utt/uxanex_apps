import { useEffect } from "react";
import { RTCIceCandidate, RTCSessionDescription } from "react-native-webrtc";
import { getChatSocket } from "../../socket/socketClient";
import IncomingCall from "../../../../modules/incoming-call";
import { absUrl } from "../../../api/client";
import { CALL_RING_TIMEOUT_MS } from "../webrtcConfig";
import { isValidUserId, getErrorMessage, isForeground } from "./helpers";

export function useCallSignaling({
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
}) {
  // -------------------------------------------------------
  // SOCKET EVENTS
  // -------------------------------------------------------

  useEffect(() => {
    // `socket` changes after logout/login, so listeners must be re-attached.
    const liveSocket = socket || getChatSocket();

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
        const samePeer = Number(peerRef.current?.id) === fromId;

        // `call:sync` can deliver the call we are already showing.
        if (samePeer && peerRef.current?.callId === payload.callId) return;

        if (samePeer && callStateRef.current === "ringing") {
          endCallRef.current?.(false);
        } else {
          liveSocket.emit("call:reject", {
            to: fromId,
          });

          return;
        }
      }

      const incomingPeer = {
        id: fromId,
        name: payload.fromName || "Unknown",
        photo: payload.fromPhoto || null,
        callId: payload.callId,
      };

      updatePeer(incomingPeer);

      updateCallType(payload.callType === "video" ? "video" : "audio");

      updateCallState("ringing");
      // Lets the caller show "Ringing..." instead of "Calling...".
      liveSocket.emit("call:ringing", { to: fromId });

      setIsIncoming(true);
      setError(null);

      if (isForeground() || !IncomingCall.isAvailable) {
        startIncomingRingtone();
      } else {
        // Locked / backgrounded: ring through the system call notification.
        IncomingCall.show({
          call_id: String(payload.callId),
          call_type: callTypeRef.current,
          caller_id: String(fromId),
          caller_name: incomingPeer.name,
          caller_photo: absUrl(incomingPeer.photo) || "",
        });
      }

      // The server records the missed call; this only clears our screen.
      ringTimerRef.current = setTimeout(
        () => {
          if (callStateRef.current === "ringing" && Number(peerRef.current?.id) === fromId) {
            endCallRef.current?.(false);
          }
        },
        payload.ringTimeout
          ? Number(payload.ringTimeout) * 1000 + 2000
          : CALL_RING_TIMEOUT_MS + 2000,
      );
    };

    // -----------------------------------------------------
    // CALL ACCEPTED
    // -----------------------------------------------------

    const onAccepted = async (payload = {}) => {
      const fromId = Number(payload.from);
      const activePeer = peerRef.current;

      if (
        !isValidUserId(fromId) ||
        Number(activePeer?.id) !== fromId ||
        callStateRef.current !== "calling"
      ) {
        return;
      }

      try {
        clearTimeout(ringTimerRef.current);
        ringTimerRef.current = null;

        // Stop outgoing ringback before starting call audio.
        stopOutgoingRingback();

        // Start native audio routing.
        startCallAudio(callTypeRef.current || "audio");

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
        setError(getErrorMessage(err, "Could not create call offer"));

        endCallRef.current?.(true);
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

      setError("Call was rejected");

      endCallRef.current?.(false);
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
    // WEBRTC OFFER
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
        setError(getErrorMessage(err, "Could not answer call"));

        endCallRef.current?.(true);
      } finally {
        if (pcRef.current) pcRef.current.answering = false;
      }
    };

    // -----------------------------------------------------
    // WEBRTC ANSWER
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
        setError(getErrorMessage(err, "Could not set remote answer"));

        endCallRef.current?.(true);
      }
    };

    // -----------------------------------------------------
    // WEBRTC ICE CANDIDATE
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
        console.warn("[WEBRTC] ICE candidate error:", err?.message);
      }
    };

    // -----------------------------------------------------
    // REGISTER EVENTS
    // -----------------------------------------------------

    liveSocket.on("call:incoming", onIncoming);
    liveSocket.on("call:ringing", onRinging);
    liveSocket.on("call:accepted", onAccepted);
    liveSocket.on("call:rejected", onRejected);
    liveSocket.on("call:ended", onEnded);

    liveSocket.on("webrtc:offer", onOffer);
    liveSocket.on("webrtc:answer", onAnswer);
    liveSocket.on("webrtc:ice-candidate", onIceCandidate);

    // Ask for a call that started ringing before this app instance connected.
    const syncCall = () => liveSocket.emit("call:sync");

    liveSocket.on("connect", syncCall);
    if (liveSocket.connected) syncCall();

    // -----------------------------------------------------
    // CLEANUP EVENTS
    // -----------------------------------------------------

    return () => {
      liveSocket.off("connect", syncCall);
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
    startCallAudio,
    stopOutgoingRingback,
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
