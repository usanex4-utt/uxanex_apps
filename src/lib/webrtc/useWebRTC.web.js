// src/lib/webrtc/useWebRTC.web.js
import { useCallback, useEffect, useRef, useState } from "react";
import { getChatSocket } from "../socket/socketClient";
import {
  ICE_SERVERS,
  CALL_RING_TIMEOUT_MS,
  CALL_CONNECT_TIMEOUT_MS,
} from "./webrtcConfig";

export function useWebRTC(socket, currentUser) {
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

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const callStateRef = useRef("idle");
  const peerRef = useRef(null);
  const ringTimerRef = useRef(null);
  const connectTimerRef = useRef(null);
  const durationTimerRef = useRef(null);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    peerRef.current = peer;
  }, [peer]);

  const clearError = useCallback(() => setError(null), []);

  const ensureConnectedSocket = useCallback(async () => {
    const liveSocket = getChatSocket();
    if (!liveSocket) throw new Error("Chat socket unavailable");
    if (liveSocket.connected) return liveSocket;

    console.log("[useWebRTC-web] socket not connected, force-connecting…");
    liveSocket.connect();

    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Socket connect timeout")),
        5000
      );
      const onConnect = () => {
        clearTimeout(timer);
        liveSocket.off("connect_error", onError);
        resolve();
      };
      const onError = (err) => {
        clearTimeout(timer);
        liveSocket.off("connect", onConnect);
        reject(err || new Error("socket connect_error"));
      };
      liveSocket.once("connect", onConnect);
      liveSocket.once("connect_error", onError);
    });

    return liveSocket;
  }, []);

  const startLocalStream = useCallback(async (isVideo) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Browser does not support getUserMedia");
    }

    const audioConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    let stream;
    if (isVideo) {
      // Keep camera preferences ideal rather than mandatory. Some browsers/devices
      // cannot satisfy a front-camera or HD request and reject the whole capture.
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: {
            facingMode: { ideal: "user" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
      } catch (firstError) {
        console.warn("[useWebRTC-web] preferred camera constraints failed; retrying with default camera", firstError);
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: true,
          });
        } catch (fallbackError) {
          const name = fallbackError?.name || firstError?.name;
          const detail = fallbackError?.message || firstError?.message;
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            throw new Error("Camera or microphone permission was denied. Allow access in your browser's site settings and try again.");
          }
          if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            throw new Error("No camera or microphone was found on this device.");
          }
          if (name === "NotReadableError" || name === "TrackStartError") {
            throw new Error("Camera is unavailable or already being used by another app or browser tab. Close other camera apps/tabs and try again.");
          }
          throw new Error(detail || "Could not access the camera and microphone.");
        }
      }
    } else {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: false,
      });
    }

    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      const liveSocket = getChatSocket();
      if (event.candidate && liveSocket && peerRef.current?.id) {
        liveSocket.emit("webrtc:ice-candidate", {
          to: Number(peerRef.current.id),
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      }
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (state === "connected") {
        setCallState("connected");
      } else if (
        state === "disconnected" ||
        state === "failed" ||
        state === "closed"
      ) {
        endCall();
      }
    };

    return pc;
  }, []);

  useEffect(() => {
    if (callState !== "connected") return undefined;
    setCallDuration(0);
    durationTimerRef.current = setInterval(
      () => setCallDuration((d) => d + 1),
      1000
    );
    return () => {
      clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    };
  }, [callState]);

  const endCall = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    const p = peerRef.current;
    const s = callStateRef.current;
    if (p?.id && s !== "idle") {
      const liveSocket = getChatSocket();
      if (liveSocket) {
        liveSocket.emit("call:end", { to: Number(p.id) });
      }
    }

    clearTimeout(ringTimerRef.current);
    clearTimeout(connectTimerRef.current);
    clearInterval(durationTimerRef.current);
    ringTimerRef.current = null;
    connectTimerRef.current = null;
    durationTimerRef.current = null;

    pendingCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setCallState("idle");
    setCallType(null);
    setIsIncoming(false);
    setIsMuted(false);
    setIsVideoEnabled(true);
    setCallDuration(0);
    setPeer(null);
  }, []);

  const initiateCall = useCallback(
    async (targetPeer, type = "video") => {
      console.log("🎯 initiateCall called", {
        hasSocket: !!socket,
        connected: socket?.connected,
        currentState: callStateRef.current,
        targetPeer,
        type,
      });

      if (callStateRef.current !== "idle") {
        return setError("Already in call");
      }

      const numericTargetId = Number(targetPeer?.id ?? targetPeer?.db_id);
      if (!Number.isFinite(numericTargetId) || numericTargetId <= 0) {
        console.warn("❌ invalid targetPeer.id (need numeric DB id):", targetPeer);
        return setError("Invalid contact ID for call");
      }

      const normalizedTarget = {
        id: numericTargetId,
        name: targetPeer?.name || targetPeer?.username || "User",
        photo: targetPeer?.photo || null,
      };

      let liveSocket;
      try {
        liveSocket = await ensureConnectedSocket();
        console.log("✅ Socket connected for call");
      } catch (e) {
        console.error("❌ Socket connect failed:", e?.message);
        return setError("Chat server not reachable. Try again.");
      }

      try {
        setError(null);
        setPeer(normalizedTarget);
        peerRef.current = normalizedTarget;
        setCallType(type);
        setCallState("calling");
        setIsIncoming(false);

        const stream = await startLocalStream(type === "video");
        const pc = createPeerConnection();
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        console.log("📤 emit call:initiate", {
          to: normalizedTarget.id,
          callType: type,
          fromName: currentUser?.name || currentUser?.username || "Unknown",
        });

        liveSocket.emit("call:initiate", {
          to: normalizedTarget.id,
          callType: type,
          fromName: currentUser?.name || currentUser?.username || "Unknown",
          fromPhoto: currentUser?.profile_photo || null,
        });

        ringTimerRef.current = setTimeout(() => {
          if (callStateRef.current === "calling") endCall();
        }, CALL_RING_TIMEOUT_MS);
      } catch (e) {
        console.error("❌ initiateCall error:", e);
        const message = e?.message || "Could not start call";
        endCall();
        // endCall resets call state; set the actionable error after cleanup.
        setError(message);
      }
    },
    [
      socket,
      currentUser,
      startLocalStream,
      createPeerConnection,
      endCall,
      ensureConnectedSocket,
    ]
  );

  const acceptCall = useCallback(async () => {
    const p = peerRef.current;
    const callerId = Number(p?.id);
    if (!Number.isFinite(callerId) || callerId <= 0) {
      return setError("Invalid caller ID");
    }

    let liveSocket;
    try {
      liveSocket = await ensureConnectedSocket();
    } catch (e) {
      return setError("Chat server not reachable");
    }

    try {
      setError(null);
      setCallState("connecting");
      clearTimeout(ringTimerRef.current);

      const stream = await startLocalStream(callType === "video");
      const pc = createPeerConnection();
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      console.log("📤 emit call:accept", { to: callerId });
      liveSocket.emit("call:accept", { to: callerId });

      connectTimerRef.current = setTimeout(() => {
        if (callStateRef.current !== "connected") endCall();
      }, CALL_CONNECT_TIMEOUT_MS);
    } catch (e) {
      console.error("❌ acceptCall error:", e);
      setError(e?.message || "Could not accept call");
      rejectCall();
    }
  }, [callType, startLocalStream, createPeerConnection, endCall, ensureConnectedSocket]);

  const rejectCall = useCallback(() => {
    const p = peerRef.current;
    const callerId = Number(p?.id);
    if (Number.isFinite(callerId) && callerId > 0) {
      const liveSocket = getChatSocket();
      if (liveSocket) {
        liveSocket.emit("call:reject", { to: callerId });
      }
    }
    endCall();
  }, [endCall]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setIsMuted(next);
  }, [isMuted]);

  const toggleVideo = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isVideoEnabled;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setIsVideoEnabled(next);
  }, [isVideoEnabled]);

  const switchCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    const pc = pcRef.current;
    if (!stream || !pc) return;
    const oldTrack = stream.getVideoTracks()[0];
    if (!oldTrack) return;

    const currentFacing =
      oldTrack.getSettings?.().facingMode === "environment"
        ? "user"
        : "environment";

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: currentFacing },
        audio: false,
      });
      const newTrack = newStream.getVideoTracks()[0];
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender) await sender.replaceTrack(newTrack);

      stream.removeTrack(oldTrack);
      stream.addTrack(newTrack);
      oldTrack.stop();
      setLocalStream(new MediaStream(stream.getTracks()));
    } catch {}
  }, []);

  // Listeners — use live getChatSocket()
  useEffect(() => {
    const s = getChatSocket() || socket;
    if (!s || typeof s.on !== "function") return undefined;

    const onIncoming = ({ from, fromName, fromPhoto, callType: t }) => {
      const callerId = Number(from);
      console.log("📞 call:incoming payload:", {
        from,
        callerId,
        fromName,
        fromPhoto,
        callType: t,
        currentState: callStateRef.current,
      });

      if (!Number.isFinite(callerId) || callerId <= 0) {
        console.warn("❌ invalid incoming caller id:", from);
        return;
      }

      if (callStateRef.current !== "idle") {
        console.log("⛔ busy, rejecting call");
        s.emit("call:reject", { to: callerId });
        return;
      }

      const incomingPeer = {
        id: callerId,
        name: fromName || "Unknown",
        photo: fromPhoto || null,
      };

      setPeer(incomingPeer);
      peerRef.current = incomingPeer;
      setCallType(t === "video" ? "video" : "audio");
      setCallState("ringing");
      setIsIncoming(true);

      ringTimerRef.current = setTimeout(() => {
        if (callStateRef.current === "ringing") {
          s.emit("call:reject", { to: callerId });
          endCall();
        }
      }, CALL_RING_TIMEOUT_MS);
    };

    const onAccepted = async ({ from }) => {
      try {
        const fromId = Number(from);
        console.log("✅ call:accepted from:", fromId);
        if (!Number.isFinite(fromId)) return;

        clearTimeout(ringTimerRef.current);
        setCallState("connecting");

        const pc = pcRef.current;
        if (!pc) return;

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const liveSocket = getChatSocket();
        console.log("📤 emit webrtc:offer to:", fromId);
        if (liveSocket) {
          liveSocket.emit("webrtc:offer", { to: fromId, offer });
        }

        connectTimerRef.current = setTimeout(() => {
          if (callStateRef.current !== "connected") endCall();
        }, CALL_CONNECT_TIMEOUT_MS);
      } catch (e) {
        setError(e?.message || "Offer failed");
        endCall();
      }
    };

    const onRejected = () => {
      setError("Call was rejected");
      endCall();
    };

    const onEnded = () => {
      console.log("📴 call:ended received");
      endCall();
    };

    const onOffer = async ({ offer, from }) => {
      try {
        const fromId = Number(from);
        console.log("📥 webrtc:offer from:", fromId);
        if (!Number.isFinite(fromId)) return;

        const pc = pcRef.current;
        if (!pc) return;

        await pc.setRemoteDescription(new RTCSessionDescription(offer));

        for (const c of pendingCandidatesRef.current) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(c));
          } catch {}
        }
        pendingCandidatesRef.current = [];

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        const liveSocket = getChatSocket();
        console.log("📤 emit webrtc:answer to:", fromId);
        if (liveSocket) {
          liveSocket.emit("webrtc:answer", { to: fromId, answer });
        }
      } catch (e) {
        setError(e?.message || "Answer failed");
        endCall();
      }
    };

    const onAnswer = async ({ answer }) => {
      try {
        console.log("📥 webrtc:answer received");
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(answer));

        for (const c of pendingCandidatesRef.current) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(c));
          } catch {}
        }
        pendingCandidatesRef.current = [];
      } catch (e) {
        setError(e?.message || "Set answer failed");
      }
    };

    const onIce = async ({ candidate }) => {
      try {
        const pc = pcRef.current;
        if (!pc) return;
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } else {
          pendingCandidatesRef.current.push(candidate);
        }
      } catch {}
    };

    s.on("call:incoming", onIncoming);
    s.on("call:accepted", onAccepted);
    s.on("call:rejected", onRejected);
    s.on("call:ended", onEnded);
    s.on("webrtc:offer", onOffer);
    s.on("webrtc:answer", onAnswer);
    s.on("webrtc:ice-candidate", onIce);

    return () => {
      s.off("call:incoming", onIncoming);
      s.off("call:accepted", onAccepted);
      s.off("call:rejected", onRejected);
      s.off("call:ended", onEnded);
      s.off("webrtc:offer", onOffer);
      s.off("webrtc:answer", onAnswer);
      s.off("webrtc:ice-candidate", onIce);
    };
  }, [endCall, socket]);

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
  };
}