import { useContext, useEffect, useState } from "react";
import { NavigationContext } from "@react-navigation/native";
import { useContentMusic } from "../../api/music";
import { useTrackPlayer } from "./useTrackPlayer";
import { CLIP_SECONDS } from "./clip";

function useScreenFocused() {
  const navigation = useContext(NavigationContext);
  const [focused, setFocused] = useState(true);
  useEffect(() => {
    const offFocus = navigation?.addListener("focus", () => setFocused(true));
    const offBlur = navigation?.addListener("blur", () => setFocused(false));
    return () => {
      offFocus?.();
      offBlur?.();
    };
  }, [navigation]);
  return focused;
}

// Plays the 45 second part of a reel or moment; the screen controls mute and pause.
export function useContentSound(kind, id, { active, muted, paused }) {
  const track = useContentMusic(kind, id);
  const { play, stop, setMuted, setPaused } = useTrackPlayer();
  const focused = useScreenFocused();
  const on = active && focused;

  useEffect(() => setMuted(!!muted), [muted, setMuted]);
  useEffect(() => setPaused(!!paused), [paused, setPaused]);
  useEffect(() => {
    if (!on || !track) return undefined;
    play({ ...track, clip_seconds: CLIP_SECONDS });
    return stop;
  }, [on, track, play, stop]);

  return track;
}
