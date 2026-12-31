import { useContext, useEffect, useRef, useState } from "react";
import { Audio } from "expo-av";
import { NavigationContext } from "@react-navigation/native";

let stopCurrent = null; // only one song plays at a time

export function useTrackPlayer() {
  const navigation = useContext(NavigationContext);
  const sound = useRef(null);
  const request = useRef(0);
  const [playingId, setPlayingId] = useState(null);

  const stop = useRef(() => {
    request.current += 1;
    sound.current?.unloadAsync().catch(() => {});
    sound.current = null;
    setPlayingId(null);
  }).current;

  useEffect(() => stop, [stop]);
  useEffect(() => navigation?.addListener("blur", stop), [navigation, stop]);

  const toggle = async (track) => {
    if (playingId === track.id) return stop();
    stopCurrent?.();
    stop();
    stopCurrent = stop;
    const mine = request.current;
    setPlayingId(track.id);
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const created = await Audio.Sound.createAsync(
        { uri: track.audio_url },
        { shouldPlay: true, isLooping: true },
      );
      if (mine !== request.current) return created.sound.unloadAsync();
      sound.current = created.sound;
    } catch (error) {
      console.warn("[Music] Playback failed:", error?.message);
      if (mine === request.current) setPlayingId(null);
    }
  };

  return { playingId, toggle, stop };
}
