import { useEffect, useRef } from "react";

export function AudioEl({ stream }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    el.srcObject = stream || null;
    el.muted = false;
    el.volume = 1;

    if (stream) {
      const playAudio = async () => {
        try {
          await el.play();
        } catch (error) {
          console.warn("[CALL AUDIO] Remote playback blocked:", error?.name, error?.message);
        }
      };

      playAudio();
    }

    return () => {
      el.pause();
      el.srcObject = null;
    };
  }, [stream]);

  return (
    <audio
      ref={ref}
      autoPlay
      playsInline
      muted={false}
      controls={false}
      style={{ display: "none" }}
    />
  );
}
