import { Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export const QuickStatusAction = ({
  icon,
  label,
  active,
  onPressIn,
  onPressOut,
  onPress,
  disabled = false,
}) => (
  <Pressable
    onPressIn={onPressIn}
    onPressOut={onPressOut}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={{
      minWidth: active ? 76 : 42,
      height: 42,
      paddingHorizontal: active ? 10 : 0,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: active ? 6 : 0,
      backgroundColor: disabled ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.13)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.16)",
      opacity: disabled ? 0.4 : 1,
      transform: [{ scale: active ? 1.12 : 1 }],
    }}
  >
    <Ionicons name={icon} size={20} color="#fff" />
    {active && <Text style={{ color: "#fff", fontSize: 12, fontWeight: "600" }}>{label}</Text>}
  </Pressable>
);
