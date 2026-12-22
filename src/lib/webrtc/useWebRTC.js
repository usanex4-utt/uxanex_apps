
// =========================================================
// USANEX — NATIVE WEBRTC CALLING
// File: src/lib/webrtc/useWebRTC.native.js
// Android / iOS
// =========================================================

import { useCallback, useEffect, useRef, useState } from "react";
import {
  mediaDevices,
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
} from "react-native-webrtc";
import { PermissionsAndroid, Platform } from "react-native";
import * as Notifications from "expo-notifications";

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
  const ringNotificationRef = useRef(null);
  const connectTimerRef = useRef(null);
  const durationTimerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const networkRecoveryTimerRef = useRef(null);

  const endCallRef = useRef(null);

  // -------------------------------------------------------
  // SYNCHRONOUS STATE HELPERS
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
  // SOCKET ACK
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
    const liveSocket = getChatSocket();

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
      const onError = (err) =>
        finish(reject, err || new Error("Socket connection failed"));

      const timer = setTimeout(() => {
        finish(reject, new Error("Socket connect timeout"));
      }, CALL_SOCKET_TIMEOUT_MS);

      liveSocket.once("connect", onConnect);
      liveSocket.once("connect_error", onError);

      // Handle a connection that completed during listener setup.
      if (liveSocket.connected) {
        finish(resolve);
      }
    });

    return liveSocket;
  }, []);

  // -------------------------------------------------------
  // MEDIA PERMISSIONS
  // -------------------------------------------------------

  const requestMediaPermissions = useCallback(async (withVideo) => {
    if (Platform.OS !== "android") {
      // iOS permissions are requested by the native media layer.
      return true;
    }

    const permissions = [
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    ];

    if (withVideo) {
      permissions.push(PermissionsAndroid.PERMISSIONS.CAMERA);
    }

    const result = await PermissionsAndroid.requestMultiple(
      permissions
    );

    const audioGranted =
      result[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
      PermissionsAndroid.RESULTS.GRANTED;

    const cameraGranted =
      !withVideo ||
      result[PermissionsAndroid.PERMISSIONS.CAMERA] ===
      PermissionsAndroid.RESULTS.GRANTED;

    return audioGranted && cameraGranted;
  }, []);

  // -------------------------------------------------------
  // LOCAL MEDIA
  // -------------------------------------------------------

  const startLocalStream = useCallback(
    async (withVideo) => {
      const permissionGranted =
        await requestMediaPermissions(withVideo);

      if (!permissionGranted) {
        throw new Error("Camera or microphone permission denied");
      }

      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },

        video: withVideo
          ? {
            facingMode: "user",
            width: 1280,
            height: 720,
            frameRate: 30,
          }
          : false,
      };

      const stream = await mediaDevices.getUserMedia(constraints);

      localStreamRef.current = stream;
      setLocalStream(stream);

      return stream;
    },
    [requestMediaPermissions]
  );

  // -------------------------------------------------------
  // HEARTBEAT
  // Backend expects heartbeat every 15 seconds.
  // -------------------------------------------------------

  const startHeartbeat = useCallback((targetId) => {
    clearInterval(heartbeatTimerRef.current);
    heartbeatTimerRef.current = null;

    if (!isValidUserId(targetId)) return;

    const liveSocket = getChatSocket();
    if (!liveSocket) return;

    heartbeatTimerRef.current = setInterval(() => {
      const activeSocket = getChatSocket();

      if (
        activeSocket?.connected &&
        callStateRef.current !== "idle"
      ) {
        activeSocket.emit("call:heartbeat", {
          to: Number(targetId),
        });
      }
    }, CALL_HEARTBEAT_INTERVAL_MS);
  }, []);

  // -------------------------------------------------------
  // INCOMING CALL SOUND (NATIVE NOTIFICATION SOUND)
  // -------------------------------------------------------

  const stopIncomingRingtone = useCallback(() => {
    const notificationId = ringNotificationRef.current;
    ringNotificationRef.current = null;
    if (notificationId) {
      void Notifications.cancelScheduledNotificationAsync(notificationId).catch(
        (error) => console.warn("[call] ringtone notification cleanup failed:", error?.message)
      );
    }
  }, []);

  const startIncomingRingtone = useCallback((callerName, incomingType) => {
    if (ringNotificationRef.current) return;
    void Notifications.scheduleNotificationAsync({
      content: {
        title: `Incoming ${incomingType === "video" ? "video" : "voice"} call`,
        body: `${callerName || "Someone"} is calling you`,
        sound: "notification.wav",
        data: { type: "incoming_call" },
        ...(Platform.OS === "android" ? { channelId: "usanex_default_v2" } : {}),
      },
      trigger: null,
    }).then((notificationId) => {
      if (callStateRef.current !== "ringing") {
        void Notifications.cancelScheduledNotificationAsync(notificationId);
        return;
      }
      ringNotificationRef.current = notificationId;
    }).catch((error) => {
      console.warn("[call] could not play incoming ringtone:", error?.message);
    });
  }, []);

  // -------------------------------------------------------
  // END CALL
  // -------------------------------------------------------

  const endCall = useCallback(
    (notifyPeer = true) => {
      const activePeer = peerRef.current;
      const previousState = callStateRef.current;

      // Update state first to prevent duplicate cleanup.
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
      stopIncomingRingtone();

      // Stop local tracks.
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
    [clearCallTimers, stopIncomingRingtone, updateCallState, updatePeer, updateCallType]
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

    // ICE candidate.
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

    // Remote stream.
    pc.ontrack = (event) => {
      if (event.streams?.[0]) {
        setRemoteStream(event.streams[0]);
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
          if (
            pcRef.current === pc &&
            pc.connectionState !== "connected"
          ) {
            endCallRef.current?.(true);
          }
        }, CALL_NETWORK_RECOVERY_MS);
      }
    };

    pc.onconnectionstatechange = handleConnectionState;

    // Fallback for implementations where connectionState
    // is not updated consistently.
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

      const targetId = Number(targetPeer?.id);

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
        });

        updateCallType(type);

        setIsIncoming(false);
        updateCallState("calling");

        const stream = await startLocalStream(type === "video");

        const pc = createPeerConnection();

        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });

        // Server derives caller name/photo itself.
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
          ? Number(response.ringTimeout) * 1000 + 1000
          : CALL_RING_TIMEOUT_MS + 1000);
      } catch (err) {
        setError(
          getErrorMessage(err, "Could not start call")
        );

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
    ]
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
      setError(
        getErrorMessage(err, "Could not accept call")
      );

      endCallRef.current?.(false);
    }
  }, [
    ensureConnectedSocket,
    startLocalStream,
    createPeerConnection,
    emitWithAck,
    updateCallState,
    startHeartbeat,
    startConnectTimeout,
    startIncomingRingtone,
    stopIncomingRingtone,
  ]);

  // -------------------------------------------------------
  // REJECT INCOMING CALL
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

  // -------------------------------------------------------
  // SOCKET EVENTS
  // -------------------------------------------------------

  useEffect(() => {
    const liveSocket = getChatSocket();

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
      startIncomingRingtone(incomingPeer.name, payload.callType);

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
      const activePeer = peerRef.current;

      if (
        !isValidUserId(fromId) ||
        Number(activePeer?.id) !== fromId ||
        callStateRef.current !== "calling"
      ) {
        return;
      }

      try {
        stopIncomingRingtone();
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
        setError(
          getErrorMessage(err, "Could not create call offer")
        );

        endCallRef.current?.(true);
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

      stopIncomingRingtone();
      setError("Call was rejected");
      endCallRef.current?.(false);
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

    // Receive WebRTC offer.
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
        setError(
          getErrorMessage(err, "Could not answer call")
        );

        endCallRef.current?.(true);
      }
    };

    // Receive WebRTC answer.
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
        setError(
          getErrorMessage(err, "Could not set remote answer")
        );

        endCallRef.current?.(true);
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

    callDuration,
    error,

    clearError: () => setError(null),

    initiateCall,
    acceptCall,
    rejectCall,
    endCall,

    toggleMute,
    toggleVideo,
    switchCamera,
  };
}
