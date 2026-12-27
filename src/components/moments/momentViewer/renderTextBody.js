import { View, Text } from "react-native";
import { MOMENT_FONT_STYLES } from "./helpers";

export function renderTextBody({ current }) {
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        backgroundColor: current.metadata?.background || "#0f172a",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <Text
        style={{
          color: current.metadata?.color || "#f8fafc",
          fontSize: 28,
          fontFamily: MOMENT_FONT_STYLES[current.metadata?.font_style]?.family || "sans-serif",
          fontWeight: MOMENT_FONT_STYLES[current.metadata?.font_style]?.weight || "700",
          fontStyle: MOMENT_FONT_STYLES[current.metadata?.font_style]?.italic ? "italic" : "normal",
          textAlign: "center",
        }}
      >
        {current.caption}
      </Text>
    </View>
  );
}
