import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, ScrollView, Text, View } from "react-native";

const GAP = 32;
const SPEED = 30; // pixels per second

// One line of text that keeps scrolling from right to left without a break.
export default function Marquee({ text, style, leadingIcon }) {
  const x = useRef(new Animated.Value(0)).current;
  const [textWidth, setTextWidth] = useState(0);
  const [width, setWidth] = useState(0);
  const step = textWidth + GAP;
  const copies = textWidth ? Math.ceil(width / step) + 1 : 1;

  useEffect(() => {
    x.setValue(0);
    if (!textWidth) return undefined;
    const animation = Animated.loop(
      Animated.timing(x, {
        toValue: -step,
        duration: (step / SPEED) * 1000,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [x, step, textWidth, text]);

  return (
    <View pointerEvents="none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* A horizontal ScrollView lets the text take its full width. */}
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false}>
        <Animated.View style={{ flexDirection: "row", transform: [{ translateX: x }] }}>
          {Array.from({ length: copies }, (_, index) => (
            <Text
              key={index}
              numberOfLines={1}
              style={[style, { marginRight: GAP }]}
              onLayout={index ? undefined : (e) => setTextWidth(e.nativeEvent.layout.width)}
            >
              {leadingIcon ? (
                <>
                  <Text style={[style, { fontSize: (style?.fontSize || 11) + 2 }]}>{leadingIcon} </Text>
                  {text}
                </>
              ) : text}
            </Text>
          ))}
        </Animated.View>
      </ScrollView>
    </View>
  );
}
