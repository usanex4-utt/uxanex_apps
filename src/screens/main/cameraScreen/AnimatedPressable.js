import { useRef } from "react";
import { Pressable, Animated } from "react-native";

/* Press scale animation */
export function AnimatedPressable({
  children,
  className = "",
  wrapperClassName = "",
  style,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => {
    Animated.spring(scale, {
      toValue: 1.12,
      useNativeDriver: true,
      speed: 35,
      bounciness: 7,
    }).start();
    onPressIn?.();
  };
  const pressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 28, bounciness: 5 }).start();
    onPressOut?.();
  };
  return (
    <Animated.View className={wrapperClassName} style={{ transform: [{ scale }] }}>
      <Pressable
        className={className}
        style={style}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={disabled}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
