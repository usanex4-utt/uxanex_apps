// src/hooks/useAgoraCall.web.js
export function useAgoraCall() {
  return {
    state: "ended",
    error: "Calls are only supported on the mobile app. Please use Android or iOS.",
    remoteUid: 0,
    micOn: true,
    camOn: false,
    acceptCall: () => {},
    toggleMic: () => {},
    toggleCam: () => {},
    switchCamera: () => {},
    hangup: () => {},
  };
}