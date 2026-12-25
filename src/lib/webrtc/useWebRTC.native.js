
// =========================================================
// USANEX — NATIVE WEBRTC CALLING
// File: src/lib/webrtc/useWebRTC.native.js
// Android / iOS
// =========================================================

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  mediaDevices,
  RTCPeerConnection,
  RTCIceCandidate,
  RTCSessionDescription,
  MediaStream,
} from "react-native-webrtc";

import {
  AppState,
  PermissionsAndroid,
  Platform,
} from "react-native";

import InCallManager from "react-native-incall-manager";

import { getChatSocket } from "../socket/socketClient";
import IncomingCall from "../../../modules/incoming-call";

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

  return (
    Number.isSafeInteger(value) &&
    value > 0
  );
};

const getErrorMessage = (error, fallback) => {
  if (typeof error === "string") return error;

  return error?.message || fallback;
};

// False only when the app is backgrounded or the screen is locked.
const isForeground = () => AppState.currentState !== "background";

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
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);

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

  const acceptingRef = useRef(false);

  const ringTimerRef = useRef(null);
  const connectTimerRef = useRef(null);
  const durationTimerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const networkRecoveryTimerRef = useRef(null);

  const endCallRef = useRef(null);
  const acceptCallRef = useRef(null);
  const pendingAcceptRef = useRef(null);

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
  // AUDIO: INCOMING RINGTONE
  // -------------------------------------------------------

  const startIncomingRingtone = useCallback(() => {
    try {
      console.log("[CALL AUDIO] Starting incoming ringtone");

      InCallManager.startRingtone("_DEFAULT_");
    } catch (error) {
      console.warn(
        "[CALL AUDIO] Ringtone start failed:",
        error?.message || error
      );
    }
  }, []);

  const stopIncomingRingtone = useCallback(() => {
    try {
      InCallManager.stopRingtone();
    } catch (error) {
      console.warn(
        "[CALL AUDIO] Ringtone stop failed:",
        error?.message || error
      );
    }
  }, []);

  // -------------------------------------------------------
  // AUDIO: OUTGOING RINGBACK
  // -------------------------------------------------------

  const startOutgoingRingback = useCallback(() => {
    try {
      console.log("[CALL AUDIO] Starting outgoing ringback");

      InCallManager.start({
        media: "audio",
        ringback: "_BUNDLE_",
      });
    } catch (error) {
      console.warn(
        "[CALL AUDIO] Ringback start failed:",
        error?.message || error
      );
    }
  }, []);

  const stopOutgoingRingback = useCallback(() => {
    try {
      console.log("[CALL AUDIO] Stopping outgoing ringback");

      InCallManager.stopRingback();
    } catch (error) {
      console.warn(
        "[CALL AUDIO] Ringback stop failed:",
        error?.message || error
      );
    }
  }, []);

  // -------------------------------------------------------
  // AUDIO: CALL ROUTING
  // -------------------------------------------------------

  const startCallAudio = useCallback(
    (type = "audio") => {
      try {
        InCallManager.stopRingtone();

        console.log(
          "[CALL AUDIO] Starting call audio:",
          type
        );

        InCallManager.start({
          media: type === "video" ? "video" : "audio",
        });

        const useSpeaker = type === "video";

        InCallManager.setForceSpeakerphoneOn(useSpeaker);

        setIsSpeakerOn(useSpeaker);
      } catch (error) {
        console.warn(
          "[CALL AUDIO] Audio initialization failed:",
          error?.message || error
        );
      }
    },
    []
  );

  const stopCallAudio = useCallback(() => {
    try {
      console.log("[CALL AUDIO] Stopping call audio");

      InCallManager.stopRingtone();
      InCallManager.stop();
    } catch (error) {
      console.warn(
        "[CALL AUDIO] Audio cleanup failed:",
        error?.message || error
      );
    }

    setIsSpeakerOn(false);
  }, []);

  // -------------------------------------------------------
  // AUDIO: SPEAKER TOGGLE
  // -------------------------------------------------------

  const toggleSpeaker = useCallback(() => {
    const nextSpeakerState = !isSpeakerOn;

    try {
      InCallManager.setForceSpeakerphoneOn(
        nextSpeakerState
      );

      setIsSpeakerOn(nextSpeakerState);

      console.log(
        "[CALL AUDIO] Speaker:",
        nextSpeakerState ? "ON" : "OFF"
      );
    } catch (error) {
      console.warn(
        "[CALL AUDIO] Speaker toggle failed:",
        error?.message || error
      );
    }
  }, [isSpeakerOn]);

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
          reject(
            new Error("Chat socket is not connected")
          );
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
            reject(
              new Error("Empty server acknowledgement")
            );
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
  }, []);

  // -------------------------------------------------------
  // MEDIA PERMISSIONS
  // -------------------------------------------------------

  const requestMediaPermissions = useCallback(
    async (withVideo) => {
      if (Platform.OS !== "android") {
        return true;
      }

      const permissions = [
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      ];

      if (withVideo) {
        permissions.push(
          PermissionsAndroid.PERMISSIONS.CAMERA
        );
      }

      const result =
        await PermissionsAndroid.requestMultiple(
          permissions
        );

      const audioGranted =
        result[
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        ] === PermissionsAndroid.RESULTS.GRANTED;

      const cameraGranted =
        !withVideo ||
        result[
        PermissionsAndroid.PERMISSIONS.CAMERA
        ] === PermissionsAndroid.RESULTS.GRANTED;

      return audioGranted && cameraGranted;
    },
    []
  );

  // -------------------------------------------------------
  // LOCAL MEDIA
  // -------------------------------------------------------

  const startLocalStream = useCallback(
    async (withVideo) => {
      const permissionGranted =
        await requestMediaPermissions(withVideo);

      if (!permissionGranted) {
        throw new Error(
          "Camera or microphone permission denied"
        );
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

      const stream =
        await mediaDevices.getUserMedia(constraints);

      localStreamRef.current = stream;

      setLocalStream(stream);

      console.log("[WEBRTC] Local media started:", {
        audio: stream.getAudioTracks().length,
        video: stream.getVideoTracks().length,
      });

      return stream;
    },
    [requestMediaPermissions]
  );

  // -------------------------------------------------------
  // HEARTBEAT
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
  // END CALL
  // -------------------------------------------------------

  const endCall = useCallback(
    (notifyPeer = true) => {
      const activePeer = peerRef.current;
      const previousState = callStateRef.current;

      if (
        previousState === "idle" &&
        !pcRef.current &&
        !localStreamRef.current
      ) {
        stopOutgoingRingback();
        stopCallAudio();
        stopIncomingRingtone();
        return;
      }

      // Update state first.
      updateCallState("idle");
      IncomingCall.cancel(activePeer?.callId);

      acceptingRef.current = false;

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

      // Stop all call audio.
      stopOutgoingRingback();
      stopCallAudio();
      stopIncomingRingtone();

      // Stop local tracks.
      if (localStreamRef.current) {
        localStreamRef.current
          .getTracks()
          .forEach((track) => {
            try {
              track.stop();
            } catch (error) {
              console.warn(
                "[WEBRTC] Track cleanup error:",
                error
              );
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
          console.warn(
            "[WEBRTC] Peer cleanup error:",
            error
          );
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
    ]
  );

  endCallRef.current = endCall;

  // -------------------------------------------------------
  // FLUSH PENDING ICE CANDIDATES
  // -------------------------------------------------------

  const flushPendingCandidates = useCallback(
    async (pc) => {
      if (!pc?.remoteDescription) return;

      const candidates = [
        ...pendingCandidatesRef.current,
      ];

      pendingCandidatesRef.current = [];

      for (const candidate of candidates) {
        try {
          await pc.addIceCandidate(
            new RTCIceCandidate(candidate)
          );
        } catch (err) {
          console.warn(
            "[WEBRTC] Could not add queued ICE candidate:",
            err?.message
          );
        }
      }
    },
    []
  );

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

    // Remote audio/video stream.
    pc.ontrack = (event) => {
      console.log("[WebRTC] Remote track received:", {
        kind: event.track?.kind,
        enabled: event.track?.enabled,
        readyState: event.track?.readyState,
        streams: event.streams?.length,
      });

      let stream = event.streams?.[0];

      if (!stream && event.track) {
        stream = new MediaStream([event.track]);
      }

      if (stream) {
        console.log(
          "[WebRTC] Remote audio tracks:",
          stream.getAudioTracks().length
        );

        setRemoteStream(stream);
      }
    };

    // Connection state.
    const handleConnectionState = () => {
      if (pcRef.current !== pc) return;

      const state = pc.connectionState;

      console.log(
        "[WEBRTC] Connection state:",
        state
      );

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

    pc.onconnectionstatechange =
      handleConnectionState;

    // ICE state fallback.
    pc.oniceconnectionstatechange = () => {
      if (pcRef.current !== pc) return;

      const state = pc.iceConnectionState;

      console.log("[WEBRTC] ICE state:", state);

      if (
        state === "connected" ||
        state === "completed"
      ) {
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
        setError("Invalid user");
        return;
      }

      if (type !== "audio" && type !== "video") {
        setError("Invalid call type");
        return;
      }

      try {
        setError(null);

        const liveSocket =
          await ensureConnectedSocket();

        updatePeer({
          ...targetPeer,
          id: targetId,
        });

        updateCallType(type);

        setIsIncoming(false);
        updateCallState("calling");

        const stream =
          await startLocalStream(type === "video");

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

        if (callStateRef.current !== "calling") {
          if (callStateRef.current === "idle") {
            liveSocket.emit("call:end", { to: targetId });
          }
          return;
        }

        // Start outgoing ringback after server confirms ringing.
        startOutgoingRingback();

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
      startOutgoingRingback,
    ]
  );

  // -------------------------------------------------------
  // ACCEPT INCOMING CALL
  // -------------------------------------------------------

  const acceptCall = useCallback(async () => {
    const activePeer = peerRef.current;

    if (
      !activePeer?.id ||
      !isValidUserId(activePeer.id)
    ) {
      setError("Invalid caller");
      return;
    }

    if (
      callStateRef.current !== "ringing" ||
      acceptingRef.current
    ) {
      return;
    }

    acceptingRef.current = true;

    try {
      setError(null);

      const liveSocket =
        await ensureConnectedSocket();

      const stream = await startLocalStream(
        callTypeRef.current === "video"
      );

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

      stopIncomingRingtone();
      IncomingCall.cancel(activePeer.callId);

      startCallAudio(
        callTypeRef.current || "audio"
      );

      updateCallState("connecting");

      startHeartbeat(activePeer.id);
      startConnectTimeout();
    } catch (err) {
      setError(
        getErrorMessage(err, "Could not accept call")
      );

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

  // -------------------------------------------------------
  // ANSWERED FROM THE LOCK SCREEN / NOTIFICATION
  // -------------------------------------------------------

  const tryAutoAccept = useCallback(() => {
    const action = IncomingCall.consumePendingAction();

    if (action?.action === "accept") {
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
  }, [stopIncomingRingtone]);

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

    if (
      track &&
      typeof track._switchCamera === "function"
    ) {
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
    // `socket` changes after logout/login, so listeners must be re-attached.
    const liveSocket = socket || getChatSocket();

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

      updateCallType(
        payload.callType === "video"
          ? "video"
          : "audio"
      );

      updateCallState("ringing");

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
        });
      }

      // The server records the missed call; this only clears our screen.
      ringTimerRef.current = setTimeout(() => {
        if (
          callStateRef.current === "ringing" &&
          Number(peerRef.current?.id) === fromId
        ) {
          endCallRef.current?.(false);
        }
      }, payload.ringTimeout
        ? Number(payload.ringTimeout) * 1000 + 2000
        : CALL_RING_TIMEOUT_MS + 2000);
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
        startCallAudio(
          callTypeRef.current || "audio"
        );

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
        setError(
          getErrorMessage(
            err,
            "Could not create call offer"
          )
        );

        endCallRef.current?.(true);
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

      setError("Call was rejected");

      endCallRef.current?.(false);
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
    // WEBRTC OFFER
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
        setError(
          getErrorMessage(
            err,
            "Could not answer call"
          )
        );

        endCallRef.current?.(true);
      }
    };

    // -----------------------------------------------------
    // WEBRTC ANSWER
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
        setError(
          getErrorMessage(
            err,
            "Could not set remote answer"
          )
        );

        endCallRef.current?.(true);
      }
    };

    // -----------------------------------------------------
    // WEBRTC ICE CANDIDATE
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
          "[WEBRTC] ICE candidate error:",
          err?.message
        );
      }
    };

    // -----------------------------------------------------
    // REGISTER EVENTS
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
    isSpeakerOn,

    callDuration,
    error,

    clearError: () => setError(null),

    initiateCall,
    acceptCall,
    rejectCall,
    endCall,

    toggleMute,
    toggleVideo,
    toggleSpeaker,
    switchCamera,
  };
}
