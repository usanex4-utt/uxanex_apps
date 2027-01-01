import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Audio } from "expo-av";
import { NavigationContext } from "@react-navigation/native";
import { isMuted, setMuted, subscribeMuted } from "./muted";

let stopCurrent = null; // only one song plays at a time

// A track with `clip_seconds` loops only that part, from `start_seconds`.
// Any other track loops as a whole.
export function useTrackPlayer({ followMute = false } = {}) {
  const navigation = useContext(NavigationContext);
  const sound = useRef(null);
  const request = useRef(0);
  const mutedRef = useRef(false); // used when the screen has its own mute button
  const pausedRef = useRef(false);
  const [playingId, setPlayingId] = useState(null);

  const stop = useRef(() => {
    request.current += 1;
    sound.current?.unloadAsync().catch(() => {});
    sound.current = null;
    setPlayingId(null);
  }).current;

  useEffect(() => stop, [stop]);
  useEffect(() => navigation?.addListener("blur", stop), [navigation, stop]);
  useEffect(() => {
    if (!followMute) return undefined;
    return subscribeMuted((value) => {
      sound.current?.setIsMutedAsync(value).catch(() => {});
      // Unmuting is a tap, so it can also start a song the browser had blocked.
      if (!value) sound.current?.playAsync().catch(() => {});
    });
  }, [followMute]);

  const setSoundMuted = useCallback((value) => {
    mutedRef.current = value;
    sound.current?.setIsMutedAsync(value).catch(() => {});
    if (!value && !pausedRef.current) sound.current?.playAsync().catch(() => {});
  }, []);

  const setSoundPaused = useCallback((value) => {
    pausedRef.current = value;
    const action = value ? sound.current?.pauseAsync() : sound.current?.playAsync();
    action?.catch(() => {});
  }, []);

  const play = useCallback(
    async (track) => {
      stopCurrent?.();
      stop();
      stopCurrent = stop;
      const mine = request.current;
      setPlayingId(track.id);

      const clip = track.clip_seconds;
      const start = clip ? (track.start_seconds || 0) * 1000 : 0;
      const end = clip ? start + clip * 1000 : Infinity;
      let created = null;
      let rewinding = false;

      const onStatus = (status) => {
        if (!clip || !status.isLoaded || rewinding || pausedRef.current || mine !== request.current) return;
        if (!status.didJustFinish && status.positionMillis < end) return;
        rewinding = true;
        created
          ?.playFromPositionAsync(start)
          .catch(() => {})
          .finally(() => {
            rewinding = false;
          });
      };

      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
        const result = await Audio.Sound.createAsync(
          { uri: track.audio_url },
          {
            shouldPlay: false,
            isLooping: !clip,
            positionMillis: start,
            progressUpdateIntervalMillis: 250,
          },
          onStatus,
        );
        created = result.sound;
        if (mine !== request.current) return created.unloadAsync();
        sound.current = created;
        await created.setIsMutedAsync(followMute ? isMuted() : mutedRef.current);
        if (pausedRef.current) return;
        try {
          await created.playAsync();
        } catch (error) {
          if (error?.name !== "NotAllowedError") throw error;
          // Browsers block sound before the first tap.
          if (followMute) {
            setMuted(true); // play muted; the speaker button starts the sound
            await created.setIsMutedAsync(true);
            await created.playAsync().catch(() => {});
          } else {
            const resume = () => {
              if (mine === request.current && !pausedRef.current) created.playAsync().catch(() => {});
            };
            window.addEventListener("pointerdown", resume, { once: true });
          }
        }
      } catch (error) {
        // Not a failure: the song was paused or changed before the browser could start it.
        if (error?.name === "AbortError" || /interrupted by/i.test(error?.message || "")) return;
        console.warn("[Music] Playback failed:", error?.message);
        if (mine === request.current) setPlayingId(null);
      }
    },
    [stop, followMute],
  );

  const toggle = (track) => (playingId === track.id ? stop() : play(track));

  return { playingId, play, toggle, stop, setMuted: setSoundMuted, setPaused: setSoundPaused };
}
