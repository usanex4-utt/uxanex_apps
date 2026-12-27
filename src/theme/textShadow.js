import { Platform } from "react-native";

// react-native-web wants the CSS `textShadow` string; native still needs the three separate props.
export const textShadow = (color, radius = 0, x = 0, y = 0) =>
  Platform.OS === "web"
    ? { textShadow: `${x}px ${y}px ${radius}px ${color}` }
    : {
        textShadowColor: color,
        textShadowRadius: radius,
        textShadowOffset: { width: x, height: y },
      };
