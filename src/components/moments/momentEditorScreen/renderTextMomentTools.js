import { View, Pressable, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME_COLORS } from "../momentUtils";

export function renderTextMomentTools({ type, pickAudio, setThemeIdx, themeIdx }) {
  return (
    type === "text" && (
      <View className="absolute right-3 top-5 items-center gap-3">
        <Pressable
          onPress={() => Alert.alert("Stickers", "Sticker selection will be added next.")}
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: "#17213b",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 0,
            elevation: 0,
          }}
        >
          <Ionicons name="happy-outline" size={27} color="#fff" />
        </Pressable>
        <Pressable
          onPress={pickAudio}
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: "#17213b",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 0,
            elevation: 0,
          }}
        >
          <Ionicons name="musical-notes" size={28} color="#fff" />
        </Pressable>
        <Pressable
          onPress={() => setThemeIdx((themeIdx + 1) % THEME_COLORS.length)}
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: "#17213b",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 0,
            elevation: 0,
          }}
        >
          <Ionicons name="color-wand-outline" size={27} color="#fff" />
        </Pressable>
        <Pressable
          onPress={() => Alert.alert("More options", "More text tools will be added next.")}
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: "#17213b",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 0,
            elevation: 0,
          }}
        >
          <Ionicons name="expand-outline" size={26} color="#fff" />
        </Pressable>
      </View>
    )
  );
}
