import { useCallback, useEffect, useRef } from "react";
import { getChatSocket } from "../../socket/socketClient";
import { CALL_SOCKET_TIMEOUT_MS } from "../webrtcConfig";

export function useStopIncomingRingtone({
  callStateRef,
  setCallState,
  peerRef,
  setPeer,
  callTypeRef,
  setCallType,
  setError,
  ringTimerRef,
  connectTimerRef,
  networkRecoveryTimerRef,
  durationTimerRef,
  heartbeatTimerRef,
  socket,
  localStreamRef,
  setLocalStream,
}) {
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
    } catch (error) {
      console.warn("[CALL RINGTONE] Stop failed:", error);
    }
  }, []);

  const unlockCallAudio = useCallback(async () => {
    if (typeof window === "undefined" || typeof window.Audio !== "function") {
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

      return true;
    } catch (error) {
      console.warn("[CALL AUDIO] Unlock failed:", error?.name, error?.message);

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
    if (typeof window === "undefined" || typeof window.Audio !== "function") {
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
        console.warn("[CALL RINGTONE] Browser blocked playback:", error?.name, error?.message);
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
    [],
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
        finish(reject, err || new Error("Socket connection failed"));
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
      throw new Error("Browser does not support camera and microphone access");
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
        console.warn("[WebRTC] Preferred camera constraints failed:", firstError);

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: true,
          });
        } catch (fallbackError) {
          const name = fallbackError?.name || firstError?.name;

          const detail = fallbackError?.message || firstError?.message;

          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            throw new Error(
              "Camera or microphone permission was denied. Allow access in browser site settings.",
            );
          }

          if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            throw new Error("No camera or microphone was found.");
          }

          if (name === "NotReadableError" || name === "TrackStartError") {
            throw new Error("Camera is already being used by another application or browser tab.");
          }

          throw new Error(detail || "Could not access camera and microphone.");
        }
      }
    } else {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: false,
        });
      } catch (err) {
        if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
          throw new Error("Microphone permission was denied.");
        }

        throw err;
      }
    }

    localStreamRef.current = stream;
    setLocalStream(stream);

    return stream;
  }, []);

  return {
    updateCallState,
    stopIncomingRingtone,
    clearCallTimers,
    screenStreamRef,
    cameraTrackBeforeShareRef,
    updatePeer,
    updateCallType,
    endCallRef,
    ensureConnectedSocket,
    startLocalStream,
    emitWithAck,
    stopScreenShareRef,
    startIncomingRingtone,
    clearError,
    unlockCallAudio,
  };
}
