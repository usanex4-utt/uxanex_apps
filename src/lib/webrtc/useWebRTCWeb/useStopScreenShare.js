import { useCallback } from "react";
import { getErrorMessage } from "./helpers";

export function useStopScreenShare({
  screenStreamRef,
  cameraTrackBeforeShareRef,
  localStreamRef,
  pcRef,
  setLocalStream,
  setError,
  setIsScreenSharing,
  stopScreenShareRef,
  callStateRef,
  callTypeRef,
}) {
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
      if (pc && cameraTrack && cameraTrack.readyState === "live") {
        const sender = pc.getSenders().find((item) => item.track?.kind === "video");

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

        setLocalStream(new MediaStream(stream.getTracks()));
      }
    } catch (err) {
      console.warn("[WebRTC] Could not restore camera:", err?.message);

      setError("Could not restore camera after screen sharing");
    } finally {
      if (screenTrack) {
        screenTrack.onended = null;
      }

      screenStream?.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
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
      setError("Connect the call before sharing your screen");
      return;
    }

    if (callTypeRef.current !== "video") {
      setError("Screen sharing requires a video call");
      return;
    }

    if (!stream || !pc) {
      setError("Call connection is not ready");
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError("Screen sharing is not supported in this browser");
      return;
    }

    if (screenStreamRef.current) return;

    let screenStream = null;

    try {
      const cameraTrack = stream.getVideoTracks()[0];

      if (!cameraTrack) {
        throw new Error("Camera video track unavailable");
      }

      const sender = pc.getSenders().find((item) => item.track?.kind === "video");

      if (!sender) {
        throw new Error("Video sender unavailable");
      }

      screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      const screenTrack = screenStream.getVideoTracks()[0];

      if (!screenTrack) {
        throw new Error("Could not access screen video");
      }

      await sender.replaceTrack(screenTrack);

      cameraTrackBeforeShareRef.current = cameraTrack;
      screenStreamRef.current = screenStream;

      stream.removeTrack(cameraTrack);
      stream.addTrack(screenTrack);

      setLocalStream(new MediaStream(stream.getTracks()));

      setIsScreenSharing(true);

      screenTrack.onended = () => {
        stopScreenShareRef.current?.();
      };
    } catch (err) {
      console.warn("[WebRTC] Screen sharing failed:", err?.message);

      if (screenStream) {
        screenStream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {}
        });
      }

      screenStreamRef.current = null;
      cameraTrackBeforeShareRef.current = null;

      setIsScreenSharing(false);

      setError(getErrorMessage(err, "Could not start screen sharing"));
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
      const cameras = devices.filter((device) => device.kind === "videoinput");

      const currentSettings = oldTrack.getSettings?.() || {};
      const currentDeviceId = currentSettings.deviceId || oldTrack.getConstraints?.()?.deviceId;

      let nextCamera = null;

      if (cameras.length > 1) {
        const currentIndex = cameras.findIndex((camera) => camera.deviceId === currentDeviceId);

        nextCamera = cameras[currentIndex >= 0 ? (currentIndex + 1) % cameras.length : 1];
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
        const nextFacing = currentSettings.facingMode === "environment" ? "user" : "environment";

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

      const sender = pc.getSenders().find((item) => item.track?.kind === "video");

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
    } catch (err) {
      console.error("[CALL CAMERA] Switch failed:", err);
      setError(err?.message || "Unable to switch camera");
    } finally {
      if (newStream) {
        newStream.getTracks().forEach((track) => track.stop());
      }
    }
  }, []);

  return { switchCamera, startScreenShare, stopScreenShare };
}
