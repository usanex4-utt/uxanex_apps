// Length of the song part a post plays. Must match CLIP_SECONDS in the backend.
export const CLIP_SECONDS = 45;

export const formatTime = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const canTrim = (track) => Number(track?.duration_seconds) > CLIP_SECONDS;

export const clipLabel = (track) => {
  const start = track?.start_seconds || 0;
  return `${formatTime(start)} – ${formatTime(start + CLIP_SECONDS)}`;
};
