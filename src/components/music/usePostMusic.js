import { useEffect } from "react";
import { useContentMusic } from "../../api/music";
import { useTrackPlayer } from "./useTrackPlayer";
import { CLIP_SECONDS } from "./clip";
import { setMuted, useMuted } from "./muted";

// Plays the post's 45 second part while `active` is true.
export function usePostMusic(postId, active) {
  const track = useContentMusic("post", postId);
  const { play, stop } = useTrackPlayer({ followMute: true });
  const muted = useMuted();

  useEffect(() => {
    if (!active || !track) return undefined;
    play({ ...track, clip_seconds: CLIP_SECONDS });
    return stop;
  }, [active, track, play, stop]);

  return { track, muted, toggleMute: () => setMuted(!muted) };
}
