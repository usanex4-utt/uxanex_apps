import { useCallback } from "react";
import { mediaDevices } from "react-native-webrtc";
import { PermissionsAndroid, Platform } from "react-native";
import InCallManager from "react-native-incall-manager";
import { getChatSocket } from "../../socket/socketClient";
import { CALL_HEARTBEAT_INTERVAL_MS, CALL_SOCKET_TIMEOUT_MS } from "../webrtcConfig";
import { isValidUserId } from "./helpers";

export function useUpdateCallState({
  callStateRef,
  setCallState,
  peerRef,
  setPeer,
  callTypeRef,
  setCallType,
  setIsSpeakerOn,
  isSpeakerOn,
  ringTimerRef,
  connectTimerRef,
  networkRecoveryTimerRef,
  durationTimerRef,
  heartbeatTimerRef,
  localStreamRef,
  setLocalStream,
}) {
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
      InCallManager.startRingtone("_DEFAULT_");
    } catch (error) {
      console.warn("[CALL AUDIO] Ringtone start failed:", error?.message || error);
    }
  }, []);

  const stopIncomingRingtone = useCallback(() => {
    try {
      InCallManager.stopRingtone();
    } catch (error) {
      console.warn("[CALL AUDIO] Ringtone stop failed:", error?.message || error);
    }
  }, []);

  // -------------------------------------------------------
  // AUDIO: OUTGOING RINGBACK
  // -------------------------------------------------------

  const startOutgoingRingback = useCallback(() => {
    try {
      InCallManager.start({
        media: "audio",
        ringback: "_BUNDLE_",
      });
    } catch (error) {
      console.warn("[CALL AUDIO] Ringback start failed:", error?.message || error);
    }
  }, []);

  const stopOutgoingRingback = useCallback(() => {
    try {
      InCallManager.stopRingback();
    } catch (error) {
      console.warn("[CALL AUDIO] Ringback stop failed:", error?.message || error);
    }
  }, []);

  // -------------------------------------------------------
  // AUDIO: CALL ROUTING
  // -------------------------------------------------------

  const startCallAudio = useCallback((type = "audio") => {
    try {
      InCallManager.stopRingtone();

      InCallManager.start({
        media: type === "video" ? "video" : "audio",
      });

      const useSpeaker = type === "video";

      setIsSpeakerOn(useSpeaker);
    } catch (error) {
      console.warn("[CALL AUDIO] Audio initialization failed:", error?.message || error);
    }
  }, []);

  const stopCallAudio = useCallback(() => {
    try {
      InCallManager.stopRingtone();
      InCallManager.stop();
    } catch (error) {
      console.warn("[CALL AUDIO] Audio cleanup failed:", error?.message || error);
    }

    setIsSpeakerOn(false);
  }, []);

  // -------------------------------------------------------
  // AUDIO: SPEAKER TOGGLE
  // -------------------------------------------------------

  const toggleSpeaker = useCallback(() => {
    const nextSpeakerState = !isSpeakerOn;

    try {
      InCallManager.setForceSpeakerphoneOn(nextSpeakerState ? true : null);

      setIsSpeakerOn(nextSpeakerState);
    } catch (error) {
      console.warn("[CALL AUDIO] Speaker toggle failed:", error?.message || error);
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
  }, []);

  // -------------------------------------------------------
  // MEDIA PERMISSIONS
  // -------------------------------------------------------

  const requestMediaPermissions = useCallback(async (withVideo) => {
    if (Platform.OS !== "android") {
      return true;
    }

    const permissions = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];

    if (withVideo) {
      permissions.push(PermissionsAndroid.PERMISSIONS.CAMERA);
    }

    if (Platform.Version >= 31) {
      permissions.push(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
    }

    const result = await PermissionsAndroid.requestMultiple(permissions);

    const audioGranted =
      result[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;

    const cameraGranted =
      !withVideo ||
      result[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED;

    return audioGranted && cameraGranted;
  }, []);

  // -------------------------------------------------------
  // LOCAL MEDIA
  // -------------------------------------------------------

  const startLocalStream = useCallback(
    async (withVideo) => {
      const permissionGranted = await requestMediaPermissions(withVideo);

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
    [requestMediaPermissions],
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

      if (activeSocket?.connected && callStateRef.current !== "idle") {
        activeSocket.emit("call:heartbeat", {
          to: Number(targetId),
        });
      }
    }, CALL_HEARTBEAT_INTERVAL_MS);
  }, []);

  return {
    stopOutgoingRingback,
    stopCallAudio,
    stopIncomingRingtone,
    updateCallState,
    clearCallTimers,
    updatePeer,
    updateCallType,
    ensureConnectedSocket,
    startLocalStream,
    emitWithAck,
    startOutgoingRingback,
    startCallAudio,
    startHeartbeat,
    startIncomingRingtone,
    toggleSpeaker,
  };
}
