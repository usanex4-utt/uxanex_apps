// src/lib/webrtc/useWebRTC.native.js
import { useCallback, useEffect, useRef, useState } from "react";
import {
  mediaDevices,
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
} from "react-native-webrtc";
import { PermissionsAndroid, Platform } from "react-native";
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

  // ────────────────────────────────────────────────────────
  // Force-connect the chat socket and wait for `connect`
  // ────────────────────────────────────────────────────────
  const ensureConnectedSocket = useCallback(async () => {
    const liveSocket = getChatSocket();
    if (!liveSocket) throw new Error("Chat socket unavailable");
    if (liveSocket.connected) return liveSocket;

    console.log("[useWebRTC] socket not connected, force-connecting…");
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

  // ────────────────────────────────────────────────────────
  // Permissions
  // ────────────────────────────────────────────────────────
  const requestMediaPermissions = useCallback(async (withVideo) => {
    if (Platform.OS !== "android") return true;
    const perms = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
    if (withVideo) perms.push(PermissionsAndroid.PERMISSIONS.CAMERA);
    const result = await PermissionsAndroid.requestMultiple(perms);
    const audio =
      result[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === "granted";
    const cam =
      !withVideo ||
      result[PermissionsAndroid.PERMISSIONS.CAMERA] === "granted";
    return audio && cam;
  }, []);

  // ────────────────────────────────────────────────────────
  // Local media
  // ────────────────────────────────────────────────────────
  const startLocalStream = useCallback(
    async (isVideo) => {
      const ok = await requestMediaPermissions(isVideo);
      if (!ok) throw new Error("Permissions denied");

      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: isVideo
          ? { facingMode: "user", width: 1280, height: 720 }
          : false,
      };

      const stream = await mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    },
    [requestMediaPermissions]
  );

  // ────────────────────────────────────────────────────────
  // Peer connection
  // ────────────────────────────────────────────────────────
  const createPeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      const liveSocket = getChatSocket();
      if (event.candidate && liveSocket && peerRef.current?.id) {
        liveSocket.emit("webrtc:ice-candidate", {
          to: peerRef.current.id,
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

  // ────────────────────────────────────────────────────────
  // Duration timer
  // ────────────────────────────────────────────────────────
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

  // ────────────────────────────────────────────────────────
  // End call
  // ────────────────────────────────────────────────────────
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
      if (liveSocket) liveSocket.emit("call:end", { to: p.id });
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
    setError(null);
  }, []);

  // ────────────────────────────────────────────────────────
  // Outgoing call
  // ────────────────────────────────────────────────────────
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

      // Force-connect the socket if not connected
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
        setPeer(targetPeer);
        peerRef.current = targetPeer;
        setCallType(type);
        setCallState("calling");
        setIsIncoming(false);

        const stream = await startLocalStream(type === "video");
        const pc = createPeerConnection();
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        liveSocket.emit("call:initiate", {
          to: targetPeer.id,
          callType: type,
          fromName: currentUser?.name || currentUser?.username || "Unknown",
          fromPhoto: currentUser?.profile_photo || null,
        });

        ringTimerRef.current = setTimeout(() => {
          if (callStateRef.current === "calling") endCall();
        }, CALL_RING_TIMEOUT_MS);
      } catch (e) {
        console.error("❌ initiateCall error:", e);
        setError(e?.message || "Could not start call");
        endCall();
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

  // ────────────────────────────────────────────────────────
  // Accept / reject
  // ────────────────────────────────────────────────────────
  const acceptCall = useCallback(async () => {
    const p = peerRef.current;
    if (!p?.id) return;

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

      liveSocket.emit("call:accept", { to: p.id });

      connectTimerRef.current = setTimeout(() => {
        if (callStateRef.current !== "connected") endCall();
      }, CALL_CONNECT_TIMEOUT_MS);
    } catch (e) {
      console.error("❌ acceptCall error:", e);
      setError(e?.message || "Could not accept call");
      rejectCall();
    }
  }, [
    callType,
    startLocalStream,
    createPeerConnection,
    endCall,
    ensureConnectedSocket,
  ]);

  const rejectCall = useCallback(() => {
    const p = peerRef.current;
    if (p?.id) {
      const liveSocket = getChatSocket();
      if (liveSocket) liveSocket.emit("call:reject", { to: p.id });
    }
    endCall();
  }, [endCall]);

  // ────────────────────────────────────────────────────────
  // Controls
  // ────────────────────────────────────────────────────────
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

  const switchCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    if (track && typeof track._switchCamera === "function") {
      track._switchCamera();
    }
  }, []);

  // ────────────────────────────────────────────────────────
  // Socket listeners
  // ────────────────────────────────────────────────────────
  useEffect(() => {
    const s = getChatSocket();
    if (!s || typeof s.on !== "function") return undefined;

    const onIncoming = ({ from, fromName, fromPhoto, callType: t }) => {
      if (callStateRef.current !== "idle") {
        s.emit("call:reject", { to: from });
        return;
      }
      setPeer({ id: from, name: fromName, photo: fromPhoto });
      peerRef.current = { id: from, name: fromName, photo: fromPhoto };
      setCallType(t === "video" ? "video" : "audio");
      setCallState("ringing");
      setIsIncoming(true);

      ringTimerRef.current = setTimeout(() => {
        if (callStateRef.current === "ringing") {
          s.emit("call:reject", { to: from });
          endCall();
        }
      }, CALL_RING_TIMEOUT_MS);
    };

    const onAccepted = async ({ from }) => {
      try {
        clearTimeout(ringTimerRef.current);
        setCallState("connecting");

        const pc = pcRef.current;
        if (!pc) return;

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const liveSocket = getChatSocket();
        if (liveSocket) liveSocket.emit("webrtc:offer", { to: from, offer });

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

    const onEnded = () => endCall();

    const onOffer = async ({ offer, from }) => {
      try {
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
        if (liveSocket) liveSocket.emit("webrtc:answer", { to: from, answer });
      } catch (e) {
        setError(e?.message || "Answer failed");
        endCall();
      }
    };

    const onAnswer = async ({ answer }) => {
      try {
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
  }, [endCall]);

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
    initiateCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleVideo,
    switchCamera,
  };
}