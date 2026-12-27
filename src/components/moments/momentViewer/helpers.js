import { Modal, View, Text, Pressable, Platform, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { REACTION_SET } from "../momentUtils";

export const IMAGE_DURATION = 5000;

export const TOAST_SHADOW = Platform.select({
  web: {
    boxShadow: "0px 8px 28px rgba(0, 0, 0, 0.45)",
  },
  default: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 12,
  },
});

export const notify = (title, msg) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${msg || ""}`.trim());
  } else {
    Alert.alert(title, msg);
  }
};

// ==================================================
// WEB IMAGE
// ==================================================
export const WebImg = ({ src, onErr, onLoad }) => {
  if (Platform.OS !== "web") return null;

  return (
    <img
      src={src}
      alt=""
      onError={(e) => onErr && onErr(e, src)}
      onLoad={() => onLoad && onLoad()}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "contain",
        background: "#000",
        pointerEvents: "none",
      }}
    />
  );
};

// ==================================================
// MOMENT VIEWER
// ==================================================
export const MOMENT_EFFECT_COLORS = {
  golden: "rgba(255, 164, 55, 0.20)",
  arctic: "rgba(72, 174, 255, 0.22)",
  rose: "rgba(255, 93, 150, 0.18)",
  violet: "rgba(137, 82, 255, 0.22)",
  emerald: "rgba(30, 190, 135, 0.18)",
  noir: "rgba(0, 0, 0, 0.34)",
  vintage: "rgba(173, 112, 55, 0.24)",
  soft: "rgba(255, 255, 255, 0.22)",
  neon: "rgba(205, 40, 255, 0.20)",
};

export const MOMENT_FONT_STYLES = {
  classic: { family: "sans-serif", weight: "700" },
  clean: { family: "sans-serif", weight: "400" },
  bold: { family: "sans-serif", weight: "900" },
  thin: { family: "sans-serif-light", weight: "300" },
  medium: { family: "sans-serif-medium", weight: "500" },
  black: { family: "sans-serif-black", weight: "900" },
  serif: { family: "serif", weight: "700" },
  serif_regular: { family: "serif", weight: "400" },
  serif_italic: { family: "serif", weight: "700", italic: true },
  serif_bold_italic: { family: "serif", weight: "900", italic: true },
  mono: { family: "monospace", weight: "400" },
  mono_bold: { family: "monospace", weight: "700" },
  condensed: { family: "sans-serif-condensed", weight: "700" },
  condensed_light: { family: "sans-serif-condensed", weight: "300" },
  italic: { family: "sans-serif", weight: "500", italic: true },
  italic_bold: { family: "sans-serif", weight: "900", italic: true },
  serif_heavy: { family: "serif", weight: "900" },
  mono_italic: { family: "monospace", weight: "400", italic: true },
  round: { family: "sans-serif", weight: "600" },
  display: { family: "sans-serif-black", weight: "900", italic: true },
};

// ==================================================
// EMOJI SLIDER BODY
// ==================================================
export const EmojiSliderBody = ({ current }) => {
  const emoji = current.metadata?.emoji || "❤️";
  const value = current.metadata?.slider_value || 50;

  return (
    <View className="items-center justify-center px-6 flex-1">
      <Text style={{ fontSize: 96 }}>{emoji}</Text>

      <View className="w-3/4 h-3 rounded-full bg-white/15 mt-6">
        <View className="h-full rounded-full bg-white" style={{ width: `${value}%` }} />
      </View>

      <Text className="text-white/60 text-[11px] mt-2">{value}%</Text>
    </View>
  );
};

// ==================================================
// COMMON SHEET
// ==================================================
export const Sheet = ({ visible, onClose, title, children, backgroundColor = "#0b1220" }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable className="flex-1 bg-black/60 justify-end" onPress={onClose}>
      <Pressable
        className="rounded-t-[28px] border-t border-white/10 pt-2 pb-8"
        style={{ maxHeight: "85%", backgroundColor }}
        onPress={() => {}}
      >
        <View className="self-center w-9 h-1 rounded-full bg-white/20 my-2" />

        <View className="flex-row items-center justify-between px-5 mb-3">
          <Text className="text-white text-[17px] font-bold">{title}</Text>

          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
        </View>

        {children}
      </Pressable>
    </Pressable>
  </Modal>
);

// ==================================================
// REACTION SHEET
// ==================================================
export const ReactionSheet = ({ visible, moment, onClose, onPick }) => (
  <Sheet visible={visible} onClose={onClose} title="React">
    <View className="flex-row flex-wrap px-5 gap-3">
      {REACTION_SET.map((e) => (
        <Pressable
          key={e}
          onPress={() => onPick(e)}
          className={`w-14 h-14 rounded-full items-center justify-center ${
            moment?.my_reaction === e
              ? "bg-[#247cff]/30 border border-[#247cff]"
              : "bg-white/8 border border-white/12"
          }`}
        >
          <Text style={{ fontSize: 26 }}>{e}</Text>
        </Pressable>
      ))}
    </View>
  </Sheet>
);
