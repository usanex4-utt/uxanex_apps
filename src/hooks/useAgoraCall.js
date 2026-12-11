// src/hooks/useAgoraCall.js
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { API_BASE_URL } from "../config";

// ✅ FIX: Only require Agora on Native (Android/iOS), not on Web
let AgoraModule = null;
if (Platform.OS !== "web") {
  AgoraModule = require("react-native-agora");
}

async function fetchAgoraToken(channel, uid) {
  const url = `${API_BASE_URL}/api/rtc/token?channel=${encodeURIComponent(channel)}&uid=${encodeURIComponent(uid)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Token fetch failed: ${res.status}`);
  }
  const data = await res.json();
  if (!data?.token) throw new Error("Token missing from server");
  return data;
}

export function useAgoraCall({ socket, meUserId, peerUserId, mode, isIncoming, channel }) {
  const [state, setState] = useState(isIncoming ? "incoming" : "calling");
  const [remoteUid, setRemoteUid] = useState(0);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(mode === "video");
  const [error, setError] = useState("");
  const [appId, setAppId] = useState(null);

  const engineRef = useRef(null);
  const endedRef = useRef(false);
  const channelRef = useRef(channel);
  const localUidRef = useRef(Number(meUserId));

  const resolvedChannel =
    channel ||
    `utanexa_${[String(meUserId), String(peerUserId)].sort().join("_")}`;
  channelRef.current = resolvedChannel;

  async function initEngine(agoraAppId) {
    if (Platform.OS === "web") return null; // Prevent web from running native logic
    if (engineRef.current) return engineRef.current;

    const engine = AgoraModule.createAgoraRtcEngine();
    engineRef.current = engine;

    engine.initialize({
      appId: agoraAppId,
      channelProfile: AgoraModule.ChannelProfileType.ChannelProfileCommunication,
    });

    engine.registerEventHandler({
      onJoinChannelSuccess: (_conn, uid) => {
        console.log("[Agora] joined as", uid);
        setState("connected");
      },
      onUserJoined: (_conn, uid) => {
        setRemoteUid(uid);
      },
      onUserOffline: (_conn, uid, reason) => {
        if (uid === remoteUid) {
          setError("Partner left the call");
          setState("ended");
          cleanup();
        }
      },
      onError: (err) => {
        console.error("[Agora] error:", err);
        setError(`Agora error ${err}`);
        setState("ended");
      },
    });

    return engine;
  }

  async function joinChannel() {
    if (Platform.OS === "web") {
      setError("Calls are only supported on the mobile app.");
      setState("ended");
      return;
    }

    try {
      const { token, appId: agoraAppId, uid } = await fetchAgoraToken(
        resolvedChannel,
        meUserId
      );
      setAppId(agoraAppId);

      const engine = await initEngine(agoraAppId);

      if (mode === "video") {
        engine.enableVideo();
        engine.startPreview();
        engine.setupLocalVideo({
          uid: uid,
          sourceType: AgoraModule.VideoSourceType.VideoSourceCameraPrimary,
          renderMode: AgoraModule.RenderModeType.RenderModeHidden,
          mirrorMode: AgoraModule.VideoMirrorModeType.VideoMirrorModeEnabled,
        });
      } else {
        engine.disableVideo();
      }

      engine.enableAudio();

      await engine.joinChannel(token, resolvedChannel, uid, {
        clientRoleType: AgoraModule.ClientRoleType.ClientRoleBroadcaster,
        publishCameraTrack: mode === "video",
        publishMicrophoneTrack: true,
        autoSubscribeAudio: true,
        autoSubscribeVideo: mode === "video",
      });
    } catch (e) {
      setError(e.message || "Could not join Agora channel");
      setState("ended");
    }
  }

  async function startCall() {
    socket.emit("call:invite", {
      toUserId: peerUserId,
      mode,
      callerName: "UtaNexa user",
      channel: resolvedChannel,
    });
  }

  async function acceptCall() {
    await joinChannel();
    socket.emit("call:accept", { toUserId: peerUserId });
    setState("connecting");
  }

  useEffect(() => {
    if (!socket) return;

    const onAccepted = async () => {
      await joinChannel();
      setState("connecting");
    };
    const onRejected = () => {
      setState("rejected");
      cleanup();
    };
    const onEnded = () => {
      cleanup();
      setState("ended");
    };

    socket.on("call:accepted", onAccepted);
    socket.on("call:rejected", onRejected);
    socket.on("call:ended", onEnded);

    return () => {
      socket.off("call:accepted", onAccepted);
      socket.off("call:rejected", onRejected);
      socket.off("call:ended", onEnded);
      cleanup();
    };
  }, [socket]);

  useEffect(() => {
    if (!isIncoming && socket) startCall();
  }, []);

  function toggleMic() {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !micOn;
    engine.muteLocalAudioStream(!next);
    setMicOn(next);
  }

  function toggleCam() {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !camOn;
    engine.muteLocalVideoStream(!next);
    setCamOn(next);
  }

  async function switchCamera() {
    const engine = engineRef.current;
    if (!engine) return;
    await engine.switchCamera();
  }

  function hangup(notify = true) {
    if (endedRef.current) return;
    endedRef.current = true;
    if (notify) socket.emit("call:end", { toUserId: peerUserId });
    cleanup();
    setState("ended");
  }

  function cleanup() {
    const engine = engineRef.current;
    if (!engine) return;
    try {
      engine.stopPreview();
      engine.leaveChannel();
      engine.release();
    } catch {}
    engineRef.current = null;
    endedRef.current = false;
    setRemoteUid(0);
  }

  return {
    state, error, appId, channel: resolvedChannel, localUid: Number(meUserId),
    remoteUid, micOn, camOn, acceptCall, toggleMic, toggleCam, switchCamera, hangup,
  };
}