import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function MuteButton({ muted, onPress, style }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={muted ? "Unmute music" : "Mute music"}
      className="w-9 h-9 rounded-full bg-black/65 items-center justify-center"
      style={style}
    >
      <Ionicons name={muted ? "volume-mute" : "volume-high"} size={18} color="#fff" />
    </Pressable>
  );
}
