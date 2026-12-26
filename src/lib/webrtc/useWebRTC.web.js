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

  const endCallRef = useRef(null);

  // Incoming ringtone
  const incomingRingtoneRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  // Screen sharing
  const screenStreamRef = useRef(null);
  const cameraTrackBeforeShareRef = useRef(null);
  const stopScreenShareRef = useRef(null);

  // -------------------------------------------------------
  // WEB INCOMING RINGTONE
  // -------------------------------------------------------

  const stopIncomingRingtone = useCallback(() => {
    const audio = incomingRingtoneRef.current;

    if (!audio) return;

    try {
      audio.pause();
      audio.currentTime = 0;

      console.log("[CALL RINGTONE] Stopped");
    } catch (error) {
      console.warn(
        "[CALL RINGTONE] Stop failed:",
        error
      );
    }
  }, []);

  const unlockCallAudio = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      typeof window.Audio !== "function"
    ) {
      return false;
    }

    try {
      let audio = incomingRingtoneRef.current;

      if (!audio) {
        audio = new window.Audio("/ringtone.mp3");
        audio.loop = true;
        audio.volume = 0.8;
        incomingRingtoneRef.current = audio;
      }

      // Called from a user gesture to unlock browser audio.
      audio.muted = true;
      await audio.play();
      audio.pause();
      audio.currentTime = 0;
      audio.muted = false;

      audioUnlockedRef.current = true;

      console.log("[CALL AUDIO] Browser audio unlocked");
      return true;
    } catch (error) {
      console.warn(
        "[CALL AUDIO] Unlock failed:",
        error?.name,
        error?.message
      );

      return false;
    }
  }, []);
  // Unlock browser audio on the user's first interaction.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const unlock = () => {
      if (audioUnlockedRef.current) return;
      void unlockCallAudio();
    };

    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);

    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [unlockCallAudio]);
  const startIncomingRingtone = useCallback(() => {
    if (
      typeof window === "undefined" ||
      typeof window.Audio !== "function"
    ) {
      return;
    }

    try {
      let audio = incomingRingtoneRef.current;

      if (!audio) {
        audio = new window.Audio("/ringtone.mp3");
        audio.loop = true;
        audio.volume = 0.8;
        incomingRingtoneRef.current = audio;
      }

      audio.currentTime = 0;
      audio.muted = false;

      audio.play().catch((error) => {
        console.warn(
          "[CALL RINGTONE] Browser blocked playback:",
          error?.name,
          error?.message
        );
      });
    } catch (error) {
      console.warn("[CALL RINGTONE] Error:", error);
    }
  }, []);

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
          reject(
            new Error(`${event} acknowledgement timeout`)
          );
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
        finish(
          reject,
          new Error("Socket connect timeout")
        );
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
          const name =
            fallbackError?.name || firstError?.name;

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
            detail ||
            "Could not access camera and microphone."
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

    console.log("[WebRTC] Local media started", {
      audioTracks: stream.getAudioTracks().length,
      videoTracks: stream.getVideoTracks().length,
    });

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

      // Always stop incoming ringtone.
      stopIncomingRingtone();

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

      // Stop screen sharing and release retained camera track.
      const activeScreenStream = screenStreamRef.current;
      const retainedCameraTrack =
        cameraTrackBeforeShareRef.current;

      activeScreenStream?.getTracks().forEach((track) => {
        try {
          track.onended = null;
          track.stop();
        } catch { }
      });

      if (retainedCameraTrack) {
        try {
          retainedCameraTrack.stop();
        } catch { }
      }

      screenStreamRef.current = null;
      cameraTrackBeforeShareRef.current = null;

      setIsScreenSharing(false);

      // Stop local media.
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch { }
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
        } catch { }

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
    [
      clearCallTimers,
      updateCallState,
      updatePeer,
      updateCallType,
      stopIncomingRingtone,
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
      const incomingStream = event.streams?.[0];

      if (incomingStream) {
        console.log("[WebRTC] Remote track received", {
          audioTracks: incomingStream.getAudioTracks().length,
          videoTracks: incomingStream.getVideoTracks().length,
        });

        setRemoteStream(incomingStream);
      } else if (event.track) {
        console.log(
          "[WebRTC] Remote track received without stream",
          event.track.kind
        );

        setRemoteStream((previousStream) => {
          const stream =
            previousStream || new MediaStream();

          if (
            !stream.getTracks().some(
              (track) => track.id === event.track.id
            )
          ) {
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

      console.log("[WebRTC] Connection state:", state);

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

      console.log("[WebRTC] ICE state:", state);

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

      console.log("[CALL DEBUG] targetPeer IDs:", {
        id: targetPeer?.id,
        db_id: targetPeer?.db_id,
        user_id: targetPeer?.user_id,
      });

      const targetId = Number(
        targetPeer?.db_id ?? targetPeer?.id
      );

      if (
        !Number.isSafeInteger(targetId) ||
        targetId <= 0 ||
        targetId > 2147483647
      ) {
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

        const stream = await startLocalStream(
          type === "video"
        );

        const pc = createPeerConnection();

        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });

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

      // Stop ringtone immediately when Accept is pressed.
      stopIncomingRingtone();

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
    stopIncomingRingtone,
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
  // SCREEN SHARING
  // -------------------------------------------------------

  const stopScreenShare = useCallback(async () => {
    const screenStream = screenStreamRef.current;
    const screenTrack = screenStream?.getVideoTracks?.()[0];
    const cameraTrack = cameraTrackBeforeShareRef.current;
    const stream = localStreamRef.current;
    const pc = pcRef.current;

    try {
      if (
        pc &&
        cameraTrack &&
        cameraTrack.readyState === "live"
      ) {
        const sender = pc
          .getSenders()
          .find((item) => item.track?.kind === "video");

        if (sender) {
          await sender.replaceTrack(cameraTrack);
        }
      }

      if (stream && screenTrack) {
        stream.removeTrack(screenTrack);

        if (
          cameraTrack &&
          cameraTrack.readyState === "live" &&
          !stream.getTracks().includes(cameraTrack)
        ) {
          stream.addTrack(cameraTrack);
        }

        setLocalStream(
          new MediaStream(stream.getTracks())
        );
      }
    } catch (err) {
      console.warn(
        "[WebRTC] Could not restore camera:",
        err?.message
      );

      setError(
        "Could not restore camera after screen sharing"
      );
    } finally {
      if (screenTrack) {
        screenTrack.onended = null;
      }

      screenStream?.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch { }
      });

      screenStreamRef.current = null;
      cameraTrackBeforeShareRef.current = null;

      setIsScreenSharing(false);
    }
  }, []);

  stopScreenShareRef.current = stopScreenShare;

  const startScreenShare = useCallback(async () => {
    const stream = localStreamRef.current;
    const pc = pcRef.current;

    if (callStateRef.current !== "connected") {
      setError(
        "Connect the call before sharing your screen"
      );
      return;
    }

    if (callTypeRef.current !== "video") {
      setError(
        "Screen sharing requires a video call"
      );
      return;
    }

    if (!stream || !pc) {
      setError("Call connection is not ready");
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError(
        "Screen sharing is not supported in this browser"
      );
      return;
    }

    if (screenStreamRef.current) return;

    let screenStream = null;

    try {
      const cameraTrack = stream.getVideoTracks()[0];

      if (!cameraTrack) {
        throw new Error(
          "Camera video track unavailable"
        );
      }

      const sender = pc
        .getSenders()
        .find((item) => item.track?.kind === "video");

      if (!sender) {
        throw new Error("Video sender unavailable");
      }

      screenStream =
        await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });

      const screenTrack = screenStream.getVideoTracks()[0];

      if (!screenTrack) {
        throw new Error(
          "Could not access screen video"
        );
      }

      await sender.replaceTrack(screenTrack);

      cameraTrackBeforeShareRef.current = cameraTrack;
      screenStreamRef.current = screenStream;

      stream.removeTrack(cameraTrack);
      stream.addTrack(screenTrack);

      setLocalStream(
        new MediaStream(stream.getTracks())
      );

      setIsScreenSharing(true);

      screenTrack.onended = () => {
        stopScreenShareRef.current?.();
      };

      console.log("[WebRTC] Screen sharing started");
    } catch (err) {
      console.warn(
        "[WebRTC] Screen sharing failed:",
        err?.message
      );

      if (screenStream) {
        screenStream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch { }
        });
      }

      screenStreamRef.current = null;
      cameraTrackBeforeShareRef.current = null;

      setIsScreenSharing(false);

      setError(
        getErrorMessage(
          err,
          "Could not start screen sharing"
        )
      );
    }
  }, []);

  // -------------------------------------------------------
  // SWITCH CAMERA
  // -------------------------------------------------------

  const switchCamera = useCallback(async () => {
    if (screenStreamRef.current) {
      setError("Stop screen sharing before switching camera");
      return;
    }

    const stream = localStreamRef.current;
    const pc = pcRef.current;

    if (!stream || !pc) return;

    const oldTrack = stream.getVideoTracks()[0];
    if (!oldTrack) return;

    let newStream = null;

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter(
        (device) => device.kind === "videoinput"
      );

      const currentSettings = oldTrack.getSettings?.() || {};
      const currentDeviceId =
        currentSettings.deviceId ||
        oldTrack.getConstraints?.()?.deviceId;

      let nextCamera = null;

      if (cameras.length > 1) {
        const currentIndex = cameras.findIndex(
          (camera) => camera.deviceId === currentDeviceId
        );

        nextCamera =
          cameras[
          currentIndex >= 0
            ? (currentIndex + 1) % cameras.length
            : 1
          ];
      }

      if (nextCamera?.deviceId) {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: { exact: nextCamera.deviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } else {
        const nextFacing =
          currentSettings.facingMode === "environment"
            ? "user"
            : "environment";

        newStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: nextFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      }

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

      stream.removeTrack(oldTrack);
      stream.addTrack(newTrack);

      oldTrack.stop();

      localStreamRef.current = stream;
      setLocalStream(new MediaStream(stream.getTracks()));

      // Track ownership is now transferred to the active local stream.
      newStream = null;

      console.log("[CALL CAMERA] Switched camera", {
        deviceId: newTrack.getSettings?.().deviceId,
        facingMode: newTrack.getSettings?.().facingMode,
      });
    } catch (err) {
      console.error("[CALL CAMERA] Switch failed:", err);
      setError(err?.message || "Unable to switch camera");
    } finally {
      if (newStream) {
        newStream.getTracks().forEach((track) => track.stop());
      }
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

  // -------------------------------------------------------
  // SOCKET EVENTS
  // -------------------------------------------------------

  useEffect(() => {
    const liveSocket = getChatSocket() || socket;

    if (
      !liveSocket ||
      typeof liveSocket.on !== "function"
    ) {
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

      updateCallType(
        payload.callType === "video"
          ? "video"
          : "audio"
      );

      updateCallState("ringing");

      setIsIncoming(true);
      setError(null);

      // Start incoming ringtone.
      startIncomingRingtone();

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
          throw new Error(
            "Peer connection unavailable"
          );
        }

        const offer = await pc.createOffer();

        await pc.setLocalDescription(offer);

        const activeSocket = getChatSocket();

        if (!activeSocket?.connected) {
          throw new Error(
            "Chat socket disconnected"
          );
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

    // -----------------------------------------------------
    // CALL REJECTED
    // -----------------------------------------------------

    const onRejected = (payload = {}) => {
      const fromId = Number(payload.from);

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId
      ) {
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

      if (
        !isValidUserId(fromId) ||
        Number(peerRef.current?.id) !== fromId
      ) {
        return;
      }

      endCallRef.current?.(false);
    };

    // -----------------------------------------------------
    // RECEIVE OFFER
    // -----------------------------------------------------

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
          throw new Error(
            "Peer connection unavailable"
          );
        }

        await pc.setRemoteDescription(
          new RTCSessionDescription(payload.offer)
        );

        await flushPendingCandidates(pc);

        const answer = await pc.createAnswer();

        await pc.setLocalDescription(answer);

        const activeSocket = getChatSocket();

        if (!activeSocket?.connected) {
          throw new Error(
            "Chat socket disconnected"
          );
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

    // -----------------------------------------------------
    // RECEIVE ANSWER
    // -----------------------------------------------------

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

    // -----------------------------------------------------
    // RECEIVE ICE CANDIDATE
    // -----------------------------------------------------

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

    // -----------------------------------------------------
    // REGISTER SOCKET EVENTS
    // -----------------------------------------------------

    liveSocket.on("call:incoming", onIncoming);
    liveSocket.on("call:accepted", onAccepted);
    liveSocket.on("call:rejected", onRejected);
    liveSocket.on("call:ended", onEnded);

    liveSocket.on("webrtc:offer", onOffer);
    liveSocket.on("webrtc:answer", onAnswer);
    liveSocket.on(
      "webrtc:ice-candidate",
      onIceCandidate
    );

    // -----------------------------------------------------
    // SOCKET CLEANUP
    // -----------------------------------------------------

    return () => {
      liveSocket.off("call:incoming", onIncoming);
      liveSocket.off("call:accepted", onAccepted);
      liveSocket.off("call:rejected", onRejected);
      liveSocket.off("call:ended", onEnded);

      liveSocket.off("webrtc:offer", onOffer);
      liveSocket.off("webrtc:answer", onAnswer);
      liveSocket.off(
        "webrtc:ice-candidate",
        onIceCandidate
      );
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