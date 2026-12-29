import { Platform } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

/** Android: right swipe on Home opens the camera. Elsewhere a no-op. */
export function HomeSwipeArea({ gesture, children }) {
  if (Platform.OS !== "android") return children;
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

/** Android: lets a horizontal list scroll without opening the camera. */
export function HorizontalScrollGuard({ children }) {
  if (Platform.OS !== "android") return children;
  return (
    <GestureDetector gesture={Gesture.Native().disallowInterruption(true)}>
      {children}
    </GestureDetector>
  );
}
