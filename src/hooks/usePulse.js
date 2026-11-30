
import { useEffect, useRef } from "react";
import { Animated } from "react-native";

export function usePulse(min = 0.3, max = 0.75, duration = 750) {
  const pulse = useRef(new Animated.Value(min)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: max,
          duration,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: min,
          duration,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [pulse, min, max, duration]);

  return pulse;
}
