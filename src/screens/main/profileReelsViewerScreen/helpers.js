import { Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export const count = (value) => {
  const n = Number(value) || 0;

  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;

  return String(n);
};

export function ActionButton({ icon, color = "#fff", label, onPress }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} className="items-center justify-center mb-5">
      <Ionicons name={icon} size={27} color={color} />

      {label !== undefined && (
        <Text className="text-white text-[11px] font-semibold mt-1">{count(label)}</Text>
      )}
    </Pressable>
  );
}
