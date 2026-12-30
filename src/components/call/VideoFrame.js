import { View } from "react-native";

const BORDER = 4;
const RADIUS = 10;

// Android draws video on a SurfaceView, which `borderRadius` cannot clip. A
// thick rounded border drawn over the video covers its square corners instead.
export default function VideoFrame({ children, style, color = "#000" }) {
  return (
    <View style={[{ padding: BORDER }, style]}>
      <View style={{ flex: 1 }}>
        {children}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -BORDER,
            left: -BORDER,
            right: -BORDER,
            bottom: -BORDER,
            borderWidth: BORDER,
            borderRadius: RADIUS + BORDER,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
}
