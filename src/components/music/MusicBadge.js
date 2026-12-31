import { useEffect } from "react";
import { Pressable, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useContentMusic } from "../../api/music";
import { useTrackPlayer } from "./useTrackPlayer";

export default function MusicBadge({ kind, id, active = true, className = "" }) {
  const track = useContentMusic(kind, id);
  const { playingId, toggle, stop } = useTrackPlayer();
  const playing = !!track && playingId === track.id;

  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);
  useEffect(() => stop, [id, stop]);

  if (!track) return null;

  return (
    <Pressable
      onPress={() => toggle(track)}
      accessibilityRole="button"
      accessibilityLabel={`${playing ? "Pause" : "Play"} ${track.title}`}
      className={`flex-row items-center self-start max-w-full rounded-full bg-black/55 border border-white/20 px-3 py-1.5 ${className}`}
    >
      <Ionicons name={playing ? "pause" : "musical-notes"} size={13} color="#fff" />
      <Text numberOfLines={1} className="text-white text-[11px] font-semibold ml-1.5 flex-shrink">
        {track.title} · {track.artist}
      </Text>
    </Pressable>
  );
}
