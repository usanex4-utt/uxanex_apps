import { View, Text, Image, Pressable, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// ============================================================
// AI SPIRIT ORB
// ============================================================
export function SpiritOrb({ size = 54 }) {
  return (
    <View
      className="rounded-full items-center justify-center bg-[#6d42c7]/20 border border-[#c4b5fd]/50"
      style={{
        width: size,
        height: size,
        shadowColor: "#a78bfa",
        shadowOpacity: 0.65,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 0 },
        elevation: 7,
      }}
    >
      <Image
        source={require("../../../../assets/loading.gif")}
        style={{
          width: size * 0.88,
          height: size * 0.88,
        }}
        resizeMode="contain"
      />
    </View>
  );
}

// ============================================================
// COMMON BUTTON
// ============================================================
export function ActionButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  secondary = false,
  icon,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={`min-h-12 px-4 rounded-2xl flex-row items-center justify-center ${
        secondary ? "bg-white/5 border border-white/10" : "bg-[#7950d8]"
      } ${disabled ? "opacity-50" : "active:opacity-75"}`}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={17} color="#fff" style={{ marginRight: 8 }} /> : null}

          <Text className="text-white font-bold text-[14px]">{title}</Text>
        </>
      )}
    </Pressable>
  );
}

// ============================================================
// SETTING ROW
// ============================================================
export function SettingRow({ title, description, value, onPress, disabled = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className="flex-row items-center justify-between py-4 border-b border-white/8"
    >
      <View className="flex-1 pr-4">
        <Text className="text-white font-bold text-[14px]">{title}</Text>

        <Text className="text-[#8290a8] text-[12px] leading-5 mt-1">{description}</Text>
      </View>

      <View
        className={`w-12 h-7 rounded-full justify-center px-1 ${
          value ? "bg-[#7950d8]" : "bg-[#344054]"
        }`}
      >
        <View className={`w-5 h-5 rounded-full bg-white ${value ? "self-end" : "self-start"}`} />
      </View>
    </Pressable>
  );
}
