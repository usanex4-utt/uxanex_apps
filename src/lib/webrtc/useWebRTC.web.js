
// =========================================================
// USANEX — WEBRTC CALLING
// File: src/lib/webrtc/useWebRTC.web.js
// Browser / Web
// =========================================================

import { useCallback, useEffect, useRef, useState } from "react";
import { getChatSocket } from "../socket/socketClient";

import {
  ICE_SERVERS,
  CALL_RING_TIMEOUT_MS,
  CALL_HEARTBEAT_INTERVAL_MS,
  CALL_CONNECT_TIMEOUT_MS,
  CALL_SOCKET_TIMEOUT_MS,
  CALL_NETWORK_RECOVERY_MS,
} from "./webrtcConfig";

// =========================================================
// HELPERS
// =========================================================

const isValidUserId = (id) => {
  const value = Number(id);
  return Number.isSafeInteger(value) && value > 0;
};

const getErrorMessage = (error, fallback) => {
  if (typeof error === "string") return error;
  return error?.message || fallback;
};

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
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const [callDuration, setCallDuration] = useState(0);
  const [error, setError] = useState(null);

  // -------------------------------------------------------
  // REFS
  // -------------------------------------------------------

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  const peerRef = useRef(null);
  const callStateRef = useRef("idle");
  const callTypeRef = useRef(null);

  const pendingCandidatesRef = useRef([]);

  const ringTimerRef = useRef(null);
  const ringAudioContextRef = useRef(null);
  const ringOscillatorRef = useRef(null);
  const ringAudioTimerRef = useRef(null);
  const connectTimerRef = useRef(null);
  const durationTimerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const networkRecoveryTimerRef = useRef(null);

  const endCallRef = useRef(null);

  // -------------------------------------------------------
  // STATE HELPERS
  // -------------------------------------------------------

  const updateCallState = useCallback((value) => {
    callStateRef.current = value;
    setCallState(value);
  }, []);

  const updatePeer = useCallback((value) => {
    peerRef.current = value;
    setPeer(value);
  }, []);

  const updateCallType = useCallback((value) => {
    callTypeRef.current = value;
    setCallType(value);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // -------------------------------------------------------
  // TIMER CLEANUP
  // -------------------------------------------------------

  const clearCallTimers = useCallback(() => {
    clearTimeout(ringTimerRef.current);
    clearTimeout(connectTimerRef.current);
    clearTimeout(networkRecoveryTimerRef.current);

    clearInterval(durationTimerRef.current);
    clearInterval(heartbeatTimerRef.current);

    ringTimerRef.current = null;
    connectTimerRef.current = null;
    networkRecoveryTimerRef.current = null;

    durationTimerRef.current = null;
    heartbeatTimerRef.current = null;
  }, []);

  // -------------------------------------------------------
  // INCOMING CALL RINGTONE (WEB AUDIO)
  // -------------------------------------------------------

  const stopRingtone = useCallback(() => {
    if (ringAudioTimerRef.current) {
      clearInterval(ringAudioTimerRef.current);
      ringAudioTimerRef.current = null;
    }
    try { ringOscillatorRef.current?.stop(); } catch {}
    try { ringAudioContextRef.current?.close(); } catch {}
    ringOscillatorRef.current = null;
    ringAudioContextRef.current = null;
  }, []);

  const startRingtone = useCallback(() => {
    if (ringAudioContextRef.current) return;
    try {
      const AudioContextClass =
        typeof window !== "undefined"
          ? window.AudioContext || window.webkitAudioContext
          : null;
      if (!AudioContextClass) return;

      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 440;
      gain.gain.value = 0;
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();

      const beep = () => {
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.05);
        gain.gain.setValueAtTime(0.045, now + 0.28);
        gain.gain.linearRampToValueAtTime(0, now + 0.38);
      };
      ringAudioContextRef.current = context;
      ringOscillatorRef.current = oscillator;
      void context.resume().catch(() => {});
      beep();
      ringAudioTimerRef.current = setInterval(beep, 950);
    } catch (error) {
      console.warn("[WebRTC] Could not start ringtone:", error?.message);
    }
  }, []);

  // -------------------------------------------------------
  // SOCKET ACKNOWLEDGEMENT
  // -------------------------------------------------------

  const emitWithAck = useCallback(
    (liveSocket, event, payload) =>
      new Promise((resolve, reject) => {
        if (!liveSocket?.connected) {
          reject(new Error("Chat socket is not connected"));
          return;
        }

        let settled = false;

        const timer = setTimeout(() => {
          if (settled) return;

          settled = true;
          reject(new Error(`${event} acknowledgement timeout`));
        }, CALL_SOCKET_TIMEOUT_MS);

        liveSocket.emit(event, payload, (response) => {
          if (settled) return;

          settled = true;
          clearTimeout(timer);

          if (!response) {
            reject(new Error("Empty server acknowledgement"));
            return;
          }

          if (response.error) {
            reject(new Error(response.error));
            return;
          }

          resolve(response);
        });
      }),
    []
  );

  // -------------------------------------------------------
  // SOCKET CONNECTION
  // -------------------------------------------------------

  const ensureConnectedSocket = useCallback(async () => {
    const liveSocket = getChatSocket() || socket;

    if (!liveSocket) {
      throw new Error("Chat socket unavailable");
    }

    if (liveSocket.connected) {
      return liveSocket;
    }

    liveSocket.connect();

    await new Promise((resolve, reject) => {
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        liveSocket.off("connect", onConnect);
        liveSocket.off("connect_error", onError);
      };

      const finish = (callback, value) => {
        if (settled) return;

        settled = true;
        cleanup();
        callback(value);
      };

      const onConnect = () => finish(resolve);

      const onError = (err) => {
        finish(
          reject,
          err || new Error("Socket connection failed")
        );
      };

      const timer = setTimeout(() => {
        finish(reject, new Error("Socket connect timeout"));
      }, CALL_SOCKET_TIMEOUT_MS);

      liveSocket.once("connect", onConnect);
      liveSocket.once("connect_error", onError);

      if (liveSocket.connected) {
        finish(resolve);
      }
    });

    return liveSocket;
  }, [socket]);

  // -------------------------------------------------------
  // LOCAL MEDIA
  // -------------------------------------------------------

  const startLocalStream = useCallback(async (withVideo) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Browser does not support camera and microphone access"
      );
    }

    const audioConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    let stream;

    if (withVideo) {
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
        console.warn(
          "[WebRTC] Preferred camera constraints failed:",
          firstError
        );

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: true,
          });
        } catch (fallbackError) {
          const name = fallbackError?.name || firstError?.name;
          const detail =
            fallbackError?.message || firstError?.message;

          if (
            name === "NotAllowedError" ||
            name === "PermissionDeniedError"
          ) {
            throw new Error(
              "Camera or microphone permission was denied. Allow access in browser site settings."
            );
          }

          if (
            name === "NotFoundError" ||
            name === "DevicesNotFoundError"
          ) {
            throw new Error(
              "No camera or microphone was found."
            );
          }

          if (
            name === "NotReadableError" ||
            name === "TrackStartError"
          ) {
            throw new Error(
              "Camera is already being used by another application or browser tab."
            );
          }

          throw new Error(
            detail || "Could not access camera and microphone."
          );
        }
      }
    } else {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: false,
        });
      } catch (err) {
        if (
          err?.name === "NotAllowedError" ||
          err?.name === "PermissionDeniedError"
        ) {
          throw new Error(
            "Microphone permission was denied."
          );
        }

        throw err;
      }
    }

    localStreamRef.current = stream;
    setLocalStream(stream);

    return stream;
  }, []);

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

      if (
        liveSocket?.connected &&
        callStateRef.current !== "idle"
      ) {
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

      if (
        notifyPeer &&
        activePeer?.id &&
        previousState !== "idle"
      ) {
        const liveSocket = getChatSocket();

        if (liveSocket?.connected) {
          liveSocket.emit("call:end", {
            to: Number(activePeer.id),
          });
        }
      }

      clearCallTimers();
      stopRingtone();

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {}
        });

        localStreamRef.current = null;
      }

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => {
          try { track.stop(); } catch {}
        });
        screenStreamRef.current = null;
      }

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
      setIsScreenSharing(false);

      setCallDuration(0);
      setError(null);
    },
    [
      clearCallTimers,
      stopRingtone,
      updateCallState,
      updatePeer,
      updateCallType,
    ]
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
        await pc.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
      } catch (err) {
        console.warn(
          "[WebRTC] Could not add queued ICE candidate:",
          err?.message
        );
      }
    }
  }, []);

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

      if (
        !activePeer?.id ||
        !isValidUserId(activePeer.id) ||
        !liveSocket?.connected
      ) {
        return;
      }

      liveSocket.emit("webrtc:ice-candidate", {
        to: Number(activePeer.id),
        candidate: event.candidate,
      });
    };

    // Remote media.
    pc.ontrack = (event) => {
      if (event.streams?.[0]) {
        setRemoteStream(event.streams[0]);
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
          if (
            pcRef.current === pc &&
            pc.connectionState !== "connected"
          ) {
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

      const targetId = Number(
        targetPeer?.id ?? targetPeer?.db_id
      );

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
        name:
          targetPeer?.name ||
          targetPeer?.username ||
          "User",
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

        // Do not send fromName/fromPhoto.
        // Backend derives caller profile information.
        const response = await emitWithAck(
          liveSocket,
          "call:initiate",
          {
            to: targetId,
            callType: type,
          }
        );

        if (response.status !== "ringing") {
          throw new Error("Call could not be started");
        }

        if (callStateRef.current !== "calling") return;

        ringTimerRef.current = setTimeout(() => {
          if (callStateRef.current === "calling") {
            setError("No answer");
            endCallRef.current?.(true);
          }
        }, response.ringTimeout
          ? Number(response.ringTimeout) * 1000
          : CALL_RING_TIMEOUT_MS);
      } catch (err) {
        const message = getErrorMessage(
          err,
          "Could not start call"
        );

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
    ]
  );

  // -------------------------------------------------------
  // ACCEPT CALL
  // -------------------------------------------------------

  const acceptCall = useCallback(async () => {
    const activePeer = peerRef.current;

    if (
      !activePeer?.id ||
      !isValidUserId(activePeer.id)
    ) {
      setError("Invalid caller ID");
      return;
    }

    if (callStateRef.current !== "ringing") {
      return;
    }

    try {
      setError(null);

      const liveSocket = await ensureConnectedSocket();

      const stream = await startLocalStream(
        callTypeRef.current === "video"
      );

      const pc = createPeerConnection();

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      const response = await emitWithAck(
        liveSocket,
        "call:accept",
        {
          to: Number(activePeer.id),
        }
      );

      if (response.status !== "accepted") {
        throw new Error("Call could not be accepted");
      }

      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;

      updateCallState("connecting");

      startHeartbeat(activePeer.id);
      startConnectTimeout();
    } catch (err) {
      const message = getErrorMessage(
        err,
        "Could not accept call"
      );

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
    startRingtone,
    stopRingtone,
  ]);

  // -------------------------------------------------------
  // REJECT CALL
  // -------------------------------------------------------

  const rejectCall = useCallback(() => {
    const activePeer = peerRef.current;
    const liveSocket = getChatSocket();

    if (
      activePeer?.id &&
      isValidUserId(activePeer.id) &&
      liveSocket?.connected
    ) {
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

  const switchCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    const pc = pcRef.current;

    if (!stream || !pc) return;

    const oldTrack = stream.getVideoTracks()[0];

    if (!oldTrack) return;

    const currentFacing =
      oldTrack.getSettings?.().facingMode;

    const nextFacing =
      currentFacing === "environment"
        ? "user"
        : "environment";

    let newStream = null;

    try {
      newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
        },
        audio: false,
      });

      const newTrack = newStream.getVideoTracks()[0];

      if (!newTrack) {
        throw new Error("Could not access another camera");
      }

      const sender = pc
        .getSenders()
        .find((item) => item.track?.kind === "video");

      if (!sender) {
        throw new Error("Video sender unavailable");
      }

      await sender.replaceTrack(newTrack);

      // Replace local track only after sender succeeds.
      stream.removeTrack(oldTrack);
      stream.addTrack(newTrack);

      oldTrack.stop();

      // The new track now belongs to the active stream.
      localStreamRef.current = stream;

      setLocalStream(
        new MediaStream(stream.getTracks())
      );

      newStream = null;
    } catch (err) {
      console.warn(
        "[WebRTC] Camera switch failed:",
        err?.message
      );

      setError(
        getErrorMessage(err, "Could not switch camera")
      );
    } finally {
      // Stop unused tracks if replacement failed.
      if (newStream) {
        newStream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {}
        });
      }
    }
  }, []);

  // -------------------------------------------------------
  // SCREEN SHARING (WEB)
  // -------------------------------------------------------

  const stopScreenShare = useCallback(async () => {
    const screenStream = screenStreamRef.current;
    if (!screenStream) {
      setIsScreenSharing(false);
      return;
    }

    const pc = pcRef.current;
    const cameraTrack = localStreamRef.current?.getVideoTracks?.()[0] || null;
    const sender = pc?.getSenders?.().find((item) => item.track?.kind === "video");

    try {
      if (sender) await sender.replaceTrack(cameraTrack);
    } catch (err) {
      console.warn("[WebRTC] Could not restore camera after screen share:", err?.message);
    }

    screenStream.getTracks().forEach((track) => {
      try { track.stop(); } catch {}
    });
    screenStreamRef.current = null;
    setIsScreenSharing(false);

    if (localStreamRef.current) {
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
    }
  }, []);

  const startScreenShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError("Screen sharing is not supported by this browser.");
      return;
    }
    if (callStateRef.current !== "connected" || callTypeRef.current !== "video") {
      setError("Screen sharing is available during a connected video call.");
      return;
    }
    if (screenStreamRef.current) return;

    const pc = pcRef.current;
    const sender = pc?.getSenders?.().find((item) => item.track?.kind === "video");
    if (!sender) {
      setError("Video sender is not ready for screen sharing.");
      return;
    }

    let displayStream = null;
    try {
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) throw new Error("No screen track was provided.");

      await sender.replaceTrack(screenTrack);
      screenStreamRef.current = displayStream;
      setIsScreenSharing(true);

      const baseTracks = localStreamRef.current?.getAudioTracks?.() || [];
      setLocalStream(new MediaStream([...baseTracks, screenTrack]));

      screenTrack.onended = () => {
        void stopScreenShare();
      };
      displayStream = null;
    } catch (err) {
      if (displayStream) {
        displayStream.getTracks().forEach((track) => {
          try { track.stop(); } catch {}
        });
      }
      setError(getErrorMessage(err, "Could not start screen sharing."));
    }
  }, [stopScreenShare]);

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

    // Incoming call.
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

      updateCallType(
        payload.callType === "video" ? "video" : "audio"
      );

      updateCallState("ringing");
      startRingtone();

      setIsIncoming(true);
      setError(null);

      ringTimerRef.current = setTimeout(() => {
        if (
          callStateRef.current === "ringing" &&
          Number(peerRef.current?.id) === fromId
        ) {
          liveSocket.emit("call:reject", {
            to: fromId,
          });

          endCallRef.current?.(false);
        }
      }, payload.ringTimeout
        ? Number(payload.ringTimeout) * 1000
        : CALL_RING_TIMEOUT_MS);
    };

    // Caller receives accepted event.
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
        stopRingtone();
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
        const message = getErrorMessage(
          err,
          "Could not create call offer"
        );

        endCallRef.current?.(true);
        setError(message);
      }
    };

    // Call rejected.
    const onRejected = (payload = {}) => {
      const fromId = Number(payload.from);

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId
      ) {
        return;
      }

      stopRingtone();
      endCallRef.current?.(false);
      setError("Call was rejected");
    };

    // Call ended.
    const onEnded = (payload = {}) => {
      const fromId = Number(payload.from);

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId
      ) {
        return;
      }

      endCallRef.current?.(false);
    };

    // Receive offer.
    const onOffer = async (payload = {}) => {
      const fromId = Number(payload.from);

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId ||
        !payload.offer
      ) {
        return;
      }

      try {
        const pc = pcRef.current;

        if (!pc) {
          throw new Error("Peer connection unavailable");
        }

        await pc.setRemoteDescription(
          new RTCSessionDescription(payload.offer)
        );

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
        const message = getErrorMessage(
          err,
          "Could not answer call"
        );

        endCallRef.current?.(true);
        setError(message);
      }
    };

    // Receive answer.
    const onAnswer = async (payload = {}) => {
      const fromId = Number(payload.from);

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId ||
        !payload.answer
      ) {
        return;
      }

      try {
        const pc = pcRef.current;

        if (!pc) return;

        await pc.setRemoteDescription(
          new RTCSessionDescription(payload.answer)
        );

        await flushPendingCandidates(pc);
      } catch (err) {
        const message = getErrorMessage(
          err,
          "Could not set remote answer"
        );

        endCallRef.current?.(true);
        setError(message);
      }
    };

    // Receive ICE candidate.
    const onIceCandidate = async (payload = {}) => {
      const fromId = Number(payload.from);

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId ||
        !payload.candidate
      ) {
        return;
      }

      try {
        const pc = pcRef.current;

        if (!pc) return;

        if (pc.remoteDescription) {
          await pc.addIceCandidate(
            new RTCIceCandidate(payload.candidate)
          );
        } else {
          pendingCandidatesRef.current.push(
            payload.candidate
          );
        }
      } catch (err) {
        console.warn(
          "[WebRTC] ICE candidate error:",
          err?.message
        );
      }
    };

    liveSocket.on("call:incoming", onIncoming);
    liveSocket.on("call:accepted", onAccepted);
    liveSocket.on("call:rejected", onRejected);
    liveSocket.on("call:ended", onEnded);
    liveSocket.on("call:timeout", onEnded);

    liveSocket.on("webrtc:offer", onOffer);
    liveSocket.on("webrtc:answer", onAnswer);
    liveSocket.on("webrtc:ice-candidate", onIceCandidate);

    return () => {
      liveSocket.off("call:incoming", onIncoming);
      liveSocket.off("call:accepted", onAccepted);
      liveSocket.off("call:rejected", onRejected);
      liveSocket.off("call:ended", onEnded);
      liveSocket.off("call:timeout", onEnded);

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
  ]);

  // -------------------------------------------------------
  // UNMOUNT CLEANUP
  // -------------------------------------------------------

  useEffect(() => {
    return () => {
      endCallRef.current?.(false);
    };
  }, []);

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
    isScreenSharing,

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
    startScreenShare,
    stopScreenShare,
  };
}
