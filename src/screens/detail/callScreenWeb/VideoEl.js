import { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";

export function VideoEl({ stream, muted, mirror, style, contain = false }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;

    if (!el) return;

    if (el.srcObject !== stream) {
      el.srcObject = stream || null;
    }

    if (stream) {
      const playPromise = el.play?.();

      if (playPromise?.catch) {
        playPromise.catch(() => {});
      }
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={!!muted}
      style={{
        ...StyleSheet.flatten(style),
        objectFit: contain ? "contain" : "cover",
        transform: mirror ? "scaleX(-1)" : "none",
        backgroundColor: "#000",
        width: "100%",
        height: "100%",
      }}
    />
  );
}
